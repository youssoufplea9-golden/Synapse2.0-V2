"use client";

import { useActionState, useEffect, useState } from "react";
import { enrollMfa, verifyMfa, type AuthActionResult } from "@/actions/auth";
import { Loader2, ShieldCheck, Copy, CheckCircle } from "lucide-react";
import { motion } from "framer-motion";

export function MfaSetup() {
  const [enrollData, setEnrollData] = useState<{
    qrCode?: string;
    secret?: string;
    factorId?: string;
    error?: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleEnroll() {
    setLoading(true);
    const result = await enrollMfa();
    setEnrollData(result);
    setLoading(false);
  }

  function copySecret() {
    if (enrollData?.secret) {
      navigator.clipboard.writeText(enrollData.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (!enrollData) {
    return (
      <div className="space-y-4 text-center">
        <ShieldCheck className="h-12 w-12 text-primary mx-auto" />
        <h3 className="text-lg font-semibold">Two-Factor Authentication</h3>
        <p className="text-sm text-muted-foreground">
          Add an extra layer of security with an authenticator app like Google Authenticator or Authy.
        </p>
        <button onClick={handleEnroll} disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enable MFA"}
        </button>
      </div>
    );
  }

  if (enrollData.error) {
    return <p className="text-destructive text-sm">{enrollData.error}</p>;
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="text-center space-y-2">
        <h3 className="text-lg font-semibold">Scan QR Code</h3>
        <p className="text-sm text-muted-foreground">
          Scan with your authenticator app, then enter the 6-digit code below.
        </p>
      </div>

      {enrollData.qrCode && (
        <div className="flex justify-center">
          <div className="rounded-xl border p-4 bg-white">
            <img src={enrollData.qrCode} alt="MFA QR Code" className="h-48 w-48" />
          </div>
        </div>
      )}

      {enrollData.secret && (
        <div className="flex items-center justify-center gap-2">
          <code className="rounded bg-muted px-3 py-1.5 text-xs font-mono">{enrollData.secret}</code>
          <button onClick={copySecret} className="text-muted-foreground hover:text-foreground">
            {copied ? <CheckCircle className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      )}

      {enrollData.factorId && <MfaVerifyForm factorId={enrollData.factorId} />}
    </motion.div>
  );
}

export function MfaVerifyForm({ factorId, redirectTo }: { factorId: string; redirectTo?: string }) {
  const initialState: AuthActionResult = {};
  const [state, formAction, isPending] = useActionState(verifyMfa, initialState);
  const [code, setCode] = useState("");

  // Auto-submit when 6 digits are entered
  useEffect(() => {
    if (code.length === 6) {
      const form = document.getElementById("mfa-form") as HTMLFormElement;
      form?.requestSubmit();
    }
  }, [code]);

  return (
    <form id="mfa-form" action={formAction} className="space-y-4">
      <input type="hidden" name="factorId" value={factorId} />
      {redirectTo && <input type="hidden" name="redirect" value={redirectTo} />}

      {state.error && (
        <p className="text-sm text-destructive text-center">{state.error}</p>
      )}

      <div className="space-y-2">
        <label htmlFor="code" className="text-sm font-medium text-center block">
          Verification code
        </label>
        <input
          id="code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
          className="flex h-14 w-full rounded-lg border border-input bg-background text-center text-2xl font-mono tracking-[0.5em] ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
        />
      </div>

      <button type="submit" disabled={isPending || code.length !== 6}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify"}
      </button>
    </form>
  );
}
