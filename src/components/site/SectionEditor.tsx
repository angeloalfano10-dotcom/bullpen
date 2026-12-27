"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  GripVertical,
  Sparkles,
  Check,
  RotateCcw,
} from "lucide-react";
import { Button, Input, Textarea, Badge, cx } from "@/components/ui";
import { generateId } from "@/lib/utils";
import type { SitePage, SitePageSection } from "@/types/polsia";

const SECTION_TYPE_LABELS: Record<SitePageSection["type"], string> = {
  hero: "Hero",
  features: "Features",
  pricing: "Pricing",
  testimonials: "Testimonials",
  cta: "CTA",
  faq: "FAQ",
  custom: "Custom",
};

const SECTION_TEMPLATES: Record<
  SitePageSection["type"],
  Omit<SitePageSection, "id" | "visible">
> = {
  hero: {
    type: "hero",
    heading: "Just say yes to autonomous growth.",
    subheading: "Built and shipped by your AI company team.",
    body: "Describe what you want to launch. Bullpen builds the page, wires analytics, and deploys it overnight.",
    ctaLabel: "Get started",
    ctaHref: "/new",
  },
  features: {
    type: "features",
    heading: "Everything runs under one roof",
    subheading: "Zero glue code required.",
    body: "Hosted site & custom domains\nIntegrated database & API routes\nNightshift SEO & bug sweeps\nManaged Meta Ads with 20% fee disclosure",
  },
  pricing: {
    type: "pricing",
    heading: "Simple, transparent pricing",
    subheading: "Chat is free. Pay only when agents ship work.",
    body: "Starter — $20/mo (20 task credits)\nGrowth — $50/mo (50 task credits)\nScale — $199/mo (200 task credits)",
    ctaLabel: "View full pricing",
    ctaHref: "/pricing",
  },
  testimonials: {
    type: "testimonials",
    heading: "Trusted by solo founders shipping fast",
    subheading: "Real outcomes while they slept.",
    body: "\"Woke up to a fixed checkout flow and three drafted customer replies.\" — Maya R.\n\"Replaced four tools with a single approval queue.\" — Devon K.",
  },
  cta: {
    type: "cta",
    heading: "Ready to ship tonight?",
    subheading: "Review every change before it goes live.",
    body: "Launch your page in one click. Roll back anytime from deployment history.",
    ctaLabel: "Just say yes",
    ctaHref: "/signup",
  },
  faq: {
    type: "faq",
    heading: "Frequently asked questions",
    subheading: "Straight answers, no fluff.",
    body: "How do Nightshifts work? Every night your enabled loops audit SEO, bugs, and ads automatically.\nAre there hidden fees? No. 3% transaction fee + processing on sales, 20% markup on managed ads.",
  },
  custom: {
    type: "custom",
    heading: "New section",
    subheading: "Add supporting context",
    body: "Write concise, outcome-focused copy here.",
    ctaLabel: "",
    ctaHref: "",
  },
};

export interface SectionEditorProps {
  page: SitePage;
  selectedSectionId: string | null;
  onSelectSection: (sectionId: string) => void;
  onChangeSections: (sections: SitePageSection[]) => void;
  isDirty: boolean;
  isSaving: boolean;
  onSaveDraft: () => void;
  onDiscard: () => void;
}

