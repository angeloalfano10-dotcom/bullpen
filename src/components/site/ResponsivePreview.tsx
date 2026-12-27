"use client";

import * as React from "react";
import {
  Monitor,
  Smartphone,
  Lock,
  ArrowRight,
  Check,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { cx } from "@/components/ui";
import type { SitePage, SitePageSection } from "@/types/polsia";

export interface ResponsivePreviewProps {
  page: SitePage;
  domain: string;
  companyName: string;
  viewport: "desktop" | "mobile";
  onViewportChange: (viewport: "desktop" | "mobile") => void;
  selectedSectionId: string | null;
  onSelectSection: (sectionId: string) => void;
}

function renderSectionBlock(
  section: SitePageSection,
  isMobile: boolean,
  isSelected: boolean,
  onClick: () => void
) {
  const lines = section.body
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const wrapperClass = cx(
    "relative w-full text-left transition-all cursor-pointer",
    isSelected
      ? "ring-2 ring-[#F97316] ring-offset-0"
      : "hover:ring-1 hover:ring-zinc-300"
  );

  if (section.type === "hero") {
    return (
      <div
        key={section.id}
        onClick={onClick}
        className={cx(
          wrapperClass,
          "border-b border-zinc-200 bg-white px-6 text-center",
          isMobile ? "py-10" : "py-14 px-8"
        )}
      >
        {isSelected && (
          <span className="absolute top-2 right-2 rounded bg-[#F97316] px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-white uppercase">
            Hero
          </span>
        )}
        {section.subheading && (
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[10px] font-medium text-zinc-600 uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
            {section.subheading}
          </p>
        )}
        <h2
          className={cx(
            "mx-auto max-w-lg font-serif font-medium tracking-tight text-zinc-950 leading-[1.08]",
            isMobile ? "text-2xl" : "text-4xl"
          )}
        >
          {section.heading || "Untitled hero"}
        </h2>
        {section.body && (
          <p
            className={cx(
              "mx-auto mt-3 max-w-md text-zinc-600 leading-relaxed",
              isMobile ? "text-xs" : "text-sm"
            )}
          >
            {section.body}
          </p>
        )}
        {section.ctaLabel && (
          <div className="mt-5 flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-medium text-white">
              {section.ctaLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        )}
      </div>
    );
  }

  if (section.type === "features") {
    return (
      <div
        key={section.id}
        onClick={onClick}
        className={cx(
          wrapperClass,
          "border-b border-zinc-200 bg-zinc-50/70 px-6",
          isMobile ? "py-8" : "py-10 px-8"
        )}
      >
        <div className="mb-5">
          {section.subheading && (
            <p className="font-mono text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
              {section.subheading}
            </p>
          )}
          <h3 className={cx("mt-1 font-semibold tracking-tight text-zinc-950", isMobile ? "text-base" : "text-lg")}>
            {section.heading}
          </h3>
        </div>
        <div className={cx("grid gap-2.5", isMobile ? "grid-cols-1" : "grid-cols-2")}>
          {(lines.length > 0 ? lines : ["Add feature bullets in the editor"]).map(
            (line, i) => (
              <div
                key={i}
                className="flex items-start gap-2 rounded-lg border border-zinc-200/80 bg-white p-3"
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-white">
                  <Check className="h-2.5 w-2.5" />
                </span>
                <span className="text-xs leading-snug text-zinc-700">{line}</span>
              </div>
            )
          )}
        </div>
      </div>
    );
  }

  if (section.type === "pricing") {
    return (
      <div
        key={section.id}
        onClick={onClick}
        className={cx(
          wrapperClass,
          "border-b border-zinc-200 bg-white px-6",
          isMobile ? "py-8" : "py-10 px-8"
        )}
      >
        <div className="text-center">
          <h3 className={cx("font-semibold tracking-tight text-zinc-950", isMobile ? "text-base" : "text-lg")}>
            {section.heading}
          </h3>
          {section.subheading && (
            <p className="mt-1 text-xs text-zinc-500">{section.subheading}</p>
          )}
        </div>
        <div className={cx("mt-5 grid gap-2.5", isMobile ? "grid-cols-1" : "grid-cols-3")}>
          {(lines.length > 0 ? lines : ["Starter — $20/mo", "Growth — $50/mo", "Scale — $199/mo"]).map(
            (line, i) => {
              const parts = line.split(/[—-]/);
              const name = parts[0]?.trim() || `Plan ${i + 1}`;
              const detail = parts.slice(1).join("—").trim() || "Included";
              const highlighted = i === 1;
              return (
                <div
                  key={i}
                  className={cx(
                    "rounded-lg border p-3.5 text-left",
                    highlighted
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-zinc-50/50 text-zinc-900"
                  )}
                >
                  <p className="text-xs font-semibold">{name}</p>
                  <p
                    className={cx(
                      "mt-1.5 font-mono text-[11px]",
                      highlighted ? "text-zinc-300" : "text-zinc-600"
                    )}
                  >
                    {detail}
                  </p>
                </div>
              );
            }
          )}
        </div>
        {section.ctaLabel && (
          <div className="mt-5 text-center">
            <span className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-3 py-1.5 text-[11px] font-medium text-zinc-900">
              {section.ctaLabel}
            </span>
          </div>
        )}
      </div>
    );
  }

  if (section.type === "testimonials") {
    return (
      <div
        key={section.id}
        onClick={onClick}
        className={cx(
          wrapperClass,
          "border-b border-zinc-200 bg-zinc-50/50 px-6",
          isMobile ? "py-8" : "py-10 px-8"
        )}
      >
        <h3 className="text-sm font-semibold tracking-tight text-zinc-950">
          {section.heading}
        </h3>
        <div className={cx("mt-4 grid gap-3", isMobile ? "grid-cols-1" : "grid-cols-2")}>
          {(lines.length > 0 ? lines : [section.body || "Customer quote"]).map((quote, i) => (
            <blockquote
              key={i}
              className="rounded-lg border border-zinc-200 bg-white p-3.5 text-xs leading-relaxed text-zinc-700"
            >
              {quote}
            </blockquote>
          ))}
        </div>
      </div>
    );
  }

  if (section.type === "cta") {
    return (
      <div
        key={section.id}
        onClick={onClick}
        className={cx(
          wrapperClass,
          "bg-[#0A0A0A] px-6 text-center text-white",
          isMobile ? "py-8" : "py-11 px-8"
        )}
      >
        <h3 className={cx("font-serif font-medium tracking-tight", isMobile ? "text-xl" : "text-2xl")}>
          {section.heading}
        </h3>
        {section.body && (
          <p className="mx-auto mt-2 max-w-md text-xs text-zinc-400">
            {section.body}
          </p>
        )}
        {section.ctaLabel && (
          <div className="mt-4">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] px-4 py-2 text-xs font-semibold text-white">
              {section.ctaLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        )}
      </div>
    );
  }

  if (section.type === "faq") {
    return (
      <div
        key={section.id}
        onClick={onClick}
        className={cx(
          wrapperClass,
          "border-b border-zinc-200 bg-white px-6",
          isMobile ? "py-8" : "py-10 px-8"
        )}
      >
        <h3 className="text-sm font-semibold tracking-tight text-zinc-950">
          {section.heading}
        </h3>
        <div className="mt-3 divide-y divide-zinc-200/80 border-t border-b border-zinc-200/80">
          {(lines.length > 0 ? lines : [section.body || "Question & answer"]).map((line, i) => (
            <div key={i} className="py-2.5 text-xs leading-relaxed text-zinc-700">
              {line}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      key={section.id}
      onClick={onClick}
      className={cx(
        wrapperClass,
        "border-b border-zinc-200 bg-white px-6",
        isMobile ? "py-7" : "py-9 px-8"
      )}
    >
      {section.subheading && (
        <p className="font-mono text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
          {section.subheading}
        </p>
      )}
      <h3 className="mt-1 text-base font-semibold tracking-tight text-zinc-950">
        {section.heading}
      </h3>
      {section.body && (
        <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-zinc-600">
          {section.body}
        </p>
      )}
      {section.ctaLabel && (
        <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#E65100]">
          {section.ctaLabel}
          <ArrowRight className="h-3 w-3" />
        </span>
      )}
    </div>
  );
}

export function ResponsivePreview({
  page,
  domain,
  companyName,
  viewport,
  onViewportChange,
  selectedSectionId,
  onSelectSection,
}: ResponsivePreviewProps) {
  const visibleSections = page.sections.filter((s) => s.visible);
  const displayUrl = `${domain}${page.path === "/" ? "" : page.path}`;
  const isMobile = viewport === "mobile";

  return (
    <div className="flex h-full flex-col rounded-xl border border-zinc-200/90 bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-900/50">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200/80 bg-white px-3.5 py-2.5 rounded-t-xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-200 dark:bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-200 dark:bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-200 dark:bg-zinc-700" />
          </div>
          <div className="flex min-w-0 items-center gap-1.5 rounded-md border border-zinc-200/80 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <Lock className="h-3 w-3 shrink-0 text-emerald-600" />
            <span className="truncate">{displayUrl}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div
            role="group"
            aria-label="Preview viewport"
            className="inline-flex items-center rounded-lg border border-zinc-200/80 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <button
              type="button"
              onClick={() => onViewportChange("desktop")}
              className={cx(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                viewport === "desktop"
                  ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
              )}
              aria-pressed={viewport === "desktop"}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => onViewportChange("mobile")}
              className={cx(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                viewport === "mobile"
                  ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
              )}
              aria-pressed={viewport === "mobile"}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Mobile</span>
            </button>
          </div>

          <a
            href={`https://${displayUrl}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            title="Open live URL"
            aria-label="Open live URL"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Preview canvas */}
      <div className="flex flex-1 items-start justify-center overflow-y-auto p-4 sm:p-5">
        <div
          className={cx(
            "w-full overflow-hidden border border-zinc-200 bg-white shadow-sm transition-all duration-200",
            isMobile
              ? "max-w-[390px] rounded-[28px] border-[6px] border-zinc-900 shadow-xl"
              : "rounded-xl"
          )}
        >
          {/* Mobile notch */}
          {isMobile && (
            <div className="flex items-center justify-center bg-white pt-2 pb-1">
              <span className="h-1.5 w-16 rounded-full bg-zinc-200" />
            </div>
          )}

          {/* Simulated site navbar */}
          <div className="flex items-center justify-between border-b border-zinc-200/80 bg-white px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded bg-zinc-950 text-white">
                <Sparkles className="h-3 w-3" />
              </span>
              <span className="text-xs font-semibold tracking-tight text-zinc-950">
                {companyName}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-zinc-500">
              {!isMobile && (
                <>
                  <span>Features</span>
                  <span>Pricing</span>
                </>
              )}
              <span className="rounded bg-zinc-950 px-2 py-1 text-[10px] font-medium text-white">
                Start
              </span>
            </div>
          </div>

          {/* Rendered page sections */}
          {visibleSections.length === 0 ? (
            <div className="px-6 py-16 text-center text-xs text-zinc-400">
              All sections are hidden. Toggle visibility or add a section in the editor.
            </div>
          ) : (
            <div>
              {visibleSections.map((section) =>
                renderSectionBlock(
                  section,
                  isMobile,
                  selectedSectionId === section.id,
                  () => onSelectSection(section.id)
                )
              )}
            </div>
          )}

          {/* Simulated footer */}
          <div className="flex items-center justify-between border-t border-zinc-200/80 bg-zinc-50 px-5 py-3 text-[10px] text-zinc-500">
            <span>© {new Date().getFullYear()} {companyName}</span>
            <span className="font-mono">Powered by Bullpen</span>
          </div>
        </div>
      </div>
    </div>
  );
}
