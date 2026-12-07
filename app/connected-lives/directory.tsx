"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { relationshipTypes } from "@/lib/connected-lives";
import { filterConnections, isFamilyRelationship, type DirectoryConnection } from "@/lib/connected-lives-directory";
import type { Language } from "@/lib/language";
import { connectedLivesLinkMessages, connectedLivesRelationshipLabel } from "@/lib/locales/connected-lives-links";
import RelationshipEditor from "./relationship-editor";
import SharedTags from "./shared-tags";

const inputClass = "mt-2 min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/15 bg-slate-950/60 px-3 text-sm text-white";

export default function ConnectedLivesDirectory({ connections, viewerId, language = "en" }: {
  connections: DirectoryConnection[]; viewerId: string; language?: Language;
}) {
  const text = connectedLivesLinkMessages[language];
  const [search, setSearch] = useState("");
  const [relationship, setRelationship] = useState("all");
  const [tag, setTag] = useState("all");
  const [sort, setSort] = useState("az");
  const [groupByRelationship, setGroupByRelationship] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const filtered = useMemo(() => filterConnections(connections, search, relationship, tag, sort),
    [connections, search, relationship, tag, sort]);
  const categories = new Map<string, string>(relationshipTypes.map((item) => [item.value, connectedLivesRelationshipLabel(item.value, language)]));
  for (const connection of connections) {
    if (connection.relationshipType && !categories.has(connection.relationshipType)) {
      categories.set(connection.relationshipType, connectedLivesRelationshipLabel(connection.relationshipType, language));
    }
  }
  const tags = new Map<string, string>([["veteran", "Veteran"]]);
  for (const connection of connections) {
    for (const item of connection.personTags) tags.set(item.label.toLowerCase(), item.label);
  }
  const statistics = [
    { label: text.totalConnected, value: connections.length },
    { label: text.familyMembers, value: connections.filter((item) => isFamilyRelationship(item.relationshipType)).length },
    { label: text.friends, value: connections.filter((item) => item.relationshipType === "close_friend").length },
    { label: text.relationshipCategories, value: new Set(connections.map((item) => item.relationshipType).filter(Boolean)).size },
  ];
  const grouped = new Map<string, DirectoryConnection[]>();
  for (const connection of filtered) {
    const category = groupByRelationship ? connection.relationshipType ?? "" : "all-connections";
    const group = grouped.get(category) ?? [];
    group.push(connection);
    grouped.set(category, group);
  }

  return (
    <section className="mt-10" aria-labelledby="connections-heading">
      <h2 id="connections-heading" className="font-serif text-2xl text-white sm:text-3xl">{text.directoryTitle}</h2>
      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statistics.map((statistic) => <div key={statistic.label} className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-4">
          <dd className="font-serif text-2xl text-[color:var(--nsg-accent-light)]">{statistic.value}</dd>
          <dt className="mt-1 text-sm text-slate-400">{statistic.label}</dt>
        </div>)}
      </dl>
      {connections.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-slate-400">{text.noConnectionsIntro}</p>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm text-slate-300">{text.searchConnections}
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text.searchPlaceholder} className={inputClass} />
            </label>
            <label className="text-sm text-slate-300">{text.relationship}
              <select value={relationship} onChange={(event) => setRelationship(event.target.value)} className={inputClass}>
                <option value="all">{text.allConnections}</option>
                <option value="family-group">{text.family}</option>
                <option value="type:close_friend">{text.friends}</option>
                {[...categories].filter(([value]) => value !== "family" && value !== "close_friend").map(([value, label]) => <option key={value} value={`type:${value}`}>{label}</option>)}
                <option value="unclassified">{connectedLivesRelationshipLabel(null, language)}</option>
              </select>
            </label>
            <label className="text-sm text-slate-300">{text.personTag}
              <select value={tag} onChange={(event) => setTag(event.target.value)} className={inputClass}>
                <option value="all">{text.allTags}</option>
                {[...tags].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => <option key={value} value={`tag:${value}`}>{value === "veteran" ? text.veteranConnections : label}</option>)}
              </select>
            </label>
            <label className="text-sm text-slate-300">{text.sortBy}
              <select value={sort} onChange={(event) => setSort(event.target.value)} className={inputClass}>
                <option value="az">{text.alphabeticalAz}</option><option value="za">{text.alphabeticalZa}</option>
                <option value="recent">{text.recentlyAdded}</option><option value="oldest">{text.oldestConnection}</option>
              </select>
            </label>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={groupByRelationship} onChange={(event) => setGroupByRelationship(event.target.checked)} className="accent-[color:var(--nsg-accent)]" />
            {text.groupByRelationship}
          </label>
          <p role="status" className="mt-4 text-sm text-slate-400">{text.connectionCount(filtered.length)}{groupByRelationship ? ` ${text.withinGroups}` : ""}</p>
          <div className="mt-4 flex items-center justify-between gap-3">
            <h3 className="font-serif text-xl text-white">{text.allConnectionsHeading}</h3>
            <div role="group" aria-label={text.connectionView} className="flex shrink-0 items-center rounded-full border border-[color:var(--nsg-border)]/15 bg-slate-950/60 p-1">
              {(["grid", "list"] as const).map((option) => <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className={`min-h-10 rounded-full px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)] ${view === option ? "bg-[color:var(--nsg-accent)]/15 text-[color:var(--nsg-accent-light)]" : "text-slate-400 hover:text-white"}`}
              >
                {option === "grid" ? text.grid : text.list}
              </button>)}
            </div>
          </div>
          {filtered.length ? <div className="mt-4 space-y-8">
            {[...grouped].map(([category, group]) => <section key={category}>
              {groupByRelationship && <h4 className="mb-4 font-serif text-xl text-white">{connectedLivesRelationshipLabel(category || null, language)}</h4>}
              <ul className={view === "grid" ? "grid gap-4 sm:grid-cols-2" : "space-y-2"}>
            {group.map((connection) => (
              view === "list" ? (
              <li key={connection.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] px-4 py-3">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[color:var(--nsg-accent)]/30 bg-slate-900 font-serif text-lg text-[color:var(--nsg-accent-light)]">
                  {connection.profilePhoto
                    ? <Image src={connection.profilePhoto} alt="" fill unoptimized sizes="44px" className="object-cover" />
                    : <span aria-hidden="true">{connection.displayName.slice(0, 1).toUpperCase()}</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="break-words font-serif text-lg text-white">{connection.displayName}</h4>
                  <p className="text-sm text-slate-300">{connectedLivesRelationshipLabel(connection.relationshipType, language)}</p>
                  {connection.personTags.length > 0 && <p className="break-words text-sm text-slate-400">{connection.personTags.map((item) => item.label).join(" · ")}</p>}
                </div>
                <p className="text-sm text-slate-400">
                  {connection.acceptedAt
                    ? text.connectedDate(new Intl.DateTimeFormat(language === "es" ? "es-ES" : "en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(connection.acceptedAt)))
                    : text.dateUnavailable}
                </p>
                {connection.profileVisible && connection.personId && <Link href={`/moment-maker/${encodeURIComponent(connection.personId)}`} className="inline-flex min-h-11 items-center rounded-full border border-[color:var(--nsg-accent)]/50 px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10">{text.viewProfile}</Link>}
              </li>
              ) : (
              <li key={connection.id} className="min-w-0 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[color:var(--nsg-accent)]/30 bg-slate-900 font-serif text-xl text-[color:var(--nsg-accent-light)]">
                    {connection.profilePhoto
                      ? <Image src={connection.profilePhoto} alt="" fill unoptimized sizes="64px" className="object-cover" />
                      : <span aria-hidden="true">{connection.displayName.slice(0, 1).toUpperCase()}</span>}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[color:var(--nsg-accent)]">{text.momentMaker}</p>
                    <h4 className="mt-2 break-words font-serif text-xl text-white">{connection.displayName}</h4>
                    <p className="mt-1 text-sm text-slate-300">{connectedLivesRelationshipLabel(connection.relationshipType, language)}</p>
                  </div>
                </div>
                {connection.birthYear !== null && <p className="mt-4 text-sm text-slate-400">{text.birthYear}: {connection.birthYear}</p>}
                <p className="mt-3 text-sm text-slate-400">
                  {connection.acceptedAt
                    ? text.connectedDate(new Intl.DateTimeFormat(language === "es" ? "es-ES" : "en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(connection.acceptedAt)))
                    : text.dateUnavailable}
                </p>
                {connection.personTags.length > 0 && <p className="mt-3 break-words text-sm text-slate-300">{text.tags}: {connection.personTags.map((item) => item.label).join(" · ")}</p>}
                {connection.profileVisible && connection.personId && <Link href={`/moment-maker/${encodeURIComponent(connection.personId)}`} className="mt-4 inline-flex min-h-11 items-center rounded-full border border-[color:var(--nsg-accent)]/50 px-5 text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:bg-[color:var(--nsg-accent)]/10">{text.viewProfile}</Link>}
                <RelationshipEditor connectionId={connection.id} relationshipType={connection.relationshipType} language={language} />
                {connection.personId && <SharedTags connectionId={connection.id} personId={connection.personId} viewerId={viewerId} name={connection.displayName} personTags={connection.personTags} ownTags={connection.ownTags} language={language} />}
              </li>
              )
            ))}
              </ul>
            </section>)}
          </div> : <p className="mt-5 rounded-2xl border border-[color:var(--nsg-border)]/10 p-5 text-sm text-slate-400">{text.noFilterMatches}</p>}
        </>
      )}
    </section>
  );
}
