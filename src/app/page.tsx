import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Activity, ArrowRight, Brain, ScanLine, ShieldCheck } from "lucide-react";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) redirect("/dashboard");

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <header className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="Synapse home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400 text-slate-950">
            <Brain className="h-6 w-6" />
          </span>
          <span className="text-xl font-semibold tracking-tight">synapse<span className="text-cyan-400">.</span></span>
        </Link>
        <nav className="flex items-center gap-3">
          <Link href="/login" className="rounded-lg px-4 py-2 text-sm text-slate-300 transition hover:text-white">
            Sign in
          </Link>
          <Link href="/register" className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300">
            Create account
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 pb-24 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:pt-20">
        <div className="space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-1.5 text-xs font-medium text-cyan-200">
            <Activity className="h-3.5 w-3.5" />
            Research workspace for brain MRI
          </div>
          <div className="space-y-5">
            <h1 className="max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Explore brain MRI with{" "}
              <span className="text-cyan-300">machine learning.</span>
            </h1>
            <p className="max-w-xl text-lg leading-8 text-slate-300">
              A research platform for organizing scans, running available models, and reviewing analysis results in one secure workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className="inline-flex h-12 items-center gap-2 rounded-lg bg-cyan-400 px-5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300">
              Open research workspace <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/login" className="inline-flex h-12 items-center rounded-lg border border-slate-700 px-5 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-white/5">
              Sign in
            </Link>
          </div>
          <p className="flex max-w-xl items-start gap-2 text-xs leading-5 text-slate-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
            Experimental research software only. Results are not medical diagnoses and must not guide patient care.
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute inset-8 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="relative overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl shadow-cyan-950/30">
            <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <ScanLine className="h-4 w-4 text-cyan-300" />
                Imaging workspace
              </div>
              <span className="rounded-full border border-slate-700 px-2.5 py-1 text-[10px] uppercase tracking-wider text-slate-400">Illustrative artwork</span>
            </div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#080f1d]">
              <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "linear-gradient(rgba(103,232,249,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(103,232,249,.12) 1px, transparent 1px)", backgroundSize: "30px 30px" }} />
              <svg viewBox="0 0 480 360" role="img" aria-label="Abstract MRI-inspired brain scan visualization" className="absolute inset-0 h-full w-full">
                <defs>
                  <radialGradient id="scanGlow">
                    <stop stopColor="#d7f7ff" stopOpacity=".88" />
                    <stop offset=".55" stopColor="#67e8f9" stopOpacity=".34" />
                    <stop offset="1" stopColor="#164e63" stopOpacity=".02" />
                  </radialGradient>
                </defs>
                <ellipse cx="240" cy="180" rx="136" ry="148" fill="url(#scanGlow)" opacity=".8" />
                <path d="M239 54c-58-24-115 30-114 105-22 60 17 128 72 146 16 6 29-8 43-12 15 4 29 18 45 12 55-18 94-86 72-146 1-75-56-129-114-105h-4Z" fill="none" stroke="#a5f3fc" strokeOpacity=".7" strokeWidth="2" />
                <path d="M240 62v229M145 145c29-27 56-23 80 4m110-4c-29-27-56-23-80 4M139 202c38-16 66-4 96 24m106-24c-38-16-66-4-96 24M167 102c28 4 49 23 72 48m74-48c-28 4-49 23-72 48" fill="none" stroke="#cffafe" strokeOpacity=".45" strokeWidth="1.5" />
              </svg>
              <div className="absolute bottom-4 left-4 rounded-md border border-white/10 bg-slate-950/80 px-3 py-2 text-[10px] font-mono text-cyan-100">
                ILLUSTRATIVE ARTWORK · NOT A SCAN
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
              <span>Upload, validate, analyze, review</span>
              <span>Models shown when available</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>Synapse 2.0 · Academic research prototype</span>
          <span>Not validated for clinical use</span>
        </div>
      </footer>
    </main>
  );
}
