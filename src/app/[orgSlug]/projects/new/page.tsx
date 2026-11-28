import { getOrgBySlug } from "@/actions/organizations";
import { notFound } from "next/navigation";
import { CreateProjectForm } from "@/components/dashboard/create-project-form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "New Project" };

export default async function NewProjectPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const org = await getOrgBySlug(orgSlug);
  if (!org) notFound();

  return <CreateProjectForm orgSlug={orgSlug} orgId={org.id} />;
}
