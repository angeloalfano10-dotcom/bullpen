import { Legal } from "@/components/legal";

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@bullpen.app";

export const metadata = { title: "Privacy" };
export default function Privacy() {
  return (
    <Legal title="Privacy policy" sections={[
      ["What we keep", "Your email and sign-in details, your business profiles and workspaces, what you type and what your AI team creates for you, your hosted pages, your customers, outreach logs, outbox records, quotes, public page enquiries, aggregate page funnel events, and quote opens, questions, or answers."],
      ["Why", "To run your account and workspaces, host your public pages and quotes, send outbound emails you trigger or enable on Autopilot, process billing, and keep the service safe from abuse. We do not sell your data or show adverts."],
      ["Who processes it", "Netlify hosts the site, accounts, scheduled jobs, and data storage. OpenRouter and the AI model providers it routes to process prompts and business context you send to your AI team (including customer details when drafting pitches or quotes). Resend delivers outbound business emails, visitor enquiry confirmations, and owner notifications when email sending is configured. Stripe handles subscription payments; we never see your card number. Google is involved if you sign in with Google."],
      ["Outbound emails and your customers", "Customer details belong to you, and only your account can see them. When you send emails from Bullpen or turn on Autopilot auto-send, Resend processes the recipient address, subject, and message on your behalf, and bounce or complaint webhooks suppress affected addresses automatically. You are responsible for contacting recipients lawfully and honoring opt-out or deletion requests."],
      ["Cookies", "We use essential cookies to keep you signed in and remember your active workspace, and browser storage for your light/dark theme choice and pre-signup handoff."],
      ["Export and deletion", `You can export all workspace data as JSON or permanently delete your account and all hosted pages, quotes, and records directly from the Account screen. For any privacy request, email ${SUPPORT_EMAIL}.`],
    ]} />
  );
}
