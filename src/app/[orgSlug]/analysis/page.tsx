import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOrgBySlug } from "@/actions/organizations";
import { MriUpload } from "@/components/analysis/mri-upload";

export const metadata: Metadata = { title: "MRI Analysis" };

export default async function MriAnalysisPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const org = await getOrgBySlug(orgSlug);
  if (!org) notFound();

  return <MriUpload orgId={org.id} orgSlug={orgSlug} />;
}
