import { Legal } from "@/components/legal";

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@bullpen.app";

export const metadata = { title: "Terms" };
export default function Terms() {
  return (
    <Legal title="Terms of service" sections={[
      ["What this is", "Bullpen helps you start a new business or scale an existing one with the help of AI, hosted websites, CRM tools, online quotes, and optional outbound email automation. You must be at least 18, or have a parent or guardian's permission."],
      ["No promises about money", "We do not guarantee signups, replies, sales, or income. What you earn, if anything, depends on your offer, execution, and market."],
      ["AI output", "AI can be wrong. Review facts, pricing, terms, claims, and outreach before relying on them, publishing them, or enabling automatic sending."],
      ["Your content, pages, and emails", "What you make is yours, and you are responsible for it. Do not publish anything illegal, misleading, or infringing. When sending emails manually or via Autopilot, you are responsible for complying with applicable commercial email and privacy laws (such as CAN-SPAM, GDPR, and PECR), using an authorized sender domain, and honoring opt-out requests. We may suspend sending, remove pages, or close accounts that generate abuse or break these rules."],
      ["Plans, weighted actions, and payment", "Free accounts include a monthly allowance of AI actions across all workspaces; heavier workflows such as multi-department sprints, lead searches, and Nightshifts use more actions per run as shown in your Account screen. Pro unlocks higher monthly action capacity, Daily Nightshift Autopilot, multiple business workspaces, custom domains, and hosted page badge removal. Pro is billed monthly in advance through Stripe and renews until you cancel from Account."],
      ["Data export and account deletion", "You can export your workspace data as JSON or delete your account and stored business records at any time from your Account screen. Cancelling a paid subscription must be done via Manage billing before deletion if you want to stop future renewals."],
      ["The service", "The service is provided as it is and may change or be unavailable at times. To the extent the law allows, our liability is limited to what you paid us in the last three months."],
      ["Contact", `Reach us at ${SUPPORT_EMAIL}.`],
    ]} />
  );
}
