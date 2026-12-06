import type { Metadata } from "next";
import ResetForm from "./reset-form";
import { Suspense } from "react";
import { getRequestLanguage } from "@/lib/request-language";

export const metadata: Metadata = {
  title: "Reset Password | Never Say Goodbye",
  referrer: "no-referrer",
};

export default function ResetPasswordPage() {
  return <Suspense fallback={null}><Content /></Suspense>;
}

async function Content() {
  return <ResetForm language={await getRequestLanguage()} />;
}
