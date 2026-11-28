import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { KanbanBoard } from "@/components/kanban/kanban-board";
import { QuickCreateTask } from "@/components/kanban/quick-create-task";
import { AISummaryPanel } from "@/components/ai/ai-summary-panel";
import { FolderKanban, Settings, ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}): Promise<Metadata> {
  const { projectId } = await params;
  return { title: `Project ${projectId}` };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // projectId is actually the identifier (e.g., "WEB")
  const { data: project, error } = await supabase
    .from("projects")
    .select("*, organizations!inner(slug)")
    .eq("identifier", projectId)
    .maybeSingle();

  if (error || !project) notFound();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={`/${orgSlug}/projects`}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-accent transition-colors"
          >
            <ArrowLeft className="h-4 w-4 text-muted-foreground" />
          </Link>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FolderKanban className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
              <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono text-muted-foreground">
                {project.identifier}
              </span>
            </div>
            {project.description && (
              <p className="text-sm text-muted-foreground mt-0.5">{project.description}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <QuickCreateTask projectId={project.id} />
        </div>
      </div>

      {/* AI Insights Panel */}
      <AISummaryPanel projectId={project.id} />

      {/* Kanban Board */}
      <KanbanBoard projectId={project.id} orgId={project.org_id} />
    </div>
  );
}
