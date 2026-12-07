"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useErrorLanguage, useErrorTitle } from "./error-language";
import { errorMessages } from "@/lib/locales/errors";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const language = useErrorLanguage();
  const messages = errorMessages[language];
  useErrorTitle(messages.errorMetadata);
  useEffect(() => {
    console.error("[app] Could not render page.", error);
  }, [error]);

  return (
    <main lang={language} className="flex min-h-[50vh] flex-col items-center justify-center px-6 py-16 text-center text-slate-100">
      <h1 className="font-serif text-3xl text-white">{messages.errorTitle}</h1>
      <p className="mt-4 text-slate-300">{messages.errorDescription}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-5">
        <button type="button" onClick={retry} className="min-h-11 font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4">{messages.retry}</button>
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4">{messages.home}</Link>
      </div>
    </main>
  );
}
