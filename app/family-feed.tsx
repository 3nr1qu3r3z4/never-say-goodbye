"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { loadFamilyFeed } from "@/app/actions/family-calendar";
import { BulletinForm } from "@/app/family-calendar/calendar-forms";
import FamilyEventDialog, { openFamilyEvent } from "@/app/family-event-dialog";
import type { CalendarEvent, FamilyEventTarget, FamilyEventUpdate } from "@/lib/family-calendar";
import type { FamilyFeedActivity } from "@/lib/family-activity";
import FamilyShoutOut from "@/app/family-shout-out";
import ViewedFamilyActivity from "@/app/viewed-family-activity";
import type { Language } from "@/lib/language";
import { connectionActivityMessage, familyFeedActorName, familyFeedMessages } from "@/lib/locales/family-feed";

type FeedData = Extract<Awaited<ReturnType<typeof loadFamilyFeed>>, { trees: unknown }>;
type FeedTarget = { treeId: string | null; bulletinId: string | null };
const feedEvent = "nsg:open-family-feed";

export function FamilyFeedLink({ treeId, bulletinId, className, label }: { treeId: string; bulletinId: string; className?: string; label: string }) {
  const href = `/family-calendar?tree=${encodeURIComponent(treeId)}#bulletin-${encodeURIComponent(bulletinId)}`;
  function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.dispatchEvent(new CustomEvent<FeedTarget>(feedEvent, { detail: { treeId, bulletinId } }));
  }
  return <a href={href} onClick={open} className={className}>{label}</a>;
}

