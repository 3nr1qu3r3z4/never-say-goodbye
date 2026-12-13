"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import PasswordInput from "@/app/password-input";
import type { Language } from "@/lib/language";
import { johnExampleMessages } from "@/lib/locales/john-example";

const accessCode = "JOHN2026";

export default function ProtectedMoment({ title, id, language }: { title: string; id: string; language: Language }) {
  const text = johnExampleMessages[language];
  const [dialogOpen, setDialogOpen] = useState(false);
  const [code, setCode] = useState("");
  const [hasError, setHasError] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const momentId = id;
  const dialogTitleId = `private-moment-dialog-title-${momentId}`;
  const inputId = `private-moment-code-${momentId}`;
  const errorId = `private-moment-error-${momentId}`;

  function handleUnlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.trim() !== accessCode) {
      setHasError(true);
      return;
    }

    setHasError(false);
    setDialogOpen(false);
    setUnlocked(true);
    setCode("");
  }

  const closeDialog = useCallback(() => {
    setDialogOpen(false);
    setCode("");
    setHasError(false);
  }, []);

  useEffect(() => {
    if (!dialogOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeDialog();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dialogOpen, closeDialog]);

  return (
    <>
      <button
        type="button"
        onClick={() => setDialogOpen(true)}
        className="group w-full overflow-hidden rounded-2xl border border-[#d8a35b]/50 bg-slate-900 text-left transition hover:-translate-y-1 hover:shadow-lg hover:shadow-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
      >
        <span className="relative block h-36 overflow-hidden">
          <span
            aria-hidden="true"
            className="absolute inset-0 scale-110 bg-gradient-to-br from-[color:var(--nsg-accent)]/25 via-slate-700 to-[color:var(--nsg-background)] blur-xl"
          />
        </span>
        <span className="flex items-center gap-2 px-5 py-4 font-serif text-lg text-white">
          {title}
        </span>
      </button>

      {unlocked && (
        <section
          aria-labelledby={`unlocked-moment-heading-${momentId}`}
          className="mt-6 rounded-2xl border border-[color:var(--nsg-accent)]/30 bg-white/[0.04] p-6 shadow-xl shadow-black/20 sm:p-8"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">
            {text.privateMoment}
          </p>
          <h3
            id={`unlocked-moment-heading-${momentId}`}
            className="mt-2 font-serif text-2xl text-white"
          >
            {title}
          </h3>
          <p className="mt-3 leading-7 text-slate-300">
            {text.privateExample}
          </p>
        </section>
      )}

      {dialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDialog();
          }}
        >
          <section
            aria-labelledby={dialogTitleId}
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-[color:var(--nsg-accent)]/30 bg-[color:var(--nsg-background)] p-6 shadow-2xl shadow-black/50 sm:p-8"
            role="dialog"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">
              {text.protected}
            </p>
            <h2
              id={dialogTitleId}
              className="mt-2 font-serif text-2xl text-white"
            >
              {text.privateMoment}
            </h2>
            <p className="mt-4 text-sm leading-6 text-slate-300">
              {text.demo}
              <br />
              {text.sampleCode}
            </p>

            <form onSubmit={handleUnlock}>
              <label
                htmlFor={inputId}
                className="mt-5 block text-sm text-slate-300"
              >
                {text.codeLabel}
              </label>
              <PasswordInput
                id={inputId}
                name="accessCode"
                visibilityLabel="access code"
                showLabel={text.showCode}
                hideLabel={text.hideCode}
                autoComplete="off"
                required
                autoFocus
                value={code}
                onChange={(event) => {
                  event.currentTarget.setCustomValidity("");
                  setCode(event.target.value);
                  setHasError(false);
                }}
                onInvalid={(event) => event.currentTarget.setCustomValidity(text.requiredCode)}
                aria-invalid={hasError}
                aria-describedby={hasError ? errorId : undefined}
                wrapperClassName="mt-2"
                className="min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/10 bg-slate-950/70 px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20"
              />
              {hasError && (
                <p
                  id={errorId}
                  role="alert"
                  className="mt-3 text-sm leading-6 text-rose-300"
                >
                  {text.invalidCode}
                </p>
              )}
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeDialog}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--nsg-border)]/15 px-5 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-[color:var(--nsg-border)]/30 hover:bg-white/[0.05] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
                >
                  {text.cancel}
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-5 py-2.5 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
                >
                  {text.unlock}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
