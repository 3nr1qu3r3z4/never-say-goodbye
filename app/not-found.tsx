import type { Metadata } from "next";
import Link from "next/link";
import { errorMessages } from "@/lib/locales/errors";
import { getRequestLanguage } from "@/lib/request-language";

export async function generateMetadata(): Promise<Metadata> {
  const messages = errorMessages[await getRequestLanguage()];
  return { title: messages.notFoundMetadata, description: messages.notFoundDescription };
}

export default async function NotFound() {
  const language = await getRequestLanguage();
  const messages = errorMessages[language];
  return (
    <main lang={language} className="flex min-h-[50vh] flex-col items-center justify-center px-6 py-16 text-center text-slate-100">
      <p className="text-sm font-semibold text-[color:var(--nsg-accent-light)]">404</p>
      <h1 className="mt-4 font-serif text-3xl text-white">{messages.notFoundTitle}</h1>
      <p className="mt-4 text-slate-300">{messages.notFoundDescription}</p>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4">
        {messages.home}
      </Link>
    </main>
  );
}
