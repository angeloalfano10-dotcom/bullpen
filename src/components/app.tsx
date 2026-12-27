"use client";

// Loads the saved state, keeps it fresh while work is running, and draws the frame around each screen.
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import { Check, ChevronDown, CircleUser, Compass, FileText, Files, Globe, Image as ImageIcon, MessagesSquare, Plus, Send, Sun, Users } from "lucide-react";
import type { View as State } from "@/lib/view";
import { Backdrop } from "./backdrop";
import { enter, spring } from "./fx";
import { ThemeToggle } from "./theme";
import { Loader } from "./lottie";
import { Setup } from "./setup";
import { money, totals } from "@/lib/money";
import { progress } from "@/lib/progress";
import { todos } from "@/lib/today";

export async function request<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (res.status === 401) window.location.assign("/login");
  if (!res.ok || !json || json.error) throw new Error(json?.error || "Something went wrong. Please try again.");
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
  const [again, redo] = React.useState(false);
  const [wsOpen, setWsOpen] = React.useState(false);
  const [wsBusy, setWsBusy] = React.useState(false);

  const reload = React.useCallback(async () => {
    try {
      setState(await request<State>("/api/state"));
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  React.useEffect(() => {
    // Renews the sign-in if it has run out, then loads.
    void import("@netlify/identity")
      .then(({ getUser }) => getUser())
      .catch(() => null)
      .then(reload);
  }, [reload]);

  const running = state?.tasks.some((t) => t.status === "running" || t.status === "queued");
  React.useEffect(() => {
    if (!running) return;
    const timer = setInterval(reload, 3000);
    return () => clearInterval(timer);
  }, [running, reload]);

  const act = React.useCallback(async (action: Record<string, unknown>) => {
    setError("");
    try {
      const next = await request<State>("/api/action", action);
      if (next && Array.isArray(next.fixes)) setState(next);
      else await reload();
      return true;
    } catch (err) {
      setError((err as Error).message);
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
  const workspaces = state.workspaces ?? [];

  const switchWs = async (id: string) => {
    setWsBusy(true);
    setWsOpen(false);
    await act({ type: "switchWorkspace", id });
    setWsBusy(false);
  };

  const createWs = async () => {
    setWsBusy(true);
    setWsOpen(false);
    await act({ type: "newWorkspace" });
    setWsBusy(false);
  };

  return (
    <Context.Provider value={value}>
      <div className="min-h-dvh md:flex">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface p-4 backdrop-blur-2xl md:sticky md:top-0 md:flex md:h-dvh">
          <p className="font-display px-3 text-3xl">Bullpen</p>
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
            {wsOpen && (
              <div className="mt-1 space-y-0.5 rounded border border-line bg-night/90 p-1.5 shadow-lg">
                {workspaces.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    disabled={wsBusy || ws.active}
                    onClick={() => void switchWs(ws.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs transition-colors ${ws.active ? "bg-surface text-ink" : "text-muted hover:bg-surface/60 hover:text-ink"}`}
                  >
                    <span className="truncate">{ws.name || "Untitled business"}</span>
                    {ws.active ? <Check className="h-3.5 w-3.5 shrink-0 text-accent" /> : <span className="shrink-0 text-[10px] text-muted">{ws.mode}</span>}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={wsBusy}
                  onClick={() => void createWs()}
                  className="flex w-full cursor-pointer items-center gap-1.5 rounded border-t border-line px-2.5 pt-2 pb-1 text-left text-xs text-accent hover:text-ink"
                >
                  <Plus className="h-3.5 w-3.5" /> Start another business
                </button>
              </div>
            )}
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
          <div className="flex items-center justify-between px-4 pt-3 md:hidden">
            <p className="font-display text-2xl">Bullpen</p>
            <div className="flex items-center gap-1">
              {MORE.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-label={label}
                  className={`p-2 ${
                    at(href)
                      ? "text-ink"
                      : (lowQuota && href === "/app/account") || (autopilotOn && href === "/app/outbox")
                        ? "text-accent"
                        : "text-muted"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </Link>
              ))}
              <ThemeToggle />
            </div>
          </div>
          <main className="mx-auto max-w-4xl px-4 py-6 md:px-10 md:py-12">
            {error && <p className="bad mb-4" role="alert">{error}</p>}
            <motion.div key={path} {...enter()}>{children}</motion.div>
          </main>
        </div>

        <nav className="fixed inset-x-3 bottom-3 z-20 grid grid-cols-5 rounded-lg border border-line bg-night/90 p-1 backdrop-blur-xl md:hidden">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] ${at(href) ? "text-ink" : "text-muted"}`}>
              {at(href) && <motion.span layoutId="tab" transition={spring} className="absolute inset-0 rounded bg-surface" />}
              <Icon className="relative h-5 w-5" />
              <span className="relative">{label}</span>
            </Link>
          ))}
        </nav>

      </div>
    </Context.Provider>
  );
}
