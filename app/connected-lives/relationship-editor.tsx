"use client";

import { useActionState, useId, useRef } from "react";
import {
  removeConnectedLife,
  updateConnectedLivesRelationship,
  type ConnectionActionResult,
} from "@/app/actions/connected-lives";
import RelationshipOptions from "./relationship-options";
import type { Language } from "@/lib/language";
import { connectedLivesLinkMessages } from "@/lib/locales/connected-lives-links";

export default function RelationshipEditor({
  connectionId,
  relationshipType,
  language = "en",
}: {
  connectionId: string;
  relationshipType: string | null;
  language?: Language;
}) {
  const text = connectedLivesLinkMessages[language];
  const [state, formAction, isPending] = useActionState<
    ConnectionActionResult,
    FormData
  >(updateConnectedLivesRelationship, {});
  const [removeState, removeAction, isRemoving] = useActionState<
    ConnectionActionResult,
    FormData
  >(removeConnectedLife, {});
  const dialogRef = useRef<HTMLDialogElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const messageId = useId();

  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-sm font-medium text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4">
        {text.editRelationship}
      </summary>
      <form action={formAction} className="mt-4">
        <input type="hidden" name="connectionId" value={connectionId} />
        <RelationshipOptions selected={relationshipType} language={language} />
        <button
          type="submit"
          disabled={isPending}
          className="mt-4 min-h-11 rounded-full border border-[color:var(--nsg-accent)]/50 px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:bg-[color:var(--nsg-accent)]/10 disabled:opacity-60"
        >
          {isPending ? text.saving : text.saveRelationship}
        </button>
        {(state.message || state.error) && (
          <p
            aria-live="polite"
            className={`mt-3 text-sm ${state.error ? "text-rose-300" : "text-[color:var(--nsg-accent-light)]"}`}
          >
            {state.error ?? state.message}
          </p>
        )}
      </form>
      <button ref={buttonRef} type="button" onClick={() => dialogRef.current?.showModal()}
        className="mt-4 min-h-11 rounded-full border border-rose-500/60 px-5 text-sm font-semibold text-rose-300 hover:bg-rose-950/40">
        {text.removeConnection}
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={messageId}
        onCancel={(event) => { if (isRemoving) event.preventDefault(); }}
        onClose={() => buttonRef.current?.focus()}
        className="fixed inset-0 m-auto w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-rose-500/30 bg-[color:var(--nsg-background)] p-6 text-slate-100 shadow-2xl backdrop:bg-slate-950/80">
        <h2 id={titleId} className="font-serif text-2xl text-white">{text.removeConnectionTitle}</h2>
        <p id={messageId} className="mt-4 text-sm leading-6 text-slate-300">
          {text.removeConnectionDescription}
        </p>
        {removeState.error && <p role="alert" className="mt-4 text-sm text-rose-300">{removeState.error}</p>}
        <form action={removeAction} className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <input type="hidden" name="connectionId" value={connectionId} />
          <button type="button" disabled={isRemoving} onClick={() => dialogRef.current?.close()}
            className="min-h-11 rounded-full border border-[color:var(--nsg-border)]/15 px-5 text-sm font-semibold text-slate-300 disabled:opacity-50">
            {text.cancel}
          </button>
          <button type="submit" disabled={isRemoving}
            className="min-h-11 rounded-full bg-rose-700 px-5 text-sm font-semibold text-white hover:bg-rose-600 disabled:opacity-50">
            {isRemoving ? text.removing : text.removeConnection}
          </button>
        </form>
      </dialog>
    </details>
  );
}
