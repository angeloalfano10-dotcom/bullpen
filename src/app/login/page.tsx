import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Log in · Bullpen" };
export default function Login() {
  return <AuthForm start="login" />;
}
