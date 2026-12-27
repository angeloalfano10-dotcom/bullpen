"use client";

import * as React from "react";
import Link from "next/link";
import { motion, MotionConfig } from "motion/react";
import { Backdrop } from "./backdrop";
import { enter } from "./fx";
import { ThemeToggle } from "./theme";
import { SAVED_IDEA, SAVED_MODE, SAVED_SITE } from "@/lib/goals";

type Mode = "login" | "signup" | "forgot" | "new";
const TITLES: Record<Mode, string> = { login: "Welcome back", signup: "Create your account", forgot: "Reset your password", new: "Choose a new password" };

export function AuthForm({ start }: { start: "login" | "signup" }) {
  const [mode, setMode] = React.useState<Mode>(start);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [google, setGoogle] = React.useState<boolean | null>(null);
  const [contextHint, setContextHint] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [note, setNote] = React.useState("");

  React.useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.has("new")) setMode("new");
    if (query.has("expired")) setError("That link has expired. Ask for a new one.");
    const intent = query.get("mode");
    if (intent === "start" || intent === "scale") {
      try {
        localStorage.setItem(SAVED_MODE, intent);
      } catch {}
    }
    try {
      const savedIdea = localStorage.getItem(SAVED_IDEA);
      const savedSite = localStorage.getItem(SAVED_SITE);
      if (savedIdea) {
        const parsed = JSON.parse(savedIdea) as { name?: string };
        if (parsed?.name) setContextHint(`“${parsed.name}” is saved — create your account to build the launch plan.`);
      } else if (savedSite) {
        setContextHint(`Your check for ${savedSite.replace(/^https?:\/\//i, "").replace(/\/.*$/, "")} is saved — sign in to unlock your growth plan.`);
      } else if (intent === "start") {
        setContextHint("Create your free account to pick your business idea and launch.");
      }
    } catch {}
    void import("@netlify/identity")
      .then(async ({ getSettings, getUser }) => {
        if (!query.has("new") && (await getUser())) return window.location.replace("/app");
        setGoogle(Boolean((await getSettings()).providers.google));
      })
      .catch(() => setGoogle(false));
  }, []);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
    setNote("");
  };

  const run = async (work: (id: typeof import("@netlify/identity")) => Promise<void>) => {
    setBusy(true);
    setError("");
    setNote("");
    try {
      await work(await import("@netlify/identity"));
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.name === "MissingIdentityError" || e.status === 404) setError("Accounts aren't switched on for this site yet.");
      else if (e.status === 429) setError("Too many tries. Wait a few minutes and check your inbox.");
      else if (mode === "login" && (e.status === 400 || e.status === 401)) setError("That email and password don't match, or the email isn't confirmed yet.");
      else setError(e.message || "That didn't work. Try again.");
    }
    setBusy(false);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async (id) => {
      if (mode === "login") {
        await id.login(email, password);
        window.location.assign("/app");
      } else if (mode === "signup") {
        await id.signup(email, password);
        if (await id.getUser()) window.location.assign("/app");
        else setNote("Check your email and click the link to finish.");
      } else if (mode === "forgot") {
        await id.requestPasswordRecovery(email);
        setNote("If that email has an account, a reset link is on its way.");
      } else {
        await id.updateUser({ password });
        window.location.assign("/app");
      }
    });
  };

  const link = "cursor-pointer underline underline-offset-4 hover:text-ink";
  return (
    <MotionConfig reducedMotion="user">
      <Backdrop />
      <main className="flex min-h-dvh flex-col px-5 py-6">
        <header className="flex items-center justify-between">
          <Link href="/" className="font-display text-3xl">Bullpen</Link>
          <ThemeToggle />
        </header>
        <motion.div {...enter()} className="card m-auto w-full max-w-sm p-7">
          <h1 className="text-3xl">{TITLES[mode]}</h1>
          {contextHint && (mode === "signup" || mode === "login") && <p className="mt-2 text-sm text-label">{contextHint}</p>}
          {google === true && (mode === "login" || mode === "signup") && (
            <>
              <button className="btn btn-quiet mt-6 w-full" disabled={busy} onClick={() => run(async (id) => id.oauthLogin("google"))}>
                <span className="font-semibold">G</span> Continue with Google
              </button>
              <p className="mt-4 text-center text-sm text-muted">or use email</p>
            </>
          )}
          <form onSubmit={submit} className="mt-4 space-y-4">
            {mode !== "new" && <label className="label">Email<input type="email" required autoComplete="email" className="field mt-1.5" value={email} onChange={(e) => setEmail(e.target.value)} /></label>}
            {mode !== "forgot" && (
              <label className="label">{mode === "new" ? "New password" : "Password"}
                <input type="password" required minLength={mode === "login" ? 1 : 8} autoComplete={mode === "login" ? "current-password" : "new-password"} className="field mt-1.5" value={password} onChange={(e) => setPassword(e.target.value)} />
                {mode !== "login" && <span className="mt-1 block text-xs font-normal text-muted">At least 8 characters.</span>}
              </label>
            )}
            {error && <p className="bad" role="alert">{error}</p>}
            {note && <p className="text-sm" role="status">{note}</p>}
            <button className="btn w-full" disabled={busy}>{{ login: "Log in", signup: "Create account", forgot: "Send reset link", new: "Save password" }[mode]}</button>
          </form>
          <div className="mt-5 space-y-2 text-center text-sm text-muted">
            {mode === "login" && (<><p><button type="button" className={link} onClick={() => switchMode("forgot")}>Forgot your password?</button></p><p>New here? <Link className={link} href="/signup">Create an account</Link></p></>)}
            {mode === "signup" && (<><p>Already have an account? <Link className={link} href="/login">Log in</Link></p><p className="text-xs">By continuing you agree to the <Link className={link} href="/terms">terms</Link> and <Link className={link} href="/privacy">privacy policy</Link>.</p></>)}
            {mode === "forgot" && <p><button type="button" className={link} onClick={() => switchMode("login")}>Back to log in</button></p>}
          </div>
        </motion.div>
      </main>
    </MotionConfig>
  );
}
