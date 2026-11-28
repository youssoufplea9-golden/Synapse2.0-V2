import { getOrgBySlug } from "@/actions/organizations";
import { notFound } from "next/navigation";
import { OrgSettingsForm } from "@/components/dashboard/org-settings-form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Workspace Settings" };

export default async function SettingsPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const org = await getOrgBySlug(orgSlug);
  if (!org) notFound();

  return <OrgSettingsForm org={org} />;
}
