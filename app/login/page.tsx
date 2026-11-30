import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";
import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Sign In | Never Say Goodbye",
  description: "Sign in to your Moment Maker account.",
};
export const instant = false;

export default async function LoginPage() {
  if (await getCurrentUser()) redirect(momentsForUsEnabled() ? "/moments-for-us" : "/dashboard");
  return <LoginForm />;
}
