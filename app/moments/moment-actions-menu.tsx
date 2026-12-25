"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteSharedMoment } from "@/app/actions/moments";
import { muteMomentAuthor } from "@/app/actions/moments-for-us";
import type { Language } from "@/lib/language";
import { sharedMomentMessages } from "@/lib/locales/shared-moments";

export default function MomentActionsMenu({
  momentId,
  title,
  isAuthor,
  language,
  allowMute = false,
  source = "moment",
  href,
}: {
  momentId: string;
  title: string;
  isAuthor: boolean;
  language: Language;
  allowMute?: boolean;
  source?: "moment" | "honored-life";
  href?: string;
}) {
  const router = useRouter();
  const menuRef = useRef<HTMLDetailsElement>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const messages = sharedMomentMessages[language];

  useEffect(() => {
    function dismiss(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        menuRef.current.open = false;
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && menuRef.current?.open) {
        menuRef.current.open = false;
        summaryRef.current?.focus();
      }
    }
    document.addEventListener("click", dismiss);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", dismiss);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  async function confirmDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await deleteSharedMoment(momentId);
      if (result.error) {
        setError(result.error);
      } else {
        dialogRef.current?.close();
        router.refresh();
      }
    } catch (cause) {
      console.error("Could not delete the moment.", cause);
      setError(messages.deleteFailed);
    } finally {
      setPending(false);
    }
  }

  async function mute(duration: string) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await muteMomentAuthor(momentId, duration, source);
      if (result.error) setError(result.error);
      else router.refresh();
    } catch (cause) {
      console.error("Could not mute this person.", cause);
      setError(messages.muteFailed);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <details ref={menuRef} className="absolute right-3 top-3 z-20">
        <summary
          ref={summaryRef}
          aria-label={messages.actions(title)}
          className={`flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full text-2xl text-slate-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)] [&::-webkit-details-marker]:hidden ${allowMute ? "bg-slate-950/80" : ""}`}
        >
          <span aria-hidden="true">⋮</span>
        </summary>
        <div className="absolute right-0 mt-1 w-52 rounded-xl border border-[color:var(--nsg-border)]/15 bg-slate-900 p-1 shadow-xl">
          <a
            href={href ?? `/moments/${encodeURIComponent(momentId)}`}
            className="block rounded-lg px-4 py-3 text-sm text-slate-100 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]"
          >
            {source === "moment" ? messages.view : messages.viewHonored}
          </a>
          {isAuthor && source === "moment" && (
            <a href={`/moments/${encodeURIComponent(momentId)}/edit`}
              className="block rounded-lg px-4 py-3 text-sm text-slate-100 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]">
              {messages.edit}
            </a>
          )}
          {isAuthor && source === "moment" && (
            <button
              type="button"
              onClick={() => {
                setError("");
                if (menuRef.current) menuRef.current.open = false;
                dialogRef.current?.showModal();
              }}
              className="block w-full rounded-lg px-4 py-3 text-left text-sm text-rose-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]"
            >
              {messages.delete}
            </button>
          )}
          {allowMute && !isAuthor && <p className="px-4 pt-3 text-xs font-semibold text-slate-400">{messages.muteHeading}</p>}
          {allowMute && !isAuthor && [
            ["day", messages.muteDay],
            ["week", messages.muteWeek],
            ["month", messages.muteMonth],
            ["indefinite", messages.muteIndefinite],
          ].map(([duration, label]) => (
            <button key={duration} type="button" disabled={pending} onClick={() => void mute(duration)}
              className="block min-h-11 w-full rounded-lg px-4 py-3 text-left text-sm text-slate-100 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)] disabled:opacity-50">
              {label}
            </button>
          ))}
          {allowMute && error && <p role="alert" className="px-4 py-2 text-sm text-rose-300">{error}</p>}
        </div>
      </details>
      {isAuthor && source === "moment" && (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          aria-describedby={messageId}
          onCancel={(event) => {
            if (pending) event.preventDefault();
          }}
          onClose={() => summaryRef.current?.focus()}
          className="fixed inset-0 m-auto w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[color:var(--nsg-accent)]/30 bg-[color:var(--nsg-background)] p-6 text-slate-100 shadow-2xl backdrop:bg-slate-950/80"
        >
          <h2 id={titleId} className="font-serif text-2xl text-white">{messages.deleteTitle}</h2>
          <p id={messageId} className="mt-4 text-sm leading-6 text-slate-300">
            {messages.deleteQuestion}
          </p>
          {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
          <form onSubmit={confirmDelete} className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={pending}
              onClick={() => dialogRef.current?.close()}
              className="min-h-11 rounded-full border border-[color:var(--nsg-border)]/15 px-5 text-sm font-semibold text-slate-300 disabled:opacity-50"
            >
              {messages.cancel}
            </button>
            <button
              type="submit"
              disabled={pending}
              className="min-h-11 rounded-full bg-rose-700 px-5 text-sm font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
            >
              {pending ? messages.deleting : messages.confirmDelete}
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
