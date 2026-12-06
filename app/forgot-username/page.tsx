import type { Metadata } from "next";
import RecoveryForm from "@/app/account-recovery/recovery-form";
import { Suspense } from "react";
import { getRequestLanguage } from "@/lib/request-language";

export const metadata: Metadata = { title: "Forgot Username | Never Say Goodbye" };

export default function ForgotUsernamePage() {
  return <Suspense fallback={null}><Content /></Suspense>;
}

async function Content() {
  return <RecoveryForm purpose="username" language={await getRequestLanguage()} />;
}
