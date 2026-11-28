import type { Metadata } from "next";
import { Activity, CircleAlert, FileCheck2, Network } from "lucide-react";
import { getMlServiceOverview, type MlTask } from "@/lib/ml-service";

export const metadata: Metadata = { title: "Model Performance" };

const modelCards: Array<{ task: MlTask; title: string; icon: typeof Activity }> = [
  { task: "classifier", title: "Classification", icon: Activity },
  { task: "segmentation", title: "Segmentation", icon: Network },
];

function percentage(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default async function ModelPerformancePage() {
  const overview = await getMlServiceOverview();
  const anyModelReady = overview.state === "available"
    && Object.values(overview.models).some((model) => model?.status === "ready");

  return (
    <div className="space-y-7">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Evaluation</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Model Performance</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Readiness and metrics are retrieved from the configured MRI service and its real model artifacts.
        </p>
      </header>

      {overview.state !== "available" ? (
        <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
          <div className="flex items-start gap-3">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <h2 className="font-semibold">Model service unavailable</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{overview.message}</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                No inference or evaluation metrics are shown until the service and real artifacts are available.
              </p>
            </div>
          </div>
        </section>
      ) : !anyModelReady ? (
        <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
          <div className="flex items-start gap-3">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <h2 className="font-semibold">No trained model checkpoint is ready</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                The MRI service is responding, but it has not loaded any compatible trained checkpoint and metadata pair.
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {overview.state === "available" && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {modelCards.map(({ task, title, icon: Icon }) => {
              const model = overview.models[task];
              const ready = model?.status === "ready";
              return (
                <article key={task} className="rounded-xl border bg-card p-5">
                  <Icon className="h-5 w-5 text-muted-foreground" />
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold">{title}</h2>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      ready
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground"
                    }`}>
                      {ready ? "Ready" : "Unavailable"}
                    </span>
                  </div>
                  {ready ? (
                    <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                      {model.metadata?.architecture && <p>Architecture: {model.metadata.architecture}</p>}
                      {model.metadata?.class_names && <p>Classes: {model.metadata.class_names.join(", ")}</p>}
                      {model.metadata?.spatial_dims && <p>Spatial dimensions: {model.metadata.spatial_dims}D</p>}
                      <p>Inference device: {overview.device}</p>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {model?.detail ?? "No compatible trained checkpoint is configured."}
                    </p>
                  )}
                </article>
              );
            })}
          </div>

          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-muted-foreground" />
              <h2 className="font-semibold">Verified evaluation reports</h2>
            </div>
            {overview.reports.length === 0 ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
                <h3 className="font-medium">No verified evaluation results available</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {overview.evaluationMessage ?? "No held-out evaluation report is configured. Metrics are not displayed."}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {overview.reports.map((report) => (
                  <article key={report.task} className="rounded-xl border bg-card p-5">
                    <h3 className="font-semibold">
                      {report.task === "classifier" ? "Classification" : "Segmentation"}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {report.dataset.name} · {report.dataset.version} · Held-out test · {report.samples} samples
                    </p>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <p>Accuracy <span className="font-semibold">{percentage(report.metrics.accuracy)}</span></p>
                      <p>Macro F1 <span className="font-semibold">{percentage(report.metrics.macro_f1)}</span></p>
                      {report.metrics.macro_dice !== undefined && (
                        <p>Macro Dice <span className="font-semibold">{percentage(report.metrics.macro_dice)}</span></p>
                      )}
                    </div>
                    {report.metrics.per_class_dice && (
                      <dl className="mt-4 space-y-2 border-t pt-3 text-sm">
                        {Object.entries(report.metrics.per_class_dice).map(([label, score]) => (
                          <div key={label} className="flex justify-between gap-4">
                            <dt className="text-muted-foreground">{label} Dice</dt>
                            <dd className="font-medium">{percentage(score)}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    <p className="mt-4 text-xs text-muted-foreground">
                      Report generated {formatDate(report.generated_at)} (UTC). Verify dataset provenance and protocol before interpreting these research metrics.
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <p className="text-xs leading-5 text-muted-foreground">
        Model output and evaluation metrics are experimental research artifacts, not clinically validated diagnostic information.
      </p>
    </div>
  );
}
