import type { Metadata } from "next";
import { MfaSetup } from "@/components/auth/mfa-components";

export const metadata: Metadata = { title: "Setup MFA" };

export default function MfaSetupPage() {
  return (
    <div className="w-full max-w-md space-y-6">
      <MfaSetup />
    </div>
  );
}
