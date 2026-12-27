"use client";

import * as React from "react";
import Link from "next/link";
import { Sparkles, ShieldCheck } from "lucide-react";

export interface AuthShellProps {
  children: React.ReactNode;
}

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF9] text-[#0F0F0E]">
      {/* Clean top bar */}
      <header className="w-full border-b border-[#E6E4E0] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[#0F0F0E] transition-opacity hover:opacity-80"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F0F0E] text-white">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight">Bullpen</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/pricing"
              className="hidden text-sm font-medium text-slate-600 transition-colors hover:text-[#0F0F0E] sm:inline-block"
            >
              Pricing
            </Link>
            <Link
              href="/new"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-[#0F0F0E] px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              Start in 90 seconds
            </Link>
          </div>
        </div>
      </header>

      {/* Centered auth surface */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
        <div className="w-full max-w-[440px] rounded-2xl border border-[#E6E4E0] bg-white p-7 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-9">
          {children}
        </div>

        <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <span>0% revenue share · 100% auto-refund on failed tasks</span>
        </div>
      </main>

      {/* Minimal footer */}
      <footer className="w-full border-t border-[#E6E4E0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/" className="transition-colors hover:text-[#0F0F0E]">
              Home
            </Link>
            <Link href="/pricing" className="transition-colors hover:text-[#0F0F0E]">
              Pricing
            </Link>
            <Link href="/new" className="transition-colors hover:text-[#0F0F0E]">
              Start a business
            </Link>
            <Link href="/dashboard" className="transition-colors hover:text-[#0F0F0E]">
              Dashboard
            </Link>
          </div>
          <a
            href="mailto:support@polsia.com"
            className="transition-colors hover:text-[#0F0F0E]"
          >
            support@polsia.com
          </a>
        </div>
      </footer>
    </div>
  );
}
