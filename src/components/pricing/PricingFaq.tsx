"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { PRICING_FAQS } from "./pricingData";

export function PricingFaq() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-24">
      <div className="mb-8 max-w-2xl">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Common Questions
        </p>
        <h2 className="text-3xl font-semibold tracking-tight text-[#0F0F0E] sm:text-4xl">
          Clear answers, no fine print.
        </h2>
      </div>

      <div className="divide-y divide-[#E6E4E0] overflow-hidden rounded-2xl border border-[#E6E4E0] bg-white">
        {PRICING_FAQS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={item.question}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[#FAFAF9]"
              >
                <span className="text-sm font-medium text-[#0F0F0E] sm:text-base">
                  {item.question}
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
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
