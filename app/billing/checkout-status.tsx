"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/lib/language";
import { billingStatusMessages } from "@/lib/locales/billing-status";

type CheckoutState = {
  status: string;
  productKey: string;
  error?: string;
};

export default function CheckoutStatus({ sessionId, language }: { sessionId: string; language: Language }) {
  const [state, setState] = useState<CheckoutState | null>(null);
  const messages = billingStatusMessages[language];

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
        setState(response.status >= 500
          ? { status: "unavailable", productKey: "", error: messages.unreachable }
          : data);
        if (response.ok && data.status === "pending" && attempts < 20) {
          timer = setTimeout(poll, 1500);
        }
      } catch (error) {
        if (active) {
          console.error("Could not load checkout status.", error);
          setState({ status: "unavailable", productKey: "", error: messages.unreachable });
        }
      }
    };
    void poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [sessionId, messages.unreachable]);

  const confirmed = state?.status === "active" || state?.status === "paid" || state?.status === "past_due";
  const failed = state?.status === "failed" || state?.status === "expired" || state?.status === "canceled";
  return (
    <section aria-live="polite" className="mt-8 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 text-left">
      {confirmed ? (
        <>
          <h2 className="font-serif text-2xl text-white">{messages.confirmed}</h2>
          <p className="mt-3 leading-7 text-slate-300">{state?.status === "past_due" ? messages.pastDue : messages.active}</p>
        </>
      ) : failed ? (
        <>
          <h2 className="font-serif text-2xl text-white">{messages.notActive}</h2>
          <p className="mt-3 leading-7 text-slate-300">{messages.noEntitlement}</p>
        </>
      ) : state?.error ? (
        <>
          <h2 className="font-serif text-2xl text-white">{messages.unable}</h2>
          <p className="mt-3 leading-7 text-slate-300">{state.error === messages.unreachable ? messages.unreachable : messages.signIn}</p>
        </>
      ) : (
        <>
          <h2 className="font-serif text-2xl text-white">{messages.confirming}</h2>
          <p className="mt-3 leading-7 text-slate-300">{messages.pending}</p>
        </>
      )}
    </section>
  );
}
