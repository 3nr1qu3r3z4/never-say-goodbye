"use client";

import { useEffect, useRef } from "react";
import type { Language } from "@/lib/language";
import { searchabilityMessages } from "@/lib/locales/searchability";

export default function SearchabilityWarning({
  open,
  onChoose,
  language = "en",
}: {
  open: boolean;
  onChoose: (choice: "searchable" | "private") => void;
  language?: Language;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const messages = searchabilityMessages[language];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="searchability-warning-title"
      aria-describedby="searchability-warning-description"
      onCancel={(event) => { event.preventDefault(); onChoose("searchable"); }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onChoose("searchable");
        }
      }}
      className="m-auto w-[min(90%,32rem)] rounded-2xl border border-[color:var(--nsg-accent)]/40 bg-slate-900 p-6 text-slate-100 shadow-2xl backdrop:bg-black/70"
    >
      <h2 id="searchability-warning-title" className="font-serif text-2xl text-white">{messages.title}</h2>
      <div id="searchability-warning-description" className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
        <p>{messages.hidden}</p>
        <p>{messages.change}</p>
      </div>
      <div className="mt-6 flex flex-col gap-3">
        <button type="button" autoFocus onClick={() => onChoose("searchable")} className="min-h-11 rounded-full bg-[color:var(--nsg-accent)] px-5 font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">{messages.keep}</button>
        <button type="button" onClick={() => onChoose("private")} className="min-h-11 rounded-full border border-[color:var(--nsg-border)]/30 px-5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">{messages.stay}</button>
      </div>
    </dialog>
  );
}
