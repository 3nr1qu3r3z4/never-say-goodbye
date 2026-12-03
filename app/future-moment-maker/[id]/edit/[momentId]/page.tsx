import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getEditableFutureMoment } from "@/lib/future-moment-edit";
import { saveFutureMoment } from "@/app/actions/moments";
import SharedMomentEditor from "@/app/moments/[id]/edit/shared-moment-editor";

export const metadata: Metadata = { title: "Edit Future Moment | Never Say Goodbye" };
export const instant = false;

export default async function EditFutureMomentPage({ params }: { params: Promise<{ id: string; momentId: string }> }) {
  const user = await getCurrentUser();
  if (!user) notFound();
  const { id, momentId } = await params;
  const moment = await getEditableFutureMoment(user.id, momentId, id);
  if (!moment) notFound();

  return <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
    <div className="mx-auto max-w-3xl">
      <Link href={`/future-moment-maker/${encodeURIComponent(id)}`} className="text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">Back to Future Moment Maker™</Link>
      <h1 className="mt-8 font-serif text-4xl text-white">Edit Future Moment</h1>
      <p className="mt-4 text-sm text-slate-400">Update your title, story, or tags. The recipient and media will stay the same. Editing ends when this Future Moment Maker is claimed.</p>
      <SharedMomentEditor moment={moment} saveAction={saveFutureMoment} />
    </div>
  </main>;
}
