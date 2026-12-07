import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isCheckoutEnabled } from "@/lib/checkout-enabled";
import { getGuestLanguage } from "@/lib/request-language";
import { metadataMessages } from "@/lib/locales/metadata";
import SignupForm from "./signup-form";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getGuestLanguage()].signup;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return <SignupForm checkoutEnabled={isCheckoutEnabled()} language={await getGuestLanguage()} />;
}
