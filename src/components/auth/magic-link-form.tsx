"use client";

import { useActionState } from "react";
import { sendMagicLink, forgotPassword, type AuthActionResult } from "@/actions/auth";
import Link from "next/link";
import { Loader2, Mail, ArrowLeft, CheckCircle, Sparkles } from "lucide-react";
import { motion } from "framer-motion";

const initialState: AuthActionResult = {};

export function MagicLinkForm() {
  const [state, formAction, isPending] = useActionState(sendMagicLink, initialState);

  if (state.success) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md text-center space-y-4">
        <CheckCircle className="h-16 w-16 text-success mx-auto" />
        <h2 className="text-2xl font-bold">Check your email</h2>
        <p className="text-muted-foreground">{state.success}</p>
        <Link href="/login" className="text-sm text-primary hover:underline">Back to sign in</Link>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md space-y-6">
      <div className="text-center space-y-2">
        <Sparkles className="h-10 w-10 text-primary mx-auto" />
        <h1 className="text-3xl font-bold tracking-tight">Magic Link</h1>
        <p className="text-muted-foreground">We&apos;ll email you a passwordless sign-in link</p>
      </div>

      <form action={formAction} className="space-y-4">
        {state.error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{state.error}</div>
        )}
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input id="email" name="email" type="email" required placeholder="you@company.com"
            className="flex h-11 w-full rounded-lg border border-input bg-background pl-10 pr-4 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all" />
        </div>
        <button type="submit" disabled={isPending}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send magic link"}
        </button>
      </form>

      <Link href="/login" className="flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-3 w-3" /> Back to sign in
      </Link>
    </motion.div>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(forgotPassword, initialState);

  if (state.success) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md text-center space-y-4">
        <CheckCircle className="h-16 w-16 text-success mx-auto" />
        <h2 className="text-2xl font-bold">Check your email</h2>
        <p className="text-muted-foreground">{state.success}</p>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Reset password</h1>
        <p className="text-muted-foreground">Enter your email and we&apos;ll send a reset link</p>
      </div>

      <form action={formAction} className="space-y-4">
        {state.error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{state.error}</div>
        )}
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input id="email" name="email" type="email" required placeholder="you@company.com"
            className="flex h-11 w-full rounded-lg border border-input bg-background pl-10 pr-4 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-all" />
        </div>
        <button type="submit" disabled={isPending}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send reset link"}
        </button>
      </form>

      <Link href="/login" className="flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-3 w-3" /> Back to sign in
      </Link>
    </motion.div>
  );
}
