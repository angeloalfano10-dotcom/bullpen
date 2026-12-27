"use client";

import * as React from "react";
import {
  Building2,
  Shield,
  MessageSquare,
  Bell,
  Save,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { AppShell, type ShellCompany } from "@/components/layout";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
  Input,
  Textarea,
  Toggle,
  Tabs,
  Skeleton,
} from "@/components/ui";
import { SUBSCRIPTION_TIERS, TIMEZONE_OPTIONS } from "./constants";
import type {
  AppSettings,
  AutonomyLevel,
  ChannelConnection,
  ChannelType,
  Company,
} from "@/types/polsia";

const DEFAULT_SETTINGS: AppSettings = {
  companyId: "comp_1",
  companyName: "Your Business",
  tagline: "Run by your 6-person AI team",
  supportEmail: "hello@yourbusiness.com",
  timezone: "America/Chicago",
  currency: "USD",
  defaultChannel: "web",
  theme: "light",
  guardrails: {
    level: "balanced",
    maxAutoSpendUsd: 200,
    maxAutoCreditsPerTask: 15,
    requireApprovalForDeploys: true,
    requireApprovalForEmails: true,
    requireApprovalForAds: true,
    requireApprovalForDbWrites: true,
  },
  channels: [
    { channel: "web", enabled: true, handle: "polsia.app", verified: true, syncStatus: "connected" },
    { channel: "sms", enabled: false, handle: "", verified: false, syncStatus: "disconnected" },
    { channel: "whatsapp", enabled: false, handle: "", verified: false, syncStatus: "disconnected" },
    { channel: "email", enabled: true, handle: "hello@yourbusiness.com", verified: true, syncStatus: "connected" },
  ],
  notifications: {
    approvalRequired: true,
    nightshiftSummary: true,
    taskFailures: true,
    weeklyRevenueReport: true,
    lowCreditsThreshold: 20,
    emailDigest: "daily",
  },
  updatedAt: new Date().toISOString(),
};

const AUTONOMY_MODES: Array<{
  id: AutonomyLevel;
  label: string;
  description: string;
}> = [
  {
    id: "supervised",
    label: "Ask First",
    description:
      "Every website edit, customer email, and dollar spent waits for your 1-tap approval.",
  },
  {
    id: "balanced",
    label: "Balanced",
    description:
      "Research and drafts run automatically. Sending emails, website changes, and ad spend ask you first.",
  },
  {
    id: "autonomous",
    label: "Autopilot",
    description:
      "Your team handles day-to-day execution automatically within your daily credit and monthly ad caps.",
  },
];

const CHANNEL_META: Record<ChannelType, { label: string; placeholder: string }> = {
  web: { label: "Web Workspace", placeholder: "yourbusiness.polsia.app" },
  sms: { label: "Text Messages (SMS)", placeholder: "+1 (555) 010-2026" },
  whatsapp: { label: "WhatsApp", placeholder: "+1 (555) 010-2026" },
  telegram: { label: "Telegram", placeholder: "@yourhandle" },
  email: { label: "Email", placeholder: "hello@yourbusiness.com" },
};

