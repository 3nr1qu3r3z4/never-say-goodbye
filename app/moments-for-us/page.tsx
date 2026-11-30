import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getMomentsForUs } from "@/lib/moment-access";
import { getHonoredMemoriesForUs, getMutedMomentAuthors } from "@/lib/moments-for-us";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";
import Scrapbook from "./scrapbook";

export const metadata: Metadata = { title: "Moments for Us | Never Say Goodbye" };
export const instant = false;

export default async function MomentsForUsPage() {
  if (!momentsForUsEnabled()) notFound();
  const user = await requireUser();
  const [moments, honored, mutedAuthors] = await Promise.all([
    getMomentsForUs(user.id),
    getHonoredMemoriesForUs(user.id),
    getMutedMomentAuthors(user.id),
  ]);
  const memories = [...moments.map((moment) => ({ ...moment, source: "moment" as const })), ...honored]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
      a.source.localeCompare(b.source) || a.id.localeCompare(b.id));
  return <Scrapbook moments={memories} mutedAuthors={mutedAuthors} viewerId={user.id} />;
}
