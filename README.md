# Bullpen

Helps an owner grow the business they have: a plan, customers, quotes clients accept online, and a small AI team that does the writing and research.

## Run it
`npm install`, put `OPENROUTER_API_KEY=...` in `.env.local`, then `npm run dev`. Locally there is no login.

## Put it live (Netlify)
1. Set `OPENROUTER_API_KEY` in the site's environment variables.
2. Netlify dashboard, Identity: turn it on, keep registration open, and add Google under external providers.
3. For payments set `STRIPE_SECRET_KEY` (start with a test key) and, in Stripe, save the customer portal settings once.
4. Deploy. Sign-in only works on the deployed site.

Prices and monthly AI limits are in `src/lib/plans.ts`.
