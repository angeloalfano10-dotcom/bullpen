"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "Do I need any technical skills to use Bullpen?",
    a: "None at all. Everything is written in plain English. You answer 3 quick questions about your city and budget, pick an idea you like, and review short 4-line approval cards each day.",
  },
  {
    q: "Will my AI employees email customers or spend money without asking?",
    a: "Never. Every outreach batch, website change, and ad budget waits on a clear Approval Card. You can Approve, Edit, or Skip — and there is a one-click Pause Everything switch at the top of your workspace.",
  },
  {
    q: "What happens if an AI task fails or doesn't look right?",
    a: "Our No-Burn Guarantee automatically refunds 100% of the credits for any failed or incomplete task straight back into your balance.",
  },
  {
    q: "Do I keep 100% of the money my business makes?",
    a: "Yes. Bullpen takes 0% revenue share. Payments go directly to your own account.",
  },
  {
    q: "Can I use Bullpen for a business I already own?",
    a: "Yes! Pick 'Grow my existing business' in the 90-second setup, paste your website link, and your 6 employees will immediately find local prospects, polish your pages, and help with customer follow-ups.",
  },
];

export function FaqSection() {
  const [openIdx, setOpenIdx] = React.useState<number | null>(0);

  return (
    <section id="faq" className="border-b border-[#E6E4E0] bg-[#FAFAF9] py-20 sm:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="text-center">
          <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-4xl">
            Everything you need to know.
          </h2>
          <p className="mt-2.5 text-sm text-slate-600">
            Plain-English answers about approvals, refunds, and keeping 100% of your revenue.
          </p>
        </div>

        <div className="surface-card mt-10 divide-y divide-[#E6E4E0] overflow-hidden rounded-2xl">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[#FAFAF9]"
                >
                  <span className="text-sm font-medium text-[#0F0F0E] sm:text-base">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
                      isOpen ? "rotate-180 text-[#0F0F0E]" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm leading-relaxed text-slate-600">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
