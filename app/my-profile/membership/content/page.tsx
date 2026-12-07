import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { momentBorderClassName } from "@/lib/moment-card-style";
import type { Audience, MomentKind } from "@/lib/moment-types";
import { contentManagementMessages } from "@/lib/locales/content-management";
import { metadataMessages } from "@/lib/locales/metadata";
import { getRequestLanguage } from "@/lib/request-language";
import ArchiveButton from "./archive-button";
import DeleteMomentButton from "./delete-moment-button";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getRequestLanguage()].manageContent;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

type Moment = {
  id: string;
  title: string;
  kind: MomentKind;
  audience: Audience;
  hasAccessCode: boolean;
  archived: boolean;
  hasStory: boolean;
  hasPhoto: boolean;
  hasVideo: boolean;
  hasAudio: boolean;
};
type Maker = { id: string; name: string; archived: boolean; legacyArchived: boolean };

export default async function ManageContentPage() {
  const user = await requireUser();
  const messages = contentManagementMessages[user.preferredLanguage];
  const sql = getSql();
  const [moments, makers] = await Promise.all([
    sql`SELECT m.id, m.title, m.kind, m.audience, (m.access_code_hash IS NOT NULL) AS "hasAccessCode",
               (m.archived_at IS NOT NULL) AS archived,
               (m.story !~ '^[[:space:]]*$') AS "hasStory",
               (COALESCE(m.details_json::jsonb ->> 'photoData', '') <> '') AS "hasPhoto",
               EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached') AS "hasVideo",
               EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached') AS "hasAudio"
        FROM moments m WHERE m.user_id = ${user.id} ORDER BY m.created_at DESC, m.id`,
    sql`SELECT id, name, (archived_at IS NOT NULL OR status = 'archived') AS archived,
               (status = 'archived') AS "legacyArchived"
        FROM future_moment_makers WHERE owner_user_id = ${user.id} ORDER BY created_at DESC, id`,
  ]);
  return (
    <main lang={user.preferredLanguage} className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-4xl">
        <Link href="/my-profile/membership" className="text-sm font-semibold text-[color:var(--nsg-accent-light)] hover:underline">{messages.membership}</Link>
        <h1 className="mt-8 font-serif text-4xl text-white">{messages.heading}</h1>
        <p className="mt-4 leading-7 text-slate-300">
          {messages.intro}
        </p>
        <section className="mt-9" aria-labelledby="moments-heading">
          <h2 id="moments-heading" className="font-serif text-2xl text-white">{messages.moments}</h2>
          <p className="mt-2 text-sm text-slate-400">{messages.kindsIntro}</p>
          {cannotOpenUntilEnabled(user.id) && <Link href="/cannot-open-until" className="mt-3 inline-block text-sm font-semibold text-[color:var(--nsg-accent-light)] underline">{messages.manageCapsule}</Link>}
          {(moments as Moment[]).length ? <ul className="mt-4 space-y-3">
            {(moments as Moment[]).map((moment) => <li key={moment.id} className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border ${momentBorderClassName(moment.kind, moment.audience, moment.hasAccessCode)} bg-white/[0.03] p-5`}>
              <div><p className="break-words font-semibold text-white">{moment.title}</p>
                <p className="mt-1 text-sm capitalize text-slate-400">{messages.kinds[moment.kind]} · {moment.archived ? messages.archived : messages.active}</p>
                <p className="mt-1 text-sm text-slate-400">{[
                  moment.hasStory && messages.story, moment.hasPhoto && messages.photo,
                  moment.hasVideo && messages.video, moment.hasAudio && messages.audio,
                ].filter(Boolean).join(" · ") || messages.noMedia}</p>
                {cannotOpenUntilEnabled(user.id) && moment.kind === "cannot-open-until" && <Link href={`/cannot-open-until/${encodeURIComponent(moment.id)}`} className="mt-2 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">{messages.manageMoment}</Link>}
              </div>
              <div className="flex shrink-0 flex-col items-stretch gap-2">
                <ArchiveButton id={moment.id} name={moment.title} kind="moment" archived={moment.archived} language={user.preferredLanguage}
                  warnOnRestore={cannotOpenUntilEnabled(user.id) && moment.kind === "cannot-open-until"} />
                <DeleteMomentButton id={moment.id} name={moment.title} language={user.preferredLanguage} />
              </div>
            </li>)}
          </ul> : <p className="mt-4 text-sm text-slate-400">{messages.noMoments}</p>}
        </section>
        <section className="mt-10" aria-labelledby="makers-heading">
          <h2 id="makers-heading" className="font-serif text-2xl text-white">Future Moment Makers™</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            {messages.makerIntro}
          </p>
          {(makers as Maker[]).length ? <ul className="mt-4 space-y-3">
            {(makers as Maker[]).map((maker) => <li key={maker.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5">
              <div><p className="break-words font-semibold text-white">{maker.name}</p>
                <p className="mt-1 text-sm text-slate-400">{maker.archived ? messages.archived : messages.active}</p>
                {maker.legacyArchived && <p className="mt-2 text-sm text-slate-400">{messages.legacyStatus}</p>}
              </div>
              <ArchiveButton id={maker.id} name={maker.name} kind="future" archived={maker.archived} language={user.preferredLanguage} />
            </li>)}
          </ul> : <p className="mt-4 text-sm text-slate-400">{messages.noMakers}</p>}
        </section>
      </div>
    </main>
  );
}
