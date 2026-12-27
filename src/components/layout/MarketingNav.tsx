"use client";

import * as React from "react";
import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { label: "Meet the Team", href: "/#team" },
  { label: "Approvals", href: "/#approvals" },
  { label: "Business Models", href: "/#models" },
  { label: "Pricing", href: "/pricing" },
];

export function MarketingNav() {
  const [open, setOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E4E0]/90 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5 text-[#0F0F0E]">
          <LogoMark />
          <span className="font-display text-[15px] font-semibold tracking-[-0.02em]">
            Bullpen
          </span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#6F6C66] transition-colors hover:text-[#0F0F0E]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-[#6F6C66] transition-colors hover:bg-slate-100/80 hover:text-[#0F0F0E]"
          >
            Live Workspace
          </Link>
          <Link
            href="/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0F0F0E] px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all hover:bg-slate-800 active:scale-[0.99]"
          >
            Start Free
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg p-2 text-[#6F6C66] hover:bg-slate-100 md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#E6E4E0] bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#0F0F0E] hover:bg-[#FAFAF9]"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-[#E6E4E0] pt-4">
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E6E4E0] text-sm font-medium text-[#0F0F0E]"
            >
              Sign in
            </Link>
            <Link
              href="/new"
              onClick={() => setOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0F0F0E] text-sm font-medium text-white"
            >
              Validate My Idea
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
