"use client";

// Loads the saved state, keeps it fresh while work is running, and draws the frame around each screen.
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Flag, Globe, Inbox, Users } from "lucide-react";
import { progress } from "@/lib/quests";
import type { State } from "@/lib/state";
import { Backdrop, Celebrate, CountUp, enter, Ring, spring } from "./fx";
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

  const stats = state ? progress(state) : null;
  React.useEffect(() => {
    if (!stats) return;
    if (lastXp.current !== null && stats.xp > lastXp.current) setGained(stats.xp - lastXp.current);
    lastXp.current = stats.xp;
  }, [stats?.xp]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (!gained) return;
    const timer = setTimeout(() => setGained(0), 2400);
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
          <motion.p {...enter()} className="font-display title text-4xl">Bullpen</motion.p>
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
        <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-night/60 p-4 backdrop-blur-xl md:sticky md:top-0 md:flex md:h-dvh">
          <p className="font-display title px-3 text-3xl">Bullpen</p>
          <p className="mt-0.5 truncate px-3 text-sm text-muted">{state.business.name}</p>
          <nav className="mt-8 space-y-1">
            {NAV.map(({ href, label, icon: Icon }, i) => (
              <motion.div key={href} {...enter(i)}>
                <Link href={href} aria-current={path === href ? "page" : undefined}
                  className={`group relative flex items-center gap-3 rounded-full px-4 py-3 text-sm transition-colors ${path === href ? "text-[#191105]" : "text-muted hover:text-ink"}`}>
                  {path === href && <motion.span layoutId="nav" transition={spring} className="absolute inset-0 rounded-full bg-gradient-to-br from-[#f6dca6] to-[#c4924a] shadow-[0_10px_30px_-10px_rgba(226,185,111,0.7)]" />}
                  <Icon className="relative h-4 w-4 transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-125" />
                  <span className="relative flex-1 font-medium">{label}</span>
                  {href === "/work" && ready > 0 && <span className="relative rounded-full bg-gold-soft px-2 text-xs text-gold">{ready}</span>}
                </Link>
              </motion.div>
            ))}
          </nav>
          <Level stats={stats} className="mt-auto" />
        </aside>

        <div className="min-w-0 flex-1 pb-28 md:pb-0">
          <div className="border-b border-line bg-night/60 px-4 py-3 backdrop-blur-xl md:hidden">
            <Level stats={stats} />
          </div>
          <main className="mx-auto max-w-4xl px-4 py-6 md:px-10 md:py-12">
            {error && <p className="bad mb-4" role="alert">{error}</p>}
            <motion.div key={path} {...enter()}>{children}</motion.div>
          </main>
        </div>

        <nav className="fixed inset-x-3 bottom-3 z-20 grid grid-cols-4 rounded-full border border-line bg-night/80 p-1 backdrop-blur-xl md:hidden">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] ${path === href ? "text-gold" : "text-muted"}`}>
              {path === href && <motion.span layoutId="tab" transition={spring} className="absolute inset-0 rounded-full bg-gold-soft" />}
              <Icon className="relative h-5 w-5" />
              <span className="relative">{label}</span>
            </Link>
          ))}
        </nav>

        <AnimatePresence>{gained > 0 && <Celebrate xp={gained} />}</AnimatePresence>
      </div>
    </Context.Provider>
  );
}

function Level({ stats, className = "" }: { stats: ReturnType<typeof progress>; className?: string }) {
  return (
    <div className={`flex items-center gap-3 px-2 ${className}`}>
      <Ring fill={stats.fill} size={54}><span className="font-display text-xl">{stats.level}</span></Ring>
      <div className="min-w-0">
        <p className="text-sm font-medium">{stats.name}</p>
        <p className="text-xs text-muted tabular-nums">
          <span className="text-gold"><CountUp value={stats.xp} /> XP</span>
          {stats.toNext ? ` · ${stats.toNext} to next` : " · top level"}
        </p>
      </div>
    </div>
  );
}
