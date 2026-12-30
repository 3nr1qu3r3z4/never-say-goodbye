"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { confirmAccountEmailChange } from "@/app/actions/account-email-change";
import type { Language } from "@/lib/language";
import { accountEmailChangeMessages } from "@/lib/locales/account-email-change";

export default function ConfirmEmailForm({ language }: { language: Language }) {
  const m = accountEmailChangeMessages[language];
  const [state, action, pending] = useActionState(confirmAccountEmailChange, {});
  const [token, setToken] = useState<string | null>(null);
  const read = useRef(false);
  useEffect(() => {
    if (read.current) return;
    read.current = true;
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    window.history.replaceState(null, "", window.location.pathname);
    setToken(value);
  }, []);
  return <main className="mx-auto max-w-xl px-5 py-12 text-slate-100">
    <h1 className="font-serif text-3xl text-white">{m.confirmTitle}</h1>
    {state.success ? <div className="mt-5 space-y-4"><p role="status">{m.success}</p><Link className="underline" href="/login">{m.signIn}</Link></div> :
      <><p className="mt-5">{m.confirmDescription}</p>
      {token === "" && <p role="alert" className="mt-4 text-rose-300">{m.invalidLink}</p>}
      {token && <form action={action} className="mt-5 space-y-4">
        <input type="hidden" name="token" value={token} />
        {state.error && <p role="alert" className="text-rose-300">{state.error}</p>}
        <button type="submit" disabled={pending} className="min-h-12 rounded-full bg-[color:var(--nsg-accent)] px-6 font-semibold text-[color:var(--nsg-background)] disabled:opacity-50">{pending ? m.confirming : m.confirm}</button>
      </form>}</>}
  </main>;
}
