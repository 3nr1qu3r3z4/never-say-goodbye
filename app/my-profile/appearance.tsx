"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { saveSiteTheme } from "@/app/actions/appearance";
import { siteThemes, type SiteTheme } from "@/lib/site-themes";
import type { Language } from "@/lib/language";
import { appearanceMessages } from "@/lib/locales/appearance";

export default function Appearance({ selectedTheme, availableThemes, language }: {
  selectedTheme: SiteTheme;
  availableThemes: readonly SiteTheme[];
  language: Language;
}) {
  const messages = appearanceMessages[language];
  const [state, action, pending] = useActionState(saveSiteTheme, {});
  const [selection, setSelection] = useState(selectedTheme);
  const savedTheme = useRef(selectedTheme);

  useEffect(() => {
    savedTheme.current = selectedTheme;
  }, [selectedTheme]);

  useEffect(() => {
    if (state.success && state.savedTheme) savedTheme.current = state.savedTheme;
  }, [state.success, state.savedTheme]);

  useEffect(() => {
    document.documentElement.dataset.theme = selection;
  }, [selection]);

  useEffect(() => () => {
    document.documentElement.dataset.theme = savedTheme.current;
  }, []);

  function previewTheme(theme: SiteTheme) {
    setSelection(theme);
  }

  return (
    <section id="appearance" className="mt-9 scroll-mt-6 rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 shadow-2xl shadow-black/20 sm:mt-11 sm:p-9" aria-labelledby="appearance-heading">
      <h2 id="appearance-heading" className="font-serif text-2xl text-white">{messages.heading}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-300">{messages.introduction}</p>
      <form action={action} onReset={(event) => event.preventDefault()} className="mt-6">
        <fieldset disabled={pending}>
          <legend className="font-serif text-xl text-white">{messages.siteTheme}</legend>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {siteThemes.map((theme) => (
              <div key={theme.id} className="flex flex-col rounded-2xl border border-[color:var(--nsg-border)]/20 p-4 transition hover:border-[color:var(--nsg-accent)]/60 has-[:checked]:border-[color:var(--nsg-accent)] has-[:checked]:bg-[color:var(--nsg-accent)]/[0.06]">
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="radio" name="theme" value={theme.id} checked={selection === theme.id} disabled={!availableThemes.includes(theme.id)} onChange={() => previewTheme(theme.id)} className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]" />
                  <span className="font-semibold text-white">{theme.icon} {messages.names[theme.id]}</span>
                </label>
                <div data-theme={theme.id} className="mt-3 flex max-w-full flex-wrap items-center gap-2 self-start rounded-xl bg-[color:var(--nsg-background)] p-2">
                  <span aria-hidden="true" className="h-6 w-6 rounded-full bg-[color:var(--nsg-background)] ring-1 ring-white/40" />
                  <span aria-hidden="true" className="h-6 w-6 rounded-full bg-[color:var(--nsg-accent)]" />
                  <span aria-hidden="true" className="h-6 w-6 rounded-full bg-[color:var(--nsg-neutral)]" />
                  <button type="button" disabled={!availableThemes.includes(theme.id)} onClick={() => previewTheme(theme.id)} aria-label={`${messages.preview}: ${messages.names[theme.id]}`} className="rounded-full bg-[color:var(--nsg-accent)] px-3 py-1 text-xs font-semibold text-[color:var(--nsg-background)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)] disabled:opacity-60">{messages.preview}</button>
                </div>
                <span className="mt-3 text-xs text-slate-300">
                  {selection === theme.id ? messages.selected : messages.select}
                </span>
              </div>
            ))}
          </div>
        </fieldset>
        {state.error && <p role="alert" className="mt-4 text-sm text-red-300">{state.error}</p>}
        {state.success && state.savedTheme === selection && <p role="status" className="mt-4 text-sm text-emerald-300">{state.success}</p>}
        <button type="submit" disabled={pending || !availableThemes.includes(selection)} className="mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-7 py-3 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] disabled:opacity-60">
          {pending ? messages.saving : messages.save}
        </button>
      </form>
    </section>
  );
}
