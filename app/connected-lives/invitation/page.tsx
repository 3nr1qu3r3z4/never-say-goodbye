import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { getConnectedLivesInvitationFromCookie } from "@/lib/connected-lives-invitations";
import { connectedLivesInvitationMessages } from "@/lib/locales/connected-lives-invitation";
import InvitationDecision from "./invitation-decision";

export const instant = false;

export default async function ConnectedLivesInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const text = connectedLivesInvitationMessages[user.preferredLanguage];
  const invitation = await getConnectedLivesInvitationFromCookie();
  const params = await searchParams;

  let notice = "";
  if (params.expired === "1") notice = text.invitationExpired;
  else if (!invitation) notice = text.invitationLinkInvalid;
  else if (invitation.status === "cancelled") notice = text.invitationCancelled;
  else if (["accepted", "declined"].includes(invitation.status)) notice = text.invitationAlreadyHandled;
  else if (
    invitation.status === "expired"
  ) {
    notice = text.invitationExpired;
  } else if (invitation.recipientUserId && invitation.recipientUserId !== user.id) {
    notice = text.invitationAccountMismatch;
  } else if (invitation.inviteeEmailNormalized !== user.email.trim().toLowerCase()) {
    notice = text.invitationWrongEmail(invitation.inviteeEmail);
  } else if (invitation.status !== "signed_up" || invitation.recipientUserId !== user.id) {
    notice = text.invitationLinkInvalid;
  }

  const inviterName = invitation
    ? invitation.inviterName
    : "";
  if (notice) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[color:var(--nsg-background)] px-6 py-12 text-slate-100">
        <section className="w-full max-w-2xl rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-7 sm:p-10">
          <p role="status" className="text-base leading-7 text-slate-200">{notice}</p>
          {(notice === text.invitationWrongEmail(invitation?.inviteeEmail ?? "") || notice === text.invitationAccountMismatch) && (
            <form action={logoutAction}>
              <button type="submit" className="mt-6 min-h-11 rounded-full border border-[color:var(--nsg-border)]/15 px-5 text-sm font-semibold text-slate-200 hover:text-white">
                {user.preferredLanguage === "es" ? "Cerrar sesión" : "Sign out"}
              </button>
            </form>
          )}
          <Link href="/connected-lives" className="mt-6 inline-flex min-h-11 items-center rounded-full border border-[color:var(--nsg-accent)]/50 px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10">
            {user.preferredLanguage === "es" ? "Volver a Connected Lives" : "Back to Connected Lives"}
          </Link>
        </section>
      </main>
    );
  }

  if (!invitation) return null;
  const personalMessage = invitation.personalMessage?.trim();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[color:var(--nsg-background)] px-6 py-12 text-slate-100">
      <section className="w-full max-w-2xl rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-7 sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--nsg-accent)]">
          {text.inviteTitle}
        </p>
        <h1 className="mt-4 font-serif text-3xl leading-tight text-white sm:text-4xl">
          {text.invitedHeading(inviterName)}
        </h1>
        <p className="mt-5 leading-7 text-slate-300">{text.invitationExplanation}</p>
        {personalMessage && (
          <div className="mt-6 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-slate-950/30 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--nsg-accent)]">{text.personalMessage}</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-200">{personalMessage}</p>
          </div>
        )}
        <InvitationDecision language={user.preferredLanguage} />
      </section>
    </main>
  );
}
