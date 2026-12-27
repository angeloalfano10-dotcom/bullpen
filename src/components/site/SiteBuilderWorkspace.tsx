"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Download,
  Globe,
  Link2,
  Mail,
  Megaphone,
  Rocket,
  Send,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from "lucide-react";
import { AppShell, type ShellCompany } from "@/components/layout";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  Skeleton,
  Tabs,
  useToast,
} from "@/components/ui";
import type { Company, SitePage } from "@/types/polsia";
import { CustomDomainModal } from "./CustomDomainModal";
import { ResponsivePreview } from "./ResponsivePreview";
import { SectionEditor } from "./SectionEditor";
import { OfferPayTab } from "./OfferPayTab";
import { LeadsInboxTab } from "./LeadsInboxTab";
import { GrowthAdsTab } from "./GrowthAdsTab";

type BusinessTab = "site" | "offer" | "leads" | "growth";

const SAM_SUGGESTIONS = [
  "Make the main headline punchier",
  "Highlight our 48-hour turnaround",
  "Add a clear 100% satisfaction promise",
];

function extractArray<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object" && "data" in payload) {
    const inner = (payload as { data: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

function extractItem<T>(payload: unknown): T | null {
  if (!payload || typeof payload !== "object") return null;
  if ("data" in payload) {
    const inner = (payload as { data: unknown }).data;
    if (inner && typeof inner === "object" && !Array.isArray(inner)) {
      return inner as T;
    }
  }
  return payload as T;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildStandaloneHtml(page: SitePage, companyName: string): string {
  const sectionsHtml = page.sections
    .filter((s) => s.visible)
    .map(
      (s) => `
    <section style="max-width:860px;margin:0 auto;padding:48px 24px;border-bottom:1px solid #EAEAEA;">
      ${s.subheading ? `<p style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#64748B;margin:0 0 8px;">${escapeHtml(s.subheading)}</p>` : ""}
      <h2 style="font-size:28px;color:#0F172A;margin:0 0 12px;">${escapeHtml(s.heading)}</h2>
      <p style="font-size:15px;line-height:1.65;color:#475569;white-space:pre-line;margin:0;">${escapeHtml(s.body)}</p>
      ${s.ctaLabel ? `<p style="margin-top:20px;"><a href="${escapeHtml(s.ctaHref || "#")}" style="display:inline-block;background:#0F172A;color:#FFFFFF;padding:10px 18px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">${escapeHtml(s.ctaLabel)}</a></p>` : ""}
    </section>`
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(page.seoTitle || page.title)} — ${escapeHtml(companyName)}</title>
  <meta name="description" content="${escapeHtml(page.seoDescription || "")}" />
</head>
<body style="margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;background:#FAFAFA;color:#0F172A;">
  <header style="background:#FFFFFF;border-bottom:1px solid #EAEAEA;padding:16px 24px;">
    <div style="max-width:860px;margin:0 auto;font-weight:700;font-size:16px;">${escapeHtml(companyName)}</div>
  </header>
  <main style="background:#FFFFFF;">
    ${sectionsHtml}
  </main>
  <footer style="padding:24px;text-align:center;font-size:12px;color:#64748B;">
    &copy; ${new Date().getFullYear()} ${escapeHtml(companyName)}
  </footer>
</body>
</html>`;
}

export function SiteBuilderWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const tabParam = searchParams.get("tab");
  const initialTab: BusinessTab =
    tabParam === "offer" || tabParam === "leads" || tabParam === "growth"
      ? tabParam
      : "site";

  const [activeTab, setActiveTab] = React.useState<BusinessTab>(initialTab);
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [pages, setPages] = React.useState<SitePage[]>([]);
  const [activePageId, setActivePageId] = React.useState<string | null>(null);
  const [draftPage, setDraftPage] = React.useState<SitePage | null>(null);
  const [selectedSectionId, setSelectedSectionId] = React.useState<string | null>(null);

  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [viewport, setViewport] = React.useState<"desktop" | "mobile">("desktop");
  const [showSectionEditor, setShowSectionEditor] = React.useState(false);
  const [domainModalOpen, setDomainModalOpen] = React.useState(false);

  // Ask Sam to Edit state
  const [samPrompt, setSamPrompt] = React.useState("");
  const [askingSam, setAskingSam] = React.useState(false);

  React.useEffect(() => {
    if (
      tabParam === "site" ||
      tabParam === "offer" ||
      tabParam === "leads" ||
      tabParam === "growth"
    ) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleTabChange = (next: string) => {
    const tab = next as BusinessTab;
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`/dashboard/site?${params.toString()}`, { scroll: false });
  };

  const activeCompany = React.useMemo(
    () => companies.find((c) => c.id === activeCompanyId) ?? companies[0],
    [companies, activeCompanyId]
  );

  const shellCompanies = React.useMemo<ShellCompany[]>(
    () =>
      companies.map((c) => ({
        id: c.id,
        name: c.name,
        domain: c.customDomain ?? c.domain,
        plan: c.subscriptionTier,
        credits: c.creditBalance,
      })),
    [companies]
  );

  const savedPage = React.useMemo(
    () => pages.find((p) => p.id === activePageId) ?? null,
    [pages, activePageId]
  );

  const isDirty = React.useMemo(() => {
    if (!savedPage || !draftPage) return false;
    return JSON.stringify(savedPage.sections) !== JSON.stringify(draftPage.sections);
  }, [savedPage, draftPage]);

  const loadPages = React.useCallback(async (companyId?: string) => {
    const query = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
    const res = await fetch(`/api/pages${query}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Could not load website pages (${res.status})`);
    const json = await res.json();
    const list = extractArray<SitePage>(json);
    setPages(list);
    setActivePageId((prev) => {
      if (prev && list.some((p) => p.id === prev)) return prev;
      return list[0]?.id ?? null;
    });
  }, []);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const compRes = await fetch("/api/companies", { cache: "no-store" });
        let initialCompanyId = "";
        if (compRes.ok) {
          const compJson = await compRes.json();
          const compList = extractArray<Company>(compJson);
          if (mounted) {
            setCompanies(compList);
            initialCompanyId = compList[0]?.id ?? "";
            setActiveCompanyId(initialCompanyId);
          }
        }
        if (mounted) {
          await loadPages(initialCompanyId || undefined);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Could not load your business.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadPages]);

  React.useEffect(() => {
    if (!savedPage) {
      setDraftPage(null);
      setSelectedSectionId(null);
      return;
    }
    setDraftPage({
      ...savedPage,
      sections: savedPage.sections.map((s) => ({ ...s })),
    });
    setSelectedSectionId((prev) =>
      prev && savedPage.sections.some((s) => s.id === prev)
        ? prev
        : savedPage.sections[0]?.id ?? null
    );
  }, [savedPage?.id]);

  const handleSelectCompany = async (companyId: string) => {
    setActiveCompanyId(companyId);
    setActivePageId(null);
    setLoading(true);
    try {
      await loadPages(companyId);
    } finally {
      setLoading(false);
    }
  };

  const patchPageApi = async (
    id: string,
    payload: Partial<SitePage> & {
      action?: "publish" | "connect_domain" | "update";
      deployNote?: string;
    }
  ): Promise<SitePage> => {
    const res = await fetch("/api/pages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...payload }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw new Error(errBody?.error ?? `Update failed (${res.status})`);
    }
    const json = await res.json();
    const updated = extractItem<SitePage>(json);
    if (!updated || !updated.id) throw new Error("Invalid response");
    return updated;
  };

  const replacePageInState = (updated: SitePage) => {
    setPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (updated.id === activePageId) {
      setDraftPage({
        ...updated,
        sections: updated.sections.map((s) => ({ ...s })),
      });
    }
  };

  const handleSaveDraft = async () => {
    if (!draftPage) return;
    setSaving(true);
    try {
      const updated = await patchPageApi(draftPage.id, {
        title: draftPage.title,
        sections: draftPage.sections,
      });
      replacePageInState(updated);
      toast({ variant: "success", title: "Changes saved" });
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not save",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!draftPage || publishing) return;
    setPublishing(true);
    try {
      const updated = await patchPageApi(draftPage.id, {
        action: "publish",
        deployNote: "Published live from Business → Site",
        sections: draftPage.sections,
      });
      replacePageInState({ ...updated, status: "live" });
      toast({
        variant: "success",
        title: "Website updated live",
        description: `Visitors now see your latest changes at ${effectiveDomain}.`,
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Publish failed",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleSaveCustomDomain = async (domain: string | undefined) => {
    if (!draftPage) return;
    const updated = await patchPageApi(draftPage.id, {
      action: "connect_domain",
      customDomain: domain ?? "",
    });
    replacePageInState({ ...updated, customDomain: domain });
    toast({
      variant: "success",
      title: domain ? "Custom link connected" : "Custom link removed",
      description: domain
        ? `Your website is now connected to ${domain}.`
        : `Using ${defaultSubdomain}.`,
    });
  };

  const handleAskSam = async (promptOverride?: string) => {
    const prompt = (promptOverride ?? samPrompt).trim();
    if (!prompt || !draftPage || askingSam) return;
    setAskingSam(true);
    try {
      const first = draftPage.sections[0];
      if (!first) throw new Error("This page has no sections to edit yet.");
      const res = await fetch("/api/pages/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: prompt,
          business: activeCompany?.name,
          section: {
            heading: first.heading,
            subheading: first.subheading,
            body: first.body,
            ctaLabel: first.ctaLabel,
          },
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Sam could not rewrite that.");
      const updatedSections = draftPage.sections.map((sec, idx) =>
        idx === 0 ? { ...sec, ...json.data } : sec
      );
      const updated = await patchPageApi(draftPage.id, {
        sections: updatedSections,
      });
      replacePageInState(updated);
      setSamPrompt("");
      toast({
        variant: "success",
        title: "Sam updated your website",
        description: "Preview refreshed. Click Publish when you're ready to push it live.",
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Sam couldn't apply that edit",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setAskingSam(false);
    }
  };

  const handleFullExport = () => {
    if (!draftPage) return;
    const html = buildStandaloneHtml(draftPage, activeCompany?.name ?? "Your Business");
    const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeCompany?.slug || "website"}-full-export.html`;
    link.click();
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: "Full website exported",
      description: "Downloaded standalone HTML — you own 100% of your website files.",
    });
  };

  const effectiveDomain =
    draftPage?.customDomain ||
    activeCompany?.customDomain ||
    activeCompany?.domain ||
    "demo.polsia.app";

  const defaultSubdomain = activeCompany?.domain || "demo.polsia.app";

  return (
    <AppShell
      title="Business"
      subtitle="Your live website, fixed-price offers, customer leads, and free growth — all in one calm workspace."
      companies={shellCompanies}
      activeCompanyId={activeCompanyId}
      onSelectCompany={handleSelectCompany}
      credits={activeCompany?.creditBalance}
      pendingApprovals={activeCompany?.pendingApprovalsCount}
      headerActions={
        activeTab === "site" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={handleFullExport}
              disabled={!draftPage}
            >
              Full Export
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Link2 className="h-3.5 w-3.5" />}
              onClick={() => setDomainModalOpen(true)}
              disabled={!draftPage}
            >
              {draftPage?.customDomain ? draftPage.customDomain : "Custom Link"}
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Rocket className="h-3.5 w-3.5" />}
              loading={publishing}
              disabled={!draftPage}
              onClick={() => void handlePublish()}
            >
              {publishing ? "Publishing…" : "Publish Live"}
            </Button>
          </div>
        ) : undefined
      }
    >
      {/* 4 Clean Top Tabs inside Business */}
      <div className="mb-6">
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          items={[
            {
              value: "site",
              label: "Site",
              icon: <Globe className="h-3.5 w-3.5" />,
            },
            {
              value: "offer",
              label: "Offer & Pay",
              icon: <Tag className="h-3.5 w-3.5" />,
            },
            {
              value: "leads",
              label: "Leads & Inbox",
              icon: <Mail className="h-3.5 w-3.5" />,
            },
            {
              value: "growth",
              label: "Growth & Ads",
              icon: <Megaphone className="h-3.5 w-3.5" />,
            },
          ]}
        />
      </div>

      {/* TAB 1: SITE */}
      {activeTab === "site" && (
        <div className="space-y-5">
          {/* Ask Sam to Edit prompt box */}
          <Card className="border-[#E6E4E0] bg-white">
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
                  <h2 className="text-sm font-semibold text-[#0F0F0E]">
                    Ask Sam to Edit your Website
                  </h2>
                  <Badge variant="default">Sam · Builder</Badge>
                </div>
                <div className="flex items-center gap-2">
                  {pages.length > 1 && (
                    <select
                      value={activePageId ?? ""}
                      onChange={(e) => setActivePageId(e.target.value)}
                      aria-label="Select website page"
                      className="h-8 rounded-lg border border-[#E6E4E0] bg-[#FAFAF9] px-2.5 text-xs font-medium text-[#0F0F0E] focus:border-[#0F0F0E] focus:outline-none"
                    >
                      {pages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({p.path})
                        </option>
                      ))}
                    </select>
                  )}
                  <Button
                    variant="outline"
                    size="xs"
                    leftIcon={<SlidersHorizontal className="h-3 w-3" />}
                    onClick={() => setShowSectionEditor((v) => !v)}
                  >
                    {showSectionEditor ? "Hide Text Editor" : "Edit Sections"}
                  </Button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskSam();
                }}
                className="mt-3 flex flex-col gap-2 sm:flex-row"
              >
                <div className="flex-1">
                  <Input
                    value={samPrompt}
                    onChange={(e) => setSamPrompt(e.target.value)}
                    placeholder="Tell Sam what to change in plain English — e.g. 'Add a 48-hour guarantee above the button'"
                    leftIcon={<Sparkles className="h-4 w-4 text-violet-500" />}
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={askingSam}
                  disabled={!samPrompt.trim() || !draftPage}
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                >
                  Ask Sam
                </Button>
              </form>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {SAM_SUGGESTIONS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void handleAskSam(chip)}
                    className="rounded-full border border-[#E6E4E0] bg-[#FAFAF9] px-2.5 py-1 text-[11px] font-medium text-[#475569] transition-colors hover:border-slate-300 hover:text-[#0F0F0E] cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Live Responsive Preview (+ optional inline section editor) */}
          {loading ? (
            <Skeleton className="h-[540px] w-full" rounded="lg" />
          ) : error ? (
            <EmptyState
              icon={<Globe className="h-5 w-5 text-rose-500" />}
              title="Could not load your website"
              description={error}
              action={
                <Button size="sm" onClick={() => void loadPages(activeCompanyId)}>
                  Retry
                </Button>
              }
            />
          ) : !draftPage ? (
            <EmptyState
              icon={<Globe className="h-5 w-5" />}
              title="Your website is being prepared"
              description="Sam will place your live pages here as soon as setup completes."
            />
          ) : (
            <div
              className={
                showSectionEditor
                  ? "grid min-h-[580px] grid-cols-1 gap-4 xl:grid-cols-12"
                  : "min-h-[580px]"
              }
            >
              {showSectionEditor && (
                <div className="min-w-0 xl:col-span-5">
                  <SectionEditor
                    page={draftPage}
                    selectedSectionId={selectedSectionId}
                    onSelectSection={(id) => setSelectedSectionId(id || null)}
                    onChangeSections={(sections) =>
                      setDraftPage((prev) => (prev ? { ...prev, sections } : prev))
                    }
                    isDirty={isDirty}
                    isSaving={saving}
                    onSaveDraft={handleSaveDraft}
                    onDiscard={() => {
                      if (!savedPage) return;
                      setDraftPage({
                        ...savedPage,
                        sections: savedPage.sections.map((s) => ({ ...s })),
                      });
                    }}
                  />
                </div>
              )}

              <div className={showSectionEditor ? "min-w-0 xl:col-span-7" : "min-w-0"}>
                <ResponsivePreview
                  page={draftPage}
                  domain={effectiveDomain}
                  companyName={activeCompany?.name ?? "Your Business"}
                  viewport={viewport}
                  onViewportChange={setViewport}
                  selectedSectionId={selectedSectionId}
                  onSelectSection={(id) => setSelectedSectionId(id)}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OFFER & PAY */}
      {activeTab === "offer" && <OfferPayTab company={activeCompany} />}

      {/* TAB 3: LEADS & INBOX */}
      {activeTab === "leads" && <LeadsInboxTab companyId={activeCompany?.id} />}

      {/* TAB 4: GROWTH & ADS */}
      {activeTab === "growth" && <GrowthAdsTab company={activeCompany} />}

      {/* Custom Link Wizard Modal */}
      <CustomDomainModal
        open={domainModalOpen}
        onClose={() => setDomainModalOpen(false)}
        currentDomain={draftPage?.customDomain}
        defaultSubdomain={defaultSubdomain}
        onSaveDomain={handleSaveCustomDomain}
      />
    </AppShell>
  );
}
