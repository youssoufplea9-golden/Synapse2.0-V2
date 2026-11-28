export type MlTask = "classifier" | "segmentation";

export type MlModelStatus = {
  status: "ready" | "not_ready";
  detail?: string;
  metadata?: {
    architecture?: string;
    class_names?: string[];
    spatial_dims?: number;
    checkpoint_sha256?: string;
  };
};

export type MlEvaluationReport = {
  task: MlTask;
  samples: number;
  dataset: { name: string; version: string; split: "held-out-test" };
  generated_at: string;
  metrics: {
    accuracy: number;
    macro_f1: number;
    macro_dice?: number;
    per_class_dice?: Record<string, number>;
    pixels_or_voxels?: number;
  };
};

export type MlServiceOverview =
  | { state: "unconfigured" | "unavailable"; message: string }
  | {
      state: "available";
      device: string;
      models: Partial<Record<MlTask, MlModelStatus>>;
      reports: MlEvaluationReport[];
      evaluationMessage: string | null;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnitMetric(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function parseModels(value: unknown): {
  device: string;
  models: Partial<Record<MlTask, MlModelStatus>>;
} | null {
  if (!isRecord(value) || typeof value.device !== "string" || !isRecord(value.models)) return null;
  const models: Partial<Record<MlTask, MlModelStatus>> = {};
  for (const task of ["classifier", "segmentation"] as const) {
    const model = value.models[task];
    if (!isRecord(model) || (model.status !== "ready" && model.status !== "not_ready")) return null;
    if (model.detail !== undefined && typeof model.detail !== "string") return null;
    let metadata: MlModelStatus["metadata"];
    if (model.metadata !== undefined) {
      if (!isRecord(model.metadata)) return null;
      const { architecture, class_names: classNames, spatial_dims: spatialDims, checkpoint_sha256: checkpointHash } = model.metadata;
      if (architecture !== undefined && typeof architecture !== "string") return null;
      if (classNames !== undefined && !isStringArray(classNames)) return null;
      if (spatialDims !== undefined && (typeof spatialDims !== "number" || !Number.isInteger(spatialDims))) return null;
      if (checkpointHash !== undefined && typeof checkpointHash !== "string") return null;
      metadata = {};
      if (typeof architecture === "string") metadata.architecture = architecture;
      if (isStringArray(classNames)) metadata.class_names = classNames;
      if (typeof spatialDims === "number") metadata.spatial_dims = spatialDims;
      if (typeof checkpointHash === "string") metadata.checkpoint_sha256 = checkpointHash;
    }
    models[task] = {
      status: model.status,
      ...(typeof model.detail === "string" ? { detail: model.detail } : {}),
      metadata,
    };
  }
  return Object.keys(models).length === 2 ? { device: value.device, models } : null;
}

function parseReports(value: unknown): MlEvaluationReport[] | null {
  if (!isRecord(value) || !Array.isArray(value.reports)) return null;
  const reports: MlEvaluationReport[] = [];
  for (const report of value.reports) {
    if (!isRecord(report) || (report.task !== "classifier" && report.task !== "segmentation")) return null;
    if (!isPositiveInteger(report.samples)) return null;
    if (typeof report.generated_at !== "string" || !Number.isFinite(Date.parse(report.generated_at))) return null;
    if (typeof report.checkpoint_sha256 !== "string" || !isRecord(report.dataset) || !isRecord(report.metrics)) return null;
    const datasetName = report.dataset.name;
    const datasetVersion = report.dataset.version;
    if (
      typeof datasetName !== "string"
      || typeof datasetVersion !== "string"
      || report.dataset.split !== "held-out-test"
      || !isUnitMetric(report.metrics.accuracy)
      || !isUnitMetric(report.metrics.macro_f1)
    ) return null;
    const metrics: MlEvaluationReport["metrics"] = {
      accuracy: report.metrics.accuracy,
      macro_f1: report.metrics.macro_f1,
    };
    if (report.task === "segmentation") {
      if (!isUnitMetric(report.metrics.macro_dice) || !isRecord(report.metrics.per_class_dice)) return null;
      const perClassDice: Record<string, number> = {};
      for (const [label, score] of Object.entries(report.metrics.per_class_dice)) {
        if (!isUnitMetric(score)) return null;
        perClassDice[label] = score;
      }
      if (Object.keys(perClassDice).length === 0) return null;
      metrics.macro_dice = report.metrics.macro_dice;
      metrics.per_class_dice = perClassDice;
    }
    if (report.metrics.pixels_or_voxels !== undefined) {
      if (!isPositiveInteger(report.metrics.pixels_or_voxels)) return null;
      metrics.pixels_or_voxels = report.metrics.pixels_or_voxels;
    }
    reports.push({
      task: report.task,
      samples: report.samples,
      dataset: {
        name: datasetName,
        version: datasetVersion,
        split: "held-out-test",
      },
      generated_at: report.generated_at,
      metrics,
    });
  }
  return reports;
}

export function getMlServiceEndpoint(path: string): string {
  const configuredUrl = process.env.ML_SERVICE_URL?.trim();
  if (!configuredUrl) throw new Error("The MRI processing service URL is not configured.");
  const baseUrl = new URL(configuredUrl);
  if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") {
    throw new Error("The configured MRI processing service URL must use HTTP or HTTPS.");
  }
  return new URL(path.replace(/^\/+/, ""), `${baseUrl.toString().replace(/\/+$/, "")}/`).toString();
}

export async function getMlServiceOverview(): Promise<MlServiceOverview> {
  const configuredUrl = process.env.ML_SERVICE_URL?.trim();
  if (!configuredUrl) {
    return { state: "unconfigured", message: "The MRI processing service URL is not configured." };
  }

  let modelsEndpoint: string;
  let evaluationEndpoint: string;
  try {
    modelsEndpoint = getMlServiceEndpoint("v1/models");
    evaluationEndpoint = getMlServiceEndpoint("v1/evaluation");
  } catch {
    return { state: "unavailable", message: "The configured MRI processing service URL is invalid." };
  }

  try {
    const modelResponse = await fetch(modelsEndpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!modelResponse.ok) {
      return { state: "unavailable", message: `The MRI processing service returned HTTP ${modelResponse.status} for model readiness.` };
    }
    const modelData: unknown = await modelResponse.json();
    const parsedModels = parseModels(modelData);
    if (!parsedModels) {
      return { state: "unavailable", message: "The MRI processing service returned an invalid model-readiness response." };
    }

    const evaluationResponse = await fetch(evaluationEndpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (evaluationResponse.status === 404) {
      return {
        state: "available",
        ...parsedModels,
        reports: [],
        evaluationMessage: "No verified held-out evaluation report is available.",
      };
    }
    if (!evaluationResponse.ok) {
      return {
        state: "available",
        ...parsedModels,
        reports: [],
        evaluationMessage: `Evaluation reports could not be verified (HTTP ${evaluationResponse.status}).`,
      };
    }
    const evaluationData: unknown = await evaluationResponse.json();
    const reports = parseReports(evaluationData);
    if (!reports) {
      return {
        state: "available",
        ...parsedModels,
        reports: [],
        evaluationMessage: "The MRI processing service returned an invalid evaluation report.",
      };
    }
    return {
      state: "available",
      ...parsedModels,
      reports,
      evaluationMessage: reports.length === 0 ? "No verified held-out evaluation report is available." : null,
    };
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "The MRI processing service timed out."
      : "The MRI processing service is unreachable.";
    return { state: "unavailable", message };
  }
}
