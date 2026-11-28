"use client";

import { useActionState } from "react";
import { createProject, type ActionResult } from "@/actions/projects";
import { Loader2, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";

export function CreateProjectForm({ orgSlug, orgId }: { orgSlug: string; orgId: string }) {
  const [state, formAction, isPending] = useActionState(createProject, {} as ActionResult);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-lg space-y-6">
      <div>
        <Link href={`/${orgSlug}/projects`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ArrowLeft className="h-3 w-3" /> Back to projects
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Create project</h1>
        <p className="text-sm text-muted-foreground mt-1">Set up a new project for your team</p>
      </div>

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="orgId" value={orgId} />

        {state.error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{state.error}</div>
        )}

        <div className="space-y-2">
          <label htmlFor="name" className="text-sm font-medium">Project name</label>
          <input id="name" name="name" type="text" required placeholder="e.g., Web Platform"
            className="flex h-11 w-full rounded-lg border border-input bg-background px-4 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all" />
        </div>

        <div className="space-y-2">
          <label htmlFor="identifier" className="text-sm font-medium">Identifier</label>
          <input id="identifier" name="identifier" type="text" required placeholder="e.g., WEB"
            pattern="[A-Z][A-Z0-9]{1,5}" title="2-6 uppercase alphanumeric, starting with a letter"
            className="flex h-11 w-full rounded-lg border border-input bg-background px-4 text-sm font-mono uppercase placeholder:text-muted-foreground placeholder:normal-case focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all" />
          <p className="text-xs text-muted-foreground">Used for task IDs like WEB-42. 2-6 uppercase letters/numbers.</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="description" className="text-sm font-medium">Description <span className="text-muted-foreground">(optional)</span></label>
          <textarea id="description" name="description" rows={3} placeholder="What is this project about?"
            className="flex w-full rounded-lg border border-input bg-background px-4 py-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all resize-none" />
        </div>

        <button type="submit" disabled={isPending}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create project"}
        </button>
      </form>
    </motion.div>
  );
}
