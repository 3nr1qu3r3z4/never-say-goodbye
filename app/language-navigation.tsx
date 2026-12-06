"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useActionState } from "react";
import { saveLanguage } from "@/app/actions/language";
import { languageNames, supportedLanguages, type Language } from "@/lib/language";

export default function LanguageNavigation({ language, label, className }: {
  language: Language;
  label: string;
  className: string;
}) {
  const pathname = usePathname();
  const [state, action, pending] = useActionState(saveLanguage, {});

  if (pathname !== "/") {
    return <Link href="/" className={className}>Never Say Goodbye</Link>;
  }

  return (
    <form action={action} aria-label={label} className={className}>
      {supportedLanguages.map((value, index) => (
        <Fragment key={value}>
          {index > 0 && <span aria-hidden="true">&nbsp;|&nbsp;</span>}
          <button type="submit" name="language" value={value} lang={value} aria-pressed={language === value} className={language === value ? "underline underline-offset-4" : ""} disabled={pending}>{languageNames[value]}</button>
        </Fragment>
      ))}
      {state.error && <span role="alert">{state.error}</span>}
    </form>
  );
}
