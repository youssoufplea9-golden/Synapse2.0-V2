import { getOrgBySlug } from "@/actions/organizations";
import { getOrgProjects } from "@/actions/projects";
import { notFound } from "next/navigation";
import Link from "next/link";
import { FolderKanban, Plus, ArrowRight } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const org = await getOrgBySlug(orgSlug);
  if (!org) notFound();

  const projects = await getOrgProjects(org.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-muted-foreground">{projects.length} project{projects.length !== 1 ? "s" : ""}</p>
        </div>
        <Link href={`/${orgSlug}/projects/new`}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-all">
          <Plus className="h-4 w-4" /> New project
        </Link>
      </div>

      <div className="space-y-2">
        {projects.map((project) => (
          <Link key={project.id} href={`/${orgSlug}/projects/${project.identifier}`}
            className="group flex items-center gap-4 rounded-xl border bg-card p-4 hover:shadow-md hover:border-primary/30 transition-all">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FolderKanban className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-medium group-hover:text-primary transition-colors">{project.name}</p>
                <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono text-muted-foreground">{project.identifier}</span>
              </div>
              {project.description && (
                <p className="text-sm text-muted-foreground mt-0.5 truncate">{project.description}</p>
              )}
            </div>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              project.status === "active" ? "bg-emerald-500/10 text-emerald-600" :
              project.status === "paused" ? "bg-amber-500/10 text-amber-600" :
              "bg-slate-500/10 text-slate-600"
            }`}>
              {project.status}
            </span>
            <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
          </Link>
        ))}

        {projects.length === 0 && (
          <div className="rounded-xl border border-dashed p-12 text-center">
            <FolderKanban className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
            <p className="font-medium">No projects yet</p>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Create your first project to start tracking work.</p>
            <Link href={`/${orgSlug}/projects/new`}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-all">
              <Plus className="h-4 w-4" /> Create project
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
