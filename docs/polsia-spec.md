# Polsia Product & Design Specification (Old Polsia 1:1 Primary Spec)

> **Primary target:** Exact 1:1 visual and functional reproduction of **old Polsia (`https://polsia.com/new`)** — the monochrome editorial + black terminal company-creation experience — paired with the full autonomous AI company-builder dashboard, API surface, and pricing model.

---

## 1. Visual Style, Palette & Typography (Exact Old Polsia Ground Truth)

**Aesthetic Direction:** Stark, pure black-and-white editorial broadsheet meets classic Unix terminal. **No heavy orange gradients** on marketing (`/`), onboarding (`/new`), or auth (`/login`, `/signup`). The live orange signal accent (`#F97316` / `#E65100`) is reserved strictly for running/active indicators inside `/dashboard`.

### Color Palette

| Role | Hex / Value | Usage |
| :--- | :--- | :--- |
| **Background** | `#FFFFFF` | Full-page canvas, nav bar, footer, centered flow container |
| **Primary Ink / Borders** | `#000000` | Headings, wordmark, 1px nav/footer/input outlines, button borders |
| **Terminal Bar BG** | `#000000` | Full-bleed top status console (`min-height: 90px`) with `#FFFFFF` mono text |
| **Muted Text** | `#555555` | Italic serif captions (*Start from scratch*, *Already have a business*) |
| **Faint Text** | `#888888` | Secondary hints, `OR` labels, subtle helper copy |
| **Dividers** | `#DDDDDD` | Horizontal rules (`— OR —`, modal separators) |
| **Field Border** | `#CCCCCC` or `#000000` | Text inputs and textarea outline |
| **Dashboard Live Accent** | `#F97316` / `#E65100` | **Dashboard only** — pulsing active agent dots, live nightshift timers, running task borders |

### Typography

| Role | Family | Size / Style | Usage |
| :--- | :--- | :--- | :--- |
| **Display H1** | `Instrument Serif`, `Times New Roman`, serif | `40px` | `Let's get started.`, `Let's build something.`, `What's your idea?`, `Tell us about your company.` |
| **Wordmark** | Serif (`Instrument Serif` / `Times New Roman`) | Crisp black | Left-aligned `Polsia` wordmark in header nav linking to `/` |
| **Body & Captions** | Serif (`Instrument Serif` / `Times New Roman`) | `14px` italic `#555555` | Sub-captions directly beneath primary action buttons |
| **UI / Terminal / Controls** | `JetBrains Mono`, monospace | `11px`, uppercase, `letter-spacing: 0.04em` | Top terminal bar, skeuomorphic buttons, `— OR —`, `← Back`, footer links |

### Skeuomorphic Terminal Buttons (`.polsia-btn-terminal`)

```css
/* Default */
background: linear-gradient(to bottom, #555, #000);
border: 1px solid #000;
border-radius: 3px;
color: #fff;
box-shadow: inset 0 1px #ffffff40, 0 1px #0006;
text-shadow: 0 -1px #000c, 0 1px #fff3;
text-transform: uppercase;
letter-spacing: 0.04em;
font-family: "JetBrains Mono", monospace;
font-size: 11px;

/* Hover */
background: linear-gradient(to bottom, #6a6a6a, #1a1a1a);

/* Active */
background: linear-gradient(to bottom, #000, #555);
box-shadow: inset 0 2px 4px #0009;
```

---

## 2. Exact Old Polsia Flows

### Flow 1: `/new` — Exact "Create a new company" Flow

1. **Full-bleed black terminal bar** (`#000`, `min-height: 90px`): 5 monospace lines (4 empty `>` lines + `> Ready when you are.`).
2. **Full-bleed white nav** (`border-bottom: 1px solid #000`): **ONLY** left-aligned black serif `Polsia` wordmark linking to `/`.
3. **Centered container** (`max-width: 480px`):
   - H1: `Let's get started.`
   - Primary skeuomorphic button: `CREATE A NEW COMPANY`
   - Italic caption: *Start from scratch*
   - Divider: `— OR —`
   - Secondary/skeuomorphic button: `GROW MY COMPANY`
   - Italic caption: *Already have a business*
4. **Branch A — `CREATE A NEW COMPANY`**:
   - Back link: `← Back`
   - H1: `Let's build something.`
   - Button: `SURPRISE ME` + italic caption *Polsia will come up with an idea* → routes to `/login?from=delayed_signup`
   - Divider: `— OR —`
   - Button: `BUILD MY IDEA` → transitions to Idea step:
     - Back link: `← Back`
     - H1: `What's your idea?`
     - `<textarea rows={6} maxLength={5000} placeholder="e.g. A social media agency for small restaurants" />`
     - Disabled `CONTINUE →` button (enables when non-empty; submits into AI plan / provisioning → `/dashboard`).
