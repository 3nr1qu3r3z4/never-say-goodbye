"use client";

import { useActionState } from "react";
import { requestAccountEmailChange } from "@/app/actions/account-email-change";
import type { Language } from "@/lib/language";
import { accountEmailChangeMessages } from "@/lib/locales/account-email-change";

export default function AccountEmailForm({ language }: { language: Language }) {
  const m = accountEmailChangeMessages[language];
  const [state, action, pending] = useActionState(requestAccountEmailChange, {});
  return <form action={action} className="mt-6 space-y-4 rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-9">
    <h2 className="font-serif text-2xl text-white">{m.title}</h2>
    <p className="text-sm text-slate-300">{m.description}</p>
    <label className="block text-sm">{m.email}<input type="email" name="email" maxLength={254} required autoComplete="email" className="mt-2 block min-h-12 w-full rounded-xl border border-white/20 bg-slate-950/50 px-4" /></label>
    <label className="block text-sm">{m.password}<input type="password" name="password" maxLength={128} required autoComplete="current-password" className="mt-2 block min-h-12 w-full rounded-xl border border-white/20 bg-slate-950/50 px-4" /></label>
    {state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-emerald-200">{m.sent}</p>}
    <button type="submit" disabled={pending} className="min-h-12 rounded-full bg-[color:var(--nsg-accent)] px-6 font-semibold text-[color:var(--nsg-background)] disabled:opacity-50">{pending ? m.sending : m.send}</button>
  </form>;
}
