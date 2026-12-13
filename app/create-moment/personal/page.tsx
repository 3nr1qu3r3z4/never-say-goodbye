import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { personalMomentMediaEnabled, personalMomentSendingEnabled } from "@/lib/personal-moments-enabled";
import { getRequestLanguage } from "@/lib/request-language";
import { momentEditorMetadata } from "@/lib/locales/moment-editor";
import MomentEditor from "../moment-editor";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = momentEditorMetadata[await getRequestLanguage()].personal;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function PersonalMomentPage() {
  const user = await requireUser();
  return <MomentEditor kind="personal" personalSendingEnabled={personalMomentSendingEnabled(user.id)}
    personalMediaEnabled={personalMomentMediaEnabled(user.id)} language={user.preferredLanguage} />;
}