5. **Branch B — `GROW MY COMPANY`**:
   - Back link: `← Back`
   - H1: `Tell us about your company.`
   - `Company name` input (`placeholder="Your company"`)
   - `Company website` input (`placeholder="yourcompany.com"`)
   - Disabled `CONTINUE →` button (enables when valid; submits into AI plan / provisioning → `/dashboard`).
6. **Full-bleed white footer** (`border-top: 1px solid #000`), mono `11px` uppercase:
   - `About`, `Terms`, `Acceptable Use`, `Privacy`, `Your Privacy Choices`, `Changelog`, `Support: support@polsia.com`
   - Clicking **`Your Privacy Choices`** opens a floating bottom-right **Cookie Preferences** modal with toggles:
     - **Essential** (always on / locked)
     - **Analytics** (toggleable)
     - **Advertising** (toggleable)

### Flow 2: `/login` & `/login?from=delayed_signup`

1. **Black terminal bar**:
   - `?from=delayed_signup`: `> Almost there.`
   - Standard `/login`: `> Login portal.`
2. **White nav**: `Polsia` wordmark on left + `GET STARTED` skeuomorphic button on right.
3. **Centered form**:
   - `CONTINUE WITH GOOGLE` button
   - TOS / Privacy notice
   - `OR` divider
   - `Email` input
   - `EMAIL ME A SIGN-UP LINK` (when `delayed_signup`) / `CONTINUE WITH EMAIL`
   - Helper caption: `No password needed. We'll email you a secure link.`
   - Back link (when `delayed_signup`): `← Back to your idea`
   - Subtle demo account sign-in option for testing `/dashboard`.
4. **Footer / Cookie Choices banner** matching `/new`.

### Flow 3: `/` — Marketing Homepage (Old Polsia Aesthetic)

- Full-bleed black `#000` terminal header + white nav with `Polsia` wordmark + `GET STARTED` skeuomorphic button.
- Monochrome editorial hero linking directly into `/new`, `/login`, and `/dashboard`.
- Clean hairline-divided sections showcasing autonomous agents, Nightshifts, infrastructure, pricing teaser (`/pricing`), and FAQ.

### Flow 4: Post-Onboarding Workspace (`/dashboard`)

- After submitting `What's your idea?` or `Tell us about your company.` on `/new`, users enter the AI plan preview, approval card stack (`Yes, do it` / `Adjust` / `Skip`), and live 5-step provisioning simulation (`POST /api/onboarding`), landing in `/dashboard`.
- Inside `/dashboard`, the operational terminal + live `#F97316` accents communicate running agents, active Nightshifts, and pending approvals.

---

## 3. Product Context & Route Map

Polsia (`polsia.com`) originally launched as an autonomous AI company builder (*"Hello. I am Polsia. I run companies."*), then pivoted in December 2026 toward a `"Just say yes."` consumer personal assistant. This workspace preserves the **exact old Polsia (`/new`)** creation experience while powering a full autonomous company-building dashboard.

### Public & Auth Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Monochrome editorial homepage matching old Polsia terminal aesthetic |
| `/new` | Exact old Polsia `Let's get started.` → `Create a new company` / `Grow my company` flow |
| `/onboarding` | AI plan preview, approval card stack, and live provisioning simulation |
| `/pricing` | Subscription tiers (`$20 / $50 / $199`), credit bundles (`$19–$999`), fee calculator & FAQ |
| `/login` | Exact old Polsia login portal (supports `?from=delayed_signup`) |
| `/signup` | Matching passwordless / email signup screen |

### Workspace Routes (inside `AppShell`)

| Route | Module | Core Capabilities |
| :--- | :--- | :--- |
| `/dashboard` | Overview Home | Revenue/Tasks/Approvals/Credits KPIs, quick command bar, agent fleet, approvals preview, Nightshift banner |
| `/dashboard/tasks` | Approvals & Tasks | `"Just say yes."` approval queue (Approve/Edit/Reject/Batch), task list, detail drawer w/ logs & diffs |
| `/dashboard/chat` | AI Co-Founder & Chat | Multi-channel sync (Web, SMS, WhatsApp, Telegram), inline approval cards, slash commands (`/build`, `/ads`, `/nightshift`, `/deploy`, `/report`) |
| `/dashboard/nightshifts` | Nightshifts & Loops | Overnight schedule configurator, recurring loops (SEO, bug sweep, ads, email), `Run now`, run history w/ diffs |
| `/dashboard/site` | Website & Pages | Pages list, `Draft`/`Live`/`Deploying` badges, section editor + responsive preview, custom domain modal, Publish |
| `/dashboard/ads` | Ads & Campaigns | KPIs (Spend, Impressions, CTR, ROAS), Launch modal with live **20% Polsia fee** calculation, creative preview, pause/resume |
| `/dashboard/inbox` | Email & Inbox | Thread filters (`All`, `Needs Approval`, `Auto-Handled`, `Sent`), AI draft editor, `Just say yes & Send`, compose modal |
| `/dashboard/infra` | Infra & Database | Server/worker health (CPU, RAM, uptime), DB table browser + add-row, browser automation logs, masked env vars |
| `/dashboard/analytics` | Analytics & Fee Ledger | Recharts revenue/growth/task-cost charts, itemized **3% platform fee** ledger |
| `/dashboard/billing` | Billing & Credits | Tier switcher, credit balance, credit packs (`$19–$999`), invoice history |
| `/dashboard/settings` | Settings & Guardrails | Company profile, autonomy guardrails, messaging channel links, notification preferences |

