"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sun,
  Users,
  Store,
  Wallet,
  Activity,
  PauseCircle,
  PlayCircle,
  Settings,
  CreditCard,
  ChevronDown,
  Zap,
  Sparkles,
  Plus,
  ShieldCheck,
  ChevronsUpDown,
} from "lucide-react";
import { cx } from "@/components/ui/cx";
import { Logo, LogoMark } from "@/components/brand/Logo";

export interface ShellCompany {
  id: string;
  name: string;
  domain?: string;
  plan?: string;
  credits?: number;
  status?: "provisioning" | "active" | "paused";
}

export interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  companies?: ShellCompany[];
  activeCompanyId?: string;
  onSelectCompany?: (companyId: string) => void;
  credits?: number;
  pendingApprovals?: number;
  paused?: boolean;
  onKillSwitchToggle?: (paused: boolean) => void;
  onQuickAction?: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPaths?: string[];
  badgeKey?: "approvals";
}

const PRIMARY_NAV: NavItem[] = [
  {
    label: "Today",
    href: "/dashboard",
    icon: Sun,
    matchPaths: ["/dashboard", "/dashboard/chat", "/dashboard/nightshifts"],
  },
  {
    label: "Team",
    href: "/dashboard/team",
    icon: Users,
    matchPaths: ["/dashboard/team"],
  },
  {
    label: "Business",
    href: "/dashboard/site",
    icon: Store,
    matchPaths: ["/dashboard/site", "/dashboard/ads", "/dashboard/inbox", "/dashboard/infra"],
  },
  {
    label: "Money",
    href: "/dashboard/analytics",
    icon: Wallet,
    matchPaths: ["/dashboard/analytics"],
  },
  {
    label: "Activity",
    href: "/dashboard/tasks",
    icon: Activity,
    matchPaths: ["/dashboard/tasks"],
    badgeKey: "approvals",
  },
];

const DEFAULT_COMPANIES: ShellCompany[] = [
  { id: "comp_cinder", name: "Cinder & Ink", domain: "cinderink.co", plan: "Growth", credits: 142 },
];

