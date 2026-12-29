"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";
import PasswordInput from "@/app/password-input";
import type { Language } from "@/lib/language";
import { authMessages } from "@/lib/locales/auth";
import { signupVerificationMessages } from "@/lib/locales/signup-verification";

const inputClassName =
  "min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20";

export default function LoginForm({ language }: { language: Language }) {
  const [formState, formAction, isPending] = useActionState(loginAction, {});
  const messages = authMessages[language];

  return (
    <main lang={language} className="relative flex min-h-screen items-center overflow-hidden bg-[color:var(--nsg-background)] px-5 py-12 text-slate-100 sm:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--nsg-accent)_12%,transparent),transparent_58%)]"
      />
      <div className="relative mx-auto w-full max-w-xl">
        <Link
          href="/"
          className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 transition hover:text-[color:var(--nsg-accent-light)]"
        >
          Never Say Goodbye
        </Link>
        <section className="mt-10 rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 shadow-2xl shadow-black/20 sm:mt-14 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {messages.welcome}
          </p>
          <h1 className="mt-3 font-serif text-3xl text-white sm:text-4xl">
            {messages.heading}
          </h1>
          <p className="mt-3 leading-7 text-slate-400">
            {messages.introduction}
          </p>

          <form action={formAction} className="mt-8 space-y-5">
            <div>
              <label htmlFor="login-identifier" className="block text-sm text-slate-300">
                {messages.username}
              </label>
              <input
                id="login-identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                required
                onInvalid={(event) => event.currentTarget.setCustomValidity(messages.errors.loginMissing)}
                onInput={(event) => event.currentTarget.setCustomValidity("")}
                className={`mt-2 ${inputClassName}`}
              />
              <p className="mt-2 text-xs text-slate-400">
                {messages.usernameHint}
              </p>
            </div>
            <div>
              <label
                htmlFor="login-password"
                className="block text-sm text-slate-300"
              >
                {messages.password}
              </label>
              <PasswordInput
                id="login-password"
                name="password"
                visibilityLabel="password"
                showLabel={messages.showPassword}
                hideLabel={messages.hidePassword}
                autoComplete="current-password"
                required
                onInvalid={(event) => event.currentTarget.setCustomValidity(messages.errors.loginMissing)}
                onInput={(event) => event.currentTarget.setCustomValidity("")}
                wrapperClassName="mt-2"
                className={inputClassName}
              />
            </div>
            {formState.error && (
              <p role="alert" className="text-sm text-rose-300">
                {formState.error}
              </p>
            )}
            <button
              type="submit"
              disabled={isPending}
              className="min-h-12 w-full rounded-full bg-[color:var(--nsg-accent)] px-6 py-3 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] disabled:cursor-wait disabled:opacity-70"
            >
              {isPending ? messages.signingIn : messages.signIn}
            </button>
          </form>

          <div className="mt-5 flex flex-col items-center gap-2 text-sm">
            <Link href="/forgot-username" className="text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 hover:text-white">
              {messages.forgotUsername}
            </Link>
            <Link href="/forgot-password" className="text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 hover:text-white">
              {messages.forgotPassword}
            </Link>
            <Link href="/verify-email" className="text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 hover:text-white">
              {signupVerificationMessages[language].resend}
            </Link>
          </div>

          <p className="mt-6 text-center text-sm text-slate-400">
            {messages.newUser}{" "}
            <Link
              href="/signup"
              className="text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 hover:text-white"
            >
              {messages.becomeMember}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
