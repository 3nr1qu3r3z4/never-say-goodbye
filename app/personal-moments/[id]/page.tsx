import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getPersonalMoments } from "@/lib/personal-moments";
import { getUnreadFamilyFeedActivity } from "@/lib/family-activity";
import MarkFamilyActivityRead from "@/app/mark-family-activity-read";

export const metadata: Metadata = { title: "Personal Moment | Never Say Goodbye" };
export const instant = false;

export default async function PersonalMomentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [moment] = await getPersonalMoments(user.id, id);
  if (!moment) notFound();
  const activities = moment.isAuthor ? [] : await getUnreadFamilyFeedActivity(user.id);
  return <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8">
    <article className="mx-auto max-w-3xl">
      <MarkFamilyActivityRead notificationIds={activities.filter((item) => item.type === "personal_moment_received" && item.entityId === id).map((item) => item.id)} />
      <Link href="/personal-moments" className="text-sm text-[color:var(--nsg-accent-light)] hover:underline">Personal Moments</Link>
      <h1 className="mt-8 break-words font-serif text-4xl text-white">{moment.title}</h1>
      <p className="mt-3 text-sm text-slate-400">{moment.isAuthor ? `For ${moment.recipientName}` : `From ${moment.authorName}`}</p>
      {moment.story && <p className="mt-8 whitespace-pre-wrap break-words leading-7 text-slate-300">{moment.story}</p>}
      {moment.writtenMessage && <p className="mt-6 whitespace-pre-wrap break-words leading-7 text-slate-300">{moment.writtenMessage}</p>}
      {moment.hasPhoto && <Image src={`/api/moments/${encodeURIComponent(moment.id)}/photo`} alt={`Photo for ${moment.title}`} width={1600} height={1600} unoptimized className="mt-8 max-h-[42rem] w-auto max-w-full rounded-2xl object-contain" />}
      {moment.hasVideo && <video controls playsInline preload="metadata" src={`/api/moments/${encodeURIComponent(moment.id)}/video`} aria-label={`Video for ${moment.title}`} className="mt-8 aspect-video w-full rounded-2xl bg-black">Your browser does not support video playback.</video>}
      {moment.hasAudio && <audio controls preload="metadata" src={`/api/moments/${encodeURIComponent(moment.id)}/audio`} aria-label={`Audio for ${moment.title}`} className="mt-8 w-full">Your browser does not support audio playback.</audio>}
      {moment.tags && <p className="mt-6 break-words text-sm text-slate-400">Tags: {moment.tags}</p>}
    </article>
  </main>;
}
