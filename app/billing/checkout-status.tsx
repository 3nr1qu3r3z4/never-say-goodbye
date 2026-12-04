"use client";

import { useEffect, useState } from "react";

type CheckoutState = {
  status: string;
  productKey: string;
  error?: string;
};

export default function CheckoutStatus({ sessionId }: { sessionId: string }) {
  const [state, setState] = useState<CheckoutState | null>(null);

  useEffect(() => {
    let active = true;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      attempts += 1;
      try {
        const response = await fetch(`/api/billing/checkout-status?session_id=${encodeURIComponent(sessionId)}`, {
          cache: "no-store",
        });
        const data = await response.json() as CheckoutState;
        if (!active) return;
        setState(data);
        if (response.ok && data.status === "pending" && attempts < 20) {
          timer = setTimeout(poll, 1500);
        }
      } catch {
        if (active) setState({ status: "unavailable", productKey: "", error: "Could not reach the payment status service." });
      }
    };
    void poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [sessionId]);

  const confirmed = state?.status === "active" || state?.status === "paid" || state?.status === "past_due";
  const failed = state?.status === "failed" || state?.status === "expired" || state?.status === "canceled";
  return (
    <section aria-live="polite" className="mt-8 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 text-left">
      {confirmed ? (
        <>
          <h2 className="font-serif text-2xl text-white">Payment confirmed</h2>
          <p className="mt-3 leading-7 text-slate-300">{state?.status === "past_due" ? "Your purchase is active on this account, but your subscription payment needs attention." : "Your purchase is active on this account."}</p>
        </>
      ) : failed ? (
        <>
          <h2 className="font-serif text-2xl text-white">Purchase not active</h2>
          <p className="mt-3 leading-7 text-slate-300">No entitlement was granted. You can return to pricing and try again.</p>
        </>
      ) : state?.error ? (
        <>
          <h2 className="font-serif text-2xl text-white">Unable to verify this checkout</h2>
          <p className="mt-3 leading-7 text-slate-300">Sign in to the purchasing account or return to membership pricing.</p>
        </>
      ) : (
        <>
          <h2 className="font-serif text-2xl text-white">Confirming your payment</h2>
          <p className="mt-3 leading-7 text-slate-300">Your entitlement will appear as soon as Stripe confirms the signed payment event.</p>
        </>
      )}
    </section>
  );
}
