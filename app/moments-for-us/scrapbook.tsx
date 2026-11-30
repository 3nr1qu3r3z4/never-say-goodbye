"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FamilyFeed from "@/app/family-feed";
import MomentActionsMenu from "@/app/moments/moment-actions-menu";
import { unmuteMomentAuthor } from "@/app/actions/moments-for-us";
import { filterMomentsForUs, type ScrapbookOrder } from "@/lib/moments-for-us-filters";
import type { ScrapbookMemory } from "@/lib/scrapbook-types";

type MutedAuthor = { id: string; name: string; expiresAt: string | null };
const fieldClass = "min-h-11 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 text-sm text-white";
const bottomButton = "inline-flex min-h-12 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/60 bg-[color:var(--nsg-surface)] px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] shadow-xl hover:bg-[color:var(--nsg-background)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]";

export default function Scrapbook({ moments, mutedAuthors, viewerId }: {
  moments: ScrapbookMemory[];
  mutedAuthors: MutedAuthor[];
  viewerId: string;
}) {
  const router = useRouter();
  const [author, setAuthor] = useState("");
  const [topic, setTopic] = useState("");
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

  const authors = Array.from(new Map(moments.flatMap((moment) =>
    moment.authorId && moment.authorName ? [[moment.authorId, moment.authorName] as const] : [],
  )).entries())
    .sort((a, b) => a[1].localeCompare(b[1]));
  const filtered = filterMomentsForUs(moments, { author, topic, order });

  async function unmute(id: string) {
    setPending(id);
    setError("");
    try {
      const result = await unmuteMomentAuthor(id);
      if (result.error) setError(result.error);
      else router.refresh();
    } catch (cause) {
      console.error("Could not unmute this person.", cause);
      setError("Could not update your feed. Please try again.");
    } finally {
      setPending("");
    }
  }

  return <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8">
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="font-serif text-2xl text-white">Moments for Us.</h1>
        <p className="mt-1 text-sm text-slate-400">By Moments from You.</p>
      </header>
      <details className="mb-6 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-slate-600 px-4 focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]">Sort By</summary>
        <fieldset className="mt-3 space-y-2">
          <legend className="sr-only">Sort memories</legend>
          {([
            ["newest", "Newest First"],
            ["oldest", "Oldest First"],
            ["taken", "Date Taken"],
            ["uploaded", "Date Uploaded"],
          ] as const).map(([value, label]) => <label key={value} className="flex min-h-11 items-center gap-3">
            <input type="radio" name="scrapbook-order" value={value} checked={order === value} onChange={() => setOrder(value)} />
            {label}
          </label>)}
        </fieldset>
      </details>
      <details className="mb-6 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-slate-600 px-4 focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]">Filter</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label>Uploader<select className={fieldClass} value={author} onChange={(event) => setAuthor(event.target.value)}>
            <option value="">All uploaders</option>
            {authors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <label>Topic<input className={fieldClass} value={topic} onChange={(event) => setTopic(event.target.value)} /></label>
        </div>
      </details>
      {mutedAuthors.length > 0 && <details className="mb-6 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center underline">Muted users</summary>
        <ul className="space-y-2">
          {mutedAuthors.map((person) => <li key={person.id} className="flex items-center justify-between gap-4">
            <span>{person.name}</span>
            <button type="button" disabled={Boolean(pending)} onClick={() => void unmute(person.id)}
              className="min-h-11 px-3 underline disabled:opacity-50">Unmute user</button>
          </li>)}
        </ul>
        {error && <p role="alert" className="text-rose-300">{error}</p>}
      </details>}
      {filtered.length ? <ul className="space-y-8">
        {filtered.map((moment) => {
          const href = moment.source === "moment"
            ? `/moments/${encodeURIComponent(moment.id)}`
            : `/legacy-tree#honored-life-${encodeURIComponent(moment.id)}`;
          return <li key={`${moment.source}:${moment.id}`} className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
          {(moment.source === "moment" || moment.authorId) && <MomentActionsMenu momentId={moment.id} title={moment.title}
            isAuthor={moment.authorId === viewerId} allowMute source={moment.source} href={href} />}
          {moment.hasPhoto && <Image src={`${moment.source === "moment"
            ? `/api/moments/${encodeURIComponent(moment.id)}/photo`
            : `/api/honored-lives/${encodeURIComponent(moment.id)}/photo`}?v=${encodeURIComponent(moment.photoRevision ?? "")}`}
            alt={`Photo for ${moment.title}`} width={1600} height={1200} unoptimized
            className="max-h-[42rem] w-full bg-black object-contain" />}
          {moment.source === "moment" && moment.hasVideo && <video controls playsInline preload="metadata"
            src={`/api/moments/${encodeURIComponent(moment.id)}/video?v=${encodeURIComponent(moment.videoUploadedAt ?? "")}`} aria-label={`Video for ${moment.title}`}
            className="max-h-[42rem] w-full bg-black">Your browser does not support video playback.</video>}
          {moment.source === "moment" && moment.hasAudio && <audio controls preload="none"
            src={`/api/moments/${encodeURIComponent(moment.id)}/audio?v=${encodeURIComponent(moment.audioRevision ?? "")}`} aria-label={`Audio for ${moment.title}`}
            className="w-full">Your browser does not support audio playback.</audio>}
          <div className="p-5">
            <h2 className="pr-12 font-serif text-xl text-white"><Link href={href} className="hover:underline">{moment.title}</Link></h2>
            <p className="mt-1 text-sm text-slate-400">{moment.authorName ? `By ${moment.authorName}` : "Honored Lives™"}</p>
            {moment.story && <p className="mt-4 whitespace-pre-wrap break-words leading-7 text-slate-200">{moment.story}</p>}
            {moment.source === "moment" && moment.writtenMessage && <p className="mt-4 whitespace-pre-wrap break-words leading-7 text-slate-200">{moment.writtenMessage}</p>}
          </div>
        </li>})}
      </ul> : <p className="py-8 text-sm text-slate-400">No shared memories to show.</p>}
      <nav aria-label="Quick navigation" className="mt-10 flex flex-wrap items-center gap-3">
        <FamilyFeed inline />
        <Link href="/dashboard" className={bottomButton}>My Legacy™</Link>
      </nav>
    </div>
  </main>;
}
