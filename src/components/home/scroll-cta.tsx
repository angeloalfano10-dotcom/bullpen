"use client";

import { ArrowRight } from "lucide-react";
import { Magnetic } from "@/components/kit/magnetic";

export function ScrollToHeroButton() {
  return (
    <Magnetic intensity={0.3} range={140}>
      <button
        type="button"
        className="btn btn-accent !px-8 !py-5 !text-lg"
        onClick={() => {
          window.scrollTo({ top: 0, behavior: "smooth" });
          document.querySelector<HTMLInputElement>("input[data-hero-input]")?.focus({ preventScroll: true });
        }}
      >
        Try it free right now <ArrowRight className="h-5 w-5" />
      </button>
    </Magnetic>
  );
}
