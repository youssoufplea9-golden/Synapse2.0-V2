"use client";

import { useActionState } from "react";
import { createOrganization, type ActionResult } from "@/actions/organizations";
import { useState } from "react";
import { Loader2, Building2, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";

export function CreateOrgForm() {
  const [state, formAction, isPending] = useActionState(createOrganization, {} as ActionResult);
  const [name, setName] = useState("");

  const autoSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-lg mx-auto space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="h-3 w-3" /> Back to dashboard
      </Link>

      <div className="text-center space-y-2">
        <div className="flex h-14 w-14 mx-auto items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Building2 className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Create research workspace</h1>
        <p className="text-sm text-muted-foreground">Set up a secure workspace for your research team</p>
      </div>

      <form action={formAction} className="space-y-4">
        {state.error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{state.error}</div>
        )}

        <div className="space-y-2">
          <label htmlFor="org-name" className="text-sm font-medium">Workspace name</label>
          <input id="org-name" name="name" type="text" required value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Neuroimaging Lab"
            className="flex h-11 w-full rounded-lg border border-input bg-background px-4 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all" />
        </div>

        <div className="space-y-2">
          <label htmlFor="org-slug" className="text-sm font-medium">URL slug</label>
          <div className="flex items-center gap-0">
            <span className="flex h-11 items-center rounded-l-lg border border-r-0 bg-muted px-3 text-sm text-muted-foreground">
              workspace/
            </span>
            <input id="org-slug" name="slug" type="text" required defaultValue={autoSlug} key={autoSlug}
              pattern="[a-z0-9][a-z0-9-]*[a-z0-9]" minLength={2} maxLength={40}
              className="flex h-11 w-full rounded-r-lg border border-input bg-background px-4 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all" />
          </div>
          <p className="text-xs text-muted-foreground">Lowercase letters, numbers, and hyphens only</p>
        </div>

        <button type="submit" disabled={isPending}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create workspace"}
        </button>
      </form>
    </motion.div>
  );
}
