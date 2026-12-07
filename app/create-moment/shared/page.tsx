import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";
import { getRequestLanguage } from "@/lib/request-language";
import { momentEditorMetadata } from "@/lib/locales/moment-editor";
import MomentEditor from "../moment-editor";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = momentEditorMetadata[await getRequestLanguage()].shared;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function SharedMomentPage() {
  const user = await requireUser();
  return <MomentEditor kind="shared" dateTakenEnabled={momentsForUsEnabled()} language={user.preferredLanguage} />;
}
