import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { getRequestLanguage } from "@/lib/request-language";
import { momentEditorMetadata } from "@/lib/locales/moment-editor";
import MomentEditor from "../moment-editor";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = momentEditorMetadata[await getRequestLanguage()]["cannot-open-until"];
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function CannotOpenUntilPage() {
  const user = await requireUser();
  return <MomentEditor kind="cannot-open-until" timeCapsuleEnabled={cannotOpenUntilEnabled(user.id)}
    inactivityReleaseEnabled={process.env.INACTIVITY_RELEASE_ENABLED === "true"} accountEmail={user.email}
    accountTimeZone={user.timeZone} language={user.preferredLanguage} />;
}
