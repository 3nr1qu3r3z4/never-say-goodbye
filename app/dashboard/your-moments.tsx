"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import MomentCard from "@/app/moments/moment-card";
import type { Language } from "@/lib/language";
import type { AccessibleMoment } from "@/lib/moment-access";
import { dashboardMessages } from "@/lib/locales/dashboard";
import { dashboardLinkMessages } from "@/lib/locales/dashboard-links";

export default function YourMoments({ moments, language }: {
  moments: AccessibleMoment[];
  language: Language;
}) {
  const text = dashboardMessages[language];
  const links = dashboardLinkMessages[language];
  const [view, setView] = useState<"grid" | "list">("grid");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchId = useId();
  const searchTerm = query.trim().toLocaleLowerCase(language);
  const filtered = useMemo(() => searchTerm
    ? moments.filter((moment) => [moment.title, moment.story, moment.tags, moment.writtenMessage ?? ""]
      .some((value) => value.toLocaleLowerCase(language).includes(searchTerm)))
    : moments, [moments, searchTerm, language]);
  const actionFocusClassName = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]";

  return (
    <section aria-labelledby="your-moments-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="your-moments-heading" className="font-serif text-2xl text-white sm:text-3xl">{text.yourMoments}</h2>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <div role="group" aria-label={text.momentView} className="flex shrink-0 items-center rounded-full border border-[color:var(--nsg-border)]/15 bg-slate-950/60 p-1">
            {(["grid", "list"] as const).map((option) => (
              <button key={option} type="button" aria-pressed={view === option} onClick={() => setView(option)}
                className={`min-h-10 rounded-full px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)] ${view === option ? "bg-[color:var(--nsg-accent)]/15 text-[color:var(--nsg-accent-light)]" : "text-slate-400 hover:text-white"}`}>
                {option === "grid" ? text.grid : text.list}
              </button>
            ))}
          </div>
          <button type="button" aria-expanded={searchOpen} aria-controls={searchId}
            onClick={() => {
              setSearchOpen(!searchOpen);
              if (searchOpen) setQuery("");
            }}
            className={`min-h-10 rounded-full border border-[color:var(--nsg-border)]/15 px-4 text-sm font-semibold text-slate-300 transition hover:border-[color:var(--nsg-border)]/30 hover:text-white ${actionFocusClassName}`}>
            {text.search}
          </button>
        </div>
      </div>
      <p className="mt-2 text-sm text-slate-400">{text.ownShared}</p>
      {searchOpen && (
        <div className="mt-4">
          <label htmlFor={searchId} className="mb-2 block text-sm text-slate-300">{text.searchMoments}</label>
          <input id={searchId} type="search" autoFocus value={query} placeholder={text.searchPlaceholder}
            onChange={(event) => {
              setQuery(event.target.value);
              if (event.target.value.trim()) setView("list");
            }}
            className="min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/15 bg-slate-950/60 px-3 text-sm text-white outline-none focus:border-[color:var(--nsg-accent)]/70 focus:ring-2 focus:ring-[color:var(--nsg-accent)]/20" />
        </div>
      )}
      {searchTerm && <p role="status" className="mt-3 text-sm text-slate-400">{text.momentResults(filtered.length)}</p>}
      {filtered.length ? (
        <ul className={view === "grid" ? "mt-5 grid gap-3 lg:grid-cols-2" : "mt-5 space-y-3"}>
          {filtered.map((moment) => <MomentCard key={moment.id} moment={moment} language={language} />)}
        </ul>
      ) : <p className="mt-5 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-sm text-slate-400">{searchTerm ? text.noMatchingMoments : text.noShared}</p>}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/moments" className={`mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>{links.viewSharedMoments}</a>
      <Link href="/personal-moments" className={`ml-5 mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline ${actionFocusClassName}`}>{text.viewPersonal}</Link>
    </section>
  );
}
