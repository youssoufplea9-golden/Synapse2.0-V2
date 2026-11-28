import { createClient } from "@/lib/supabase/server";
import { getOrgBySlug, getOrgMembers } from "@/actions/organizations";
import { notFound } from "next/navigation";
import { MembersTable } from "@/components/admin/members-table";
import { InviteMemberDialog } from "@/components/admin/invite-member-dialog";
import { Users } from "lucide-react";
import type { Metadata } from "next";
import type { AppRole } from "@/types/database";

export const metadata: Metadata = { title: "Members" };

export default async function MembersPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const org = await getOrgBySlug(orgSlug);
  if (!org) notFound();

  const members = await getOrgMembers(org.id);

  // Determine if current user can manage members
  const currentMember = members.find((m) => m.user_id === user.id);
  const roleWeights: Record<AppRole, number> = {
    super_admin: 100, org_admin: 80, manager: 60, member: 40, guest: 20,
  };
  const canManage = roleWeights[currentMember?.role ?? "guest"] >= roleWeights.org_admin;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Members</h1>
            <p className="text-sm text-muted-foreground">{members.length} member{members.length !== 1 ? "s" : ""}</p>
          </div>
        </div>
        {canManage && <InviteMemberDialog orgId={org.id} />}
      </div>

      <MembersTable
        members={members}
        currentUserId={user.id}
        orgId={org.id}
        canManage={canManage}
      />
    </div>
  );
}
