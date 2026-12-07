import type { Metadata } from "next";
import Link from "next/link";
import { getSavedDrafts } from "@/lib/account-data";
import { requireUser } from "@/lib/auth";
import { momentStartMessages } from "@/lib/locales/moment-start";
import { metadataMessages } from "@/lib/locales/metadata";
import { getRequestLanguage } from "@/lib/request-language";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getRequestLanguage()].drafts;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function DraftsPage() {
  const user = await requireUser();
  const messages = momentStartMessages[user.preferredLanguage];
  const momentTitles = {
    shared: messages.shared,
    personal: messages.personal,
    "cannot-open-until": "Cannot Open Until™",
    "future-moment-maker": "Future Moment Maker™",
  } as const;
  const drafts = await getSavedDrafts(user);

  return (
    <main lang={user.preferredLanguage} className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-8 text-slate-100 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/dashboard"
          className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 transition hover:text-[color:var(--nsg-accent-light)]"
        >
          ← {messages.myLegacy}
        </Link>
        <header className="mt-10 sm:mt-14">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {messages.draftsEyebrow}
          </p>
          <h1 className="mt-3 font-serif text-4xl text-white sm:text-5xl">
            {messages.drafts}
          </h1>
          <p className="mt-4 leading-7 text-slate-400">
            {messages.draftsIntro}
          </p>
        </header>

        <section aria-label={messages.savedDrafts} className="mt-8 space-y-3">
          {drafts.length === 0 ? (
            <div className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 sm:p-8">
              <h2 className="font-serif text-xl text-white">
                {messages.noDrafts}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {messages.unfinished}
              </p>
              <Link
                href="/create-moment"
                className="mt-5 inline-flex min-h-11 items-center rounded-full bg-[color:var(--nsg-accent)] px-5 py-2.5 text-sm font-semibold text-[color:var(--nsg-background)] transition hover:bg-[color:var(--nsg-accent-hover)]"
              >
                {messages.heading}
              </Link>
            </div>
          ) : (
            drafts.map((draft) => (
              <article
                key={draft.id}
                id={`draft-${draft.id}`}
                className="flex scroll-mt-6 flex-col gap-4 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--nsg-accent)]">
                    {momentTitles[draft.kind]}
                  </p>
                  <h2 className="mt-2 font-serif text-xl text-white">
                    {draft.title || messages.untitled}
                  </h2>
                  <p className="mt-2 text-xs text-slate-500">
                    {messages.updated(draft.updatedAt)}
                  </p>
                </div>
                <Link
                  href={`/create-moment/${draft.kind}`}
                  className="inline-flex min-h-11 items-center justify-center self-start rounded-full border border-[color:var(--nsg-accent)]/60 px-5 py-2.5 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-[color:var(--nsg-accent)]/10 sm:self-auto"
                >
                  {messages.continueDraft}
                </Link>
              </article>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
