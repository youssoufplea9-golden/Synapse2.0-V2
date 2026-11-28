"use client";

import { useState, useActionState } from "react";
import { createTask, type ActionResult } from "@/actions/projects";
import { Plus, X, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { TaskStatus } from "@/types/database";

export function QuickCreateTask({
  projectId,
  defaultStatus = "backlog",
}: {
  projectId: string;
  defaultStatus?: TaskStatus;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(createTask, {} as ActionResult);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-dashed px-3 text-sm text-muted-foreground hover:border-primary hover:text-primary transition-all"
      >
        <Plus className="h-3.5 w-3.5" /> New task
      </button>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: "auto" }}
        exit={{ opacity: 0, height: 0 }}
        className="rounded-xl border bg-card p-4 shadow-sm"
      >
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="status" value={defaultStatus} />

          <div className="flex items-center gap-2">
            <input
              name="title"
              type="text"
              required
              autoFocus
              placeholder="Task title..."
              className="flex-1 h-9 rounded-md border-0 bg-transparent text-sm font-medium placeholder:text-muted-foreground focus:outline-none"
            />
            <button type="button" onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          <textarea
            name="description"
            rows={2}
            placeholder="Description (optional)"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none"
          />

          <div className="flex gap-2">
            <select name="priority" defaultValue="none"
              className="h-8 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring">
              <option value="none">No priority</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>

            <input name="estimatedPoints" type="number" min="0" max="100" placeholder="Points"
              className="h-8 w-20 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring" />

            <div className="flex-1" />

            <button type="submit" disabled={isPending}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all">
              {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Create"}
            </button>
          </div>

          {state.error && <p className="text-xs text-destructive">{state.error}</p>}
        </form>
      </motion.div>
    </AnimatePresence>
  );
}
