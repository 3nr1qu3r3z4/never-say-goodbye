"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Language } from "@/lib/language";
import { dashboardMessages } from "@/lib/locales/dashboard";

export default function SignupWelcome({ language }: { language: Language }) {
  const searchParams = useSearchParams();
  const text = dashboardMessages[language];

  if (searchParams.get("welcome") !== "1") {
    return null;
  }

  return (
    <section
      aria-labelledby="signup-welcome-heading"
      className="mx-auto mt-8 flex max-w-6xl flex-col gap-5 rounded-2xl border border-[color:var(--nsg-accent)]/30 bg-white/[0.04] px-6 py-5 shadow-lg shadow-black/10 sm:mx-8 sm:flex-row sm:items-center sm:justify-between sm:px-7"
    >
      <div>
        <h2
          id="signup-welcome-heading"
          className="font-serif text-xl text-white sm:text-2xl"
        >
          {text.signupWelcome}
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-400">
          {text.signupIntro}
        </p>
      </div>
      <Link
        href="/create-moment"
        className="inline-flex min-h-12 items-center justify-center self-start rounded-full bg-[color:var(--nsg-accent)] px-6 py-3 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] sm:self-auto"
      >
        {text.signupAction}
      </Link>
    </section>
  );
}
