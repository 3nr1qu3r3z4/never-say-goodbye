import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAccessibleMoment } from "@/lib/moment-access";
import { getRequestLanguage } from "@/lib/request-language";
import { momentEditMessages } from "@/lib/locales/moment-edit";
import SharedMomentEditor from "./shared-moment-editor";

export async function generateMetadata(): Promise<Metadata> {
  const messages = momentEditMessages[await getRequestLanguage()];
  const title = messages.sharedMetadata;
  const description = messages.sharedMetadataDescription;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function EditSharedMomentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) notFound();
  const { id } = await params;
  const moment = await getAccessibleMoment(user.id, id, false);
  if (!moment?.isAuthor) notFound();
  const messages = momentEditMessages[user.preferredLanguage];

  return (
    <main lang={user.preferredLanguage} className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <Link href={`/moments/${encodeURIComponent(moment.id)}`} className="text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">
          {messages.back}
        </Link>
        <h1 className="mt-8 font-serif text-4xl text-white">{messages.sharedHeading}</h1>
        <p className="mt-4 text-sm text-slate-400">{messages.sharedIntro}</p>
        <SharedMomentEditor language={user.preferredLanguage} moment={{ id: moment.id, title: moment.title, story: moment.story, tags: moment.tags, updatedAt: moment.updatedAt }} />
      </div>
    </main>
  );
}
