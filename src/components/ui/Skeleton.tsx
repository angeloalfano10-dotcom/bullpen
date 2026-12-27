import * as React from "react";
import { cx } from "./cx";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: "sm" | "md" | "lg" | "full";
}

const roundedClasses = {
  sm: "rounded",
  md: "rounded-lg",
  lg: "rounded-xl",
  full: "rounded-full",
};

export function Skeleton({
  className,
  rounded = "md",
  ...props
}: SkeletonProps) {
  return (
    <div
      className={cx(
        "animate-pulse bg-slate-200/70",
        roundedClasses[rounded],
        className
      )}
      aria-hidden="true"
      {...props}
    />
  );
}
