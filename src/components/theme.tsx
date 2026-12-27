"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const flip = () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
  };
  return (
    <button type="button" className={`btn btn-quiet !px-2.5 ${className}`} onClick={flip} aria-label="Switch between light and dark">
      <Sun className="theme-sun h-4 w-4" />
      <Moon className="theme-moon h-4 w-4" />
    </button>
  );
}

const watch = (changed: () => void) => {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
};

/** The theme in use, for effects that need to be told. */
export function useTheme(): "light" | "dark" {
  return React.useSyncExternalStore(watch, () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"), () => "dark");
}
