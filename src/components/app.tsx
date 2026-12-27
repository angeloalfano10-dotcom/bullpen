"use client";

// Loads the saved state, keeps it fresh while work is running, and draws the frame around each screen.
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import { CircleUser, Globe, Image as ImageIcon, Inbox, ListChecks, Users } from "lucide-react";
import type { View as State } from "@/lib/view";
import { Backdrop } from "./backdrop";
import { enter, spring } from "./fx";
import { ThemeToggle } from "./theme";
import { Loader } from "./lottie";
import { Setup } from "./setup";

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
}

const Context = React.createContext<App | null>(null);
export const useApp = () => React.useContext(Context)!;

const NAV = [
  { href: "/app", label: "Plan", icon: ListChecks },
  { href: "/app/team", label: "Team", icon: Users },
  { href: "/app/work", label: "Work", icon: Inbox },
  { href: "/app/website", label: "Page", icon: Globe },
  { href: "/app/flyer", label: "Graphic", icon: ImageIcon },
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

  const running = state?.tasks.some((t) => t.status === "running");
  React.useEffect(() => {
    if (!running) return;
    const timer = setInterval(reload, 3000);
    return () => clearInterval(timer);
  }, [running, reload]);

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

  const value = { state, setState, reload, act };
  if (!state.fixes.length && path !== "/app/account") return <Context.Provider value={value}><Setup /></Context.Provider>;

  const ready = state.tasks.filter((t) => t.status === "proposed").length;

  return (
    <Context.Provider value={value}>
      <div className="min-h-dvh md:flex">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface p-4 backdrop-blur-2xl md:sticky md:top-0 md:flex md:h-dvh">
          <p className="font-display px-3 text-3xl">Bullpen</p>
          <p className="mt-0.5 truncate px-3 text-sm text-muted">{state.business?.name}</p>
          <nav className="mt-8 space-y-1">
            {NAV.map(({ href, label, icon: Icon }, i) => (
              <motion.div key={href} {...enter(i)}>
                <Link href={href} aria-current={path === href ? "page" : undefined}
                  className={`group relative flex items-center gap-3 rounded px-3 py-2.5 text-sm transition-colors ${path === href ? "text-ink" : "text-muted hover:text-ink"}`}>
                  {path === href && <motion.span layoutId="nav" transition={spring} className="absolute inset-0 rounded border border-line bg-night/60" />}
                  <Icon className="relative h-4 w-4" />
                  <span className="relative flex-1 font-medium">{label}</span>
                  {href === "/app/work" && ready > 0 && <span className="relative text-xs text-muted">{ready}</span>}
                </Link>
              </motion.div>
            ))}
          </nav>
          <ThemeToggle className="mt-auto self-start" />
        </aside>

        <div className="min-w-0 flex-1 pb-28 md:pb-0">
          <div className="flex justify-end px-4 pt-3 md:hidden"><ThemeToggle /></div>
          <main className="mx-auto max-w-4xl px-4 py-6 md:px-10 md:py-12">
            {error && <p className="bad mb-4" role="alert">{error}</p>}
            <motion.div key={path} {...enter()}>{children}</motion.div>
          </main>
        </div>

        <nav className="fixed inset-x-3 bottom-3 z-20 grid grid-cols-6 rounded-lg border border-line bg-night/90 p-1 backdrop-blur-xl md:hidden">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] ${path === href ? "text-ink" : "text-muted"}`}>
              {path === href && <motion.span layoutId="tab" transition={spring} className="absolute inset-0 rounded bg-surface" />}
              <Icon className="relative h-5 w-5" />
              <span className="relative">{label}</span>
            </Link>
          ))}
        </nav>

      </div>
    </Context.Provider>
  );
}
