import Link from "next/link";
import type { Metadata } from "next";
import { getOrgBySlug } from "@/actions/organizations";
import { getOrgAnalyses, getOrgAnalysisCount } from "@/actions/analyses";
import { notFound } from "next/navigation";
import { Activity, ArrowRight, Database, FileImage, ScanLine, UploadCloud } from "lucide-react";

export const metadata: Metadata = { title: "Research Dashboard" };

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default async function WorkspaceDashboard({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const org = await getOrgBySlug(orgSlug);
  if (!org) notFound();

  const [analyses, totalAnalyses] = await Promise.all([
    getOrgAnalyses(org.id),
    getOrgAnalysisCount(org.id),
  ]);
  const recentAnalyses = analyses.slice(0, 5);

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Research workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{org.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Review scan activity, manage research datasets, and access available models.</p>
        </div>
        <Link href={`/${orgSlug}/analysis`} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90">
          <UploadCloud className="h-4 w-4" /> Upload MRI
        </Link>
      </header>

      <section aria-label="Workspace overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-xl border bg-card p-5">
          <FileImage className="h-5 w-5 text-primary" />
          <p className="mt-5 text-2xl font-semibold tabular-nums">{totalAnalyses}</p>
          <p className="mt-1 text-sm text-muted-foreground">MRI scans uploaded</p>
        </article>
        <Link href={`/${orgSlug}/models`} className="rounded-xl border bg-card p-5 transition hover:border-primary/40">
          <Activity className="h-5 w-5 text-primary" />
          <p className="mt-5 text-sm font-semibold">Model readiness</p>
          <p className="mt-1 text-sm text-muted-foreground">View configured models and evaluations</p>
        </Link>
        <Link href={`/${orgSlug}/datasets`} className="rounded-xl border bg-card p-5 transition hover:border-primary/40">
          <Database className="h-5 w-5 text-primary" />
          <p className="mt-5 text-sm font-semibold">Dataset catalog</p>
          <p className="mt-1 text-sm text-muted-foreground">Review access and licensing status</p>
        </Link>
        <Link href={`/${orgSlug}/analysis`} className="rounded-xl border bg-card p-5 transition hover:border-primary/40">
          <ScanLine className="h-5 w-5 text-primary" />
          <p className="mt-5 text-sm font-semibold">New analysis</p>
          <p className="mt-1 text-sm text-muted-foreground">Validate and upload an MRI scan</p>
        </Link>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="font-semibold">Recent MRI activity</h2>
              <p className="mt-1 text-xs text-muted-foreground">Latest uploads in this workspace</p>
            </div>
            <Link href={`/${orgSlug}/history`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              View history <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentAnalyses.length ? (
            <div className="divide-y">
              {recentAnalyses.map((analysis) => (
                <Link key={analysis.id} href={`/${orgSlug}/history/${analysis.id}`} className="flex items-center gap-3 px-5 py-4 transition hover:bg-muted/30">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileImage className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{analysis.file_name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{analysis.file_format.toUpperCase()} · {formatDate(analysis.created_at)}</span>
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">{analysis.status.replace("_", " ")}</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="px-5 py-12 text-center">
              <FileImage className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">No scan activity yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Your uploaded scans will appear here.</p>
              <Link href={`/${orgSlug}/analysis`} className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                Upload the first MRI <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">Evaluation status</p>
            <h2 className="mt-2 font-semibold">No verified performance report</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Model metrics appear only after a real evaluation run. No placeholder statistics are shown.</p>
            <Link href={`/${orgSlug}/models`} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Model performance <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <h2 className="text-sm font-semibold">Research data reminder</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Use only scans you are authorized to process. Remove direct identifiers before upload and verify dataset access conditions.</p>
          </div>
        </aside>
      </section>
    </div>
  );
}
