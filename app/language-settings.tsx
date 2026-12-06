"use client";

import { useActionState, useState } from "react";
import { saveLanguage } from "@/app/actions/language";
import { isLanguage, languageNames, supportedLanguages, type Language } from "@/lib/language";
import type { Translation } from "@/lib/translations";

export default function LanguageSettings({ language, messages }: {
  language: Language;
  messages: Translation["languageSettings"];
}) {
  const [state, action, pending] = useActionState(saveLanguage, {});
  const [selection, setSelection] = useState(language);

  return (
    <section className="mt-9 rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-9">
      <h2 className="font-serif text-2xl text-white">{messages.title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-300">{messages.description}</p>
      <form action={action} className="mt-5">
        <label className="block text-sm font-semibold text-[color:var(--nsg-accent-light)]">
          {messages.title}
          <select name="language" value={selection} onChange={(event) => {
            if (!isLanguage(event.target.value)) throw new Error("Unsupported language selection");
            setSelection(event.target.value);
          }} disabled={pending} className="mt-2 block min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/20 bg-[color:var(--nsg-background)] px-4 text-sm text-white">
            {supportedLanguages.map((value) => <option key={value} value={value}>{languageNames[value]}</option>)}
          </select>
        </label>
        {state.error && <p role="alert" className="mt-4 text-sm text-red-300">{state.error}</p>}
        {state.savedLanguage === selection && <p role="status" className="mt-4 text-sm text-emerald-300">{messages.saved}</p>}
        <button type="submit" disabled={pending} className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-7 py-3 text-sm font-semibold text-[color:var(--nsg-background)] disabled:opacity-60">
          {pending ? messages.saving : messages.save}
        </button>
      </form>
    </section>
  );
}
