import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMriAnalysis } from "@/actions/analyses";
import { getOrgBySlug } from "@/actions/organizations";
import { AnalysisDetail } from "@/components/analysis/analysis-detail";

export const metadata: Metadata = { title: "MRI Analysis" };

export default async function AnalysisDetailPage({
  params,
}: {
  params: Promise<{ orgSlug: string; analysisId: string }>;
}) {
  const { orgSlug, analysisId } = await params;
  const [org, analysis] = await Promise.all([
    getOrgBySlug(orgSlug),
    getMriAnalysis(analysisId),
  ]);
  if (!org || !analysis || analysis.org_id !== org.id) notFound();

  return <AnalysisDetail orgSlug={orgSlug} analysis={analysis} />;
}
