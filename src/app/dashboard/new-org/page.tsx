import { CreateOrgForm } from "@/components/dashboard/create-org-form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "New Research Workspace" };

export default function NewOrgPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <CreateOrgForm />
    </div>
  );
}
