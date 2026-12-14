import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getRequestLanguage } from "@/lib/request-language";
import { getTranslations } from "@/lib/translations";
import LanguageNavigation from "./language-navigation";

export async function generateMetadata(): Promise<Metadata> {
  const { title, motto, preserve, share } = getTranslations(await getRequestLanguage()).homepage;
  const description = `${motto} ${preserve} ${share}`;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

async function HomepageAccountActions() {
  const user = await getCurrentUser();
  const messages = getTranslations(await getRequestLanguage());
  return (
    <div className="mt-6 flex w-full max-w-xl flex-col justify-center gap-4 sm:flex-row">
      {!user && (
        <Link
          href="/signup"
          className="rounded-full bg-[color:var(--nsg-accent)] px-8 py-4 text-sm font-semibold tracking-wide text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
        >
          {messages.navigation.createLegacy}
        </Link>
      )}
      <Link
        href="/search"
        className={user
          ? "rounded-full bg-[color:var(--nsg-accent)] px-8 py-4 text-sm font-semibold tracking-wide text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
          : "rounded-full border border-[color:var(--nsg-accent)]/60 px-8 py-4 text-sm font-semibold tracking-wide text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"}
      >
        {messages.homepage.find}
      </Link>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={null}><HomepageContent /></Suspense>;
}

async function HomepageContent() {
  const language = await getRequestLanguage();
  const messages = getTranslations(language).homepage;
  return (
    <main lang={language} className="overflow-hidden bg-[color:var(--nsg-background)] text-slate-100">
      <section className="relative isolate flex min-h-[92svh] flex-col items-center justify-center px-6 pt-8 pb-32 text-center [--color-slate-200:#e2e8f0] [--color-slate-400:#cbd5e1] [--nsg-accent:#d1aa4b] [--nsg-accent-light:#f2d89a] [--nsg-accent-hover:#e3bd5c] [--nsg-background:#0f172a] sm:px-8 sm:pt-8 sm:pb-32">
        <Image
          src="/images/sunset-field.png"
          alt=""
          fill
          preload
          sizes="100vw"
          className="-z-20 object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[#080f1d]/80"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-px bg-gradient-to-r from-transparent via-[color:var(--nsg-accent)]/40 to-transparent"
        />

        <h1>
          <Image
            src="/logo.png"
            alt="Never Say Goodbye"
            width={271}
            height={276}
            preload
            unoptimized
            className="h-auto w-[15.25rem] sm:w-[19rem]"
          />
        </h1>
        <div className="mt-2 font-serif font-normal text-slate-200">
          <p className="text-xl leading-relaxed sm:text-2xl md:text-3xl">
            {messages.familyMedia}
          </p>
          <p className="mt-1 text-lg leading-relaxed sm:text-xl md:text-2xl">
            {messages.builtForFamilies}<br />
            {messages.notForFollowers}
          </p>
        </div>
        <Suspense fallback={null}>
          <HomepageAccountActions />
        </Suspense>
        <p className="mt-4 text-sm text-slate-400">
          {messages.notReady}<br />
          <Link
            href="/about"
            className="font-medium text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 transition hover:text-white"
          >
            {messages.learnWhy}
          </Link>
        </p>
        <p className="mt-5 text-sm text-slate-400">
          {messages.learnHow}<br />
          <Link
            href="/what-nsg-offers"
            className="font-medium text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 transition hover:text-white"
          >
            {messages.connected}
          </Link>
        </p>
        <LanguageNavigation language={language} label={getTranslations(language).navigation.language} />
      </section>

    </main>
  );
}
