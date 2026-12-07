import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getEditableFutureMoment } from "@/lib/future-moment-edit";
import { saveFutureMoment } from "@/app/actions/moments";
import { getRequestLanguage } from "@/lib/request-language";
import { momentEditMessages } from "@/lib/locales/moment-edit";
import SharedMomentEditor from "@/app/moments/[id]/edit/shared-moment-editor";

export async function generateMetadata(): Promise<Metadata> {
  const messages = momentEditMessages[await getRequestLanguage()];
  const title = messages.futureMetadata;
  const description = messages.futureMetadataDescription;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function EditFutureMomentPage({ params }: { params: Promise<{ id: string; momentId: string }> }) {
  const user = await getCurrentUser();
  if (!user) notFound();
  const { id, momentId } = await params;
  const moment = await getEditableFutureMoment(user.id, momentId, id);
  if (!moment) notFound();
  const messages = momentEditMessages[user.preferredLanguage];

  return <main lang={user.preferredLanguage} className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
    <div className="mx-auto max-w-3xl">
      <Link href={`/future-moment-maker/${encodeURIComponent(id)}`} className="text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">{messages.futureBack}</Link>
      <h1 className="mt-8 font-serif text-4xl text-white">{messages.futureHeading}</h1>
      <p className="mt-4 text-sm text-slate-400">{messages.futureIntro}</p>
      <SharedMomentEditor moment={moment} language={user.preferredLanguage} saveAction={saveFutureMoment} />
    </div>
  </main>;
}
