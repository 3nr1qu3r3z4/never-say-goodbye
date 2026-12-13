"use client";

import Link from "next/link";
import Image from "next/image";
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
    <div className="flex items-center gap-4">
      <Link href="/" aria-label="Never Say Goodbye">
        <Image src="/logo.png" alt="" width={44} height={44} className="h-11 w-11" />
      </Link>
      <form action={action} aria-label={label} className="flex min-h-11 items-center font-sans text-sm font-medium text-slate-400">
        {supportedLanguages.map((value, index) => (
          <Fragment key={value}>
            {index > 0 && <span aria-hidden="true">&nbsp;|&nbsp;</span>}
            <button type="submit" name="language" value={value} lang={value} aria-pressed={language === value} className="transition hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]" disabled={pending}>{languageNames[value]}</button>
          </Fragment>
        ))}
        {state.error && <span role="alert">{state.error}</span>}
      </form>
    </div>
  );
}
