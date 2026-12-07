"use client";

import { useActionState } from "react";
import { submitLegacyFrameInterest } from "@/app/actions/legacy-frame";
import type { Language } from "@/lib/language";
import { frameMessages } from "@/lib/locales/legacy-frame";

const inputClassName =
  "min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20";

export default function LegacyFrameWaitlist({ language }: { language: Language }) {
  const messages = frameMessages[language];
  const [state, action, isPending] = useActionState(
    submitLegacyFrameInterest,
    {},
  );

  return (
    <form action={action} className="w-full max-w-md">
      <label htmlFor="frame-interest-email" className="sr-only">
        {messages.email}
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="frame-interest-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder={messages.placeholder}
          onInvalid={(event) => event.currentTarget.setCustomValidity(messages.invalid)}
          onInput={(event) => event.currentTarget.setCustomValidity("")}
          className={inputClassName}
        />
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-6 py-3 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] disabled:cursor-wait disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
        >
          {isPending ? messages.saving : messages.notify}
        </button>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">
        {messages.privacy}
      </p>
      {state.error && (
        <p role="alert" className="mt-3 text-sm text-rose-300">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="mt-3 text-sm text-[color:var(--nsg-accent-light)]">
          {state.success}
        </p>
      )}
    </form>
  );
}
