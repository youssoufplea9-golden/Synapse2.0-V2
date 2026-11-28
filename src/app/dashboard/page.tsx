import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUserMemberships } from "@/actions/organizations";
import { Brain, Plus, ShieldCheck } from "lucide-react";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const memberships = await getUserMemberships();
  const firstOrganization = memberships.find((membership) => membership.organizations)?.organizations as
    | { slug: string }
    | null
    | undefined;

  if (firstOrganization?.slug) redirect(`/${firstOrganization.slug}`);

  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).single();

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12 text-white">
      <section className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-8 sm:p-10">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400 text-slate-950">
          <Brain className="h-6 w-6" />
        </div>
        <p className="mt-7 text-sm text-slate-400">Synapse research workspace</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-300">Create an organization workspace to securely organize scans and research activity with your team.</p>
        <Link href="/dashboard/new-org" className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-cyan-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300">
          <Plus className="h-4 w-4" /> Create a research workspace
        </Link>
        <p className="mt-6 flex items-start gap-2 border-t border-slate-800 pt-5 text-xs leading-5 text-slate-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
          Experimental academic software only. Not a diagnostic service.
        </p>
      </section>
    </main>
  );
}
