import * as React from "react";
import { cx } from "./cx";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const paddingStyles = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

export function Card({
  className,
  interactive = false,
  padding = "none",
  ...props
}: CardProps) {
  return (
    <div
      className={cx(
        "rounded-2xl border border-[#E6E4E0] bg-white text-[#0F0F0E]",
        "shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_-4px_rgba(15,23,42,0.03)]",
        interactive &&
          "transition-all duration-150 hover:border-slate-300 hover:shadow-[0_2px_4px_rgba(15,23,42,0.05),0_10px_22px_-8px_rgba(15,23,42,0.07)]",
        paddingStyles[padding],
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx("flex flex-col gap-1 px-5 pt-5 pb-3", className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cx(
        "text-sm font-semibold tracking-tight text-[#0F0F0E]",
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cx("text-xs text-[#6F6C66] leading-relaxed", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("px-5 pb-5", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx(
        "flex items-center justify-between gap-3 border-t border-[#E6E4E0] px-5 py-3.5",
        className
      )}
      {...props}
    />
  );
}
