import * as React from "react";
import type { Metadata } from "next";
import { AuthForm, AuthShell } from "@/components/auth";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Bullpen business workspace.",
};

function LoginFallback() {
  return (
    <AuthShell>
      <div className="space-y-4">
        <div className="h-8 w-44 animate-pulse rounded-lg bg-slate-100" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
        <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={<LoginFallback />}>
      <AuthForm mode="login" />
    </React.Suspense>
  );
}
