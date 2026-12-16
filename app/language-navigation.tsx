"use client";

import { Fragment, useActionState } from "react";
import { saveLanguage } from "@/app/actions/language";
import { languageNames, supportedLanguages, type Language } from "@/lib/language";

export default function LanguageNavigation({ language, label }: {
  language: Language;
  label: string;
}) {
  const [state, action, pending] = useActionState(saveLanguage, {});
  return (
      <form action={action} aria-label={label} className="flex min-h-11 flex-wrap items-center font-sans text-sm font-medium text-slate-200">
        {supportedLanguages.map((value, index) => (
          <Fragment key={value}>
            {index > 0 && <span aria-hidden="true">&nbsp;|&nbsp;</span>}
            <button type="submit" name="language" value={value} lang={value} aria-pressed={language === value} className="inline-flex min-h-11 items-center transition hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]" disabled={pending}>{languageNames[value]}</button>
          </Fragment>
        ))}
        {state.error && <span role="alert" className="basis-full">{state.error}</span>}
      </form>
  );
}
