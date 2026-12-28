"use client";

// Loads the saved state, keeps it fresh while work is running, and draws the frame around each screen.
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  CircleUser,
  Command,
  Compass,
  FileText,
  Files,
  Globe,
  Image as ImageIcon,
  Menu,
  MessagesSquare,
  Plus,
  Search,
  Send,
  Sun,
  Users,
  X,
} from "lucide-react";
import type { View as State } from "@/lib/view";
import { Backdrop } from "./backdrop";
import { enter, spring } from "./fx";
import { ThemeToggle } from "./theme";
import { Loader } from "./lottie";
import { Setup } from "./setup";
import { money, totals } from "@/lib/money";
import { progress } from "@/lib/progress";
import { TEAM } from "@/lib/team";
import { todos } from "@/lib/today";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function request<T>(url: string, body?: unknown): Promise<T> {
  const init: RequestInit =
    body === undefined
      ? { cache: "no-store" }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };

  let res = await fetch(url, init);
  if (res.status === 401) {
    // Renew Netlify Identity session once before redirecting to /login.
    const refreshed = await import("@netlify/identity")
      .then(({ getUser }) => getUser())
      .catch(() => null);
    if (refreshed) res = await fetch(url, init);
    if (res.status === 401) window.location.assign("/login");
  }

  const json = await res.json().catch(() => null);
  const status = typeof json?.status === "number" ? json.status : res.status;
  if (!res.ok || !json || json.error) {
    throw new ApiError(json?.error || "Something went wrong. Please try again.", status);
  }
  return json as T;
}

interface App {
  state: State;
  setState: (state: State) => void;
  reload: () => Promise<void>;
  /** Do something to the saved state. Returns false (and shows why) if it failed. */
  act: (action: Record<string, unknown>) => Promise<boolean>;
  /** Show the first-run questions again, to get a new plan. */
  redo: (on: boolean) => void;
}

const Context = React.createContext<App | null>(null);
export const useApp = () => React.useContext(Context)!;

/** The working day, each with what is waiting there. */
const NAV = [
  { href: "/app", label: "Today", icon: Sun, badge: (s: State) => todos(s).filter((t) => t.id.startsWith("new-") || t.id.startsWith("follow-")).length || "" },
  { href: "/app/customers", label: "Customers", icon: Users, badge: (s: State) => s.customers.filter((c) => c.stage !== "won" && c.stage !== "lost").length || "" },
  { href: "/app/quotes", label: "Quotes", icon: FileText, badge: (s: State) => { const { waiting } = totals(s); return waiting ? money(waiting, s.currency) : ""; } },
  { href: "/app/plan", label: "Plan", icon: Compass, badge: (s: State) => `${progress(s).done}/${s.fixes.length}` },
  { href: "/app/website", label: "Page", icon: Globe, badge: (s: State) => (s.page?.published ? "Live" : "Off") },
];
const MORE = [
  { href: "/app/outbox", label: "Outbox & Autopilot", icon: Send },
  { href: "/app/flyer", label: "Share graphic", icon: ImageIcon },
  { href: "/app/team", label: "Ask the team", icon: MessagesSquare },
  { href: "/app/work", label: "Files", icon: Files },
  { href: "/app/account", label: "Account", icon: CircleUser },
];

const POLL_BACKOFF = [3000, 5000, 8000] as const;

