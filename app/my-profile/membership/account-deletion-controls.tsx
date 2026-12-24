"use client";

import { useActionState, useRef, useState } from "react";
import { requestAccountDeletion, type AccountDeletionState } from "@/app/actions/account-deletion";
import type { Language } from "@/lib/language";

const messages = {
  en: {
    heading: "Danger Zone",
    button: "Delete Account",
    title: "Permanently Delete Account?",
    warning: "Deleting your account permanently removes your account and personal data.",
    undelivered: "Undelivered Cannot Open Until™ Moments will be deleted and will never be delivered.",
    retained: "Content already received by other users may remain available to those users.",
    irreversible: "This action cannot be undone.",
    confirmation: "Type DELETE MY ACCOUNT to confirm.",
    password: "Current password",
    continue: "Continue",
    back: "Back",
    cancel: "Cancel",
    close: "Close",
    submitting: "Submitting...",
    submitted: "Your deletion request was received and your account has been disabled.",
    invalid: "Type DELETE MY ACCOUNT exactly to confirm.",
    incorrectPassword: "Your current password is incorrect. Please try again.",
    unavailable: "The deletion request is unavailable. Please try again later.",
    requiresReview: "Your request needs review to protect shared Honored Lives. Please contact support.",
    requiresTransfer: "Transfer each shared Legacy Tree to a member who accepts ownership before deleting your account.",
    unknown: "We could not confirm whether your request was received. Do not submit it again.",
  },
  es: {
    heading: "Zona de peligro",
    button: "Eliminar cuenta",
    title: "¿Eliminar cuenta permanentemente?",
    warning: "Al eliminar tu cuenta, se eliminarán permanentemente tu cuenta y tus datos personales.",
    undelivered: "Los Momentos Cannot Open Until™ no entregados se eliminarán y nunca se entregarán.",
    retained: "El contenido que otras personas ya recibieron puede seguir disponible para ellas.",
    irreversible: "Esta acción no se puede deshacer.",
    confirmation: "Escribe DELETE MY ACCOUNT para confirmar.",
    password: "Contraseña actual",
    continue: "Continuar",
    back: "Volver",
    cancel: "Cancelar",
    close: "Cerrar",
    submitting: "Enviando...",
    submitted: "Recibimos tu solicitud de eliminación y desactivamos tu cuenta.",
    invalid: "Escribe DELETE MY ACCOUNT exactamente para confirmar.",
    incorrectPassword: "Tu contraseña actual es incorrecta. Inténtalo de nuevo.",
    unavailable: "La solicitud de eliminación no está disponible. Inténtalo más tarde.",
    requiresReview: "Tu solicitud necesita revisión para proteger las Vidas Honradas compartidas. Contacta con soporte.",
    requiresTransfer: "Transfiere cada árbol compartido a un miembro que acepte la propiedad antes de eliminar tu cuenta.",
    unknown: "No pudimos confirmar si recibimos tu solicitud. No la envíes de nuevo.",
  },
} satisfies Record<Language, Record<string, string>>;

export default function AccountDeletionControls({ language }: { language: Language }) {
  const text = messages[language];
  const dialog = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [step, setStep] = useState(0);
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [state, submit, pending] = useActionState<AccountDeletionState, FormData>(requestAccountDeletion, {});
  const finished = state.status === "submitted" || state.status === "unknown";

  return (
    <section aria-labelledby="account-deletion-heading" className="mt-8 rounded-2xl border border-rose-500/40 bg-rose-950/10 p-5 sm:p-7">
      <h2 id="account-deletion-heading" className="font-serif text-xl text-white sm:text-2xl">{text.heading}</h2>
      <button ref={button} type="button" disabled={finished} onClick={() => {
        setStep(0); setConfirmation(""); setPassword(""); dialog.current?.showModal();
      }} className="mt-5 min-h-11 rounded-full border border-rose-500/60 px-5 py-2.5 text-sm font-semibold text-rose-300 disabled:opacity-60">
        {text.button}
      </button>
      <dialog ref={dialog} aria-labelledby="account-deletion-title"
        onCancel={(event) => { if (pending) event.preventDefault(); }}
        onClose={() => { setPassword(""); button.current?.focus(); }}
        className="fixed inset-0 m-auto w-[calc(100vw-2rem)] max-w-lg rounded-2xl border border-rose-500/30 bg-[color:var(--nsg-background)] p-6 text-slate-100 shadow-2xl backdrop:bg-slate-950/80">
        <h2 id="account-deletion-title" className="font-serif text-2xl text-white">{text.title}</h2>
        {!finished && step === 0 && (
          <div className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
            <p>{text.warning}</p><p>{text.undelivered}</p><p>{text.retained}</p><p>{text.irreversible}</p>
          </div>
        )}
        {state.status && <p role="status" className="mt-4 text-sm text-rose-300">{text[state.status]}</p>}
        <form action={submit} className="mt-5">
          {!finished && step === 1 && (
            <>
              <label htmlFor="account-deletion-confirmation" className="block text-sm font-medium">{text.confirmation}</label>
              <input id="account-deletion-confirmation" autoComplete="off" autoCapitalize="characters" spellCheck={false}
                maxLength={17} value={confirmation} onChange={(event) => setConfirmation(event.currentTarget.value)}
                className="mt-2 min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/20 bg-slate-950/60 px-4 text-white" />
            </>
          )}
          {!finished && step === 2 && (
            <>
              <input type="hidden" name="confirmation" value={confirmation} />
              <label htmlFor="account-deletion-password" className="block text-sm font-medium">{text.password}</label>
              <input id="account-deletion-password" name="password" type="password" autoComplete="current-password"
                maxLength={128} value={password} onChange={(event) => setPassword(event.currentTarget.value)}
                className="mt-2 min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/20 bg-slate-950/60 px-4 text-white" />
            </>
          )}
          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" disabled={pending} onClick={() => dialog.current?.close()}
              className="min-h-11 rounded-full border border-white/20 px-5 text-sm">{finished ? text.close : text.cancel}</button>
            {!finished && step > 0 && (
              <button type="button" disabled={pending} onClick={() => setStep(step - 1)}
                className="min-h-11 rounded-full border border-white/20 px-5 text-sm">{text.back}</button>
            )}
            {!finished && step < 2 && (
              <button type="button" disabled={step === 1 && confirmation !== "DELETE MY ACCOUNT"}
                onClick={() => setStep(step + 1)}
                className="min-h-11 rounded-full bg-rose-700 px-5 text-sm font-semibold text-white disabled:opacity-50">{text.continue}</button>
            )}
            {!finished && step === 2 && (
              <button type="submit" disabled={pending || confirmation !== "DELETE MY ACCOUNT" || !password}
                className="min-h-11 rounded-full bg-rose-700 px-5 text-sm font-semibold text-white disabled:opacity-50">
                {pending ? text.submitting : text.button}
              </button>
            )}
          </div>
        </form>
      </dialog>
    </section>
  );
}
