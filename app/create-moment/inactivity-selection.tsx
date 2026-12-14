"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { Language } from "@/lib/language";
import { inactivityProtectionCopy } from "@/lib/locales/inactivity-release";
import type { InactivityDuration } from "@/lib/moment-types";

export default function InactivitySelection({ language, email, value, onChange }: {
  language: Language; email: string; value: InactivityDuration;
  onChange: (value: InactivityDuration) => void;
}) {
  const text = inactivityProtectionCopy[language];
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<InactivityDuration>("");
  return <>
    <div className="mt-4 space-y-2 text-sm leading-6 text-slate-300">
      <p>{text.creationExplanation}</p>
      <p>{text.creationReminder}</p>
      <p>{text.creationEmail}</p>
      <Link href="/email-preferences" target="_blank" rel="noopener noreferrer" className="inline-block text-[color:var(--nsg-accent-light)] underline">{text.changeEmail}</Link>
    </div>
    <label className="mt-4 block text-sm font-semibold text-slate-300">
      <span className="sr-only">{text.creationDuration}</span>
      <select value={value} className="block min-h-12 w-full rounded-xl border border-[color:var(--nsg-border)]/20 bg-slate-950 p-3 text-white"
        onChange={(event) => {
          const next = event.target.value;
          if (next === "") {
            onChange("");
          } else if (next === "30" || next === "60" || next === "90" || next === "180") {
            setPending(next);
            dialog.current?.showModal();
          }
        }}>
        <option value="">{text.creationDisabled}</option>
        {[30, 60, 90, 180].map((days) => <option key={days} value={days}>{days} {text.days}</option>)}
      </select>
    </label>
    <dialog ref={dialog} aria-labelledby="create-inactivity-dialog-title"
      className="m-auto w-[min(90vw,32rem)] rounded-2xl border border-[color:var(--nsg-border)]/20 bg-[color:var(--nsg-background)] p-6 text-slate-100 backdrop:bg-black/70">
      <h3 id="create-inactivity-dialog-title" className="font-serif text-2xl text-white">{text.title}</h3>
      <p className="mt-4 text-sm leading-6">{text.description}</p>
      <p className="mt-4 text-sm leading-6">{text.warning}</p>
      <p className="mt-3 break-all font-semibold">{email}</p>
      <p className="mt-3 text-sm text-slate-300">{text.delay}</p>
      <Link href="/email-preferences" target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">{text.update}</Link>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={() => { setPending(""); dialog.current?.close(); }} className="rounded-full border border-white/30 px-5 py-3 text-sm">{text.cancel}</button>
        <button type="button" disabled={!pending} onClick={() => { onChange(pending); dialog.current?.close(); }}
          className="rounded-full bg-[color:var(--nsg-accent)] px-5 py-3 text-sm font-semibold text-[color:var(--nsg-background)] disabled:opacity-50">{text.enable}</button>
      </div>
    </dialog>
  </>;
}
