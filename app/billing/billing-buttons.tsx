"use client";

import { useActionState } from "react";
import { beginCheckout, cancelMembership, type BillingActionState } from "@/app/actions/billing";
import type { BillingProductKey } from "@/lib/billing-catalog";
import type { Language } from "@/lib/language";
import { billingMessages } from "@/lib/locales/billing";

const buttonStyle = "mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-5 text-center text-sm font-semibold text-[color:var(--nsg-background)] hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] disabled:cursor-wait disabled:opacity-60";

export function CheckoutButton({ product, label, language = "en" }: {
  product: BillingProductKey;
  label: string;
  language?: Language;
}) {
  const [state, action, pending] = useActionState(beginCheckout, {} satisfies BillingActionState);
  return (
    <form action={action} className="mt-auto">
      <input type="hidden" name="product" value={product} />
      <button type="submit" className={buttonStyle} disabled={pending}>
        {pending ? billingMessages[language].connecting : label}
      </button>
      {state.error && <p role="alert" className="mt-3 text-sm text-rose-300">{state.error}</p>}
    </form>
  );
}

export function CancelMembershipButton({ cancelAtPeriodEnd, language = "en" }: { cancelAtPeriodEnd: boolean; language?: Language }) {
  const [state, action, pending] = useActionState(cancelMembership, {} satisfies BillingActionState);
  const messages = billingMessages[language];
  if (cancelAtPeriodEnd) {
    return <p className="mt-5 text-sm text-slate-300">{messages.cancellationSet}</p>;
  }
  return (
    <form action={action} className="mt-6 space-y-3">
      <label className="flex items-start gap-3 text-sm leading-6 text-slate-300">
        <input type="checkbox" name="confirm" required onInvalid={(event) => event.currentTarget.setCustomValidity(messages.confirmRequired)} onInput={(event) => event.currentTarget.setCustomValidity("")} className="mt-1 accent-[color:var(--nsg-accent)]" />
        {messages.confirmCancellation}
      </label>
      <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--nsg-border)]/20 px-5 text-sm font-semibold text-slate-200 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] disabled:cursor-wait disabled:opacity-60">
        {pending ? messages.cancelling : messages.cancel}
      </button>
      {state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
      {state.success && <p role="status" className="text-sm text-emerald-300">{state.success}</p>}
    </form>
  );
}
