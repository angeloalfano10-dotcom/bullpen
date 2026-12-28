import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Sign up", robots: { index: false, follow: false } };
export default function Signup() {
  return <AuthForm start="signup" />;
}
