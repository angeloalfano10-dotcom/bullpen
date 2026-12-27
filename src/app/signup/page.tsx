import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Sign up" };
export default function Signup() {
  return <AuthForm start="signup" />;
}