export default function FamilyFeed({ preferOwnedTree = false, inline = false, language }: { preferOwnedTree?: boolean; inline?: boolean; language: Language }) {
  const messages = familyFeedMessages[language];
  const router = useRouter();
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const requestId = useRef(0);
  const lastTreeId = useRef<string | null>(null);
  const activityRevision = useRef<string | null>(null);
  const calendarDate = useRef(new Date().toISOString().slice(0, 10));
  const reloadCalendar = useRef<(treeId: string | null) => void>(() => {});
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [unreadActivity, setUnreadActivity] = useState<FamilyFeedActivity[]>([]);
  const [activityError, setActivityError] = useState(false);
  const [data, setData] = useState<FeedData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [signIn, setSignIn] = useState(false);
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let request = 0;
    async function refreshActivity() {
      if (document.visibilityState === "hidden") return;
      const current = ++request;
      try {
        const response = await fetch("/api/family-activity", { cache: "no-store" });
        if (!response.ok) throw new Error(`Family activity request failed (${response.status}).`);
        const data: { count: number; revision: string; activity: FamilyFeedActivity[] } = await response.json();
        if (!active || current !== request) return;
        if (!Number.isInteger(data.count) || data.count < 0 || typeof data.revision !== "string" ||
            !Array.isArray(data.activity) || data.activity.length !== data.count) {
          throw new Error("Family activity response is invalid.");
        }
        const changed = activityRevision.current !== null && activityRevision.current !== data.revision;
        const initialUnread = activityRevision.current === null && data.count > 0;
        activityRevision.current = data.revision;
        setUnreadCount(data.count);
        setUnreadActivity(data.activity);
        setActivityError(false);
        const today = new Date().toISOString().slice(0, 10);
        if (calendarDate.current !== today) {
          calendarDate.current = today;
          if (dialogRef.current?.open) reloadCalendar.current(lastTreeId.current);
        }
        if (pathname === "/dashboard" && (changed || initialUnread)) router.refresh();
      } catch (error) {
        if (!active || current !== request) return;
        console.error("Could not load family activity.", error);
        setActivityError(true);
      }
    }
    void refreshActivity();
    const timer = window.setInterval(refreshActivity, 30_000);
    window.addEventListener("focus", refreshActivity);
    window.addEventListener("nsg:family-activity-changed", refreshActivity);
    document.addEventListener("visibilitychange", refreshActivity);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshActivity);
      window.removeEventListener("nsg:family-activity-changed", refreshActivity);
      document.removeEventListener("visibilitychange", refreshActivity);
    };
  }, [pathname, router]);

  const load = useCallback(async (treeId: string | null) => {
    const request = ++requestId.current;
    lastTreeId.current = treeId;
    setLoading(true);
    setError("");
    setSignIn(false);
    try {
      const result = await loadFamilyFeed(treeId, preferOwnedTree);
      if (request !== requestId.current) return;
      if ("error" in result) {
        setData(null);
        setError(messages[result.errorCode]);
        setSignIn(result.signIn === true);
      } else {
        setData(result);
      }
    } catch (cause) {
      if (request !== requestId.current) return;
      console.error("Could not load Family Feed.", cause);
      setData(null);
      setError(messages.loadFailed);
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [preferOwnedTree, messages]);

  useEffect(() => {
    reloadCalendar.current = (treeId) => { void load(treeId); };
  }, [load]);

  const open = useCallback((treeId: string | null, bulletinId: string | null = null) => {
    setTarget(bulletinId);
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    void load(treeId);
  }, [load]);

  useEffect(() => {
    function openFromLink(event: Event) {
      const detail = (event as CustomEvent<FeedTarget>).detail;
      open(detail.treeId, detail.bulletinId);
    }
    function openFromHash() {
      const hash = window.location.hash;
      if (hash !== "#bulletins" && !hash.startsWith("#bulletin-")) return;
      let bulletinId: string | null = null;
      try {
        bulletinId = hash.startsWith("#bulletin-") ? decodeURIComponent(hash.slice(10)) : null;
      } catch (cause) {
        console.error("Could not open the Family Feed link.", cause);
        return;
      }
      open(new URLSearchParams(window.location.search).get("tree"), bulletinId);
    }
    window.addEventListener(feedEvent, openFromLink);
    window.addEventListener("hashchange", openFromHash);
    openFromHash();
    return () => {
      window.removeEventListener(feedEvent, openFromLink);
      window.removeEventListener("hashchange", openFromHash);
    };
  }, [open]);

  useEffect(() => {
    if (!loading && data && target) {
      const element = document.getElementById(`bulletin-${target}`);
      element?.scrollIntoView({ block: "nearest" });
    }
  }, [data, loading, target]);

  const refresh = useCallback(() => {
    router.refresh();
    void load(data?.selectedTreeId ?? null);
  }, [data?.selectedTreeId, load, router]);

  const onEventPosted = useCallback((eventTarget: FamilyEventTarget, event: CalendarEvent, update: FamilyEventUpdate) => {
    setData((current) => {
      if (!current) return current;
      const tree = current.trees.find((item) => item.id === eventTarget.treeId);
      if (!tree) return current;
      return { ...current, updates: [{ ...eventTarget, ...update, title: event.title, treeName: tree.name }, ...current.updates] };
    });
  }, []);

  const readShoutOut = useCallback((activity: FamilyFeedActivity) => {
    if (!activity.treeId) return;
    open(activity.treeId, activity.entityId);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => open(null)}
        aria-label={unreadCount !== null && unreadCount > 0 ? messages.unread(unreadCount, activityError) : undefined}
        className={`${inline ? "relative inline-flex min-w-0 items-center justify-center" : "fixed bottom-5 right-5 z-40"} min-h-12 rounded-full border border-[color:var(--nsg-accent)]/60 bg-[color:var(--nsg-surface)] px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] shadow-xl hover:bg-[color:var(--nsg-background)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]`}>
        Family Feed™
        {unreadCount !== null && unreadCount > 0 && <span aria-hidden="true" className="absolute -top-3 left-4">{unreadCount}</span>}
        {activityError && <span className="ml-1 text-xs text-rose-300">{messages.unavailable}</span>}
      </button>
      <dialog ref={dialogRef} aria-labelledby="family-feed-heading"
        onClose={() => { requestId.current++; setTarget(null); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") dialogRef.current?.close();
        }}
        className="family-feed-panel fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md overflow-y-auto border-l border-[color:var(--nsg-accent)]/30 bg-[color:var(--nsg-background)] p-5 text-slate-100 shadow-2xl backdrop:bg-slate-950/70 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="family-feed-heading" className="font-serif text-2xl text-white">Family Feed™</h2>
          <button type="button" onClick={() => dialogRef.current?.close()} aria-label={messages.close}
            className="flex h-11 w-11 items-center justify-center rounded-full text-2xl text-slate-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[color:var(--nsg-accent)]">×</button>
        </div>
        <Link href="/dashboard" onClick={() => dialogRef.current?.close()}
          className="mt-4 inline-flex min-h-11 items-center rounded-full border border-[color:var(--nsg-accent)]/60 px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">
          {messages.viewLegacy}
        </Link>
        {unreadActivity.some((item) => item.type !== "family_calendar_event") && <section className="mt-6" aria-labelledby="family-feed-new">
          <h3 id="family-feed-new" className="font-serif text-xl text-white">{messages.newActivity}</h3>
          <ul className="mt-3 space-y-3">
            {unreadActivity.filter((item) => item.type !== "family_calendar_event").map((item) => <li key={item.id} className="rounded-xl border border-[color:var(--nsg-border)]/10 p-4 text-sm">
              <p>{item.type === "cannot_open_until_received" ? messages.capsule
                : item.type === "personal_moment_received" ? <Link href={`/personal-moments/${encodeURIComponent(item.entityId)}`}
                  prefetch={false} onClick={() => dialogRef.current?.close()} className="underline">{messages.personal}</Link>
                : item.type === "family_shout_out" ? messages.shoutOut(familyFeedActorName(item, language))
                : item.type === "family_update" ? messages.update(familyFeedActorName(item, language))
                : item.type === "shared_moment" ? messages.shared(familyFeedActorName(item, language))
                : connectionActivityMessage(item, language)}</p>
              {item.type === "family_shout_out" ? <button type="button" className="mt-3 min-h-11 underline" onClick={() => void readShoutOut(item)}>{messages.viewShout}</button>
                : item.type === "family_update" && item.treeId && item.eventId && item.eventDate
                  ? <button type="button" className="mt-3 min-h-11 underline" onClick={() => openFamilyEvent({ treeId: item.treeId!, eventId: item.eventId!, date: item.eventDate! })}>{messages.viewUpdate}</button>
                  : <Link className="mt-3 inline-flex min-h-11 items-center underline"
                    href={item.type === "cannot_open_until_received" ? `/cannot-open-until/inbox/${encodeURIComponent(item.entityId)}`
                      : item.type === "personal_moment_received" ? `/personal-moments/${encodeURIComponent(item.entityId)}`
                      : item.type === "shared_moment" ? `/moments/${encodeURIComponent(item.entityId)}`
                      : item.type === "connected_lives_request"
                        ? `/connected-lives?activity=${encodeURIComponent(item.id)}#request-${encodeURIComponent(item.entityId)}`
                        : `/connected-lives?activity=${encodeURIComponent(item.id)}#notification-${encodeURIComponent(item.id)}`}
                    prefetch={false} onClick={() => dialogRef.current?.close()}>{messages.viewActivity}</Link>}
            </li>)}
          </ul>
        </section>}
        {loading ? <p role="status" className="mt-6 text-sm text-slate-400">{messages.loading}</p> : error ? (
          <div className="mt-6 text-sm text-rose-300" role="alert">
            <p>{error}</p>
            {signIn ? <a href="/login" className="mt-3 inline-block text-[color:var(--nsg-accent-light)] underline">{messages.signIn}</a>
              : <button type="button" onClick={() => void load(lastTreeId.current)} className="mt-3 text-[color:var(--nsg-accent-light)] underline">{messages.retry}</button>}
          </div>
        ) : data && (
          data.selectedTreeId ? (
            <>
              {data.todayEvents.length > 0 && <section className="mt-6" aria-labelledby="family-feed-today">
                <h3 id="family-feed-today" className="font-serif text-xl text-white">{messages.today}</h3>
                <p className="mt-2 text-sm text-slate-400">{messages.todayIntro}</p>
                <ul className="mt-3 space-y-3">
                  {data.todayEvents.map((event) => <li key={event.occurrenceKey} className="rounded-xl border border-[color:var(--nsg-border)]/10 p-4 text-sm">
                    <ViewedFamilyActivity language={language} notificationId={unreadActivity.find((item) => item.type === "family_calendar_event" && item.entityId === event.occurrenceKey)?.id ?? null}>
                      <p>{event.title}</p>
                      <button type="button" className="mt-3 min-h-11 underline"
                        onClick={() => openFamilyEvent({ treeId: event.treeId, eventId: event.id, date: event.date })}>{messages.viewEvent}</button>
                    </ViewedFamilyActivity>
                  </li>)}
                </ul>
              </section>}
              <section className="mt-6" aria-labelledby="family-feed-updates">
                <h3 id="family-feed-updates" className="font-serif text-xl text-white">{messages.updates}</h3>
                {data.updates.length ? <ol className="mt-3 space-y-3">
                  {data.updates.map((update) => <li key={update.id} className="rounded-xl border border-[color:var(--nsg-border)]/10 p-4">
                    <p className="font-semibold text-white">{messages.updated(update.authorName, update.title)}</p>
                    <p className="mt-1 text-xs text-slate-400">{update.treeName} · <time dateTime={update.createdAt}>
                      {new Intl.DateTimeFormat(language === "es" ? "es" : "en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(update.createdAt))} UTC
                    </time></p>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">{update.message}</p>
                    <button type="button" onClick={() => openFamilyEvent({ treeId: update.treeId, eventId: update.eventId, date: update.date })}
                      aria-label={messages.viewNamedEvent(update.title)}
                      className="mt-3 min-h-11 text-sm font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">
                      {messages.viewEvent}
                    </button>
                  </li>)}
                </ol> : <p className="mt-3 text-sm text-slate-400">{messages.noUpdates}</p>}
              </section>
              {data.trees.length > 1 && <label className="mt-6 block text-sm text-slate-300">{messages.tree}
                <select value={data.selectedTreeId} onChange={(event) => { setTarget(null); void load(event.target.value); }}
                  className="mt-2 min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/15 bg-slate-950 px-3 text-white">
                  {data.trees.map((tree) => <option key={tree.id} value={tree.id}>{tree.name}</option>)}
                </select>
              </label>}
              <section className="mt-6" aria-labelledby="family-feed-create">
                <h3 id="family-feed-create" className="font-serif text-xl text-white">{messages.createShout}</h3>
                <div className="mt-4"><BulletinForm key={data.selectedTreeId} treeId={data.selectedTreeId} onSuccess={refresh} language={language} /></div>
              </section>
              <section className="mt-6" aria-labelledby="family-feed-recent">
                <h3 id="family-feed-recent" className="font-serif text-xl text-white">{messages.recentShouts}</h3>
                {data.bulletins.length ? <ol className="mt-3 space-y-3">
                  {data.bulletins.map((bulletin) => <FamilyShoutOut key={bulletin.id} bulletin={bulletin} language={language}
                    notificationId={unreadActivity.find((item) => item.type === "family_shout_out" && item.entityId === bulletin.id)?.id ?? null} />)}
                </ol> : <p className="mt-3 text-sm text-slate-400">{messages.noShouts}</p>}
                {target && !data.bulletins.some((bulletin) => bulletin.id === target) && <p role="status" className="mt-3 text-sm text-slate-400">{messages.shoutUnavailable}</p>}
              </section>
            </>
          ) : <p className="mt-6 text-sm text-slate-300">{messages.createTreeBefore} <a href="/legacy-tree" className="text-[color:var(--nsg-accent-light)] underline">Legacy Tree™</a> {messages.createTreeAfter}</p>
        )}
      </dialog>
      <FamilyEventDialog onPosted={onEventPosted} language={language} />
    </>
  );
}
