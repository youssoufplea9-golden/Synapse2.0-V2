"use client";

import { useState, useActionState } from "react";
import { updateMemberRole, removeMember, type ActionResult } from "@/actions/organizations";
import { RoleBadge } from "./role-badge";
import { getInitials, formatRelativeTime } from "@/lib/utils";
import { MoreHorizontal, UserMinus, ArrowUpDown, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { AppRole } from "@/types/database";

interface Member {
  id: string;
  org_id: string;
  user_id: string;
  role: AppRole;
  joined_at: string;
  profiles: {
    id: string;
    full_name: string | null;
    email: string | null;
    avatar_url: string | null;
  } | null;
}

const assignableRoles: { value: AppRole; label: string }[] = [
  { value: "org_admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "member", label: "Member" },
  { value: "guest", label: "Guest" },
];

export function MembersTable({
  members,
  currentUserId,
  orgId,
  canManage,
}: {
  members: Member[];
  currentUserId: string;
  orgId: string;
  canManage: boolean;
}) {
  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Member
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Role
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Joined
              </th>
              {canManage && (
                <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {members.map((member, i) => (
              <motion.tr
                key={member.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className="hover:bg-muted/30 transition-colors"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-medium">
                      {member.profiles?.avatar_url ? (
                        <img src={member.profiles.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                      ) : (
                        getInitials(member.profiles?.full_name)
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        {member.profiles?.full_name || "Unnamed"}
                        {member.user_id === currentUserId && (
                          <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">{member.profiles?.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <RoleBadge role={member.role} />
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {formatRelativeTime(member.joined_at)}
                </td>
                {canManage && (
                  <td className="px-4 py-3 text-right">
                    {member.user_id !== currentUserId && (
                      <MemberActions member={member} orgId={orgId} />
                    )}
                  </td>
                )}
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {members.length === 0 && (
        <div className="py-12 text-center text-sm text-muted-foreground">
          No members found.
        </div>
      )}
    </div>
  );
}

function MemberActions({ member, orgId }: { member: Member; orgId: string }) {
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [roleState, roleAction, roleUpdating] = useActionState(updateMemberRole, {} as ActionResult);

  async function handleRemove() {
    setRemoving(true);
    const result = await removeMember(member.id, orgId);
    if (result.error) {
      alert(result.error);
    }
    setRemoving(false);
    setOpen(false);
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-accent transition-colors"
      >
        <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="absolute right-0 top-10 z-50 w-56 rounded-lg border bg-popover p-1 shadow-lg"
            >
              <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Change role</p>
              {assignableRoles.map((r) => (
                <form key={r.value} action={roleAction}>
                  <input type="hidden" name="memberId" value={member.id} />
                  <input type="hidden" name="orgId" value={orgId} />
                  <input type="hidden" name="role" value={r.value} />
                  <button
                    type="submit"
                    disabled={member.role === r.value || roleUpdating}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent disabled:opacity-50 transition-colors"
                  >
                    <ArrowUpDown className="h-3 w-3" />
                    {r.label}
                    {member.role === r.value && <span className="ml-auto text-xs text-primary">Current</span>}
                  </button>
                </form>
              ))}

              <div className="border-t mt-1 pt-1">
                <button
                  onClick={handleRemove}
                  disabled={removing}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                >
                  {removing ? <Loader2 className="h-3 w-3 animate-spin" /> : <UserMinus className="h-3 w-3" />}
                  Remove member
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
