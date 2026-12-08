"use client";

import { useActionState, useEffect, useState } from "react";
import { catchError, type ErrorInfo } from "next/error";
import {
  respondToConnectedLivesRequest,
  type ConnectionActionResult,
} from "@/app/actions/connected-lives";
import RelationshipOptions from "./relationship-options";
import type { Language } from "@/lib/language";
import { connectedLivesLinkMessages } from "@/lib/locales/connected-lives-links";

const ConnectionResponseBoundary = catchError(function ResponseError(
  { language }: { language: Language },
  { error, retry }: ErrorInfo,
) {
  const text = connectedLivesLinkMessages[language];
  useEffect(() => {
    console.error("Connected Lives response failed.", error);
  }, [error]);
  return (
    <div role="alert" className="mt-4 text-sm text-rose-300">
      <p>{text.responseFailed}</p>
      <button type="button" onClick={retry} className="mt-3 min-h-11 underline">
        {text.refreshResponse}
      </button>
    </div>
  );
});

export default function ConnectionResponse({
  requestId,
  language = "en",
}: {
  requestId: string;
  language?: Language;
}) {
  return (
    <ConnectionResponseBoundary language={language}>
      <ConnectionResponseForm requestId={requestId} language={language} />
    </ConnectionResponseBoundary>
  );
}

function ConnectionResponseForm({
  requestId,
  language = "en",
}: {
  requestId: string;
  language?: Language;
}) {
  const text = connectedLivesLinkMessages[language];
  const [state, formAction, isPending] = useActionState<
    ConnectionActionResult,
    FormData
  >(respondToConnectedLivesRequest, {});
  const [choosingRelationship, setChoosingRelationship] = useState(false);

  return (
    <div>
      <form action={formAction} className="mt-4">
        <input type="hidden" name="requestId" value={requestId} />
        {choosingRelationship && <RelationshipOptions language={language} />}
        <div className="mt-3 flex flex-wrap gap-3">
          {choosingRelationship ? (
            <>
              <button
                type="submit"
                name="response"
                value="accept"
                disabled={isPending}
                className="min-h-11 rounded-full bg-[color:var(--nsg-accent)] px-5 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] disabled:opacity-60"
              >
                {isPending ? text.saving : text.confirm}
              </button>
              <button
                type="button"
                onClick={() => setChoosingRelationship(false)}
                disabled={isPending}
                className="min-h-11 rounded-full border border-[color:var(--nsg-border)]/15 px-5 text-sm font-semibold text-slate-300 transition hover:border-[color:var(--nsg-border)]/30 hover:text-white disabled:opacity-60"
              >
                {text.cancel}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setChoosingRelationship(true)}
                disabled={isPending}
                className="min-h-11 rounded-full bg-[color:var(--nsg-accent)] px-5 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] disabled:opacity-60"
              >
                {text.accept}
              </button>
              <button
                type="submit"
                name="response"
                value="decline"
                disabled={isPending}
                className="min-h-11 rounded-full border border-[color:var(--nsg-border)]/15 px-5 text-sm font-semibold text-slate-300 transition hover:border-[color:var(--nsg-border)]/30 hover:text-white disabled:opacity-60"
              >
                {isPending ? text.saving : text.decline}
              </button>
            </>
          )}
        </div>
      </form>
      {(state.message || state.error) && (
        <p
          aria-live="polite"
          className={`mt-3 text-sm ${state.error ? "text-rose-300" : "text-[color:var(--nsg-accent-light)]"}`}
        >
          {state.error ?? state.message}
        </p>
      )}
    </div>
  );
}
