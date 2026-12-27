import * as React from "react";
import { cx } from "@/components/ui/cx";

export const BRAND = "Bullpen";

export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx("font-display inline-flex shrink-0 items-center justify-center rounded-[4px] bg-[#0F0F0E] text-white", className)}
      style={{ width: size, height: size, fontSize: size * 0.64, lineHeight: 1 }}
    >
      B
    </span>
  );
}

export function Logo() {
  return <span className="font-display text-[1.45rem] leading-none tracking-[-0.02em] text-[#0F0F0E]">{BRAND}</span>;
}
