"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { findMomentTechStep, momentTechCopy } from "@/lib/sr-moment-tech";
import type { Language } from "@/lib/language";

export default function SrMomentTech({ language, canSend }: { language: Language; canSend: boolean }) {
  const copy = momentTechCopy[language];
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<number | null>(null);
  const [question, setQuestion] = useState("");
  const [noMatch, setNoMatch] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  function closePanel() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function findHelp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = findMomentTechStep(question);
    setQuestion("");
    setNoMatch(result === null);
    if (result !== null) setStep(result);
  }

  const control = "min-h-11 rounded-full border border-[color:var(--nsg-accent)]/60 px-4 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)] disabled:opacity-40";

  return (
    <aside lang={language} aria-label="Sr. Moment Tech" className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-5 z-40">
      {open && <section id="moment-tech-panel" aria-labelledby="moment-tech-heading" onKeyDown={(event) => {
        if (event.key === "Escape") { event.stopPropagation(); closePanel(); }
      }} className="absolute bottom-14 left-0 mb-2 max-h-[min(34rem,45vh)] w-[min(22rem,calc(100vw-2.5rem))] overflow-y-auto overscroll-contain rounded-2xl border border-[color:var(--nsg-accent)]/40 bg-[color:var(--nsg-surface)] p-4 text-slate-100 shadow-2xl motion-safe:animate-[moment-tech-appear_150ms_ease-out]">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 id="moment-tech-heading" className="font-serif text-xl text-white">Sr. Moment Tech</h2>
            <p className="mt-1 text-xs text-slate-300">{copy.subtitle}</p>
          </div>
          <button ref={closeRef} type="button" onClick={closePanel} aria-label={copy.close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]">×</button>
        </header>
        <p className="mt-4 text-sm">{copy.greeting}</p>
        {canSend && <button type="button" className={`${control} mt-3 w-full`} onClick={() => { setStep(0); setNoMatch(false); }}>{copy.start}</button>}
        {!canSend && <p className="mt-3 text-sm text-slate-300">{copy.unavailable}</p>}
        {canSend && <>
          <form onSubmit={findHelp} className="mt-4">
            <label htmlFor="moment-tech-question" className="text-sm font-semibold">{copy.question}</label>
            <div className="mt-2 flex gap-2">
              <input id="moment-tech-question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={copy.placeholder} maxLength={200} className="min-h-11 min-w-0 flex-1 rounded-xl border border-[color:var(--nsg-accent)]/40 bg-[color:var(--nsg-background)] px-3 text-sm text-white focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]" />
              <button type="submit" className={control}>{copy.ask}</button>
            </div>
          </form>
          <p className="mt-2 text-xs text-slate-300">{copy.privacy}</p>
          <div aria-live="polite" aria-atomic="true">
            {noMatch && <p className="mt-4 text-sm">{copy.noMatch}</p>}
            {!noMatch && step !== null && <div className="mt-4 rounded-xl border border-[color:var(--nsg-accent)]/30 p-3">
              <p className="text-xs text-[color:var(--nsg-accent-light)]">{copy.step(step + 1, copy.steps.length)}</p>
              <h3 className="mt-1 font-semibold">{copy.steps[step].title}</h3>
              <p className="mt-2 text-sm leading-6">{copy.steps[step].text}</p>
            </div>}
          </div>
          {step !== null && <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={control} disabled={step === 0} onClick={() => { setStep(step - 1); setNoMatch(false); }}>{copy.previous}</button>
            <button type="button" className={control} disabled={step === copy.steps.length - 1} onClick={() => { setStep(step + 1); setNoMatch(false); }}>{copy.next}</button>
            <button type="button" className={control} onClick={() => { setStep(0); setNoMatch(false); }}>{copy.restart}</button>
          </div>}
        </>}
        <Link href="/create-moment/cannot-open-until" prefetch={false} onClick={() => setOpen(false)} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">{copy.editor}</Link>
      </section>}
      <button ref={buttonRef} type="button" aria-label={open ? copy.close : copy.open} aria-expanded={open} aria-controls={open ? "moment-tech-panel" : undefined} onClick={() => {
        if (open) { closePanel(); return; }
        setOpen(true);
        requestAnimationFrame(() => closeRef.current?.focus());
      }} className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-[color:var(--nsg-accent)]/70 bg-[color:var(--nsg-surface)] shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">
        <Image src="/images/sr-moment-tech.png" alt="" width={48} height={48} className="h-full w-full object-cover" />
      </button>
    </aside>
  );
}
