"use client";

// Loads the saved state, keeps it fresh while work is running, and draws the frame around each screen.
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag, Globe, Inbox, Users } from "lucide-react";
import { progress } from "@/lib/quests";
import type { State } from "@/lib/state";
import { Setup } from "./setup";

export async function request<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new Error(json?.error || "Something went wrong. Please try again.");
  return json as T;
}

interface App {
  state: State;
  setState: (state: State) => void;
  reload: () => Promise<void>;
  /** Do something to the saved state. Returns false (and shows why) if it failed. */
  act: (action: Record<string, unknown>) => Promise<boolean>;
}

const Context = React.createContext<App | null>(null);
export const useApp = () => React.useContext(Context)!;

const NAV = [
  { href: "/", label: "Home", icon: Flag },
  { href: "/team", label: "Team", icon: Users },
  { href: "/work", label: "Work", icon: Inbox },
  { href: "/website", label: "Website", icon: Globe },
];

export function AppFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [state, setState] = React.useState<State | null>(null);
  const [error, setError] = React.useState("");
  const [gained, setGained] = React.useState(0);
  const lastXp = React.useRef<number | null>(null);

  const reload = React.useCallback(async () => {
    try {
      setState(await request<State>("/api/state"));
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  const running = state?.tasks.some((t) => t.status === "running");
  React.useEffect(() => {
    if (!running) return;
    const timer = setInterval(reload, 3000);
    return () => clearInterval(timer);
  }, [running, reload]);

  // Celebrate progress, briefly.
  const stats = state ? progress(state) : null;
  React.useEffect(() => {
    if (!stats) return;
    if (lastXp.current !== null && stats.xp > lastXp.current) setGained(stats.xp - lastXp.current);
    lastXp.current = stats.xp;
  }, [stats?.xp]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (!gained) return;
    const timer = setTimeout(() => setGained(0), 2600);
    return () => clearTimeout(timer);
  }, [gained]);

  const act = React.useCallback(async (action: Record<string, unknown>) => {
    setError("");
    try {
      setState(await request<State>("/api/action", action));
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    }
  }, []);

  if (!state || !stats) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        {error ? (
          <div className="text-center">
            <p className="bad">{error}</p>
            <button className="btn mt-4" onClick={() => location.reload()}>Try again</button>
          </div>
        ) : (
          <p className="busy text-sm">Opening your workspace…</p>
        )}
      </div>
    );
  }

  const value = { state, setState, reload, act };
  if (!state.business) return <Context.Provider value={value}><Setup /></Context.Provider>;

  const ready = state.tasks.filter((t) => t.status === "proposed").length;

  return (
    <Context.Provider value={value}>
      <div className="min-h-dvh md:flex">
        <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-white p-4 md:sticky md:top-0 md:flex md:h-dvh">
          <p className="font-display px-2 text-2xl">Bullpen</p>
          <p className="mt-1 truncate px-2 text-sm text-muted">{state.business.name}</p>
          <nav className="mt-6 space-y-1">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${path === href ? "bg-ink text-white" : "text-muted hover:bg-paper hover:text-ink"}`}>
                <Icon className="h-4 w-4" />
                <span className="flex-1">{label}</span>
                {href === "/work" && ready > 0 && <span className="rounded-full bg-gold-soft px-2 text-xs text-gold">{ready}</span>}
              </Link>
            ))}
          </nav>
          <Level stats={stats} className="mt-auto" />
        </aside>

        <div className="min-w-0 flex-1 pb-24 md:pb-0">
          <div className="border-b border-line bg-white px-4 py-3 md:hidden">
            <Level stats={stats} />
          </div>
          <main className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-10">
            {error && <p className="bad mb-4" role="alert">{error}</p>}
            {children}
          </main>
        </div>

        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white md:hidden">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`flex flex-col items-center gap-1 py-2.5 text-xs ${path === href ? "text-ink" : "text-muted"}`}>
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          ))}
        </nav>

        {gained > 0 && (
          <div role="status" className="pop fixed top-5 left-1/2 z-30 -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm text-white shadow-lg">
            Step complete <span className="ml-2 text-[#e7c67a]">+{gained} XP</span>
          </div>
        )}
      </div>
    </Context.Provider>
  );
}

function Level({ stats, className = "" }: { stats: ReturnType<typeof progress>; className?: string }) {
  return (
    <div className={`px-2 ${className}`}>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">Level {stats.level} · {stats.name}</span>
        <span className="text-gold tabular-nums">{stats.xp} XP</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="fill h-full rounded-full bg-gold" style={{ width: `${Math.round(stats.fill * 100)}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted">{stats.toNext ? `${stats.toNext} XP to the next level` : "Top level"}</p>
    </div>
  );
}
