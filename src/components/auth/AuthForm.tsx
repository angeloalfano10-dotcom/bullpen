"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, MailCheck } from "lucide-react";
import { AuthShell } from "./AuthShell";

export interface AuthFormProps {
  mode: "login" | "signup";
}

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeRedirect(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  return trimmed;
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-[18px] w-[18px] shrink-0"
      viewBox="0 0 24 24"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSignup = mode === "signup";
  const fromParam = searchParams.get("from");
  const isDelayedSignup = fromParam === "delayed_signup";
  const promptParam = searchParams.get("prompt");
  const redirectParam = searchParams.get("redirect") ?? searchParams.get("next");

  const defaultDestination = React.useMemo(() => {
    if (isDelayedSignup) {
      return promptParam
        ? `/onboarding?prompt=${encodeURIComponent(promptParam)}`
        : "/onboarding";
    }
    if (isSignup) {
      return promptParam
        ? `/new?prompt=${encodeURIComponent(promptParam)}`
        : "/new";
    }
    return "/dashboard";
  }, [isSignup, isDelayedSignup, promptParam]);

  const targetDestination = React.useMemo(
    () => sanitizeRedirect(redirectParam, defaultDestination),
    [redirectParam, defaultDestination]
  );

  const heading = isDelayedSignup
    ? "Save your business plan"
    : isSignup
      ? "Create your free account"
      : "Welcome back";

  const subheading = isDelayedSignup
    ? "Sign in to launch your website and meet your 6 AI employees."
    : isSignup
      ? "Start free with 10 credits. No credit card required."
      : "Sign in to check today's approvals and business progress.";

  const [usePassword, setUsePassword] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);

  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false);

  const [magicLinkSentTo, setMagicLinkSentTo] = React.useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = React.useState(0);

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const clearErrorOnChange = (field: keyof FieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (formError) setFormError(null);
  };

  async function submitAuthRequest(payload: Record<string, unknown>) {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        (json && typeof json.error === "string" && json.error) ||
        "We couldn't sign you in. Please check your details and try again.";
      throw new Error(msg);
    }
    return json;
  }

  async function handleGoogleOrDemo(destination: string) {
    setFormError(null);
    setFieldErrors({});
    setIsGoogleLoading(true);
    try {
      await submitAuthRequest({
        action: "demo",
        provider: "demo",
      });
      router.push(destination);
      router.refresh();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Could not start your session. Please try again."
      );
    } finally {
      setIsGoogleLoading(false);
    }
  }

  async function handleEmailSubmit(e?: React.FormEvent<HTMLFormElement>) {
    if (e) e.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim().toLowerCase();
    const errors: FieldErrors = {};

    if (!trimmedEmail) {
      errors.email = "Please enter your email address.";
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }

    if (usePassword) {
      if (isSignup && name.trim().length < 2) {
        errors.name = "Please enter your name.";
      }
      if (!password) {
        errors.password = "Please enter your password.";
      } else if (isSignup && password.length < 8) {
        errors.password = "Use at least 8 characters.";
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      if (usePassword) {
        await submitAuthRequest({
          action: isSignup ? "signup" : "login",
          provider: "email",
          email: trimmedEmail,
          password,
          ...(isSignup ? { name: name.trim() } : {}),
        });
        router.push(targetDestination);
        router.refresh();
      } else {
        await submitAuthRequest({
          action: "magic_link",
          provider: "magic_link",
          email: trimmedEmail,
          ...(name.trim() ? { name: name.trim() } : {}),
        });
        setMagicLinkSentTo(trimmedEmail);
        setResendCooldown(30);
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please check your email and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const busy = isSubmitting || isGoogleLoading;
  const switchAuthHref = isSignup ? "/login" : "/signup";

  return (
    <AuthShell>
      {isDelayedSignup && (
        <Link
          href="/new"
          className="mb-5 inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-[#0F0F0E]"
        >
          &larr; Back to your business setup
        </Link>
      )}

      {magicLinkSentTo ? (
        <div>
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F0F0E]">
            Check your inbox
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            We sent a one-click sign-in link to{" "}
            <span className="font-medium text-[#0F0F0E]">{magicLinkSentTo}</span>.
          </p>

          <div className="mt-5 rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-4 py-3 text-xs text-slate-600">
            No password needed. Your link stays active for 15 minutes.
          </div>

          {formError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {formError}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleGoogleOrDemo(targetDestination)}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F0F0E] px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>
                Continue to{" "}
                {targetDestination.startsWith("/onboarding")
                  ? "setup"
                  : targetDestination.startsWith("/new")
                    ? "business builder"
                    : "your workspace"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={busy || resendCooldown > 0}
              onClick={() => handleEmailSubmit()}
              className="h-10 w-full cursor-pointer rounded-xl border border-[#E6E4E0] bg-white text-sm font-medium text-[#0F0F0E] transition-colors hover:bg-[#FAFAF9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {resendCooldown > 0
                ? `Resend link in ${resendCooldown}s`
                : "Resend sign-in link"}
            </button>

            <button
              type="button"
              onClick={() => {
                setMagicLinkSentTo(null);
                setFormError(null);
              }}
              className="mt-1 self-center text-xs font-medium text-slate-500 transition-colors hover:text-[#0F0F0E] cursor-pointer"
            >
              Use a different email
            </button>
          </div>
        </div>
      ) : (
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F0F0E]">
            {heading}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {subheading}
          </p>

          {/* Primary Google button */}
          <div className="mt-6">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleGoogleOrDemo(targetDestination)}
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[#E6E4E0] bg-white px-4 text-sm font-medium text-[#0F0F0E] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-[#FAFAF9] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <GoogleIcon />
              <span>
                {isGoogleLoading ? "Signing you in..." : "Continue with Google"}
              </span>
            </button>
          </div>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E6E4E0]" />
            <span className="text-xs font-medium text-slate-400">or with email</span>
            <div className="h-px flex-1 bg-[#E6E4E0]" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
            {usePassword && isSignup && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Your name
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Rivera"
                  value={name}
                  disabled={busy}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearErrorOnChange("name");
                  }}
                  className="h-10 w-full rounded-xl border border-[#E6E4E0] bg-white px-3.5 text-sm text-[#0F0F0E] placeholder:text-slate-400 transition-colors focus:border-[#0F0F0E] focus:outline-none disabled:opacity-50"
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Email address
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                disabled={busy}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearErrorOnChange("email");
                }}
                className="h-10 w-full rounded-xl border border-[#E6E4E0] bg-white px-3.5 text-sm text-[#0F0F0E] placeholder:text-slate-400 transition-colors focus:border-[#0F0F0E] focus:outline-none disabled:opacity-50"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
              )}
            </div>

            {usePassword && (
              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="relative flex items-center">
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    placeholder={isSignup ? "At least 8 characters" : "Enter your password"}
                    value={password}
                    disabled={busy}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearErrorOnChange("password");
                    }}
                    className="h-10 w-full rounded-xl border border-[#E6E4E0] bg-white px-3.5 pr-10 text-sm text-[#0F0F0E] placeholder:text-slate-400 transition-colors focus:border-[#0F0F0E] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 p-1 text-slate-400 hover:text-[#0F0F0E] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
                )}
              </div>
            )}

            {formError && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F0F0E] px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>
                {isSubmitting
                  ? "Sending..."
                  : usePassword
                    ? isSignup
                      ? "Create free account"
                      : "Sign in"
                    : isSignup || isDelayedSignup
                      ? "Email me a sign-up link"
                      : "Email me a sign-in link"}
              </span>
              {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>

            {!usePassword && (
              <p className="text-center text-xs text-slate-500">
                No password needed. We&apos;ll email you a quick one-click link.
              </p>
            )}
          </form>

          {/* Secondary options */}
          <div className="mt-6 flex items-center justify-between border-t border-[#E6E4E0] pt-4 text-xs font-medium text-slate-500">
            <button
              type="button"
              onClick={() => {
                setUsePassword((prev) => !prev);
                setFieldErrors({});
                setFormError(null);
              }}
              className="transition-colors hover:text-[#0F0F0E] cursor-pointer"
            >
              {usePassword ? "Use email link instead" : "Use a password instead"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleGoogleOrDemo("/dashboard")}
              className="transition-colors hover:text-[#0F0F0E] disabled:opacity-50 cursor-pointer"
            >
              Explore live demo &rarr;
            </button>
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            {isSignup ? "Already have an account?" : "New to Bullpen?"}{" "}
            <Link
              href={switchAuthHref}
              className="font-medium text-[#0F0F0E] underline underline-offset-2 hover:text-slate-700"
            >
              {isSignup ? "Sign in" : "Create a free account"}
            </Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