export function SettingsView() {
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedNotice, setSavedNotice] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState("guardrails");
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [settings, setSettings] = React.useState<AppSettings>(DEFAULT_SETTINGS);

  const fetchSettings = React.useCallback(async (companyId?: string) => {
    setLoading(true);
    setError(null);
    setSavedNotice(false);
    try {
      const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
      const [setRes, compRes] = await Promise.all([
        fetch(`/api/settings${qs}`, { cache: "no-store" }),
        fetch("/api/companies", { cache: "no-store" }),
      ]);

      if (!setRes.ok) {
        throw new Error(`Could not load settings (${setRes.status})`);
      }

      const setJson = await setRes.json();
      const raw = (setJson?.data ?? setJson?.settings ?? setJson) as Partial<AppSettings>;
      setSettings((prev) => ({
        ...DEFAULT_SETTINGS,
        ...prev,
        ...raw,
        guardrails: {
          ...DEFAULT_SETTINGS.guardrails,
          ...(raw.guardrails ?? {}),
        },
        channels:
          Array.isArray(raw.channels) && raw.channels.length > 0
            ? raw.channels
            : DEFAULT_SETTINGS.channels,
        notifications: {
          ...DEFAULT_SETTINGS.notifications,
          ...(raw.notifications ?? {}),
        },
      }));
      setDirty(false);

      if (compRes.ok) {
        const compJson = await compRes.json();
        const listRaw = compJson?.data ?? compJson?.companies ?? compJson;
        const compList: Company[] = Array.isArray(listRaw)
          ? listRaw
          : Array.isArray(listRaw?.companies)
            ? listRaw.companies
            : [];
        setCompanies(compList);
        if (!companyId && compList.length > 0) {
          setActiveCompanyId(raw.companyId ?? compList[0].id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setDirty(true);
    setSavedNotice(false);
  };

  const updateChannel = (
    channelType: ChannelType,
    patch: Partial<ChannelConnection>
  ) => {
    setSettings((prev) => ({
      ...prev,
      channels: prev.channels.map((ch) =>
        ch.channel === channelType ? { ...ch, ...patch } : ch
      ),
    }));
    setDirty(true);
    setSavedNotice(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          companyId: activeCompanyId || settings.companyId,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error ?? `Save failed (${res.status})`);
      }
      setDirty(false);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const currentCompany =
    companies.find((c) => c.id === activeCompanyId) ?? companies[0];

  const shellCompanies: ShellCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.customDomain ?? c.domain,
    plan:
      SUBSCRIPTION_TIERS.find((t) => t.id === c.subscriptionTier)?.name ??
      c.subscriptionTier,
    credits: c.creditBalance,
  }));

  const handleSelectCompany = (id: string) => {
    setActiveCompanyId(id);
    void fetchSettings(id);
  };

  return (
    <AppShell
      title="Settings"
      subtitle="Choose how much freedom your AI team has, set hard credit & ad spend caps, and update your business profile."
      companies={shellCompanies}
      activeCompanyId={activeCompanyId}
      onSelectCompany={handleSelectCompany}
      credits={currentCompany?.creditBalance}
      pendingApprovals={currentCompany?.pendingApprovalsCount}
      headerActions={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchSettings(activeCompanyId || undefined)}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Reset
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={saving}
            disabled={!dirty && !saving}
            onClick={() => void handleSave()}
            leftIcon={<Save className="h-3.5 w-3.5" />}
          >
            Save Changes
          </Button>
        </div>
      }
    >
      {error && (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}
      {savedNotice && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          Settings saved. Your AI team follows these limits immediately.
        </div>
      )}

      <div className="mb-6">
        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          items={[
            {
              value: "guardrails",
              label: "Autonomy & Caps",
              icon: <Shield className="h-3.5 w-3.5" />,
            },
            {
              value: "profile",
              label: "Business Profile",
              icon: <Building2 className="h-3.5 w-3.5" />,
            },
            {
              value: "channels",
              label: "Messaging",
              icon: <MessageSquare className="h-3.5 w-3.5" />,
            },
            {
              value: "notifications",
              label: "Alerts",
              icon: <Bell className="h-3.5 w-3.5" />,
            },
          ]}
        />
      </div>

      {loading ? (
        <Card className="border-[#E6E4E0] bg-white">
          <CardContent className="space-y-4 p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Autonomy Mode & Spend/Credit Caps */}
          {activeTab === "guardrails" && (
            <div className="space-y-5">
              <Card className="border-[#E6E4E0] bg-white">
                <CardHeader>
                  <CardTitle className="text-sm text-[#0F0F0E]">Autonomy Mode</CardTitle>
                  <CardDescription className="text-xs text-[#6F6C66]">
                    Decide how often your team checks in before taking action.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-3">
                  {AUTONOMY_MODES.map((mode) => {
                    const selected = settings.guardrails.level === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          updateSettings({
                            guardrails: { ...settings.guardrails, level: mode.id },
                          })
                        }
                        className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                          selected
                            ? "border-[#0F0F0E] bg-[#FAFAF9] ring-1 ring-[#0F0F0E]"
                            : "border-[#E6E4E0] bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#0F0F0E]">
                            {mode.label}
                          </span>
                          {selected && <Badge variant="verified">Active</Badge>}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#6F6C66]">
                          {mode.description}
                        </p>
                      </button>
                    );
                  })}
                </CardContent>
              </Card>

              <Card className="border-[#E6E4E0] bg-white">
                <CardHeader>
                  <CardTitle className="text-sm text-[#0F0F0E]">
                    Daily Credit Cap &amp; Monthly Ad Spend Cap
                  </CardTitle>
                  <CardDescription className="text-xs text-[#6F6C66]">
                    Hard safety limits your team can never cross without your explicit approval.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                        Daily Credit Cap
                      </label>
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        value={settings.guardrails.maxAutoCreditsPerTask}
                        onChange={(e) =>
                          updateSettings({
                            guardrails: {
                              ...settings.guardrails,
                              maxAutoCreditsPerTask: Math.max(1, Number(e.target.value) || 1),
                            },
                          })
                        }
                        hint="Maximum credits your team can use in a single day."
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                        Monthly Ad Spend Cap (USD)
                      </label>
                      <Input
                        type="number"
                        min={0}
                        step={25}
                        value={settings.guardrails.maxAutoSpendUsd}
                        onChange={(e) =>
                          updateSettings({
                            guardrails: {
                              ...settings.guardrails,
                              maxAutoSpendUsd: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        hint="Set to $0 to keep paid ads completely off."
                      />
                    </div>
                  </div>

                  <div className="divide-y divide-[#E6E4E0] rounded-xl border border-[#E6E4E0]">
                    {(
                      [
                        {
                          key: "requireApprovalForDeploys" as const,
                          label: "Ask before updating my live website",
                          desc: "Sam queues a quick preview card before publishing changes.",
                        },
                        {
                          key: "requireApprovalForEmails" as const,
                          label: "Ask before sending customer replies",
                          desc: "Clara drafts replies and waits for your Approve & Send tap.",
                        },
                        {
                          key: "requireApprovalForAds" as const,
                          label: "Ask before spending on paid ads",
                          desc: "Maya never turns on a paid ad or increases budget without you.",
                        },
                        {
                          key: "requireApprovalForDbWrites" as const,
                          label: "Ask before changing business records",
                          desc: "Extra safeguard before bulk updates to customer lists or prices.",
                        },
                      ] as const
                    ).map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-4 px-4 py-3.5"
                      >
                        <div>
                          <p className="text-sm font-medium text-[#0F0F0E]">
                            {item.label}
                          </p>
                          <p className="text-xs text-[#6F6C66]">{item.desc}</p>
                        </div>
                        <Toggle
                          checked={settings.guardrails[item.key]}
                          onChange={(checked) =>
                            updateSettings({
                              guardrails: {
                                ...settings.guardrails,
                                [item.key]: checked,
                              },
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Business Profile */}
          {activeTab === "profile" && (
            <Card className="border-[#E6E4E0] bg-white">
              <CardHeader>
                <CardTitle className="text-sm text-[#0F0F0E]">Business Profile</CardTitle>
                <CardDescription className="text-xs text-[#6F6C66]">
                  Shown on your website, payment links, and customer replies.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5 sm:grid-cols-2">
                <Input
                  label="Business Name"
                  value={settings.companyName}
                  onChange={(e) => updateSettings({ companyName: e.target.value })}
                />
                <Input
                  label="Reply-To Email"
                  type="email"
                  value={settings.supportEmail}
                  onChange={(e) => updateSettings({ supportEmail: e.target.value })}
                />
                <div className="sm:col-span-2">
                  <Textarea
                    label="One-line description"
                    rows={2}
                    value={settings.tagline}
                    onChange={(e) => updateSettings({ tagline: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                    Timezone (for daily schedule)
                  </label>
                  <select
                    value={settings.timezone}
                    onChange={(e) => updateSettings({ timezone: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[#E6E4E0] bg-white px-3 text-xs text-[#0F0F0E] focus:border-[#0F0F0E] focus:outline-none"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                    Where to send approval cards
                  </label>
                  <select
                    value={settings.defaultChannel}
                    onChange={(e) =>
                      updateSettings({ defaultChannel: e.target.value as ChannelType })
                    }
                    className="h-9 w-full rounded-lg border border-[#E6E4E0] bg-white px-3 text-xs text-[#0F0F0E] focus:border-[#0F0F0E] focus:outline-none"
                  >
                    {(Object.keys(CHANNEL_META) as ChannelType[]).map((ch) => (
                      <option key={ch} value={ch}>
                        {CHANNEL_META[ch].label}
                      </option>
                    ))}
                  </select>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Messaging Channels */}
          {activeTab === "channels" && (
            <Card className="border-[#E6E4E0] bg-white">
              <CardHeader>
                <CardTitle className="text-sm text-[#0F0F0E]">Connected Channels</CardTitle>
                <CardDescription className="text-xs text-[#6F6C66]">
                  Approve work or message Elena from your phone or inbox.
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-[#E6E4E0] p-0">
                {settings.channels.map((ch) => {
                  const meta = CHANNEL_META[ch.channel];
                  return (
                    <div
                      key={ch.channel}
                      className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#0F0F0E]">
                            {meta.label}
                          </span>
                          <Badge
                            variant={
                              ch.syncStatus === "connected"
                                ? "verified"
                                : ch.syncStatus === "pending"
                                  ? "needs_you"
                                  : "default"
                            }
                          >
                            {ch.syncStatus}
                          </Badge>
                        </div>
                        <div className="mt-2 max-w-sm">
                          <Input
                            value={ch.handle}
                            onChange={(e) =>
                              updateChannel(ch.channel, {
                                handle: e.target.value,
                                syncStatus:
                                  e.target.value.trim().length > 0 && ch.enabled
                                    ? "connected"
                                    : "disconnected",
                              })
                            }
                            placeholder={meta.placeholder}
                          />
                        </div>
                      </div>
                      <Toggle
                        checked={ch.enabled}
                        onChange={(enabled) =>
                          updateChannel(ch.channel, {
                            enabled,
                            syncStatus:
                              enabled && ch.handle.trim().length > 0
                                ? "connected"
                                : enabled
                                  ? "pending"
                                  : "disconnected",
                          })
                        }
                      />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Alerts */}
          {activeTab === "notifications" && (
            <Card className="border-[#E6E4E0] bg-white">
              <CardHeader>
                <CardTitle className="text-sm text-[#0F0F0E]">Alerts &amp; Recaps</CardTitle>
                <CardDescription className="text-xs text-[#6F6C66]">
                  Stay updated without noise.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="divide-y divide-[#E6E4E0] rounded-xl border border-[#E6E4E0]">
                  {(
                    [
                      {
                        key: "approvalRequired" as const,
                        label: "New approval card waiting",
                        desc: "Ping me when an employee needs a quick yes or edit.",
                      },
                      {
                        key: "nightshiftSummary" as const,
                        label: "Morning recap from Elena",
                        desc: "Short 2-line note on what finished overnight.",
                      },
                      {
                        key: "taskFailures" as const,
                        label: "Auto-refund alerts",
                        desc: "Let me know if a task failed and credits were refunded.",
                      },
                      {
                        key: "weeklyRevenueReport" as const,
                        label: "Weekly profit recap from John",
                        desc: "Plain-English summary of sales, expenses, and net profit.",
                      },
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 px-4 py-3.5"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#0F0F0E]">
                          {item.label}
                        </p>
                        <p className="text-xs text-[#6F6C66]">{item.desc}</p>
                      </div>
                      <Toggle
                        checked={settings.notifications[item.key]}
                        onChange={(checked) =>
                          updateSettings({
                            notifications: {
                              ...settings.notifications,
                              [item.key]: checked,
                            },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Input
                    label="Low credits reminder"
                    type="number"
                    min={0}
                    step={5}
                    value={settings.notifications.lowCreditsThreshold}
                    onChange={(e) =>
                      updateSettings({
                        notifications: {
                          ...settings.notifications,
                          lowCreditsThreshold: Math.max(0, Number(e.target.value) || 0),
                        },
                      })
                    }
                  />
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                      Email recap cadence
                    </label>
                    <select
                      value={settings.notifications.emailDigest}
                      onChange={(e) =>
                        updateSettings({
                          notifications: {
                            ...settings.notifications,
                            emailDigest:
                              e.target.value as AppSettings["notifications"]["emailDigest"],
                          },
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[#E6E4E0] bg-white px-3 text-xs text-[#0F0F0E] focus:border-[#0F0F0E] focus:outline-none"
                    >
                      <option value="instant">Instant</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="off">Off</option>
                    </select>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}
