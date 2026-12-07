import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getRequestLanguage } from "@/lib/request-language";
import { momentEditorMetadata } from "@/lib/locales/moment-editor";
import MomentEditor from "../moment-editor";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = momentEditorMetadata[await getRequestLanguage()]["future-moment-maker"];
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function FutureMomentMakerPage() {
  const user = await requireUser();
  return <MomentEditor kind="future-moment-maker" language={user.preferredLanguage} />;
}
