import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMlServiceEndpoint } from "@/lib/ml-service";
import type { Json } from "@/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ analysisId: string }> };

function responseError(error: string, status: number) {
  return NextResponse.json({ error }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isJson(value: unknown): value is Json {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  if (typeof value === "object") {
    return Object.values(value).every(isJson);
  }
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value)
    && Object.keys(value).length > 0
    && Object.values(value).every((item) => typeof item === "string" && item.length > 0);
}

function serviceErrorMessage(body: unknown, status: number) {
  if (!isRecord(body)) return `MRI service request failed (HTTP ${status}).`;
  if (typeof body.error === "string") return body.error.slice(0, 500);
  if (isRecord(body.detail) && body.detail.status === "not_ready") {
    return "No compatible trained model is currently available for this scan.";
  }
  if (typeof body.detail === "string") return body.detail.slice(0, 500);
  return `MRI service request failed (HTTP ${status}).`;
}

async function setFailure(
  supabase: Awaited<ReturnType<typeof createClient>>,
  analysisId: string,
  status: "failed" | "model_unavailable",
  message: string,
  expectedStatus: "uploaded" | "processing" | "complete" | "failed" | "model_unavailable" = "processing"
) {
  let update = supabase
    .from("mri_analyses")
    .update({ status, error_message: message })
    .eq("id", analysisId);
  if (expectedStatus) update = update.eq("status", expectedStatus);
  const { data, error } = await update.select("id").maybeSingle();
  if (error) {
    console.error("Failed to save MRI analysis failure status.", error);
    return false;
  }
  return data !== null;
}

export async function POST(_request: Request, { params }: RouteContext) {
  const { analysisId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(analysisId)) {
    return responseError("Invalid analysis identifier.", 400);
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return responseError("Unable to verify your sign-in.", 401);
  if (!user) return responseError("Sign in to run an analysis.", 401);

  const { data: analysis, error: analysisError } = await supabase
    .from("mri_analyses")
    .select("id, storage_path, file_name, status")
    .eq("id", analysisId)
    .maybeSingle();
  if (analysisError) return responseError("Unable to load this scan.", 500);
  if (!analysis) return responseError("Scan not found.", 404);
  if (analysis.status === "processing") return responseError("This scan is already being processed.", 409);

  const { data: claimed, error: claimError } = await supabase
    .from("mri_analyses")
    .update({
      status: "processing",
      error_message: null,
      result: null,
      model_version: null,
      completed_at: null,
    })
    .eq("id", analysisId)
    .eq("status", analysis.status)
    .select("id")
    .maybeSingle();
  if (claimError) return responseError("Unable to start processing for this scan.", 500);
  if (!claimed) return responseError("This scan is already being processed.", 409);

  let endpoint: string;
  try {
    endpoint = getMlServiceEndpoint("v1/analyze");
  } catch {
    const message = "The MRI processing service URL is not configured.";
    const saved = await setFailure(supabase, analysisId, "model_unavailable", message);
    return responseError(saved ? message : `${message} The status could not be saved.`, 503);
  }

  const { data: file, error: fileError } = await supabase.storage
    .from("mri-scans")
    .download(analysis.storage_path);
  if (fileError) {
    const message = "The stored scan could not be read for analysis.";
    const saved = await setFailure(supabase, analysisId, "failed", message);
    return responseError(saved ? message : `${message} The failure status could not be saved.`, 500);
  }

  const formData = new FormData();
  formData.append(
    "file",
    new Blob([new Uint8Array(await file.arrayBuffer())], { type: "application/octet-stream" }),
    analysis.file_name
  );
  let serviceResponse: Response;
  try {
    serviceResponse = await fetch(endpoint, {
      method: "POST",
      body: formData,
      cache: "no-store",
      signal: AbortSignal.timeout(300_000),
    });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "MRI analysis timed out. Check service capacity and try again."
      : "The MRI processing service could not be reached.";
    const saved = await setFailure(supabase, analysisId, "model_unavailable", message);
    return responseError(saved ? message : `${message} The failure status could not be saved.`, 503);
  }

  if (!serviceResponse.ok) {
    let body: unknown = null;
    try {
      body = await serviceResponse.json();
    } catch {
      body = null;
    }
    const message = serviceErrorMessage(body, serviceResponse.status);
    const failureStatus = serviceResponse.status === 503 ? "model_unavailable" : "failed";
    const saved = await setFailure(supabase, analysisId, failureStatus, message);
    return responseError(
      saved ? message : `${message} The failure status could not be saved.`,
      serviceResponse.status === 503 ? 503 : 502
    );
  }

  let payload: unknown;
  try {
    payload = await serviceResponse.json();
  } catch {
    const message = "The MRI service returned an unreadable analysis result.";
    const saved = await setFailure(supabase, analysisId, "failed", message);
    return responseError(saved ? message : `${message} The failure status could not be saved.`, 502);
  }

  if (!isRecord(payload)) {
    const message = "The MRI service returned an invalid analysis result.";
    const saved = await setFailure(supabase, analysisId, "failed", message);
    return responseError(saved ? message : `${message} The failure status could not be saved.`, 502);
  }

  const results = payload.results;
  const modelVersions = payload.model_versions;
  if (
    !isRecord(results)
    || Object.keys(results).length === 0
    || !isStringRecord(modelVersions)
    || !isJson(results)
    || Object.keys(results).some((task) => !(task in modelVersions))
  ) {
    const message = "The MRI service returned an invalid analysis result.";
    const saved = await setFailure(supabase, analysisId, "failed", message);
    return responseError(saved ? message : `${message} The failure status could not be saved.`, 502);
  }

  const result = {
    results,
    model_versions: modelVersions,
  };
  const modelVersion = Object.entries(modelVersions)
    .map(([name, version]) => `${name}@${version.slice(0, 12)}`)
    .join(", ");
  const { data: savedResult, error: saveError } = await supabase
    .from("mri_analyses")
    .update({
      status: "complete",
      result,
      model_version: modelVersion,
      error_message: null,
      completed_at: new Date().toISOString(),
    })
    .eq("id", analysisId)
    .eq("status", "processing")
    .select("id")
    .maybeSingle();
  if (saveError || !savedResult) {
    if (saveError) console.error("MRI inference completed, but its result could not be saved.", saveError);
    return responseError("Analysis completed, but its result could not be saved. The record may have changed; contact support if it persists.", 500);
  }

  return NextResponse.json({ status: "complete" }, { headers: { "Cache-Control": "no-store" } });
}
