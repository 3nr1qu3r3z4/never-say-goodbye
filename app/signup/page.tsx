import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isCheckoutEnabled } from "@/lib/checkout-enabled";
import { getGuestLanguage } from "@/lib/request-language";
import { metadataMessages } from "@/lib/locales/metadata";
import { getConnectedLivesInvitationFromCookie } from "@/lib/connected-lives-invitations";
import SignupForm from "./signup-form";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getGuestLanguage()].signup;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function SignupPage() {
  if (await getCurrentUser()) {
    if (await getConnectedLivesInvitationFromCookie()) redirect("/connected-lives/invitation");
    redirect("/dashboard");
  }
  const [language, invitation] = await Promise.all([
    getGuestLanguage(),
    getConnectedLivesInvitationFromCookie(),
  ]);
  const validInvitation = invitation && ["pending", "signed_up"].includes(invitation.status);
  return (
    <SignupForm
      checkoutEnabled={isCheckoutEnabled()}
      language={language}
      invitationEmail={validInvitation ? invitation.inviteeEmail : undefined}
    />
  );
}
