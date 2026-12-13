"use client";

import { useActionState, useId, useState } from "react";
import {
  clearConnectedLivesInvitationHistory,
  cancelConnectedLivesInvitation,
  createConnectedLivesInvitation,
  resendConnectedLivesInvitation,
  type InvitationActionState,
} from "@/app/actions/connected-lives-invitations";
import type { Language } from "@/lib/language";
import { connectedLivesInvitationMessages } from "@/lib/locales/connected-lives-invitation";
import { connectedLivesLinkMessages } from "@/lib/locales/connected-lives-links";

export type InvitationSummary = {
  id: string;
  email: string;
  status: "pending" | "signed_up" | "accepted" | "declined" | "expired" | "cancelled";
  emailStatus: "not_sent" | "sending" | "sent" | "failed";
};

const inputClassName =
  "min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/50 px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20";

function ActionMessage({ state }: { state: InvitationActionState }) {
  if (!state.error && !state.message) return null;
  return (
    <p
      role={state.error ? "alert" : "status"}
      className={`mt-3 text-sm ${state.error ? "text-rose-300" : "text-[color:var(--nsg-accent-light)]"}`}
    >
      {state.error ?? state.message}
    </p>
  );
}

function InvitationActions({
  invitation,
  language,
}: {
  invitation: InvitationSummary;
  language: Language;
}) {
  const text = connectedLivesInvitationMessages[language];
  const [resendState, resendAction, isResending] = useActionState(resendConnectedLivesInvitation, {});
  const [cancelState, cancelAction, isCancelling] = useActionState(cancelConnectedLivesInvitation, {});
  const canManage = ["pending", "signed_up", "expired"].includes(invitation.status);
  if (!canManage) return null;

  return (
    <div className="mt-4 flex flex-wrap gap-3">
      <form action={resendAction}>
        <input type="hidden" name="invitationId" value={invitation.id} />
        <button
          type="submit"
          disabled={isResending || isCancelling}
          className="min-h-10 rounded-full border border-[color:var(--nsg-accent)]/50 px-4 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:bg-[color:var(--nsg-accent)]/10 disabled:opacity-60"
        >
          {isResending ? text.resendingInvitation : text.resendInvitation}
        </button>
        <ActionMessage state={resendState} />
      </form>
      <form action={cancelAction}>
        <input type="hidden" name="invitationId" value={invitation.id} />
        <button
          type="submit"
          disabled={isCancelling || isResending}
          className="min-h-10 rounded-full border border-[color:var(--nsg-border)]/15 px-4 text-sm font-semibold text-slate-300 transition hover:border-[color:var(--nsg-border)]/30 hover:text-white disabled:opacity-60"
        >
          {isCancelling ? text.cancellingInvitation : text.cancelInvitation}
        </button>
        <ActionMessage state={cancelState} />
      </form>
    </div>
  );
}

export default function InvitationManager({
  invitations,
  hasCompleted,
  language,
}: {
  invitations: InvitationSummary[];
  hasCompleted: boolean;
  language: Language;
}) {
  const text = connectedLivesInvitationMessages[language];
  const [state, formAction, isPending] = useActionState(createConnectedLivesInvitation, {});
  const [clearState, clearAction, isClearing] = useActionState(clearConnectedLivesInvitationHistory, {});
  const [view, setView] = useState<"grid" | "list">("grid");
  const clearHintId = useId();
  const viewText = connectedLivesLinkMessages[language];
  const statusLabels: Record<InvitationSummary["status"], string> = {
    pending: text.statusPending,
    signed_up: text.statusSignedUp,
    accepted: text.statusAccepted,
    declined: text.statusDeclined,
    expired: text.statusExpired,
    cancelled: text.statusCancelled,
  };

  return (
    <section className="mt-8 max-w-2xl rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-6" aria-labelledby="invite-moment-maker-heading">
      <h2 id="invite-moment-maker-heading" className="font-serif text-2xl text-white sm:text-3xl">
        {text.inviteTitle}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{text.inviteDescription}</p>
      <form action={formAction} className="mt-4 grid gap-3">
        <div>
          <label htmlFor="invitation-email" className="mb-1 block text-sm text-slate-300">
            {text.emailLabel}
          </label>
          <input
            id="invitation-email"
            name="email"
            type="email"
            maxLength={254}
            autoComplete="email"
            required
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="invitation-message" className="mb-1 block text-sm text-slate-300">
            {text.personalMessageLabel}
          </label>
          <textarea
            id="invitation-message"
            name="personalMessage"
            maxLength={500}
            rows={2}
            className={inputClassName}
          />
          <p className="mt-2 text-xs text-slate-500">{text.personalMessageHint}</p>
        </div>
        <div>
          <button
            type="submit"
            disabled={isPending}
            className="min-h-12 rounded-full bg-[color:var(--nsg-accent)] px-6 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] disabled:opacity-60"
          >
            {isPending ? text.sendingInvitation : text.sendInvitation}
          </button>
          <ActionMessage state={state} />
        </div>
      </form>

      <div className="mt-6 border-t border-[color:var(--nsg-border)]/10 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif text-xl text-white">{text.invitationsTitle}</h3>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <div role="group" aria-label={text.invitationView} className="flex shrink-0 items-center rounded-full border border-[color:var(--nsg-border)]/15 bg-slate-950/60 p-1">
              {(["grid", "list"] as const).map((option) => (
                <button key={option} type="button" aria-pressed={view === option} onClick={() => setView(option)}
                  className={`min-h-10 rounded-full px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)] ${view === option ? "bg-[color:var(--nsg-accent)]/15 text-[color:var(--nsg-accent-light)]" : "text-slate-400 hover:text-white"}`}>
                  {option === "grid" ? viewText.grid : viewText.list}
                </button>
              ))}
            </div>
            <form action={clearAction}>
              <button type="submit" disabled={isClearing || !hasCompleted} aria-describedby={clearHintId}
                className="min-h-10 rounded-full border border-[color:var(--nsg-border)]/15 px-4 text-sm font-semibold text-slate-300 transition hover:border-[color:var(--nsg-border)]/30 hover:text-white disabled:opacity-60">
                {isClearing ? text.clearingHistory : text.clearAll}
              </button>
            </form>
          </div>
        </div>
        <ActionMessage state={clearState} />
        <p id={clearHintId} className="mt-2 text-xs leading-5 text-slate-500">{text.clearHistoryHint}</p>
        {invitations.length ? (
          <ul className={view === "grid" ? "mt-4 grid gap-4 sm:grid-cols-2" : "mt-4 space-y-2"}>
            {invitations.map((invitation) => (
              <li key={invitation.id} className={view === "grid"
                ? "min-w-0 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-slate-950/30 p-4"
                : "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-slate-950/30 px-4 py-3"}>
                <p className="break-all text-sm font-semibold text-white">{invitation.email}</p>
                <p className="mt-2 text-sm text-slate-300">{statusLabels[invitation.status]}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {invitation.emailStatus === "sent"
                    ? text.emailSent
                    : invitation.emailStatus === "sending"
                      ? text.emailSending
                      : invitation.emailStatus === "failed"
                        ? text.emailFailed
                        : ""}
                </p>
                <InvitationActions invitation={invitation} language={language} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-slate-400">{text.noVisibleInvitations}</p>
        )}
      </div>
    </section>
  );
}
