"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Activity, AlertCircle, ArrowLeft, Download, FileImage, Layers, Trash2 } from "lucide-react";
import type { MriAnalysisStatus } from "@/types/database";

type AnalysisDetailProps = {
  orgSlug: string;
  analysis: {
    id: string;
    file_name: string;
    file_format: string;
    file_size: number;
    status: MriAnalysisStatus;
    error_message: string | null;
    created_at: string;
    completed_at: string | null;
    model_version: string | null;
    result: unknown;
  };
};

const statusLabels: Record<MriAnalysisStatus, string> = {
  uploaded: "Uploaded",
  processing: "Processing",
  complete: "Complete",
  model_unavailable: "Model unavailable",
  failed: "Failed",
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value));
}

export function AnalysisDetail({ orgSlug, analysis }: AnalysisDetailProps) {
  const router = useRouter();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  async function runAnalysis() {
    setRunning(true);
    setAnalysisError(null);
    try {
      const response = await fetch(`/api/analyses/${analysis.id}/run`, { method: "POST" });
      if (!response.ok) {
        let message = `Analysis request failed (HTTP ${response.status}).`;
        try {
          const body: unknown = await response.json();
          if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
            message = body.error;
          }
        } catch {
          message = `Analysis request failed (HTTP ${response.status}); the server returned an unreadable error.`;
        }
        setAnalysisError(message);
      }
      router.refresh();
    } catch {
      setAnalysisError("The MRI processing service could not be reached. Check the service and try again.");
    } finally {
      setRunning(false);
    }
  }

  async function deleteAnalysis() {
    if (!window.confirm("Delete this scan and its analysis history? This cannot be undone.")) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/analyses/${analysis.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setDeleteError(body?.error || "The analysis could not be deleted.");
        setDeleting(false);
        return;
      }
      router.push(`/${orgSlug}/history`);
      router.refresh();
    } catch {
      setDeleteError("The analysis could not be deleted. Check your connection and try again.");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link href={`/${orgSlug}/history`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Analysis History
          </Link>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">Scan record</p>
          <h1 className="mt-2 break-all text-2xl font-semibold tracking-tight">{analysis.file_name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Uploaded {formatDate(analysis.created_at)}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={runAnalysis} disabled={analysis.status === "processing" || running} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50">
            <Activity className="h-4 w-4" /> {running ? "Analyzing..." : "Run analysis"}
          </button>
          <a href={`/api/analyses/${analysis.id}/file?download=1`} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition hover:bg-accent">
            <Download className="h-4 w-4" /> Download scan
          </a>
          <button type="button" onClick={deleteAnalysis} disabled={deleting} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-destructive/30 px-3 text-sm font-medium text-destructive transition hover:bg-destructive/5 disabled:opacity-50">
            <Trash2 className="h-4 w-4" /> {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </header>

      {deleteError && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {deleteError}
        </p>
      )}
      {analysisError && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {analysisError}
        </p>
      )}
      {analysis.status === "complete" && analysis.result !== null && (
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Model output</h2>
          <pre className="mt-4 max-h-96 overflow-auto rounded-lg bg-muted p-4 text-xs leading-5">
            {JSON.stringify(analysis.result, null, 2)}
          </pre>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,0.8fr)]">
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="font-semibold">Scan preview</h2>
            <span className="text-xs uppercase tracking-wide text-muted-foreground">{analysis.file_format}</span>
          </div>
          <AnalysisPreview
            analysisId={analysis.id}
            fileFormat={analysis.file_format}
            fileName={analysis.file_name}
          />
        </section>

        <aside className="space-y-6">
          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">Analysis status</h2>
            <p className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
              analysis.status === "complete" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" :
              analysis.status === "failed" ? "bg-destructive/10 text-destructive" :
              analysis.status === "model_unavailable" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" :
              "bg-muted text-muted-foreground"
            }`}>
              {statusLabels[analysis.status]}
            </p>
            {analysis.status === "complete" ? (
              <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                {analysis.model_version && <p>Model version: <span className="font-medium text-foreground">{analysis.model_version}</span></p>}
                {analysis.completed_at && <p>Completed: {formatDate(analysis.completed_at)}</p>}
                <p>Result data is available for this record.</p>
              </div>
            ) : analysis.error_message ? (
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{analysis.error_message}</p>
            ) : (
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {analysis.status === "uploaded"
                  ? "The scan is uploaded. Analysis results require an available, evaluated model."
                  : analysis.status === "processing"
                    ? "The scan is being processed."
                    : "No model output has been generated for this scan."}
              </p>
            )}
          </section>

          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">File details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Format</dt><dd className="font-medium">{analysis.file_format.toUpperCase()}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Size</dt><dd className="font-medium">{formatBytes(analysis.file_size)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Uploaded</dt><dd className="text-right font-medium">{formatDate(analysis.created_at)}</dd></div>
            </dl>
          </section>

          <p className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-xs leading-5 text-muted-foreground">
            Research use only. This record and any future model output are not a diagnosis and must not guide clinical decisions.
          </p>
        </aside>
      </div>
    </div>
  );
}

function AnalysisPreview({
  analysisId,
  fileFormat,
  fileName,
}: {
  analysisId: string;
  fileFormat: string;
  fileName: string;
}) {
  const is2dImage = fileFormat === "jpeg" || fileFormat === "png";
  const [sliceIndex, setSliceIndex] = useState(0);
  const [sliceCount, setSliceCount] = useState(1);
  const [overlay, setOverlay] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const needsService = !is2dImage || overlay;

  useEffect(() => {
    if (!needsService) return;

    const controller = new AbortController();
    let objectUrl: string | null = null;
    setLoading(true);
    setPreviewError(null);
    setPreviewUrl(null);

    async function loadPreview() {
      try {
        const response = await fetch(
          `/api/analyses/${analysisId}/preview?sliceIndex=${sliceIndex}&overlay=${overlay}`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          let message = `Preview request failed (HTTP ${response.status}).`;
          try {
            const body: unknown = await response.json();
            if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
              message = body.error;
            }
          } catch {
            message = `Preview request failed (HTTP ${response.status}); the server returned an unreadable error.`;
          }
          throw new Error(message);
        }

        const count = Number(response.headers.get("X-Slice-Count"));
        if (Number.isInteger(count) && count > 0) setSliceCount(count);
        const blob = await response.blob();
        if (blob.type !== "image/png" || blob.size === 0) {
          throw new Error("The MRI service returned an invalid preview image.");
        }
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      } catch (error) {
        if (controller.signal.aborted) return;
        setPreviewError(error instanceof Error ? error.message : "The scan preview could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadPreview();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [analysisId, needsService, overlay, sliceIndex]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <p className="text-sm text-muted-foreground">
          {is2dImage ? "2D image" : `${fileFormat.toUpperCase()} volume`}
          {!is2dImage && ` · Slice ${sliceIndex + 1} of ${sliceCount}`}
        </p>
        <button
          type="button"
          onClick={() => setOverlay((value) => !value)}
          aria-pressed={overlay}
          className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition hover:bg-accent"
        >
          <Layers className="h-4 w-4" /> {overlay ? "Hide segmentation overlay" : "Show segmentation overlay"}
        </button>
      </div>
      {!is2dImage && sliceCount > 1 && (
        <div className="border-b px-5 py-3">
          <label htmlFor={`slice-${analysisId}`} className="sr-only">MRI volume slice</label>
          <input
            id={`slice-${analysisId}`}
            type="range"
            min={0}
            max={sliceCount - 1}
            value={Math.min(sliceIndex, sliceCount - 1)}
            onChange={(event) => setSliceIndex(Number(event.target.value))}
            className="w-full accent-primary"
          />
        </div>
      )}
      {previewError ? (
        <div role="alert" className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FileImage className="h-6 w-6" />
          </span>
          <h3 className="mt-4 font-medium">Preview unavailable</h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{previewError}</p>
          <p className="mt-1 text-xs text-muted-foreground">The original scan remains available to download.</p>
        </div>
      ) : is2dImage && !overlay ? (
        <div className="relative flex min-h-72 items-center justify-center bg-black/5 p-4 dark:bg-white/5">
          <Image
            src={`/api/analyses/${analysisId}/file`}
            alt={`Uploaded MRI scan ${fileName}`}
            width={1200}
            height={900}
            unoptimized
            className="max-h-[70vh] w-auto max-w-full object-contain"
          />
        </div>
      ) : (
        <div className="relative flex min-h-72 items-center justify-center bg-black/5 p-4 dark:bg-white/5">
          {loading && <p className="text-sm text-muted-foreground">Loading slice preview...</p>}
          {previewUrl && (
            <Image
              src={previewUrl}
              alt={`${fileName}, slice ${sliceIndex + 1}${overlay ? " with segmentation overlay" : ""}`}
              width={1200}
              height={900}
              unoptimized
              className="max-h-[70vh] w-auto max-w-full object-contain"
            />
          )}
        </div>
      )}
    </div>
  );
}