export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <Backdrop />
      <Frame>{children}</Frame>
    </MotionConfig>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [state, setState] = React.useState<State | null>(null);
  const [error, setError] = React.useState("");
  const [upgradePrompt, setUpgradePrompt] = React.useState(false);
  const [again, redo] = React.useState(false);
  const [wsOpen, setWsOpen] = React.useState(false);
  const [mobileWsOpen, setMobileWsOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [wsBusy, setWsBusy] = React.useState(false);

  const reload = React.useCallback(async () => {
    try {
      setState(await request<State>("/api/state"));
    } catch (err) {
      setError((err as Error).message);
      setUpgradePrompt(err instanceof ApiError && err.status === 402);
    }
  }, []);

  React.useEffect(() => {
    void import("@netlify/identity")
      .then(({ getUser }) => getUser())
      .catch(() => null)
      .then(reload);
  }, [reload]);

  // Close mobile drawers on route change.
  React.useEffect(() => {
    setMoreOpen(false);
    setMobileWsOpen(false);
    setPaletteOpen(false);
  }, [path]);

  // Cmd/Ctrl+K global quick-jump palette shortcut.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Single visibility-aware poller with gentle backoff (3s -> 5s -> 8s) while any task or Nightshift is running.
  const activeWork = Boolean(
    state?.tasks.some((t) => t.status === "running" || t.status === "queued") || state?.autopilot?.runningAt
  );
  React.useEffect(() => {
    if (!activeWork) return;
    let cancelled = false;
    let step = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const schedule = () => {
      if (cancelled || document.visibilityState !== "visible") return;
      const delay = POLL_BACKOFF[Math.min(step, POLL_BACKOFF.length - 1)];
      timer = setTimeout(async () => {
        if (cancelled || document.visibilityState !== "visible") return;
        await reload();
        step = Math.min(step + 1, POLL_BACKOFF.length - 1);
        schedule();
      }, delay);
    };

    const onVisibility = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (document.visibilityState === "visible" && !cancelled) {
        step = 0;
        void reload().then(schedule);
      }
    };

    schedule();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [activeWork, reload]);

  const act = React.useCallback(async (action: Record<string, unknown>) => {
    setError("");
    setUpgradePrompt(false);
    try {
      const next = await request<State>("/api/action", action);
      if (next && Array.isArray(next.fixes)) setState(next);
      else await reload();
      return true;
    } catch (err) {
      setError((err as Error).message);
      setUpgradePrompt(err instanceof ApiError && err.status === 402);
      return false;
    }
  }, [reload]);

  if (!state) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        {error ? (
          <div className="text-center">
            <p className="bad">{error}</p>
            <button className="btn mt-4" onClick={() => location.reload()}>Try again</button>
          </div>
        ) : (
          <Loader size={72} />
        )}
      </div>
    );
  }

  const value = { state, setState, reload, act, redo };
  if ((!state.fixes.length || again) && path !== "/app/account") {
    return <Context.Provider value={value}><Setup /></Context.Provider>;
  }

  const at = (href: string) => (href === "/app" ? path === href : path.startsWith(href));
  const quota = state.quota ?? { used: state.account.used, limit: state.account.limit, pro: state.account.pro };
  const remaining = Math.max(0, quota.limit - quota.used);
  const lowQuota = quota.used >= quota.limit - 3;
  const autopilotOn = Boolean(state.autopilot?.enabled);
  const pastDue = state.billingStatus === "past_due";
  const workspaces = state.workspaces ?? [];

  const switchWs = async (id: string) => {
    setWsBusy(true);
    setWsOpen(false);
    setMobileWsOpen(false);
    await act({ type: "switchWorkspace", id });
    setWsBusy(false);
  };

  const createWs = async () => {
    setWsBusy(true);
    setWsOpen(false);
    setMobileWsOpen(false);
    await act({ type: "newWorkspace" });
    setWsBusy(false);
  };

  const workspaceMenu = (
    <div className="mt-1 space-y-0.5 rounded border border-line bg-night/95 p-1.5 shadow-lg">
      {workspaces.map((ws) => (
        <button
          key={ws.id}
          type="button"
          disabled={wsBusy || ws.active}
          onClick={() => void switchWs(ws.id)}
          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-2 text-left text-xs transition-colors ${ws.active ? "bg-surface text-ink" : "text-muted hover:bg-surface/60 hover:text-ink"}`}
        >
          <span className="truncate">{ws.name || "Untitled business"}</span>
          {ws.active ? <Check className="h-3.5 w-3.5 shrink-0 text-accent" /> : <span className="shrink-0 text-[10px] text-muted">{ws.mode}</span>}
        </button>
      ))}
      <button
        type="button"
        disabled={wsBusy}
        onClick={() => void createWs()}
        className="flex w-full cursor-pointer items-center gap-1.5 rounded border-t border-line px-2.5 pt-2 pb-1.5 text-left text-xs text-accent hover:text-ink"
      >
        <Plus className="h-3.5 w-3.5" /> Start another business
      </button>
    </div>
  );

  return (
    <Context.Provider value={value}>
      <div className="min-h-dvh md:flex">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface p-4 backdrop-blur-2xl md:sticky md:top-0 md:flex md:h-dvh">
          <div className="flex items-center justify-between px-3">
            <p className="font-display text-3xl">Bullpen</p>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Quick jump (Cmd+K)"
              title="Quick jump (Ctrl/Cmd + K)"
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-line px-2 py-1 text-[11px] text-muted transition-colors hover:border-strong hover:text-ink"
            >
              <Command className="h-3 w-3" />K
            </button>
          </div>
          <div className="relative mt-1">
            <button
              type="button"
              disabled={wsBusy}
              aria-expanded={wsOpen}
              onClick={() => setWsOpen((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-3 py-1.5 text-left text-sm text-muted transition-colors hover:bg-night/40 hover:text-ink"
            >
              <span className="truncate">{state.business?.name || "Workspace"}</span>
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${wsOpen ? "rotate-180" : ""}`} />
            </button>
            {wsOpen && workspaceMenu}
          </div>

          <nav className="mt-7 space-y-1">
            {NAV.map(({ href, label, icon: Icon, badge }, i) => (
              <motion.div key={href} {...enter(i)}>
                <Link href={href} aria-current={at(href) ? "page" : undefined} className={`group relative flex items-center gap-3 rounded px-3 py-2.5 transition-colors ${at(href) ? "text-ink" : "text-label hover:text-ink"}`}>
                  {at(href) && <motion.span layoutId="nav" transition={spring} className="absolute inset-0 rounded border border-line bg-night/60" />}
                  <Icon className="relative h-4 w-4" />
                  <span className="relative flex-1 font-medium">{label}</span>
                  <span className={`relative text-sm tabular-nums ${href === "/app" ? "text-accent" : "text-muted"}`}>{badge(state)}</span>
                </Link>
              </motion.div>
            ))}
          </nav>

          <nav className="mt-auto space-y-0.5 border-t border-line pt-4" aria-label="More">
            {MORE.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-current={at(href) ? "page" : undefined} className={`flex items-center gap-3 rounded px-3 py-2 text-sm ${at(href) ? "text-ink" : "text-muted hover:text-ink"}`}>
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 truncate">{label}</span>
                {href === "/app/outbox" && autopilotOn && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="Autopilot on" />}
              </Link>
            ))}
          </nav>

          {lowQuota && (
            <Link href="/app/account" className="mt-3 block rounded border border-line bg-night/60 px-3 py-2 text-xs transition-colors hover:border-strong">
              <span className="font-medium text-accent">{remaining === 0 ? "0 AI actions left" : `${remaining} AI ${remaining === 1 ? "action" : "actions"} left`}</span>
              <span className="mt-0.5 block text-muted">{quota.pro ? "View quota" : "Upgrade to Pro"}</span>
            </Link>
          )}
          <ThemeToggle className="mt-3 self-start" />
        </aside>

        <div className="min-w-0 flex-1 pb-28 md:pb-0">
          {/* Compact 360px-safe mobile header with workspace switcher + single labeled More drawer */}
          <div className="relative px-4 pt-3 md:hidden">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <p className="font-display shrink-0 text-2xl">Bullpen</p>
                <button
                  type="button"
                  disabled={wsBusy}
                  aria-expanded={mobileWsOpen}
                  aria-label="Switch workspace"
                  onClick={() => { setMobileWsOpen((v) => !v); setMoreOpen(false); }}
                  className="inline-flex min-h-[40px] min-w-0 max-w-[9.5rem] cursor-pointer items-center gap-1 rounded border border-line bg-surface px-2.5 text-xs text-label"
                >
                  <span className="truncate">{state.business?.name || "Workspace"}</span>
                  <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${mobileWsOpen ? "rotate-180" : ""}`} />
                </button>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-expanded={moreOpen}
                  onClick={() => { setMoreOpen((v) => !v); setMobileWsOpen(false); }}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded border px-3 text-xs font-medium ${
                    moreOpen ? "border-ink bg-surface text-ink" : "border-line bg-surface text-label"
                  }`}
                >
                  {moreOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                  <span>More</span>
                  {(autopilotOn || lowQuota || pastDue) && <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />}
                </button>
                <ThemeToggle />
              </div>
            </div>

            {mobileWsOpen && <div className="relative z-30 mt-2">{workspaceMenu}</div>}

            {moreOpen && (
              <nav aria-label="More navigation" className="card relative z-30 mt-2 space-y-1 p-2">
                {MORE.map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    className={`flex min-h-[44px] items-center gap-3 rounded px-3 text-sm ${at(href) ? "bg-night/60 font-medium text-ink" : "text-label"}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1">{label}</span>
                    {href === "/app/outbox" && autopilotOn && <span className="text-xs text-accent">Autopilot ON</span>}
                    {href === "/app/account" && lowQuota && <span className="text-xs text-accent">{remaining} left</span>}
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => { setMoreOpen(false); setPaletteOpen(true); }}
                  className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded border-t border-line px-3 text-left text-sm text-muted"
                >
                  <Search className="h-4 w-4 shrink-0" />
                  <span>Quick jump…</span>
                </button>
              </nav>
            )}
          </div>

          <main className="mx-auto max-w-4xl px-4 py-6 md:px-10 md:py-12">
            {pastDue && (
              <div className="bad mb-4 flex flex-wrap items-center justify-between gap-3" role="alert">
                <span className="inline-flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0" /> Payment failed — update your card to keep Pro active.
                </span>
                <Link href="/app/account" className="btn btn-quiet !px-3 !py-1.5 !text-xs">
                  Update card <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {error && (
              <div className="bad mb-4 flex flex-wrap items-center justify-between gap-3" role="alert">
                <span>{error}</span>
                {upgradePrompt && (
                  <Link href="/app/account" className="btn btn-accent !px-3.5 !py-1.5 !text-xs">
                    Upgrade to Pro <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            )}

            <motion.div key={path} {...enter()}>{children}</motion.div>
          </main>
        </div>

        <nav className="fixed inset-x-3 bottom-3 z-20 grid grid-cols-5 rounded-lg border border-line bg-night/90 p-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] ${at(href) ? "text-ink" : "text-muted"}`}>
              {at(href) && <motion.span layoutId="tab" transition={spring} className="absolute inset-0 rounded bg-surface" />}
              <Icon className="relative h-5 w-5" />
              <span className="relative">{label}</span>
            </Link>
          ))}
        </nav>

        {paletteOpen && <QuickJump state={state} close={() => setPaletteOpen(false)} />}
      </div>
    </Context.Provider>
  );
}

