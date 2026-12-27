import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { MarketingNav, Footer } from "@/components/layout";
import {
  HeroSection,
  AgentFleetShowcase,
  ApprovalCardPreview,
  FirstDollarSection,
  PricingTeaser,
  FaqSection,
} from "@/components/marketing";

export const metadata: Metadata = {
  title: "Bullpen — Launch and run a real business with 6 AI employees",
  description:
    "Launch and run a real money-making business with 6 named AI employees. Local idea validation, live website, real prospects, 0% revenue share, and 100% auto-refund guarantee.",
};

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF9] text-[#0F0F0E]">
      <MarketingNav />

      <main className="flex-1">
        <HeroSection />
        <AgentFleetShowcase />
        <ApprovalCardPreview />
        <FirstDollarSection />
        <PricingTeaser />
        <FaqSection />

        {/* Closing light-mode CTA */}
        <section className="bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="surface-elevated hero-canvas overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-12 sm:py-16">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E4E0] bg-white/90 px-3.5 py-1 text-xs font-medium text-slate-600">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                Ready in 90 seconds
              </span>
              <h2 className="font-display mx-auto mt-4 max-w-2xl text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-5xl">
                Your 6 AI employees are ready to start today.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                Start free with 10 credits. Get 3 locally validated business ideas, a live website,
                and your first 10 real prospects without writing a single line of code.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/new"
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#0F0F0E] px-6 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all hover:bg-slate-800 active:scale-[0.99]"
                >
                  Start in 90 seconds — Free
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex h-12 items-center rounded-xl border border-[#E6E4E0] bg-white px-6 text-sm font-medium text-[#0F0F0E] transition-colors hover:bg-[#F7F6F4]"
                >
                  View pricing
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
