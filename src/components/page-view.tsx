"use client";

// The hosted business website visitors see at /s/[slug] (and live preview in /app/website).
// Scoped self-contained styling so each business gets a studio-grade website without touching Bullpen's globals.css.
import * as React from "react";
import {
  ArrowRight,
  Calendar,
  Check,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import type { Page, PageTheme } from "@/lib/state";

const post = (body: unknown) =>
  fetch("/api/public", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => null);

interface Palette {
  bg: string;
  headerBg: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  body: string;
  muted: string;
  line: string;
  strong: string;
  accent: string;
  accentInk: string;
  glow: string;
  displayFont: string;
  displayWeight: number;
  inputBg: string;
  shadow: string;
}

const THEMES: Record<PageTheme, Palette> = {
  "editorial-dark": {
    bg: "#0c0c0b",
    headerBg: "rgba(12, 12, 11, 0.84)",
    surface: "#151412",
    surfaceAlt: "#1c1b18",
    ink: "#f5f2eb",
    body: "#cbc6bc",
    muted: "#918c82",
    line: "rgba(245, 242, 235, 0.12)",
    strong: "rgba(245, 242, 235, 0.28)",
    accent: "#93a7ff",
    accentInk: "#0c0c0b",
    glow:
      "radial-gradient(58% 45% at 82% 0%, rgba(147, 167, 255, 0.16), transparent 70%), radial-gradient(45% 40% at 10% 22%, rgba(245, 242, 235, 0.05), transparent 65%)",
    displayFont: "var(--font-display)",
    displayWeight: 400,
    inputBg: "rgba(12, 12, 11, 0.78)",
    shadow: "0 24px 60px -30px rgba(0, 0, 0, 0.7)",
  },
  "editorial-light": {
    bg: "#faf8f4",
    headerBg: "rgba(250, 248, 244, 0.86)",
    surface: "#ffffff",
    surfaceAlt: "#f2efe9",
    ink: "#141311",
    body: "#3f3c36",
    muted: "#706c63",
    line: "rgba(20, 19, 17, 0.11)",
    strong: "rgba(20, 19, 17, 0.25)",
    accent: "#2b41d8",
    accentInk: "#ffffff",
    glow:
      "radial-gradient(55% 42% at 85% 0%, rgba(43, 65, 216, 0.09), transparent 68%), radial-gradient(45% 38% at 6% 18%, rgba(20, 19, 17, 0.04), transparent 65%)",
    displayFont: "var(--font-display)",
    displayWeight: 400,
    inputBg: "#faf8f4",
    shadow: "0 20px 50px -28px rgba(20, 19, 17, 0.14)",
  },
  "warm-studio": {
    bg: "#f6f1e9",
    headerBg: "rgba(246, 241, 233, 0.88)",
    surface: "#fffdf9",
    surfaceAlt: "#ece3d6",
    ink: "#1f1914",
    body: "#4c4137",
    muted: "#7c6e62",
    line: "rgba(31, 25, 20, 0.12)",
    strong: "rgba(31, 25, 20, 0.27)",
    accent: "#c2592b",
    accentInk: "#fffdf9",
    glow:
      "radial-gradient(55% 45% at 86% 0%, rgba(194, 89, 43, 0.14), transparent 70%), radial-gradient(45% 38% at 0% 24%, rgba(194, 89, 43, 0.06), transparent 65%)",
    displayFont: "var(--font-display)",
    displayWeight: 400,
    inputBg: "#f9f5ee",
    shadow: "0 20px 50px -28px rgba(31, 25, 20, 0.15)",
  },
  "crisp-minimal": {
    bg: "#ffffff",
    headerBg: "rgba(255, 255, 255, 0.88)",
    surface: "#f8fafc",
    surfaceAlt: "#f1f5f9",
    ink: "#0f172a",
    body: "#334155",
    muted: "#64748b",
    line: "rgba(15, 23, 42, 0.10)",
    strong: "rgba(15, 23, 42, 0.22)",
    accent: "#2563eb",
    accentInk: "#ffffff",
    glow: "radial-gradient(58% 42% at 80% 0%, rgba(37, 99, 235, 0.09), transparent 70%)",
    displayFont: "var(--font-sans)",
    displayWeight: 600,
    inputBg: "#ffffff",
    shadow: "0 20px 50px -28px rgba(15, 23, 42, 0.14)",
  },
  "bold-slate": {
    bg: "#0b1120",
    headerBg: "rgba(11, 17, 32, 0.86)",
    surface: "#111827",
    surfaceAlt: "#1e293b",
    ink: "#f8fafc",
    body: "#cbd5e1",
    muted: "#94a3b8",
    line: "rgba(248, 250, 252, 0.11)",
    strong: "rgba(248, 250, 252, 0.25)",
    accent: "#10b981",
    accentInk: "#052e16",
    glow:
      "radial-gradient(56% 44% at 82% 0%, rgba(16, 185, 129, 0.17), transparent 70%), radial-gradient(44% 38% at 8% 26%, rgba(56, 189, 248, 0.09), transparent 65%)",
    displayFont: "var(--font-sans)",
    displayWeight: 600,
    inputBg: "rgba(11, 17, 32, 0.82)",
    shadow: "0 24px 60px -30px rgba(0, 0, 0, 0.72)",
  },
};

function safeHttpUrl(raw?: string): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  const candidate = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(candidate);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

function safeImageSrc(raw?: string): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  if (/^\/api\/media\/[a-z0-9_-]{6,80}$/i.test(s)) return s;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(s)) return s;
  return safeHttpUrl(s);
}

