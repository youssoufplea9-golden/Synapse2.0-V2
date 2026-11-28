"use client";

import { useState, useActionState } from "react";
import { inviteMember, type ActionResult } from "@/actions/organizations";
import { Mail, UserPlus, X, Loader2, CheckCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function InviteMemberDialog({ orgId }: { orgId: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(inviteMember, {} as ActionResult);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-all"
      >
        <UserPlus className="h-4 w-4" />
        Invite member
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-semibold">Invite team member</h2>
                  <p className="text-sm text-muted-foreground">They&apos;ll receive an email invitation</p>
                </div>
                <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-accent transition-colors">
                  <X className="h-5 w-5 text-muted-foreground" />
                </button>
              </div>

              {state.success ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-4 space-y-3">
                  <CheckCircle className="h-12 w-12 text-success mx-auto" />
                  <p className="text-sm font-medium">{state.success}</p>
                  <button
                    onClick={() => setOpen(false)}
                    className="text-sm text-primary hover:underline"
                  >
                    Done
                  </button>
                </motion.div>
              ) : (
                <form action={formAction} className="space-y-4">
                  <input type="hidden" name="orgId" value={orgId} />

                  {state.error && (
                    <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                      {state.error}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label htmlFor="invite-email" className="text-sm font-medium">Email address</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        id="invite-email"
                        name="email"
                        type="email"
                        required
                        placeholder="colleague@company.com"
                        className="flex h-11 w-full rounded-lg border border-input bg-background pl-10 pr-4 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="invite-role" className="text-sm font-medium">Role</label>
                    <select
                      id="invite-role"
                      name="role"
                      defaultValue="member"
                      className="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
                    >
                      <option value="org_admin">Admin — Full org management</option>
                      <option value="manager">Manager — Manage projects & teams</option>
                      <option value="member">Member — Create & edit tasks</option>
                      <option value="guest">Guest — Read-only access</option>
                    </select>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="flex-1 h-10 rounded-lg border text-sm font-medium hover:bg-accent transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="flex-1 h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all"
                    >
                      {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send invitation"}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
