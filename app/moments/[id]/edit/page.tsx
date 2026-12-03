import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAccessibleMoment } from "@/lib/moment-access";
import SharedMomentEditor from "./shared-moment-editor";

export const metadata: Metadata = { title: "Edit Shared Moment | Never Say Goodbye" };
export const instant = false;

export default async function EditSharedMomentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) notFound();
  const { id } = await params;
  const moment = await getAccessibleMoment(user.id, id, false);
  if (!moment?.isAuthor) notFound();

  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <Link href={`/moments/${encodeURIComponent(moment.id)}`} className="text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">
          Back to Moment
        </Link>
        <h1 className="mt-8 font-serif text-4xl text-white">Edit Shared Moment</h1>
        <p className="mt-4 text-sm text-slate-400">Update your title, story, or tags. Your audience and media will stay the same.</p>
        <SharedMomentEditor moment={{ id: moment.id, title: moment.title, story: moment.story, tags: moment.tags, updatedAt: moment.updatedAt }} />
      </div>
    </main>
  );
}
