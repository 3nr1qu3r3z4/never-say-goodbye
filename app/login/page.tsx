import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getUserStartPage } from "@/lib/start-page";
import { getGuestLanguage } from "@/lib/request-language";
import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Sign In | Never Say Goodbye",
  description: "Sign in to your Moment Maker account.",
};
export const instant = false;

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(await getUserStartPage(user.id));
  return <LoginForm language={await getGuestLanguage()} />;
}
