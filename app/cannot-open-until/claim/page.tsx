import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import ClaimForm from "./claim-form";
import { getRequestLanguage } from "@/lib/request-language";
import { cannotOpenUntilMessages } from "@/lib/locales/cannot-open-until";

export async function generateMetadata(): Promise<Metadata> {
  const m = cannotOpenUntilMessages[await getRequestLanguage()];
  const title = `${m.claimTitle} | Never Say Goodbye`;
  return { title, description: m.claimDescription, openGraph: { title, description: m.claimDescription }, twitter: { title, description: m.claimDescription } };
}

export const instant = false;

export default async function ClaimPage() {
  const user = await getCurrentUser();
  if (!cannotOpenUntilEnabled(user?.id)) notFound();
  const language = user?.preferredLanguage ?? await getRequestLanguage();
  const m = cannotOpenUntilMessages[language];
  return <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-12 text-slate-100">
    <div className="mx-auto max-w-xl">
      <h1 className="font-serif text-4xl text-white">{m.claimTitle}</h1>
      <ClaimForm signedIn={Boolean(user)} language={language} />
    </div>
  </main>;
}