function QuickJump({ state, close }: { state: State; close: () => void }) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);

  const items = React.useMemo(() => {
    const base: { id: string; label: string; meta: string; href: string }[] = [
      ...NAV.map((n) => ({ id: `nav-${n.href}`, label: n.label, meta: "Page", href: n.href })),
      ...MORE.map((m) => ({ id: `more-${m.href}`, label: m.label, meta: "Page", href: m.href })),
      ...TEAM.map((t) => ({ id: `team-${t.id}`, label: `Ask ${t.name}`, meta: t.role, href: `/app/team?agent=${t.id}` })),
      ...state.customers.slice(0, 40).map((c) => ({
        id: `cust-${c.id}`,
        label: c.name,
        meta: `Customer · ${c.stage}`,
        href: `/app/customers/${c.id}`,
      })),
      ...state.quotes.slice(0, 30).map((q) => ({
        id: `quote-${q.id}`,
        label: q.title || "Untitled quote",
        meta: `Quote · ${q.status}`,
        href: `/app/quotes/${q.id}`,
      })),
    ];
    const q = query.trim().toLowerCase();
    if (!q) return base.slice(0, 12);
    return base.filter((item) => `${item.label} ${item.meta}`.toLowerCase().includes(q)).slice(0, 12);
  }, [state.customers, state.quotes, query]);

  React.useEffect(() => {
    setActive(0);
  }, [query]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === "Enter" && items[active]) {
        e.preventDefault();
        router.push(items[active].href);
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, active, router, close]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-night/70 px-4 pt-[12vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick jump"
      onClick={close}
    >
      <div className="card w-full max-w-lg overflow-hidden bg-night shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 text-muted" />
          <input
            autoFocus
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            placeholder="Jump to a page, customer, quote, or specialist…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" onClick={close} aria-label="Close" className="cursor-pointer p-1 text-muted hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="max-h-80 overflow-y-auto p-1.5">
          {items.map((item, idx) => (
            <li key={item.id}>
              <button
                type="button"
                onMouseEnter={() => setActive(idx)}
                onClick={() => {
                  router.push(item.href);
                  close();
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded px-3 py-2.5 text-left text-sm ${
                  idx === active ? "bg-surface text-ink" : "text-label hover:bg-surface/60"
                }`}
              >
                <span className="truncate font-medium">{item.label}</span>
                <span className="shrink-0 text-xs text-muted">{item.meta}</span>
              </button>
            </li>
          ))}
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">No matches.</li>}
        </ul>
      </div>
    </div>
  );
}