export function SectionEditor({
  page,
  selectedSectionId,
  onSelectSection,
  onChangeSections,
  isDirty,
  isSaving,
  onSaveDraft,
  onDiscard,
}: SectionEditorProps) {
  const [addMenuOpen, setAddMenuOpen] = React.useState(false);

  const updateSection = (id: string, patch: Partial<SitePageSection>) => {
    onChangeSections(
      page.sections.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= page.sections.length) return;
    const next = [...page.sections];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChangeSections(next);
  };

  const deleteSection = (id: string) => {
    const next = page.sections.filter((s) => s.id !== id);
    onChangeSections(next);
  };

  const addSection = (type: SitePageSection["type"]) => {
    const tpl = SECTION_TEMPLATES[type];
    const newSec: SitePageSection = {
      id: generateId("sec"),
      ...tpl,
      visible: true,
    };
    onChangeSections([...page.sections, newSec]);
    onSelectSection(newSec.id);
    setAddMenuOpen(false);
  };

  return (
    <div className="flex h-full flex-col rounded-xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      {/* Editor header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-xs font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Page Sections
          </h3>
          <Badge variant="neutral" size="sm">
            {page.sections.length}
          </Badge>
          {isDirty ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E65100] dark:text-[#F97316]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
              Unsaved edits
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
              <Check className="h-3 w-3 text-emerald-500" />
              Saved
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isDirty && (
            <Button
              size="xs"
              variant="ghost"
              leftIcon={<RotateCcw className="h-3 w-3" />}
              onClick={onDiscard}
              disabled={isSaving}
            >
              Revert
            </Button>
          )}
          <Button
            size="xs"
            variant={isDirty ? "primary" : "outline"}
            onClick={onSaveDraft}
            loading={isSaving}
            disabled={!isDirty}
          >
            Save Draft
          </Button>
        </div>
      </div>

      {/* Sections list */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {page.sections.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 p-6 text-center dark:border-zinc-800 dark:bg-zinc-900/30">
            <Sparkles className="mx-auto h-5 w-5 text-zinc-400" />
            <p className="mt-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
              This page has no sections yet
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Add a hero, feature grid, pricing block, or CTA below.
            </p>
          </div>
        ) : (
          page.sections.map((section, idx) => {
            const expanded = selectedSectionId === section.id;
            return (
              <div
                key={section.id}
                className={cx(
                  "rounded-xl border transition-colors",
                  expanded
                    ? "border-zinc-900/25 bg-zinc-50/40 ring-1 ring-zinc-900/5 dark:border-zinc-600 dark:bg-zinc-900/40"
                    : "border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700",
                  !section.visible && "opacity-65"
                )}
              >
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectSection(expanded ? "" : section.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                  >
                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-300 dark:text-zinc-600" />
                    <Badge
                      variant={expanded ? "default" : "neutral"}
                      size="sm"
                      className="uppercase tracking-wider text-[10px]"
                    >
                      {SECTION_TYPE_LABELS[section.type]}
                    </Badge>
                    <span className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      {section.heading || "Untitled section"}
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveSection(idx, -1)}
                      disabled={idx === 0}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-30 cursor-pointer dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      title="Move up"
                      aria-label="Move section up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, 1)}
                      disabled={idx === page.sections.length - 1}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-30 cursor-pointer dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      title="Move down"
                      aria-label="Move section down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSection(section.id, { visible: !section.visible })
                      }
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 cursor-pointer dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      title={section.visible ? "Hide section" : "Show section"}
                      aria-label={section.visible ? "Hide section" : "Show section"}
                    >
                      {section.visible ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSection(section.id)}
                      className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                      title="Remove section"
                      aria-label="Remove section"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="space-y-3 border-t border-zinc-200/70 px-3.5 py-3.5 dark:border-zinc-800/80">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Input
                        label="Section type"
                        value={section.type}
                        readOnly
                        className="h-8 bg-zinc-50 font-mono text-xs uppercase text-zinc-600 dark:bg-zinc-900"
                      />
                      <Input
                        label="Subheading"
                        value={section.subheading ?? ""}
                        onChange={(e) =>
                          updateSection(section.id, {
                            subheading: e.target.value,
                          })
                        }
                        placeholder="Short kicker or subtitle"
                        className="h-8 text-xs"
                      />
                    </div>

                    <Input
                      label="Heading"
                      value={section.heading}
                      onChange={(e) =>
                        updateSection(section.id, { heading: e.target.value })
                      }
                      placeholder="Primary headline"
                      className="h-8 text-xs font-medium"
                    />

                    <Textarea
                      label="Body copy (one item per line for grids/lists)"
                      value={section.body}
                      onChange={(e) =>
                        updateSection(section.id, { body: e.target.value })
                      }
                      rows={3}
                      className="text-xs leading-relaxed"
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Input
                        label="CTA label"
                        value={section.ctaLabel ?? ""}
                        onChange={(e) =>
                          updateSection(section.id, { ctaLabel: e.target.value })
                        }
                        placeholder="e.g. Just say yes"
                        className="h-8 text-xs"
                      />
                      <Input
                        label="CTA link"
                        value={section.ctaHref ?? ""}
                        onChange={(e) =>
                          updateSection(section.id, { ctaHref: e.target.value })
                        }
                        placeholder="/new"
                        className="h-8 font-mono text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Add section picker */}
        <div className="relative pt-1">
          <Button
            variant="outline"
            size="sm"
            className="w-full border-dashed"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => setAddMenuOpen((v) => !v)}
          >
            Add section
          </Button>
          {addMenuOpen && (
            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50/80 p-2 sm:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-900">
              {(Object.keys(SECTION_TYPE_LABELS) as SitePageSection["type"][]).map(
                (type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => addSection(type)}
                    className="rounded-lg border border-zinc-200/80 bg-white px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:border-zinc-500"
                  >
                    {SECTION_TYPE_LABELS[type]}
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
