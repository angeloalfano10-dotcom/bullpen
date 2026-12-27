import type { Metadata } from "next";
import { MarketingNav, Footer } from "@/components/layout";
import { PricingClient } from "@/components/pricing/PricingClient";

export const metadata: Metadata = {
  title: "Pricing — Bullpen",
  description:
    "Simple plans for your 6 AI employees: Free ($0), Starter ($19/mo), Founder ($49/mo), and Studio ($149/mo). 0% revenue share and 100% automatic refunds on failed tasks.",
};

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF9] text-[#0F0F0E]">
      <MarketingNav />
      <main className="flex-1">
        <PricingClient />
      </main>
      <Footer />
    </div>
  );
}
