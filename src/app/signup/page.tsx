import * as React from "react";
import type { Metadata } from "next";
import { AuthForm, AuthShell } from "@/components/auth";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your free Bullpen account and launch a business with 6 AI employees.",
};

function SignupFallback() {
  return (
    <AuthShell>
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-100" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
        <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
      </div>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <React.Suspense fallback={<SignupFallback />}>
      <AuthForm mode="signup" />
    </React.Suspense>
  );
}
