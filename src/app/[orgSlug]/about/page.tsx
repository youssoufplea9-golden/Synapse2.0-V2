import type { Metadata } from "next";
import { Activity, BookOpenCheck, ShieldAlert } from "lucide-react";

export const metadata: Metadata = { title: "About Synapse" };

export default function AboutPage() {
  return (
    <div className="max-w-3xl space-y-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">About</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Synapse 2.0</h1>
        <p className="mt-3 text-lg leading-8 text-muted-foreground">An academic research workspace for exploring brain MRI scans with machine-learning methods.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border bg-card p-5">
          <Activity className="h-5 w-5 text-primary" />
          <h2 className="mt-4 font-semibold">Research workflow</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Organize MRI uploads by workspace, keep analysis history, and connect only models with explicit trained weights.</p>
        </article>
        <article className="rounded-xl border bg-card p-5">
          <BookOpenCheck className="h-5 w-5 text-primary" />
          <h2 className="mt-4 font-semibold">Reproducibility</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Training and evaluation should record dataset provenance, model version, configuration, and actual measured results.</p>
        </article>
      </div>

      <section className="rounded-xl border border-destructive/30 bg-destructive/5 p-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div>
            <h2 className="font-semibold">Academic disclaimer</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Synapse is an experimental academic prototype, not a clinically validated diagnostic device. Do not use predictions to diagnose, treat, or make decisions about patient care. Qualified clinicians and validated processes must remain responsible for medical decisions.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
