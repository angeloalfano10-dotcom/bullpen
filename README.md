# Bullpen

An autonomous AI business manager that helps you **start a new business** or **scale an existing one**: live hosted 5-theme business websites, ICP-verified buyer finding, personalized outreach & direct email sending, cash-collecting quotes, daily Nightshift autopilot, and 4 AI specialists (Elena, Marcus, Sam, Maya).

## Local Development

1. `npm install`
2. Put `OPENROUTER_API_KEY=...` in `.env.local`
3. `npm run dev` (no login required locally; data is stored in `.data/`)
4. Run checks: `npm run typecheck`, `npm test`, `npm run build`

## Deploying Live on Netlify (1,000-User Launch Checklist)

### 1. Required Environment Variables
- `OPENROUTER_API_KEY`: OpenRouter API key (optional: `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODELS`).
- `URL`: Your production site origin (set automatically by Netlify).

### 2. Auth (Netlify Identity — Critical for Launch!)
1. Enable **Netlify Identity** with registration open.
2. **Enable Google OAuth** under External Providers so mobile/X visitors can sign up in 1 tap without email friction.
3. **Custom SMTP (Recommended)**: Netlify's default `no-reply@netlify.com` sender has strict rate limits (3 confirmation emails/24h per address) and spam-folder risk. Configure Resend SMTP (`smtp.resend.com`, port `465`, user `resend`, pass `<RESEND_API_KEY>`) inside Netlify Identity -> Settings -> Emails.

### 3. Direct Email Sending & Deliverability (Resend)
- `RESEND_API_KEY`: Your Resend API key.
- `EMAIL_FROM`: **Must be a verified domain sender** (e.g. `hello@yourdomain.com`). Bullpen intentionally refuses `onboarding@resend.dev` for buyer outreach.
- `RESEND_WEBHOOK_SECRET` (optional but recommended): Point a Resend webhook at `https://<your-domain>/api/webhooks/resend` for `email.bounced` and `email.complained` events so bounced/opted-out addresses are auto-suppressed.

### 4. Billing & Subscriptions (Stripe)
- `STRIPE_SECRET_KEY`: Stripe secret key.
- `STRIPE_PRICE_ID`: Recurring monthly Price ID for Bullpen Pro (prevents duplicate inline Products).
- `STRIPE_WEBHOOK_SECRET`: Point a Stripe webhook at `https://<your-domain>/api/webhooks/stripe` listening to `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, and `customer.subscription.deleted`. Save Customer Portal settings once in Stripe Dashboard.

### 5. Optional Launch Hardening & Lead Quality
- `TURNSTILE_SECRET_KEY` / `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: Cloudflare Turnstile protection on public `/api/ideas`.
- `SERPER_API_KEY` or `GOOGLE_PLACES_API_KEY`: Native Maps/Places local business discovery before OpenRouter web search in Marcus's buyer finder.
- `SENTRY_DSN`: Zero-dependency server error forwarding via Sentry Envelope API.
- `NEXT_PUBLIC_SUPPORT_EMAIL`: Support email shown on `/privacy` and `/terms`.

### 6. Health Check
Verify everything before sharing your launch post: `GET https://<your-domain>/api/health`.

Prices, quotas, and weighted action costs are defined in `src/lib/plans.ts`.
