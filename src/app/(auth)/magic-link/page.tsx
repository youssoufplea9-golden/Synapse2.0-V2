import type { Metadata } from "next";
import { MagicLinkForm } from "@/components/auth/magic-link-form";

export const metadata: Metadata = { title: "Magic Link" };

export default function MagicLinkPage() {
  return <MagicLinkForm />;
}
