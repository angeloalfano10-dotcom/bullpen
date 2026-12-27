import { Legal } from "@/components/legal";

export const metadata = { title: "Terms · Bullpen" };
export default function Terms() {
  return (
    <Legal title="Terms of service" sections={[
      ["What this is", "Bullpen helps you plan and launch a small online business with the help of AI. You must be at least 18, or have a parent or guardian's permission."],
      ["No promises about money", "We do not guarantee signups, sales or income. What you earn, if anything, depends on you and your market."],
      ["AI output", "AI can be wrong. Check facts, prices, names and legal points before you rely on them or publish them."],
      ["Your content and pages", "What you make is yours. You are responsible for it. Do not publish anything illegal, misleading or that infringes others' rights, and only email people who asked to hear from you. We may remove pages or close accounts that break these rules."],
      ["Plans and payment", "Free accounts have a monthly limit of AI actions. Pro is billed monthly in advance through Stripe and renews until you cancel. You can cancel any time from the Account screen and keep Pro until the end of the paid month. Contact us about refunds."],
      ["The service", "The service is provided as it is and may change or be unavailable at times. To the extent the law allows, our liability is limited to what you paid us in the last three months."],
      ["Contact", "Reach us using the address on your payment receipt."],
    ]} />
  );
}
