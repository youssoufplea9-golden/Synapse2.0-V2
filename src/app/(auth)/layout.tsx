import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Auth" };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-[500px] w-[500px] rounded-full bg-blue-500/10 blur-3xl" />
        </div>

        <div className="relative z-10">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-400 text-slate-950">
              <span className="text-lg font-bold">S</span>
            </div>
            <span className="text-xl font-bold">Synapse<span className="text-cyan-300">.</span></span>
          </Link>
        </div>

        <div className="relative z-10 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">Brain MRI research workspace</p>
          <h1 className="max-w-lg text-3xl font-semibold leading-tight">A considered space for imaging research.</h1>
          <p className="max-w-md text-sm leading-6 text-slate-300">Organize scans and review model outputs when trained models are available. Results are experimental and are not medical diagnoses.</p>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          &copy; {new Date().getFullYear()} Synapse. Academic research prototype.
        </div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
