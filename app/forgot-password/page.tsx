import type { Metadata } from "next";
import RecoveryForm from "@/app/account-recovery/recovery-form";
import { Suspense } from "react";
import { getRequestLanguage } from "@/lib/request-language";
import { recoveryMessages } from "@/lib/locales/recovery";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = recoveryMessages[await getRequestLanguage()].forgotPasswordMetadata;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

export default function ForgotPasswordPage() {
  return <Suspense fallback={null}><Content /></Suspense>;
}

async function Content() {
  return <RecoveryForm purpose="password" language={await getRequestLanguage()} />;
}