function contrastInkForHex(hex: string): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.36 ? "#0c0c0b" : "#ffffff";
}

const VALID_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function captureSource(): string {
  if (typeof window === "undefined") return "";
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = params.get("utm_source") || params.get("ref") || params.get("source");
    if (utm) return utm.trim().slice(0, 120);
    if (document.referrer) {
      const refHost = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (refHost && refHost !== window.location.hostname.replace(/^www\./, "")) return refHost.slice(0, 120);
    }
  } catch {}
  return "";
}

function whatsappHref(raw?: string): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(s)) return safeHttpUrl(s);
  const digits = s.replace(/\D/g, "").replace(/^00/, "");
  return digits.length >= 7 ? `https://wa.me/${digits}` : "";
}

export function PageView({
  page,
  business,
  slug,
  showBadge = false,
  compact = false,
}: {
  page: Page;
  business: string;
  slug?: string;
  showBadge?: boolean;
  compact?: boolean;
}) {
  const basePalette = THEMES[page.theme ?? "editorial-dark"] ?? THEMES["editorial-dark"];
  const customAccent = page.accent && /^#[0-9a-fA-F]{6}$/.test(page.accent.trim()) ? page.accent.trim() : null;
  const p: Palette = customAccent
    ? { ...basePalette, accent: customAccent, accentInk: contrastInkForHex(customAccent) }
    : basePalette;

  const [form, setForm] = React.useState({ name: "", email: "", phone: "", message: "", company: "" });
  const [selectedPkg, setSelectedPkg] = React.useState("");
  const [status, setStatus] = React.useState<"idle" | "busy" | "done">("idle");
  const [confirmedEmail, setConfirmedEmail] = React.useState(false);
  const [previewNote, setPreviewNote] = React.useState(false);
  const [error, setError] = React.useState("");

  const deliverablesRef = React.useRef<HTMLElement>(null);
  const processRef = React.useRef<HTMLElement>(null);
  const packagesRef = React.useRef<HTMLElement>(null);
  const faqRef = React.useRef<HTMLElement>(null);
  const contactRef = React.useRef<HTMLElement>(null);
  const nameInputRef = React.useRef<HTMLInputElement>(null);

  const points = (page.points ?? []).map((x) => x.trim()).filter(Boolean);
  const stats = (page.proofStats ?? []).filter((s) => s.value?.trim() && s.label?.trim());
  const steps = (page.steps ?? []).filter((s) => s.title?.trim());
  const packages = (page.packages ?? []).filter((pk) => pk.name?.trim());
  const testimonials = (page.testimonials ?? []).filter((t) => t.quote?.trim() && t.author?.trim());
  const faqs = (page.faqs ?? []).filter((f) => f.q?.trim() && f.a?.trim());
  const guarantee = (page.guarantee ?? "").trim();
  const badge = (page.badge ?? "").trim();
  const location = (page.location ?? "").trim();
  const emailRaw = (page.email ?? "").trim() || (page.contact ?? "").trim();
  const email = VALID_EMAIL.test(emailRaw) ? emailRaw : "";
  const contactText = !email && emailRaw ? emailRaw : "";
  const phone = (page.phone ?? "").trim();
  const waHref = whatsappHref(page.whatsapp);
  const bookingHref = safeHttpUrl(page.bookingLink);
  const logoSrc = safeImageSrc(page.logoUrl);
  const heroImageSrc = safeImageSrc(page.heroImageUrl);
  const brand = business.trim() || "Your Business";
  const ctaLabel = page.button?.trim() || "Get in touch";
  const sourceRef = React.useRef("");

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const trackEvent = (event: "package_click" | "booking_click") => {
    if (!slug) return;
    void post({ type: "event", slug, event, source: sourceRef.current || undefined });
  };

  const scrollTo = (ref: React.RefObject<HTMLElement | null>, focusName = false) => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (focusName) setTimeout(() => nameInputRef.current?.focus({ preventScroll: true }), 450);
  };

  const pickPackage = (pkgName: string) => {
    trackEvent("package_click");
    setSelectedPkg(pkgName);
    setStatus("idle");
    scrollTo(contactRef, true);
  };

  // One visit per browser session on live hosted pages (captures UTM / referrer source).
  React.useEffect(() => {
    if (!slug) return;
    const src = captureSource();
    sourceRef.current = src;
    if (sessionStorage.getItem(`seen-${slug}`)) return;
    sessionStorage.setItem(`seen-${slug}`, "1");
    void post({ type: "visit", slug, source: src || undefined });
  }, [slug]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!slug) {
      setPreviewNote(true);
      return;
    }
    const cleanName = form.name.trim();
    if (!cleanName) {
      setError("Add your name.");
      return;
    }
    setStatus("busy");
    setError("");
    const res = await post({
      type: "enquiry",
      slug,
      ...form,
      name: cleanName,
      packageName: selectedPkg || undefined,
    });
    const json = (await res?.json().catch(() => null)) as { ok?: boolean; confirmedEmail?: boolean; error?: string } | null;
    if (res?.ok && json?.ok !== false) {
      setConfirmedEmail(Boolean(json?.confirmedEmail));
      return setStatus("done");
    }
    setError(json?.error || "That didn't work. Try again.");
    setStatus("idle");
  };

  const navItems = [
    points.length > 0 && { label: "What you get", ref: deliverablesRef },
    steps.length > 0 && { label: "How it works", ref: processRef },
    packages.length > 0 && { label: "Packages", ref: packagesRef },
    faqs.length > 0 && { label: "FAQ", ref: faqRef },
  ].filter(Boolean) as { label: string; ref: React.RefObject<HTMLElement | null> }[];

  const displayStyle: React.CSSProperties = {
    fontFamily: p.displayFont,
    fontWeight: p.displayWeight,
    letterSpacing: p.displayWeight >= 600 ? "-0.03em" : "-0.025em",
  };

  const fieldStyle: React.CSSProperties = {
    width: "100%",
    borderRadius: "8px",
    border: `1px solid ${p.line}`,
    backgroundColor: p.inputBg,
    color: p.ink,
    padding: "0.75rem 0.9rem",
    fontSize: "0.95rem",
    outline: "none",
  };

  const padX = compact ? "px-5 @2xl:px-8" : "px-5 @2xl:px-10 @4xl:px-14";
  const sectionPad = compact ? "py-12 @2xl:py-16" : "py-16 @2xl:py-24";

  return (
    <div
      className="@container min-h-full w-full antialiased"
      style={{
        backgroundColor: p.bg,
        backgroundImage: p.glow,
        color: p.ink,
        fontFamily: "var(--font-sans)",
      }}
    >
      {/* 1. Sticky Branded Header */}
      <header
        className="sticky top-0 z-20 border-b backdrop-blur-md"
        style={{ backgroundColor: p.headerBg, borderColor: p.line }}
      >
        <div className={`mx-auto flex max-w-6xl items-center justify-between gap-4 py-4 ${padX}`}>
          <div className="flex min-w-0 items-center gap-3">
            {logoSrc && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={logoSrc}
                alt={`${brand} logo`}
                className="h-8 w-8 shrink-0 rounded-md border object-contain"
                style={{ borderColor: p.line, backgroundColor: p.surface }}
              />
            )}
            <span className="truncate text-lg @2xl:text-xl" style={displayStyle}>
              {brand}
            </span>
            {location && (
              <span
                className="hidden items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs @3xl:inline-flex"
                style={{ borderColor: p.line, color: p.muted }}
              >
                <MapPin className="h-3 w-3" /> {location}
              </span>
            )}
          </div>

          {navItems.length > 0 && (
            <nav className="hidden items-center gap-6 text-sm @3xl:flex" aria-label="Page sections">
              {navItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => scrollTo(item.ref)}
                  className="cursor-pointer transition-opacity hover:opacity-100"
                  style={{ color: p.body, opacity: 0.85 }}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}

          <div className="flex shrink-0 items-center gap-2">
            {phone && (
              <a
                href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                className="hidden items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-opacity hover:opacity-80 @2xl:inline-flex"
                style={{ borderColor: p.line, color: p.ink }}
              >
                <Phone className="h-3.5 w-3.5" /> Call
              </a>
            )}
            <button
              type="button"
              onClick={() => scrollTo(contactRef, true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90"
              style={{ backgroundColor: p.accent, color: p.accentInk }}
            >
              {ctaLabel}
            </button>
          </div>
        </div>
      </header>

      {/* 2. Editorial Hero + Proof Bar */}
      <section className={`mx-auto max-w-6xl ${padX} ${compact ? "pb-12 pt-12 @2xl:pb-16 @2xl:pt-16" : "pb-16 pt-14 @2xl:pb-24 @2xl:pt-24"}`}>
        <div className={heroImageSrc ? "grid items-center gap-10 @3xl:grid-cols-[1.2fr_0.85fr]" : undefined}>
          <div>
            {(badge || location) && (
              <div
                className="mb-6 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium tracking-wide"
                style={{ borderColor: p.strong, backgroundColor: p.surface, color: p.body }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.accent }} />
                <span>{badge || location}</span>
              </div>
            )}

            <h1
              className={`max-w-4xl text-4xl leading-[0.98] ${heroImageSrc ? "@2xl:text-5xl @4xl:text-[3.8rem]" : "@2xl:text-6xl @4xl:text-[4.6rem]"}`}
              style={displayStyle}
            >
              {page.headline || brand}
            </h1>

            {page.subheadline && (
              <p className="mt-6 max-w-2xl text-lg leading-relaxed @2xl:text-xl" style={{ color: p.body }}>
                {page.subheadline}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollTo(contactRef, true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-6 py-3.5 text-base font-medium transition-opacity hover:opacity-90"
                style={{ backgroundColor: p.accent, color: p.accentInk }}
              >
                {ctaLabel} <ArrowRight className="h-4 w-4" />
              </button>

              {bookingHref && (
                <a
                  href={bookingHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent("booking_click")}
                  className="inline-flex items-center gap-2 rounded-lg border px-5 py-3.5 text-base font-medium transition-opacity hover:opacity-80"
                  style={{ borderColor: p.strong, backgroundColor: p.surface, color: p.ink }}
                >
                  <Calendar className="h-4 w-4" /> Book a call
                </a>
              )}

              {page.price && packages.length === 0 && (
                <span className="ml-1 text-base font-medium" style={{ color: p.muted }}>
                  {page.price}
                </span>
              )}
            </div>
          </div>

          {heroImageSrc && (
            <div
              className="overflow-hidden rounded-2xl border"
              style={{ borderColor: p.line, backgroundColor: p.surface, boxShadow: p.shadow }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroImageSrc}
                alt={brand}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          )}
        </div>

        {stats.length > 0 && (
          <div
            className="mt-12 grid gap-px overflow-hidden rounded-2xl border @xl:grid-cols-3"
            style={{ borderColor: p.line, backgroundColor: p.line, boxShadow: p.shadow }}
          >
            {stats.slice(0, 3).map((stat, i) => (
              <div key={i} className="px-6 py-6 @2xl:px-8 @2xl:py-7" style={{ backgroundColor: p.surface }}>
                <p className="text-3xl tabular-nums @2xl:text-4xl" style={{ ...displayStyle, color: p.ink }}>
                  {stat.value}
                </p>
                <p className="mt-1.5 text-sm" style={{ color: p.muted }}>
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. What You Get / Outcomes Grid */}
      {points.length > 0 && (
        <section
          id="deliverables"
          ref={deliverablesRef}
          className="scroll-mt-24 border-t"
          style={{ borderColor: p.line }}
        >
          <div className={`mx-auto max-w-6xl ${padX} ${sectionPad}`}>
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.14em]" style={{ color: p.accent }}>
                What you get
              </p>
              <h2 className="mt-2 text-3xl leading-tight @2xl:text-5xl" style={displayStyle}>
                Built for measurable outcomes, not filler.
              </h2>
            </div>

            <div className="mt-10 grid gap-4 @2xl:grid-cols-2">
              {points.map((point, i) => (
                <div
                  key={i}
                  className="flex gap-4 rounded-2xl border p-6"
                  style={{ borderColor: p.line, backgroundColor: p.surface }}
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums"
                    style={{ borderColor: p.strong, color: p.accent }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <p className="text-base leading-relaxed @2xl:text-lg" style={{ color: p.ink }}>
                    {point}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. 3-Step "How It Works" Process */}
      {steps.length > 0 && (
        <section
          id="process"
          ref={processRef}
          className="scroll-mt-24 border-t"
          style={{ borderColor: p.line, backgroundColor: p.surfaceAlt }}
        >
          <div className={`mx-auto max-w-6xl ${padX} ${sectionPad}`}>
            <p className="text-xs font-medium uppercase tracking-[0.14em]" style={{ color: p.accent }}>
              How it works
            </p>
            <h2 className="mt-2 max-w-2xl text-3xl leading-tight @2xl:text-5xl" style={displayStyle}>
              Simple process from first message to results.
            </h2>

            <ol className="mt-10 grid gap-6 @2xl:grid-cols-3">
              {steps.map((step, i) => (
                <li
                  key={i}
                  className="flex flex-col rounded-2xl border p-6 @2xl:p-7"
                  style={{ borderColor: p.line, backgroundColor: p.surface }}
                >
                  <span className="text-sm font-semibold tabular-nums" style={{ color: p.accent }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-4 text-2xl leading-snug" style={displayStyle}>
                    {step.title}
                  </h3>
                  {step.detail && (
                    <p className="mt-2.5 text-sm leading-relaxed @2xl:text-base" style={{ color: p.body }}>
                      {step.detail}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* 5. Transparent Packages / Pricing */}
      {packages.length > 0 ? (
        <section id="packages" ref={packagesRef} className="scroll-mt-24 border-t" style={{ borderColor: p.line }}>
          <div className={`mx-auto max-w-6xl ${padX} ${sectionPad}`}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em]" style={{ color: p.accent }}>
                  Packages &amp; Pricing
                </p>
                <h2 className="mt-2 text-3xl leading-tight @2xl:text-5xl" style={displayStyle}>
                  Clear scope. Straightforward pricing.
                </h2>
              </div>
              {page.price && (
                <p className="text-sm font-medium" style={{ color: p.muted }}>
                  {page.price}
                </p>
              )}
            </div>

            <div
              className={`mt-10 grid gap-5 ${
                packages.length === 1
                  ? "max-w-xl"
                  : packages.length === 2
                    ? "@2xl:grid-cols-2"
                    : "@2xl:grid-cols-2 @4xl:grid-cols-3"
              }`}
            >
              {packages.map((pkg, i) => {
                const featured = Boolean(pkg.featured);
                const deliverables = (pkg.deliverables ?? []).filter(Boolean);
                return (
                  <article
                    key={i}
                    className="flex flex-col rounded-2xl border p-6 @2xl:p-8"
                    style={{
                      borderColor: featured ? p.accent : p.line,
                      backgroundColor: p.surface,
                      boxShadow: featured ? p.shadow : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-2xl" style={displayStyle}>
                        {pkg.name}
                      </h3>
                      {featured && (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: p.accent, color: p.accentInk }}
                        >
                          Recommended
                        </span>
                      )}
                    </div>

                    {pkg.price && (
                      <p className="mt-4 text-4xl leading-none tabular-nums" style={displayStyle}>
                        {pkg.price}
                      </p>
                    )}

                    {pkg.summary && (
                      <p className="mt-3 text-sm leading-relaxed" style={{ color: p.body }}>
                        {pkg.summary}
                      </p>
                    )}

                    {deliverables.length > 0 && (
                      <ul
                        className="mt-6 flex-1 space-y-2.5 border-t pt-5 text-sm"
                        style={{ borderColor: p.line, color: p.body }}
                      >
                        {deliverables.map((d, j) => (
                          <li key={j} className="flex items-start gap-2.5">
                            <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: p.accent }} />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <button
                      type="button"
                      onClick={() => pickPackage(pkg.name)}
                      className="mt-7 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-opacity hover:opacity-90"
                      style={
                        featured
                          ? { backgroundColor: p.accent, borderColor: p.accent, color: p.accentInk }
                          : { backgroundColor: "transparent", borderColor: p.strong, color: p.ink }
                      }
                    >
                      Select this package <ArrowRight className="h-4 w-4" />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        page.price && (
          <section className="border-t" style={{ borderColor: p.line }}>
            <div className={`mx-auto max-w-6xl ${padX} py-12`}>
              <div
                className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border p-6 @2xl:p-9"
                style={{ borderColor: p.line, backgroundColor: p.surface }}
              >
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.14em]" style={{ color: p.accent }}>
                    Pricing
                  </p>
                  <p className="mt-2 text-3xl @2xl:text-5xl" style={displayStyle}>
                    {page.price}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => scrollTo(contactRef, true)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-6 py-3.5 text-base font-medium transition-opacity hover:opacity-90"
                  style={{ backgroundColor: p.accent, color: p.accentInk }}
                >
                  {ctaLabel} <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        )
      )}

      {/* 6. Guarantee / Risk-Reversal Callout */}
      {guarantee && (
        <section className={`mx-auto max-w-6xl ${padX} py-6 @2xl:py-10`}>
          <div
            className="rounded-2xl border p-7 @2xl:p-11"
            style={{
              borderColor: p.strong,
              backgroundColor: p.surfaceAlt,
              boxShadow: p.shadow,
            }}
          >
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em]" style={{ color: p.accent }}>
              <ShieldCheck className="h-4 w-4" /> Our guarantee
            </div>
            <p className="mt-3 max-w-3xl text-2xl leading-snug @2xl:text-4xl" style={displayStyle}>
              {guarantee}
            </p>
          </div>
        </section>
      )}

      {/* 6b. Client Testimonials */}
      {testimonials.length > 0 && (
        <section className="border-t" style={{ borderColor: p.line }}>
          <div className={`mx-auto max-w-6xl ${padX} ${sectionPad}`}>
            <p className="text-xs font-medium uppercase tracking-[0.14em]" style={{ color: p.accent }}>
              Client proof
            </p>
            <h2 className="mt-2 text-3xl leading-tight @2xl:text-5xl" style={displayStyle}>
              What clients say.
            </h2>
            <div className={`mt-10 grid gap-5 ${testimonials.length === 1 ? "max-w-2xl" : testimonials.length === 2 ? "@2xl:grid-cols-2" : "@2xl:grid-cols-2 @4xl:grid-cols-3"}`}>
              {testimonials.map((item, i) => (
                <figure
                  key={i}
                  className="flex flex-col justify-between rounded-2xl border p-6"
                  style={{ borderColor: p.line, backgroundColor: p.surface }}
                >
                  <blockquote className="text-base leading-relaxed" style={{ color: p.ink }}>
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                  <figcaption className="mt-5 border-t pt-4 text-sm" style={{ borderColor: p.line }}>
                    <span className="font-medium" style={{ color: p.ink }}>{item.author}</span>
                    {item.role && <span className="block text-xs" style={{ color: p.muted }}>{item.role}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. Interactive FAQ Accordion */}
      {faqs.length > 0 && (
        <section id="faq" ref={faqRef} className="scroll-mt-24 border-t" style={{ borderColor: p.line }}>
          <div className={`mx-auto grid max-w-6xl gap-8 @3xl:grid-cols-[0.9fr_1.5fr] ${padX} ${sectionPad}`}>
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em]" style={{ color: p.accent }}>
                Questions
              </p>
              <h2 className="mt-2 text-3xl leading-tight @2xl:text-5xl" style={displayStyle}>
                Answers before you book.
              </h2>
            </div>

            <div className="border-t" style={{ borderColor: p.strong }}>
              {faqs.map((faq, i) => (
                <details
                  key={i}
                  className="group border-b py-5"
                  style={{ borderColor: p.line }}
                >
                  <summary
                    className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg @2xl:text-xl [&::-webkit-details-marker]:hidden"
                    style={displayStyle}
                  >
                    <span>{faq.q}</span>
                    <Plus className="h-5 w-5 shrink-0 transition-transform duration-200 group-open:rotate-45" style={{ color: p.muted }} />
                  </summary>
                  <p className="mt-3 max-w-prose text-sm leading-relaxed @2xl:text-base" style={{ color: p.body }}>
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Contact & Booking Footer */}
      <section
        id="contact"
        ref={contactRef}
        className="scroll-mt-24 border-t"
        style={{ borderColor: p.line, backgroundColor: p.surfaceAlt }}
      >
        <div className={`mx-auto grid max-w-6xl gap-10 @2xl:grid-cols-[0.95fr_1.15fr] ${padX} ${sectionPad}`}>
          <div className="flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em]" style={{ color: p.accent }}>
                Get started
              </p>
              <h2 className="mt-2 text-3xl leading-tight @2xl:text-5xl" style={displayStyle}>
                Tell us what you need.
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed" style={{ color: p.body }}>
                Send a short note and {brand} will get back to you directly — usually the same business day.
              </p>

              <div className="mt-8 space-y-3 text-sm">
                {location && (
                  <p className="flex items-center gap-3" style={{ color: p.body }}>
                    <MapPin className="h-4 w-4 shrink-0" style={{ color: p.accent }} />
                    <span>{location}</span>
                  </p>
                )}
                {email && (
                  <p className="flex items-center gap-3">
                    <Mail className="h-4 w-4 shrink-0" style={{ color: p.accent }} />
                    <a href={`mailto:${email}`} className="underline underline-offset-4 hover:opacity-80" style={{ color: p.ink }}>
                      {email}
                    </a>
                  </p>
                )}
                {contactText && (
                  <p className="flex items-center gap-3" style={{ color: p.body }}>
                    <Mail className="h-4 w-4 shrink-0" style={{ color: p.accent }} />
                    <span>{contactText}</span>
                  </p>
                )}
                {phone && (
                  <p className="flex items-center gap-3">
                    <Phone className="h-4 w-4 shrink-0" style={{ color: p.accent }} />
                    <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="underline underline-offset-4 hover:opacity-80" style={{ color: p.ink }}>
                      {phone}
                    </a>
                  </p>
                )}
                {waHref && (
                  <p className="flex items-center gap-3">
                    <MessageCircle className="h-4 w-4 shrink-0" style={{ color: p.accent }} />
                    <a href={waHref} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:opacity-80" style={{ color: p.ink }}>
                      Message on WhatsApp
                    </a>
                  </p>
                )}
                {bookingHref && (
                  <p className="flex items-center gap-3">
                    <Calendar className="h-4 w-4 shrink-0" style={{ color: p.accent }} />
                    <a
                      href={bookingHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent("booking_click")}
                      className="underline underline-offset-4 hover:opacity-80"
                      style={{ color: p.ink }}
                    >
                      Book a call directly
                    </a>
                  </p>
                )}
              </div>
            </div>
          </div>

          <div
            className="self-start rounded-2xl border p-6 @2xl:p-8"
            style={{ borderColor: p.line, backgroundColor: p.surface, boxShadow: p.shadow }}
          >
            {status === "done" ? (
              <div className="py-4">
                <p className="text-3xl leading-snug" style={displayStyle}>
                  Thanks, {form.name.split(" ")[0]}. Your message is with {brand}.
                </p>
                <p className="mt-3 text-sm" style={{ color: p.body }}>
                  {confirmedEmail && form.email
                    ? `We've sent a confirmation to ${form.email}.`
                    : "Your message is in — we'll get back to you shortly."}
                </p>
                {bookingHref && (
                  <div className="mt-5">
                    <a
                      href={bookingHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent("booking_click")}
                      className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-medium transition-opacity hover:opacity-90"
                      style={{ backgroundColor: p.accent, color: p.accentInk }}
                    >
                      <Calendar className="h-4 w-4" /> Book your call now <ArrowRight className="h-4 w-4" />
                    </a>
                  </div>
                )}
                <button
                  type="button"
                  className="mt-5 block cursor-pointer text-sm underline underline-offset-4 hover:opacity-80"
                  style={{ color: p.muted }}
                  onClick={() => {
                    setForm({ name: "", email: "", phone: "", message: "", company: "" });
                    setSelectedPkg("");
                    setStatus("idle");
                  }}
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={send} className="space-y-3.5">
                {selectedPkg && (
                  <div
                    className="flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium"
                    style={{ borderColor: p.accent, color: p.ink, backgroundColor: p.surfaceAlt }}
                  >
                    <span>Selected package: {selectedPkg}</span>
                    <button
                      type="button"
                      aria-label="Clear selected package"
                      className="cursor-pointer opacity-70 hover:opacity-100"
                      onClick={() => setSelectedPkg("")}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <input
                  ref={nameInputRef}
                  required={Boolean(slug)}
                  maxLength={120}
                  autoComplete="name"
                  aria-label="Your name"
                  placeholder="Your name"
                  style={fieldStyle}
                  value={form.name}
                  onChange={set("name")}
                />
                <input
                  required={Boolean(slug)}
                  type="email"
                  maxLength={200}
                  autoComplete="email"
                  aria-label="Your email"
                  placeholder="Your email"
                  style={fieldStyle}
                  value={form.email}
                  onChange={set("email")}
                />
                <input
                  type="tel"
                  maxLength={40}
                  autoComplete="tel"
                  aria-label="Phone (optional)"
                  placeholder="Phone (optional)"
                  style={fieldStyle}
                  value={form.phone}
                  onChange={set("phone")}
                />
                <textarea
                  rows={4}
                  maxLength={2000}
                  aria-label="What do you need?"
                  placeholder="What do you need? Share a quick overview and timeline."
                  style={fieldStyle}
                  value={form.message}
                  onChange={set("message")}
                />
                <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={form.company} onChange={set("company")} />

                <button
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-3.5 text-base font-medium transition-opacity hover:opacity-90 disabled:opacity-45"
                  style={{ backgroundColor: p.accent, color: p.accentInk }}
                  disabled={status === "busy"}
                >
                  {status === "busy" ? "Sending…" : ctaLabel}
                  {status !== "busy" && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>
            )}

            {previewNote && !slug && (
              <p className="mt-3 text-sm" style={{ color: p.accent }} role="status">
                Preview only — publish your page to receive live enquiries.
              </p>
            )}
            {error && (
              <p
                className="mt-3 rounded-lg border px-3.5 py-2.5 text-sm"
                style={{ borderColor: "rgba(190, 70, 55, 0.45)", backgroundColor: "rgba(190, 70, 55, 0.12)", color: p.ink }}
                role="alert"
              >
                {error}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t" style={{ borderColor: p.line }}>
        <div className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 py-6 text-xs ${padX}`} style={{ color: p.muted }}>
          <p>
            &copy; {new Date().getFullYear()} {brand}
            {location ? ` · ${location}` : ""}
          </p>
          {showBadge && slug && (
            <a href="/" className="underline underline-offset-4 transition-opacity hover:opacity-100" style={{ color: p.muted }}>
              Built with Bullpen
            </a>
          )}
        </div>
      </footer>
    </div>
  );
}
