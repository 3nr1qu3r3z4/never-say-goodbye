"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FamilyFeed from "@/app/family-feed";
import MomentActionsMenu from "@/app/moments/moment-actions-menu";
import { unmuteMomentAuthor } from "@/app/actions/moments-for-us";
import { sortMomentsForUs, type ScrapbookOrder } from "@/lib/moments-for-us-sort";
import type { ScrapbookMemory } from "@/lib/scrapbook-types";
import type { Language } from "@/lib/language";
import { scrapbookMessages } from "@/lib/locales/scrapbook";

export default function Scrapbook({ moments, mutedAuthors, viewerId, language }: {
  moments: ScrapbookMemory[];
  mutedAuthors: { id: string; name: string }[];
  viewerId: string;
  language: Language;
}) {
  const router = useRouter();
  const [order, setOrder] = useState<ScrapbookOrder>("newest");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    function refresh() {
      if (document.visibilityState === "visible") router.refresh();
    }
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const sorted = sortMomentsForUs(moments, order);
  const messages = scrapbookMessages[language];

  async function unmute(id: string) {
    if (pending) return;
    setPending(id);
    setError("");
    try {
      const result = await unmuteMomentAuthor(id);
      if (result.error) setError(result.error);
      else router.refresh();
    } catch (cause) {
      console.error("Could not unmute this person.", cause);
      setError(messages.muteFailed);
    } finally {
      setPending("");
    }
  }

  return <main lang={language} className="min-h-screen bg-[color:var(--nsg-background)] px-5 pt-10 pb-28 text-slate-100 sm:px-8">
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="font-serif text-2xl text-white">{messages.heading}</h1>
        <p className="mt-1 text-sm text-slate-400">{messages.tagline}</p>
      </header>
      <details className="mb-6 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-slate-600 px-4 focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]">{messages.sortBy}</summary>
        <fieldset className="mt-3 space-y-2">
          <legend className="sr-only">{messages.sortMemories}</legend>
          {([
            ["newest", messages.newest],
            ["oldest", messages.oldest],
            ["taken", messages.taken],
            ["uploaded", messages.uploaded],
          ] as const).map(([value, label]) => <label key={value} className="flex min-h-11 items-center gap-3">
            <input type="radio" name="scrapbook-order" value={value} checked={order === value} onChange={() => setOrder(value)} />
            {label}
          </label>)}
        </fieldset>
      </details>
      {mutedAuthors.length > 0 && <details className="mb-6 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center underline">{messages.mutedPeople}</summary>
        <p className="mb-2 text-slate-400">{messages.muteExplanation}</p>
        <ul className="space-y-2">
          {mutedAuthors.map((person) => <li key={person.id} className="flex items-center justify-between gap-4">
            <span>{person.name}</span>
            <button type="button" disabled={Boolean(pending)} onClick={() => void unmute(person.id)}
              className="min-h-11 px-3 underline disabled:opacity-50">{messages.unmute}</button>
          </li>)}
        </ul>
        {error && <p role="alert" className="text-rose-300">{error}</p>}
      </details>}
      {sorted.length ? <ul className="space-y-8">
        {sorted.map((moment) => {
          const href = moment.source === "moment"
            ? `/moments/${encodeURIComponent(moment.id)}`
            : `/honored-lives/${encodeURIComponent(moment.id)}`;
          return <li key={`${moment.source}:${moment.id}`} className="relative rounded-2xl border border-white/10 bg-white/[0.03] has-[details[open]]:z-30">
          {moment.authorId && moment.authorId !== viewerId && <MomentActionsMenu
            momentId={moment.id} title={moment.title} isAuthor={false} allowMute
            source={moment.source} href={href} language={language} />}
          {moment.hasPhoto && <Image src={`${moment.source === "moment"
            ? `/api/moments/${encodeURIComponent(moment.id)}/photo`
            : `/api/honored-lives/${encodeURIComponent(moment.id)}/photo`}?v=${encodeURIComponent(moment.photoRevision ?? "")}`}
            alt={messages.photo(moment.title)} width={1600} height={1200} unoptimized
            className="max-h-[42rem] w-full rounded-t-2xl bg-black object-contain" />}
          {moment.source === "moment" && moment.hasVideo && <video controls playsInline preload="metadata"
            src={`/api/moments/${encodeURIComponent(moment.id)}/video?v=${encodeURIComponent(moment.videoUploadedAt ?? "")}`} aria-label={messages.video(moment.title)}
            className={`max-h-[42rem] w-full bg-black ${!moment.hasPhoto ? "rounded-t-2xl" : ""}`}>{messages.noVideoSupport}</video>}
          {moment.source === "moment" && moment.hasAudio && <audio controls preload="none"
            src={`/api/moments/${encodeURIComponent(moment.id)}/audio?v=${encodeURIComponent(moment.audioRevision ?? "")}`} aria-label={messages.audio(moment.title)}
            className="w-full">{messages.noAudioSupport}</audio>}
          <div className="p-5">
            <h2 className="pr-12 font-serif text-xl text-white"><Link href={href} className="hover:underline">{moment.title}</Link></h2>
            <p className="mt-1 text-sm text-slate-400">{moment.authorName ? messages.by(moment.authorName) : "Honored Lives™"}</p>
            {moment.story && <p className="mt-4 whitespace-pre-wrap break-words leading-7 text-slate-200">{moment.story}</p>}
            {moment.source === "moment" && moment.writtenMessage && <p className="mt-4 whitespace-pre-wrap break-words leading-7 text-slate-200">{moment.writtenMessage}</p>}
          </div>
        </li>})}
      </ul> : <p className="py-8 text-sm text-slate-400">{messages.empty}</p>}
      <nav aria-label={messages.quickNavigation} className="fixed right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex max-w-[calc(100vw-2.5rem)] items-center gap-3">
        <FamilyFeed inline language={language} />
        <button type="button" aria-label={messages.scrollTop}
          onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })}
          className="group relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/60 bg-[color:var(--nsg-surface)] text-xl text-[color:var(--nsg-accent-light)] shadow-xl hover:bg-[color:var(--nsg-background)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">
          <span aria-hidden="true">↑</span>
          <span aria-hidden="true" className="pointer-events-none invisible absolute right-0 bottom-full mb-2 whitespace-nowrap rounded-lg bg-[color:var(--nsg-surface)] px-3 py-2 text-xs font-semibold text-[color:var(--nsg-accent-light)] shadow-lg group-hover:visible group-focus-visible:visible group-active:visible">{messages.scrollTop}</span>
        </button>
      </nav>
    </div>
  </main>;
}
