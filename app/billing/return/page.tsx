import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import CheckoutStatus from "@/app/billing/checkout-status";

export const metadata: Metadata = {
  title: "Payment Status | Never Say Goodbye",
};

type BillingReturnPageProps = {
  searchParams: Promise<{ session_id?: string }>;
};

export default function BillingReturnPage({ searchParams }: BillingReturnPageProps) {
  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-16 text-slate-100">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--nsg-accent)]">Secure checkout</p>
        <h1 className="mt-4 font-serif text-4xl text-white">Payment status</h1>
        <Suspense fallback={<p className="mt-6 leading-7 text-slate-300">Checking your payment status...</p>}>
          <CheckoutResult searchParams={searchParams} />
        </Suspense>
        <Link href="/my-profile/membership" className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--nsg-border)]/20 px-5 text-sm font-semibold text-slate-200 hover:bg-white/5">
          Return to Membership &amp; Usage
        </Link>
      </div>
    </main>
  );
}

async function CheckoutResult({ searchParams }: BillingReturnPageProps) {
  await requireUser();
  const sessionId = (await searchParams).session_id;
  return (
    sessionId && sessionId.length <= 255
      ? <CheckoutStatus sessionId={sessionId} />
      : <p className="mt-6 leading-7 text-slate-300">We could not verify the checkout session for this account.</p>
  );
}
