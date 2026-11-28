"use client";

import { useActionState } from "react";
import { updateOrganization, type ActionResult } from "@/actions/organizations";
import { Settings, Loader2, CheckCircle } from "lucide-react";
import { motion } from "framer-motion";

export function OrgSettingsForm({
  org,
}: {
  org: { id: string; name: string; slug: string; billing_email: string | null; logo_url: string | null };
}) {
  const updateOrgWithId = async (_prev: ActionResult, formData: FormData) => {
    return updateOrganization(org.id, formData);
  };
  const [state, formAction, isPending] = useActionState(updateOrgWithId, {} as ActionResult);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Settings className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">Manage your research workspace</p>
        </div>
      </div>

      <form action={formAction} className="max-w-lg space-y-4">
        {state.error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{state.error}</div>
        )}
        {state.success && (
          <div className="rounded-lg border border-success/50 bg-success/10 p-3 text-sm text-success flex items-center gap-2">
            <CheckCircle className="h-4 w-4" /> {state.success}
          </div>
        )}

        <div className="space-y-2">
          <label htmlFor="name" className="text-sm font-medium">Workspace name</label>
          <input id="name" name="name" type="text" defaultValue={org.name}
            className="flex h-11 w-full rounded-lg border border-input bg-background px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all" />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Slug</label>
          <input type="text" disabled value={org.slug}
            className="flex h-11 w-full rounded-lg border border-input bg-muted px-4 text-sm text-muted-foreground cursor-not-allowed" />
          <p className="text-xs text-muted-foreground">Slug cannot be changed after creation</p>
        </div>

        <button type="submit" disabled={isPending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save changes"}
        </button>
      </form>

    </motion.div>
  );
}