### API Surface (`src/app/api/**`)

`/api/companies`, `/api/onboarding`, `/api/auth`, `/api/tasks`, `/api/approvals`, `/api/chat`, `/api/nightshifts`, `/api/pages`, `/api/campaigns`, `/api/emails`, `/api/infra`, `/api/analytics`, `/api/billing`, `/api/settings`.

---

## 4. Core Features

1. **Approval Card Engine (`"Just say yes."`)** — Binary decision cards summarizing intent, credit/dollar cost, and diff preview (`Yes` / `Adjust` / `Skip` / `Batch Approve`).
2. **Nightshifts** — Scheduled overnight autonomous loops (SEO check, bug sweep, ad optimization, email triage) delivering a morning summary and diff history.
3. **Task Credits** — Chat is free; active agent executions (code, deploys, research, creatives, campaigns) spend credits (1 baseline execution = 1 credit).
4. **Autonomous Agent Fleet** — CEO/Strategist, Engineer, Growth/Ads, Support/Inbox, Research/Analyst.
5. **Managed Ads** — Shared Meta Ads workflow with daily budgets (`$10–$1,000/day`) and transparent 20% management fee.
6. **Hosted App & Database** — Managed web presence (`yourcompany.polsia.app`), rollback history, DB browser, and masked env vars.
7. **Omnichannel Sync & Guardrails** — Sync across Web/SMS/WhatsApp/Telegram/email with configurable spend caps and approval gates.

---

## 5. Copy Tone & Voice

- **Utilitarian, dry, terminal-direct.** No SaaS hype, no emoji spam, no exclamation-heavy marketing fluff.
- **Short commands & clear states:** `> Ready when you are.`, `> Almost there.`, `Let's get started.`, `Let's build something.`, `What's your idea?`, `Tell us about your company.`, `No password needed. We'll email you a secure link.`
- **Radical fee transparency:** State `3% platform fee + processing. 31-day payout hold.` and `20% managed ad spend fee.` plainly.

---

## 6. Pricing Math & Platform Fees

### Subscription Tiers

| Tier | Monthly Price | Included Credits | Companies | Key Inclusions |
| :--- | :---: | :---: | :---: | :--- |
| **Free Start** | `$0` | `3` starter credits | `1` | No card required, basic site preview |
| **Starter** | `$20 / mo` | `20 credits` | `1` | Hosted site, DB, email inbox, nightly Nightshifts |
| **Growth** | `$50 / mo` | `50 credits` | `3` | Meta Ads integration & multi-channel sync |
| **Scale** | `$199 / mo` | `200 credits` | `10` | Priority execution, higher cadence, priority support |

### Task Credit Packs (`$19–$999`)

| Pack | Price | Credits | Effective Price / Credit |
| :--- | :---: | :---: | :---: |
| Spark | `$19` | `20` | `$0.95` |
| Builder | `$49` | `60` | `$0.82` |
| Operator | `$149` | `200` | `$0.75` |
| Studio | `$399` | `600` | `$0.67` |
| Fleet | `$999` | `1,750` | `$0.57` |

### Platform Fees & Formulas

- **Customer Revenue Transaction Fee:** **`3%`** on top of payment processing (e.g., Stripe `2.9% + $0.30`), with a **31-day settlement hold**.
- **Managed Ad Spend Markup:** **`20%`** added on top of underlying media spend.

```text
Total Ad Charge        = Media Spend * 1.20
Total Monthly Estimate = Tier Price + Credit Packs + (Media Spend * 1.20)
Per-Sale Net Payout    = Gross Sale - (Gross Sale * 0.03) - (Gross Sale * 0.029 + 0.30)
                       = Gross Sale * 0.941 - 0.30
```

- **Worked Example (Growth + Ads):** `$50` Growth + `$49` Builder pack + `$500` media spend + `$100` (20% fee) = **`$699/mo`**.
- **Worked Example ($100 Sale):** `$100.00` gross − `$3.00` (3% Polsia fee) − `$3.20` (Stripe `2.9% + $0.30`) = **`$93.80` net payout** (31-day hold).

---

## 7. Key Data Entities (`src/types/polsia.ts`)

`Company`, `Agent`, `Task`, `ApprovalCard`, `Nightshift`, `ChatMessage`, `SitePage`, `AdCampaign`, `EmailThread`, `InfraService`, `DbTable`, `CreditPack`, `Invoice`, `AnalyticsPoint`, `UserSession`, `AppSettings`.
