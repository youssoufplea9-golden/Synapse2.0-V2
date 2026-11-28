import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/magic-link-form";

export const metadata: Metadata = { title: "Reset Password" };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
