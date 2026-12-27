import { Legal } from "@/components/legal";

export const metadata = { title: "Privacy · Bullpen" };
export default function Privacy() {
  return (
    <Legal title="Privacy policy" sections={[
      ["What we keep", "Your email and sign-in details, what you type and what is made for you, your page, and the emails people leave on it."],
      ["Why", "To run your account, show your work, take payment and keep the service safe. We do not sell your data or show adverts."],
      ["Who processes it", "Netlify hosts the site, accounts and data. OpenRouter and the AI model provider it routes to process what you send to the team. Stripe handles payments; we never see your card number. Google is involved if you sign in with Google."],
      ["People who join your list", "Their emails belong to your project. You are responsible for using them lawfully and removing them if they ask."],
      ["Cookies", "We use cookies only to keep you signed in, and your browser remembers your light or dark choice."],
      ["Your choices", "You can delete your work from the Account screen. To delete your account entirely, or get a copy of your data, contact us using the address on your payment receipt."],
    ]} />
  );
}
