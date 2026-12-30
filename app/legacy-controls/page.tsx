import type { Metadata } from "next";
import Link from "next/link";
import { saveLegacyControls } from "@/app/actions/legacy-controls";
import { requireUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";
import { startPages, type StartPage } from "@/lib/start-page";
import { getTranslations } from "@/lib/translations";
import { getRequestLanguage } from "@/lib/request-language";
import { legacyControlsMessages } from "@/lib/locales/legacy-controls";
import { metadataMessages } from "@/lib/locales/metadata";
import LanguageSettings from "../language-settings";
import LegacyControlsSaveNotice from "./save-notice";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getRequestLanguage()].legacyControls;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

export const instant = false;

type LegacyControlSettings = {
  defaultStartPage: StartPage;
  discoverability: "private" | "searchable" | "public";
  featured: boolean;
  publicProfilePhoto: boolean;
  publicProfileBio: boolean;
  publicBirthplace: boolean;
  publicLocation: boolean;
  publicSharedMoments: boolean;
  publicConnectedLives: boolean;
  publicLegacyTree: boolean;
  publicFutureMomentMakers: boolean;
  publicPersonalMoments: boolean;
  privateMomentAccessRequests: boolean;
  treeParticipation: "owner" | "approved-contributors" | "connected-lives";
  familyContributions: boolean;
  connectedLifeContributions: boolean;
  requireMomentApproval: boolean;
};

const cardClassName =
  "rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-7";
const optionClassName =
  "flex cursor-pointer items-start gap-3 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4 text-sm text-white transition hover:border-[color:var(--nsg-accent)]/30";

function ToggleSetting({
  id,
  name,
  title,
  description,
  defaultChecked = false,
}: {
  id: string;
  name: string;
  title: string;
  description?: string;
  defaultChecked?: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center justify-between gap-5 rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.02] p-4 transition hover:border-[color:var(--nsg-accent)]/30"
    >
      <span>
        <span className="block text-sm font-medium text-white">{title}</span>
        {description && (
          <span className="mt-1 block text-sm leading-6 text-slate-400">
            {description}
          </span>
        )}
      </span>
      <span className="relative inline-flex shrink-0">
        <input
          id={id}
          name={name}
          type="checkbox"
          defaultChecked={defaultChecked}
          className="peer sr-only"
        />
        <span className="h-6 w-11 rounded-full border border-[color:var(--nsg-border)]/20 bg-slate-800 transition peer-checked:border-[color:var(--nsg-accent)]/70 peer-checked:bg-[color:var(--nsg-accent)]/30 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[color:var(--nsg-accent)]" />
        <span className="pointer-events-none absolute left-1 top-1 h-4 w-4 rounded-full bg-slate-400 transition peer-checked:translate-x-5 peer-checked:bg-[color:var(--nsg-accent-light)]" />
      </span>
    </label>
  );
}

