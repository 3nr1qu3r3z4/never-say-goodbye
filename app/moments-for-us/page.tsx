import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getMomentsForUs } from "@/lib/moment-access";
import { getMutedMomentAuthors } from "@/lib/moments-for-us";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";
import Scrapbook from "./scrapbook";

export const metadata: Metadata = { title: "Moments for Us | Never Say Goodbye" };
export const instant = false;

export default async function MomentsForUsPage() {
  if (!momentsForUsEnabled()) notFound();
  const user = await requireUser();
  const [moments, mutedAuthors] = await Promise.all([
    getMomentsForUs(user.id),
    getMutedMomentAuthors(user.id),
  ]);
  return <Scrapbook moments={moments} mutedAuthors={mutedAuthors} />;
}