export function AppShell({
  children,
  title,
  subtitle,
  headerActions,
  companies,
  activeCompanyId,
  onSelectCompany,
  credits,
  pendingApprovals = 0,
  paused: controlledPaused,
  onKillSwitchToggle,
  onQuickAction,
}: AppShellProps) {
  const pathname = usePathname() ?? "/dashboard";
  const [switcherOpen, setSwitcherOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [localCompanyId, setLocalCompanyId] = React.useState<string>(
    activeCompanyId ?? companies?.[0]?.id ?? DEFAULT_COMPANIES[0].id
  );
  const [localPaused, setLocalPaused] = React.useState<boolean>(controlledPaused ?? false);
  const [killSwitchLoading, setKillSwitchLoading] = React.useState(false);

  const switcherRef = React.useRef<HTMLDivElement>(null);
  const profileRef = React.useRef<HTMLDivElement>(null);

  const list = companies && companies.length > 0 ? companies : DEFAULT_COMPANIES;
  const currentId = activeCompanyId ?? localCompanyId;
  const currentCompany = list.find((c) => c.id === currentId) ?? list[0];
  const displayCredits = credits ?? currentCompany?.credits ?? 142;
  const isPaused = controlledPaused ?? localPaused;

  React.useEffect(() => {
    if (typeof controlledPaused === "boolean") {
      setLocalPaused(controlledPaused);
    }
  }, [controlledPaused]);

  React.useEffect(() => {
    if (typeof controlledPaused === "boolean") return;
    let active = true;
    fetch(`/api/workspace/killswitch?companyId=${encodeURIComponent(currentId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data && typeof json.data.paused === "boolean") {
          setLocalPaused(json.data.paused);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentId, controlledPaused]);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (id: string) => {
    setLocalCompanyId(id);
    onSelectCompany?.(id);
    setSwitcherOpen(false);
  };

  const handleToggleKillSwitch = async () => {
    if (killSwitchLoading) return;
    setKillSwitchLoading(true);
    const targetPaused = !isPaused;
    try {
      const res = await fetch("/api/workspace/killswitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: currentId, paused: targetPaused }),
      });
      if (res.ok) {
        const json = await res.json();
        const nextPaused = Boolean(json?.data?.paused ?? targetPaused);
        setLocalPaused(nextPaused);
        onKillSwitchToggle?.(nextPaused);
      }
    } finally {
      setKillSwitchLoading(false);
    }
  };

  const isNavActive = (item: NavItem) => {
    if (item.href === "/dashboard") {
      return pathname === "/dashboard";
    }
    if (item.matchPaths) {
      return item.matchPaths.some(
        (p) => p !== "/dashboard" && (pathname === p || pathname.startsWith(`${p}/`))
      );
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  return (
    <div className="flex min-h-screen bg-[#FAFAF9] text-[#0F0F0E]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-[#E6E4E0] bg-white lg:block">
        <div className="sticky top-0 flex h-screen flex-col">
          {/* Brand */}
          <div className="flex h-14 items-center justify-between border-b border-[#E6E4E0] px-4">
            <Link href="/dashboard" className="group flex items-center gap-2.5 text-[#0F0F0E]">
              <Logo />
            </Link>
            <span
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                isPaused
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200/80 bg-emerald-50 text-emerald-700"
              )}
            >
              <span
                className={cx(
                  "h-1.5 w-1.5 rounded-full",
                  isPaused ? "bg-rose-500" : "bg-[#2F6B4F]"
                )}
              />
              {isPaused ? "Paused" : "Live"}
            </span>
          </div>

          {/* 5 Calm Primary Views */}
          <nav className="flex-1 px-3 py-4" aria-label="Main navigation">
            <ul className="space-y-1">
              {PRIMARY_NAV.map((item) => {
                const active = isNavActive(item);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "nav-link flex items-center justify-between gap-2 px-3 py-2 text-sm",
                        active
                          ? "bg-[#F0EEEA] font-medium text-[#0F0F0E]"
                          : "text-[#6F6C66] hover:bg-[#F7F6F4] hover:text-[#0F0F0E]"
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={cx(
                            "h-4 w-4 shrink-0 transition-colors",
                            active ? "text-[#0F0F0E]" : "text-[#94A3B8]"
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badgeKey === "approvals" && pendingApprovals > 0 && (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-50 px-1.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/90 tabular-nums">
                          {pendingApprovals}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-6 rounded-xl border border-[#E6E4E0] bg-transparent p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0F0F0E]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#2F6B4F]" />
                100% Auto-Refund
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                Failed or cancelled tasks return credits automatically.
              </p>
            </div>
          </nav>

          {/* Bottom-Left Profile Menu (Settings & Billing) */}
          <div ref={profileRef} className="relative border-t border-[#E6E4E0] p-3">
            {profileOpen && (
              <div className="absolute right-3 bottom-16 left-3 z-20 overflow-hidden rounded-xl border border-[#E6E4E0] bg-white p-1 shadow-lg">
                <Link
                  href="/dashboard/settings"
                  onClick={() => setProfileOpen(false)}
                  className={cx(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                    pathname.startsWith("/dashboard/settings")
                      ? "bg-[#FAFAF9] text-[#0F0F0E]"
                      : "text-[#6F6C66] hover:bg-[#FAFAF9] hover:text-[#0F0F0E]"
                  )}
                >
                  <Settings className="h-3.5 w-3.5" />
                  Settings
                </Link>
                <Link
                  href="/dashboard/billing"
                  onClick={() => setProfileOpen(false)}
                  className={cx(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                    pathname.startsWith("/dashboard/billing")
                      ? "bg-[#FAFAF9] text-[#0F0F0E]"
                      : "text-[#6F6C66] hover:bg-[#FAFAF9] hover:text-[#0F0F0E]"
                  )}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Billing & Credits
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#FAFAF9] cursor-pointer"
              aria-expanded={profileOpen}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-[#0F0F0E] ring-1 ring-[#E6E4E0]">
                  AR
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#0F0F0E]">Alex Rivera</p>
                  <p className="truncate text-[11px] text-[#6F6C66]">Settings & Billing</p>
                </div>
              </div>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[#6F6C66]" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E6E4E0] bg-white/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Mobile brand mark */}
            <Link
              href="/dashboard"
              className="shrink-0 lg:hidden"
              aria-label="Home"
            >
              <LogoMark />
            </Link>

            {/* Business Switcher */}
            <div ref={switcherRef} className="relative">
              <button
                type="button"
                onClick={() => setSwitcherOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-[#E6E4E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F0F0E] transition-colors hover:bg-[#FAFAF9] cursor-pointer"
                aria-expanded={switcherOpen}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-[10px] font-semibold text-[#0F0F0E]">
                  {(currentCompany?.name ?? "P").slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-[140px] truncate">
                  {currentCompany?.name ?? "My Business"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#6F6C66]" />
              </button>

              {switcherOpen && (
                <div className="absolute left-0 mt-1.5 w-60 overflow-hidden rounded-xl border border-[#E6E4E0] bg-white p-1 shadow-xl">
                  <div className="px-2.5 py-1.5 text-[10px] font-semibold tracking-wider text-[#6F6C66] uppercase">
                    Your Businesses
                  </div>
                  {list.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelect(c.id)}
                      className={cx(
                        "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                        c.id === currentId
                          ? "bg-[#FAFAF9] font-medium text-[#0F0F0E]"
                          : "text-[#6F6C66] hover:bg-[#FAFAF9] hover:text-[#0F0F0E]"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate">{c.name}</p>
                        {c.domain && (
                          <p className="truncate text-[10px] text-slate-400">{c.domain}</p>
                        )}
                      </div>
                      {c.plan && (
                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-[#6F6C66]">
                          {c.plan}
                        </span>
                      )}
                    </button>
                  ))}
                  <div className="my-1 border-t border-[#E6E4E0]" />
                  <Link
                    href="/new"
                    onClick={() => setSwitcherOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#0F0F0E] hover:bg-[#FAFAF9]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Validate & start new business
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Credit balance pill */}
            <Link
              href="/dashboard/billing"
              className="hidden items-center gap-1.5 rounded-full border border-[#E6E4E0] bg-[#FAFAF9] px-3 py-1 text-xs font-medium text-[#6F6C66] transition-colors hover:border-slate-300 hover:text-[#0F0F0E] sm:inline-flex"
            >
              <Zap className="h-3.5 w-3.5 text-slate-500" />
              <span className="tabular-nums font-semibold text-[#0F0F0E]">
                {displayCredits.toLocaleString()}
              </span>
              <span>credits</span>
            </Link>

            {/* Global "Pause All" Kill Switch */}
            <button
              type="button"
              onClick={handleToggleKillSwitch}
              disabled={killSwitchLoading}
              className={cx(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50",
                isPaused
                  ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : "border-[#E6E4E0] bg-white text-[#0F0F0E] hover:bg-[#FAFAF9] hover:border-slate-300"
              )}
              aria-pressed={isPaused}
            >
              {isPaused ? (
                <>
                  <PlayCircle className="h-3.5 w-3.5 text-[#F43F5E]" />
                  <span>Resume All</span>
                </>
              ) : (
                <>
                  <PauseCircle className="h-3.5 w-3.5 text-[#6F6C66]" />
                  <span>Pause All</span>
                </>
              )}
            </button>

            {/* Mobile settings shortcut */}
            <Link
              href="/dashboard/settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6E4E0] bg-white text-[#6F6C66] hover:text-[#0F0F0E] lg:hidden"
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </Link>

            {onQuickAction && (
              <button
                type="button"
                onClick={onQuickAction}
                className="hidden h-8 items-center gap-1.5 rounded-lg bg-[#0F0F0E] px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 sm:inline-flex cursor-pointer"
              >
                <span>Ask Elena</span>
              </button>
            )}
          </div>
        </header>

        {/* Paused Kill-Switch Notice */}
        {isPaused && (
          <div className="border-b border-rose-200 bg-rose-50/90 px-4 py-2 text-xs text-rose-800 sm:px-6">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              <p className="font-medium">
                All AI employees are paused. No actions or credits will run until you tap Resume All.
              </p>
              <button
                type="button"
                onClick={handleToggleKillSwitch}
                className="shrink-0 font-semibold text-rose-700 underline underline-offset-2 hover:text-rose-900 cursor-pointer"
              >
                Resume All
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {(title || subtitle || headerActions) && (
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                {title && (
                  <h1 className="text-xl font-semibold tracking-tight text-[#0F0F0E] sm:text-2xl">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="mt-1 text-sm text-[#6F6C66]">{subtitle}</p>
                )}
              </div>
              {headerActions && (
                <div className="flex shrink-0 items-center gap-2">
                  {headerActions}
                </div>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (5 Calm Views) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E6E4E0] bg-white/95 backdrop-blur-md lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {PRIMARY_NAV.map((item) => {
            const active = isNavActive(item);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cx(
                    "relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                    active ? "text-[#0F0F0E]" : "text-[#6F6C66]"
                  )}
                >
                  <Icon className={cx("h-4 w-4", active ? "text-[#0F0F0E]" : "text-[#6F6C66]")} />
                  <span>{item.label}</span>
                  {item.badgeKey === "approvals" && pendingApprovals > 0 && (
                    <span className="absolute top-1.5 right-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#8A6217] px-1 text-[9px] font-bold text-white tabular-nums">
                      {pendingApprovals}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
