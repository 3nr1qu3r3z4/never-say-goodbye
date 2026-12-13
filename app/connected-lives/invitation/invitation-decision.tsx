"use client";

import { useActionState } from "react";
import { respondToConnectedLivesInvitation } from "@/app/actions/connected-lives-invitations";
import type { Language } from "@/lib/language";
import { connectedLivesInvitationMessages } from "@/lib/locales/connected-lives-invitation";

export default function InvitationDecision({ language }: { language: Language }) {
  const text = connectedLivesInvitationMessages[language];
  const [state, formAction, isPending] = useActionState(respondToConnectedLivesInvitation, {});
  return (
    <form action={formAction} className="mt-7">
      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <button
          type="submit"
          name="response"
          value="accept"
          disabled={isPending}
          className="min-h-12 rounded-full bg-[color:var(--nsg-accent)] px-7 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] disabled:opacity-60"
        >
          {isPending ? text.invitationAccepting : text.acceptInvitation}
        </button>
        <button
          type="submit"
          name="response"
          value="decline"
          disabled={isPending}
          className="min-h-12 rounded-full border border-[color:var(--nsg-border)]/15 px-7 text-sm font-semibold text-slate-300 transition hover:border-[color:var(--nsg-border)]/30 hover:text-white disabled:opacity-60"
        >
          {isPending ? text.invitationDeclining : text.declineInvitation}
        </button>
      </div>
      {state.error && <p role="alert" className="mt-4 text-sm text-rose-300">{state.error}</p>}
    </form>
  );
}
