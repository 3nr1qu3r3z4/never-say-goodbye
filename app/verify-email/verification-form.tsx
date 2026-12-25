"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { activateSignup, resendSignupVerification, type SignupVerificationState } from "@/app/actions/signup-verification";
import RecoveryShell from "@/app/account-recovery/recovery-shell";
import PasswordInput from "@/app/password-input";
import { signupVerificationMessages } from "@/lib/locales/signup-verification";
import { recoveryMessages } from "@/lib/locales/recovery";
import type { Language } from "@/lib/language";

const inputClass = "mt-2 min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white";
const buttonClass = "min-h-12 w-full rounded-full bg-[color:var(--nsg-accent)] px-6 py-3 text-sm font-semibold text-[color:var(--nsg-background)] disabled:opacity-70";

function ResendForm({ language }: { language: Language }) {
  const m = signupVerificationMessages[language];
  const validation = recoveryMessages[language];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, action, pending] = useActionState(async (previousState: SignupVerificationState, form: FormData) => {
    const result = await resendSignupVerification(previousState, form);
    if (result.message && !result.cursor) setPassword("");
    return result;
  }, {});
  return <form action={action} className="mt-6 space-y-4">
    <label className="block text-sm">{m.email}<input className={inputClass} name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.currentTarget.value)} required maxLength={254} onInvalid={(event) => event.currentTarget.setCustomValidity(validation.emailInvalid)} onInput={(event) => event.currentTarget.setCustomValidity("")} /></label>
    <label htmlFor="resend-signup-password" className="block text-sm">{m.password}</label>
    <PasswordInput id="resend-signup-password" name="password" visibilityLabel={m.password} showLabel={m.showPassword} hideLabel={m.hidePassword} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.currentTarget.value)} minLength={8} maxLength={128} required className={inputClass} onInvalid={(event) => event.currentTarget.setCustomValidity(validation.passwordLength)} onInput={(event) => event.currentTarget.setCustomValidity("")} />
    {state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
    {state.message && <p role="status" className="text-sm text-slate-300">{state.message}</p>}
    <button type="submit" className={buttonClass} disabled={pending}>{pending ? m.resending : state.cursor ? m.continueSearchButton : m.resend}</button>
    <p className="text-sm text-slate-400">{m.expiredRegistration} <Link href="/signup" className="underline">{m.signup}</Link></p>
  </form>;
}

export function PendingVerification({ language, deliveryFailed }: { language: Language; deliveryFailed: boolean }) {
  const m = signupVerificationMessages[language];
  return <RecoveryShell title={m.title} description={deliveryFailed ? m.deliveryFailed : m.sent} language={language}>
    <ResendForm language={language} />
  </RecoveryShell>;
}

export default function VerificationForm({ language }: { language: Language }) {
  const m = signupVerificationMessages[language];
  const validation = recoveryMessages[language];
  const [state, action, pending] = useActionState(activateSignup, {});
  const [token, setToken] = useState<string | null>(null);
  const read = useRef(false);
  useEffect(() => {
    const readToken = () => {
      const value = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
      window.history.replaceState(null, "", window.location.pathname);
      setToken(value);
    };
    if (!read.current) {
      read.current = true;
      readToken();
    }
    window.addEventListener("hashchange", readToken);
    return () => window.removeEventListener("hashchange", readToken);
  }, []);
  return <RecoveryShell title={m.title} description={state.success ? m.success : m.description} language={language}>
    {!state.success && <>
      {token && <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="token" value={token} />
        <label htmlFor="verify-signup-password" className="block text-sm">{m.password}</label>
        <PasswordInput id="verify-signup-password" name="password" visibilityLabel={m.password} showLabel={m.showPassword} hideLabel={m.hidePassword} autoComplete="current-password" minLength={8} maxLength={128} required className={inputClass} onInvalid={(event) => event.currentTarget.setCustomValidity(validation.passwordLength)} onInput={(event) => event.currentTarget.setCustomValidity("")} />
        <button type="submit" className={buttonClass} disabled={pending}>{pending ? m.confirming : m.confirm}</button>
      </form>}
      {state.error && <p role="alert" className="mt-4 text-sm text-rose-300">{state.error}</p>}
      {token === "" && <p role="alert" className="mt-4 text-sm text-rose-300">{m.invalid}</p>}
      <ResendForm language={language} />
    </>}
  </RecoveryShell>;
}
