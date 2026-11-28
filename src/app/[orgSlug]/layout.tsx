import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { OrgSwitcher } from "@/components/dashboard/org-switcher";
import { getUserMemberships, getOrgBySlug } from "@/actions/organizations";
import { signOut } from "@/actions/auth";
import { getInitials } from "@/lib/utils";
import type { AppRole } from "@/types/database";

export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const org = await getOrgBySlug(orgSlug);
  if (!org) notFound();

  const memberships = await getUserMemberships();

  // Get current user's role in this org
  const currentMembership = memberships.find(
    (m) => (m.organizations as unknown as { slug: string })?.slug === orgSlug
  );
  const userRole = (currentMembership?.role ?? "guest") as AppRole;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, avatar_url")
    .eq("id", user.id)
    .single();

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar orgSlug={orgSlug} orgName={org.name} userRole={userRole} />

      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b px-6">
          <div className="w-64">
            <OrgSwitcher
              memberships={memberships as unknown as Parameters<typeof OrgSwitcher>[0]["memberships"]}
              currentSlug={orgSlug}
            />
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium">{profile?.full_name}</p>
              <p className="text-xs text-muted-foreground">{profile?.email}</p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-medium">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
              ) : (
                getInitials(profile?.full_name)
              )}
            </div>
            <form action={signOut}>
              <button type="submit" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                Sign out
              </button>
            </form>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="border-b border-cyan-500/20 bg-cyan-500/5 px-6 py-2 text-center text-xs text-muted-foreground" role="note">
            Academic research prototype only. Results are not medical diagnoses and must not guide patient care.
          </div>
          <div className="container max-w-6xl py-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
