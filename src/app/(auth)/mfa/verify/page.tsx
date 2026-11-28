import type { Metadata } from "next";
import { MfaVerifyForm } from "@/components/auth/mfa-components";

export const metadata: Metadata = { title: "Verify MFA" };

export default async function MfaVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ factorId?: string; redirect?: string }>;
}) {
  const params = await searchParams;
  const factorId = params.factorId;
  const redirectTo = params.redirect;

  if (!factorId) {
    return (
      <div className="w-full max-w-md text-center space-y-4">
        <h1 className="text-2xl font-bold">MFA Verification</h1>
        <p className="text-muted-foreground">Missing factor ID. Please sign in again.</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Two-Factor Auth</h1>
        <p className="text-muted-foreground">Enter the code from your authenticator app</p>
      </div>
      <MfaVerifyForm factorId={factorId} redirectTo={redirectTo} />
    </div>
  );
}
