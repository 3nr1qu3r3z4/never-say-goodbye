import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import CheckoutStatus from "@/app/billing/checkout-status";
import { billingStatusMessages } from "@/lib/locales/billing-status";
import { metadataMessages } from "@/lib/locales/metadata";
import { getRequestLanguage } from "@/lib/request-language";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getRequestLanguage()].billingReturn;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

type BillingReturnPageProps = {
  searchParams: Promise<{ session_id?: string }>;
};

export default function BillingReturnPage({ searchParams }: BillingReturnPageProps) {
  return <Suspense fallback={null}><BillingReturnContent searchParams={searchParams} /></Suspense>;
}

async function BillingReturnContent({ searchParams }: BillingReturnPageProps) {
  const user = await requireUser();
  const messages = billingStatusMessages[user.preferredLanguage];
  return (
    <main lang={user.preferredLanguage} className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-16 text-slate-100">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--nsg-accent)]">{messages.secure}</p>
        <h1 className="mt-4 font-serif text-4xl text-white">{messages.title}</h1>
        <Suspense fallback={<p className="mt-6 leading-7 text-slate-300">{messages.checking}</p>}>
          <CheckoutResult searchParams={searchParams} language={user.preferredLanguage} />
        </Suspense>
        <Link href="/my-profile/membership" className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--nsg-border)]/20 px-5 text-sm font-semibold text-slate-200 hover:bg-white/5">
          {messages.returnToMembership}
        </Link>
      </div>
    </main>
  );
}

async function CheckoutResult({ searchParams, language }: BillingReturnPageProps & { language: import("@/lib/language").Language }) {
  const sessionId = (await searchParams).session_id;
  return (
    sessionId && sessionId.length <= 255
      ? <CheckoutStatus sessionId={sessionId} language={language} />
      : <p className="mt-6 leading-7 text-slate-300">{billingStatusMessages[language].invalid}</p>
  );
}
