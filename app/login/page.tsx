import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getUserStartPage } from "@/lib/start-page";
import { getGuestLanguage } from "@/lib/request-language";
import { getConnectedLivesInvitationFromCookie } from "@/lib/connected-lives-invitations";
import { metadataMessages } from "@/lib/locales/metadata";
import LoginForm from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getGuestLanguage()].login;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    if (await getConnectedLivesInvitationFromCookie()) redirect("/connected-lives/invitation");
    redirect(await getUserStartPage(user.id));
  }
  return <LoginForm language={await getGuestLanguage()} />;
}
