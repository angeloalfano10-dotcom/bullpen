import * as React from "react";
import { cx } from "@/components/ui/cx";

/** A teammate's monogram. The ring turns while they work. */
export function Avatar({
  name,
  size = 36,
  working = false,
  active = false,
}: {
  name: string;
  size?: number;
  working?: boolean;
  active?: boolean;
}) {
  return (
    <span aria-hidden="true" className={cx("avatar", working && "is-working", active && "is-active")} style={{ width: size, height: size }}>
      <span className="font-display" style={{ fontSize: size * 0.46 }}>
        {name.slice(0, 1).toUpperCase()}
      </span>
    </span>
  );
}