export default async function LegacyControlsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await requireUser();
  const messages = legacyControlsMessages[user.preferredLanguage];
  const sql = getSql();
  const [settings] = (await sql`
    SELECT
      u.default_start_page AS "defaultStartPage",
      COALESCE(to_jsonb(u) ->> 'discoverability', 'searchable') AS discoverability,
      COALESCE((to_jsonb(u) ->> 'featured')::boolean, FALSE) AS featured,
      COALESCE((to_jsonb(u) ->> 'public_profile_photo')::boolean, TRUE) AS "publicProfilePhoto",
      COALESCE((to_jsonb(u) ->> 'public_profile_bio')::boolean, TRUE) AS "publicProfileBio",
      u.public_birthplace AS "publicBirthplace",
      u.public_location AS "publicLocation",
      COALESCE((to_jsonb(u) ->> 'public_shared_moments')::boolean, TRUE) AS "publicSharedMoments",
      COALESCE((to_jsonb(u) ->> 'public_connected_lives')::boolean, TRUE) AS "publicConnectedLives",
      COALESCE((to_jsonb(u) ->> 'public_legacy_tree')::boolean, TRUE) AS "publicLegacyTree",
      COALESCE((to_jsonb(u) ->> 'public_future_moment_makers')::boolean, FALSE) AS "publicFutureMomentMakers",
      COALESCE((to_jsonb(u) ->> 'public_personal_moments')::boolean, FALSE) AS "publicPersonalMoments",
      COALESCE((to_jsonb(u) ->> 'private_moment_access_requests')::boolean, TRUE) AS "privateMomentAccessRequests",
      COALESCE(to_jsonb(u) ->> 'tree_participation', 'owner') AS "treeParticipation",
      COALESCE((to_jsonb(u) ->> 'family_contributions')::boolean, TRUE) AS "familyContributions",
      COALESCE((to_jsonb(u) ->> 'connected_life_contributions')::boolean, TRUE) AS "connectedLifeContributions",
      COALESCE((to_jsonb(u) ->> 'require_moment_approval')::boolean, TRUE) AS "requireMomentApproval"
    FROM users AS u
    WHERE u.id = ${user.id}
    LIMIT 1
  `) as LegacyControlSettings[];
  const { saved } = await searchParams;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[color:var(--nsg-background)] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--nsg-accent)_12%,transparent),transparent_58%)]"
      />

      <form
        action={saveLegacyControls}
        className="relative mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12"
      >
        <input type="hidden" name="messageLanguage" value={user.preferredLanguage} />
        <Link
          href="/dashboard"
          className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 transition hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
        >
          {messages.myLegacy}
        </Link>

        <header className="mx-auto mt-12 max-w-2xl text-center sm:mt-16">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {messages.eyebrow}
          </p>
          <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-white sm:text-5xl">
            Legacy Controls™
          </h1>
          <p className="mx-auto mt-5 max-w-xl leading-7 text-slate-400 sm:text-lg sm:leading-8">
            {messages.intro}
          </p>
        </header>

        <div className="mx-auto mt-10 max-w-3xl space-y-5 sm:mt-12">
          <p className="rounded-xl border border-[color:var(--nsg-accent)]/20 bg-[color:var(--nsg-accent)]/[0.05] px-4 py-3 text-sm leading-6 text-slate-400">
            {messages.savedToAccount}
          </p>
          {saved === "1" && (
            <LegacyControlsSaveNotice message={messages.saved} />
          )}

          <section aria-labelledby="start-page-heading" className={cardClassName}>
            <h2 id="start-page-heading" className="font-serif text-xl text-white sm:text-2xl">
              {messages.startHeading}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {messages.startIntro}
            </p>
            <label htmlFor="default-start-page" className="mt-5 block text-sm font-semibold text-[color:var(--nsg-accent-light)]">
              {messages.startLabel}
            </label>
            <select
              id="default-start-page"
              name="defaultStartPage"
              defaultValue={settings.defaultStartPage}
              className="mt-2 min-h-11 w-full rounded-xl border border-[color:var(--nsg-border)]/20 bg-[color:var(--nsg-background)] px-4 text-sm text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
            >
              {startPages.map((page) => <option key={page.value} value={page.value}>{page.label}</option>)}
            </select>
            {!momentsForUsEnabled() && (
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {messages.startUnavailable}
              </p>
            )}
          </section>

          <section aria-labelledby="discoverability-heading" className={cardClassName}>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">
              {messages.discoverQuestion}
            </p>
            <h2
              id="discoverability-heading"
              className="mt-2 font-serif text-xl text-white sm:text-2xl"
            >
              {messages.discoverHeading}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {messages.discoverIntro}
            </p>

            <fieldset className="mt-5 space-y-3">
              <legend className="mb-3 text-sm font-semibold text-[color:var(--nsg-accent-light)]">
                {messages.visibility}
              </legend>
              <label className={optionClassName}>
                <input
                  type="radio"
                  aria-label={messages.privateLabel}
                  name="discoverability"
                  value="private"
                  defaultChecked={settings?.discoverability === "private"}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block font-medium">{messages.privateLabel}</span>
                  <span className="mt-1 block leading-6 text-slate-400">
                    {messages.privateDescription}
                  </span>
                </span>
              </label>
              <label className={optionClassName}>
                <input
                  type="radio"
                  aria-label={messages.searchableLabel}
                  name="discoverability"
                  value="searchable"
                  defaultChecked={settings?.discoverability === "searchable"}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block font-medium">{messages.searchableLabel}</span>
                  <span className="mt-1 block leading-6 text-slate-400">
                    {messages.searchableDescription}
                  </span>
                </span>
              </label>
              <label className={optionClassName}>
                <input
                  type="radio"
                  aria-label={messages.publicLabel}
                  name="discoverability"
                  value="public"
                  defaultChecked={settings?.discoverability === "public"}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block font-medium">{messages.publicLabel}</span>
                  <span className="mt-1 block leading-6 text-slate-400">
                    {messages.publicDescription}
                  </span>
                </span>
              </label>
            </fieldset>

            <div className="mt-5">
              <ToggleSetting
                id="feature-profile"
                name="featured"
                title={messages.featureTitle}
                description={messages.featureDescription}
                defaultChecked={settings?.featured ?? false}
              />
            </div>
          </section>

          <section aria-labelledby="public-access-heading" className={cardClassName}>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">
              {messages.accessQuestion}
            </p>
            <h2
              id="public-access-heading"
              className="mt-2 font-serif text-xl text-white sm:text-2xl"
            >
              {messages.accessHeading}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {messages.accessIntro}
            </p>

            <div className="mt-5 space-y-3">
              <ToggleSetting
                id="public-profile-photo"
                name="publicProfilePhoto"
                title={messages.photo}
                defaultChecked={settings?.publicProfilePhoto ?? true}
              />
              <ToggleSetting
                id="public-profile-bio"
                name="publicProfileBio"
                title={messages.bio}
                defaultChecked={settings?.publicProfileBio ?? true}
              />
              <ToggleSetting
                id="public-birthplace"
                name="publicBirthplace"
                title={messages.birthplace}
                defaultChecked={settings?.publicBirthplace ?? false}
              />
              <ToggleSetting
                id="public-location"
                name="publicLocation"
                title={messages.location}
                defaultChecked={settings?.publicLocation ?? true}
              />
              <ToggleSetting
                id="public-shared-moments"
                name="publicSharedMoments"
                title={messages.sharedMoments}
                defaultChecked={settings?.publicSharedMoments ?? true}
              />
              <ToggleSetting
                id="public-connected-lives"
                name="publicConnectedLives"
                title="Connected Lives™"
                defaultChecked={settings?.publicConnectedLives ?? true}
              />
              <ToggleSetting
                id="public-legacy-tree"
                name="publicLegacyTree"
                title="Legacy Tree™"
                defaultChecked={settings?.publicLegacyTree ?? true}
              />
              <ToggleSetting
                id="public-future-moment-makers"
                name="publicFutureMomentMakers"
                title="Future Moment Makers™"
                defaultChecked={settings?.publicFutureMomentMakers ?? false}
              />
              <ToggleSetting
                id="public-personal-moments"
                name="publicPersonalMoments"
                title={messages.personalMoments}
                defaultChecked={settings?.publicPersonalMoments ?? false}
              />
              <ToggleSetting
                id="private-moment-access-requests"
                name="privateMomentAccessRequests"
                title={messages.accessRequest}
                description={messages.accessRequestDescription}
                defaultChecked={settings?.privateMomentAccessRequests ?? true}
              />
            </div>
          </section>

          <section
            aria-labelledby="family-contributors-heading"
            className={cardClassName}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">
              {messages.contributeQuestion}
            </p>
            <h2
              id="family-contributors-heading"
              className="mt-2 font-serif text-xl text-white sm:text-2xl"
            >
              {messages.contributeHeading}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {messages.contributeIntro}
            </p>

            <fieldset className="mt-5 space-y-3">
              <legend className="mb-3 text-sm font-semibold text-[color:var(--nsg-accent-light)]">
                {messages.treeQuestion}
              </legend>
              <label className={optionClassName}>
                <input
                  type="radio"
                  aria-label={messages.onlyMe}
                  name="treeParticipation"
                  value="owner"
                  defaultChecked={settings?.treeParticipation === "owner"}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block font-medium">{messages.onlyMe}</span>
                  <span className="mt-1 block leading-6 text-slate-400">
                    {messages.onlyMeDescription}
                  </span>
                </span>
              </label>
              <label className={optionClassName}>
                <input
                  type="radio"
                  aria-label={messages.approved}
                  name="treeParticipation"
                  value="approved-contributors"
                  defaultChecked={settings?.treeParticipation === "approved-contributors"}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block font-medium">{messages.approved}</span>
                  <span className="mt-1 block leading-6 text-slate-400">
                    {messages.approvedDescription}
                  </span>
                </span>
              </label>
              <label className={optionClassName}>
                <input
                  type="radio"
                  aria-label="Connected Lives"
                  name="treeParticipation"
                  value="connected-lives"
                  defaultChecked={settings?.treeParticipation === "connected-lives"}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                />
                <span>
                  <span className="block font-medium">Connected Lives™</span>
                  <span className="mt-1 block leading-6 text-slate-400">
                    {messages.connectedDescription}
                  </span>
                </span>
              </label>
            </fieldset>

            <div className="mt-7 border-t border-[color:var(--nsg-border)]/10 pt-5">
              <h3 className="font-serif text-lg text-white">
                Future Moment Makers™
              </h3>
              <div className="mt-4 space-y-3">
                <ToggleSetting
                  id="family-contributions"
                  name="familyContributions"
                  title={messages.familyContributions}
                  defaultChecked={settings?.familyContributions ?? true}
                />
                <ToggleSetting
                  id="connected-life-contributions"
                  name="connectedLifeContributions"
                  title={messages.connectedContributions}
                  defaultChecked={settings?.connectedLifeContributions ?? true}
                />
                <ToggleSetting
                  id="require-moment-approval"
                  name="requireMomentApproval"
                  title={messages.requireApproval}
                  defaultChecked={settings?.requireMomentApproval ?? true}
                />
              </div>
            </div>

            <div className="mt-7 rounded-xl border border-[color:var(--nsg-accent)]/25 bg-white/[0.02] p-4 sm:p-5">
              <h3 className="font-serif text-lg text-white">
                {messages.mergeHeading}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {messages.mergeDescription}
              </p>
              <button
                type="button"
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/60 px-5 py-2.5 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
              >
                {messages.mergeButton}
              </button>
            </div>
          </section>

          <button
            type="submit"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-7 py-3 text-sm font-semibold text-[color:var(--nsg-background)] shadow-lg shadow-[color:var(--nsg-accent)]/10 transition hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
          >
            {messages.saveButton}
          </button>

          <section
            aria-labelledby="profile-preview-heading"
            className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 text-center sm:p-7"
          >
            <h2
              id="profile-preview-heading"
              className="font-serif text-xl text-white sm:text-2xl"
            >
              {messages.previewHeading}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {messages.previewDescription}
            </p>
            <Link
              href="/my-profile/preview"
              className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/60 px-6 py-3 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
            >
              {messages.previewButton}
            </Link>
          </section>
        </div>
      </form>
      <div className="relative mx-auto max-w-3xl px-5 pb-8 sm:px-8 sm:pb-12">
        <LanguageSettings key={user.preferredLanguage} language={user.preferredLanguage} messages={getTranslations(user.preferredLanguage).languageSettings} />
      </div>
    </main>
  );
}
