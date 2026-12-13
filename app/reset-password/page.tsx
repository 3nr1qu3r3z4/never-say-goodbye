import type { Metadata } from "next";
import ResetForm from "./reset-form";
import { Suspense } from "react";
import { getRequestLanguage } from "@/lib/request-language";
import { recoveryMessages } from "@/lib/locales/recovery";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = recoveryMessages[await getRequestLanguage()].resetMetadata;
  return { title, description, openGraph: { title, description }, twitter: { title, description }, referrer: "no-referrer" };
}

export default function ResetPasswordPage() {
  return <Suspense fallback={null}><Content /></Suspense>;
}

async function Content() {
  return <ResetForm language={await getRequestLanguage()} />;
}
