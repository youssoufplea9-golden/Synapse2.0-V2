import Link from "next/link";
import type { Metadata } from "next";
import { getOrgBySlug } from "@/actions/organizations";
import { getOrgAnalyses } from "@/actions/analyses";
import { notFound } from "next/navigation";
import { Activity, ArrowRight, Clock3, FileImage, UploadCloud } from "lucide-react";

export const metadata: Metadata = { title: "Analysis History" };

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function statusLabel(status: string) {
  switch (status) {
    case "uploaded": return "Uploaded";
    case "processing": return "Processing";
    case "complete": return "Complete";
    case "model_unavailable": return "Model unavailable";
    default: return "Failed";
  }
}

export default async function AnalysisHistoryPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const org = await getOrgBySlug(orgSlug);
  if (!org) notFound();
  const analyses = await getOrgAnalyses(org.id);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Research activity</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Analysis History</h1>
          <p className="mt-1 text-sm text-muted-foreground">MRI scans uploaded to this workspace.</p>
        </div>
        <Link href={`/${orgSlug}/analysis`} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90">
          <UploadCloud className="h-4 w-4" /> Upload MRI
        </Link>
      </header>

      {analyses.length > 0 ? (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="divide-y">
            {analyses.map((analysis) => (
              <Link key={analysis.id} href={`/${orgSlug}/history/${analysis.id}`} className="group flex items-center gap-4 p-4 transition hover:bg-muted/30 sm:p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {analysis.status === "complete" ? <Activity className="h-5 w-5" /> : <FileImage className="h-5 w-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium group-hover:text-primary">{analysis.file_name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{analysis.file_format.toUpperCase()} · {formatBytes(analysis.file_size)}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock3 className="h-3 w-3" /> {formatDate(analysis.created_at)}
                  </p>
                </div>
                <span className={`hidden rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex ${
                  analysis.status === "complete" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" :
                  analysis.status === "failed" ? "bg-destructive/10 text-destructive" :
                  analysis.status === "model_unavailable" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" :
                  "bg-muted text-muted-foreground"
                }`}>
                  {statusLabel(analysis.status)}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ))}
          </div>
          {analyses.length === 50 && <p className="border-t px-5 py-3 text-xs text-muted-foreground">Showing the 50 most recent uploads.</p>}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed bg-card px-6 py-16 text-center">
          <FileImage className="mx-auto h-10 w-10 text-muted-foreground" />
          <h2 className="mt-4 font-semibold">No scans uploaded yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Upload an MRI to create the first entry in this workspace&apos;s analysis history. Results are only available when a trained model is configured.</p>
          <Link href={`/${orgSlug}/analysis`} className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition hover:bg-accent">
            Start with an MRI scan <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
