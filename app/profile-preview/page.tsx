import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import FirstMessage from "./first-message";
import ProtectedMoment from "./protected-moment";
import { getRequestLanguage } from "@/lib/request-language";
import { doeCommon } from "@/lib/locales/doe-examples";
import { johnExampleMessages } from "@/lib/locales/john-example";

export async function generateMetadata(): Promise<Metadata> {
  const description = johnExampleMessages[await getRequestLanguage()].description;
  const title = "John Michael Doe | Never Say Goodbye";
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

const sharedMoments = [
  {
    title: "The Day I Met You",
    story: "Mary and I met at a neighborhood gathering. Whether at home or at the fair, she always made everyone around her feel welcome.",
    image: "/images/james-day-i-met-you.png",
    alt: "A joyful moment together at a state fair",
  },
  {
    title: "Lessons I've Learned",
    story: "Listen before you offer advice. The people you love usually need your time more than the perfect answer.",
    image: "/images/james-lessons-learned.png",
    alt: "A mechanic looking at an open car hood",
  },
  {
    title: "Meeting Mom",
    story: "I brought flowers to our first dinner together and spent the evening laughing with her family around the table.",
    image: "/images/james-meeting-mom.png",
    alt: "A family sharing a conversation in their living room",
  },
  {
    title: "Family Traditions I Carry On",
    story: "Sunday suppers were never fancy, but everyone had a place at the table and a story to share.",
    // Photo by Kampus Production, licensed via https://www.pexels.com/photo/8507673/
    image: "/images/family-traditions.jpg",
    alt: "An illustrative photo of a multigenerational family sharing a meal at a table",
  },
];

const personalMoments = [
  "Open On Your Wedding Day",
  "When You Become A Parent",
  "On My First Grandchild's Birthday",
];

const lovedOnes = [
  {
    icon: "❤️",
    name: "Mary Elizabeth Doe",
    relationship: "Spouse",
    href: "/mary-doe",
  },
  {
    icon: "👦",
    name: "James Michael Doe",
    relationship: "Son",
    href: "/james-doe",
  },
  {
    icon: "🤝",
    name: "Emma Rose Doe",
    relationship: "Daughter",
    href: "/emma-doe",
  },
  {
    icon: "❤️",
    name: "Robert “Bobby” Hayes",
    relationship: "Lifelong Friend",
    href: "/bobby-hayes",
  },
  { icon: "❤️", name: "Sarah Doe", relationship: "Daughter-in-law", href: "#sarah-doe", id: "sarah-doe" },
  { icon: "👧", name: "Emma Doe", relationship: "Granddaughter", href: "#emma-doe-granddaughter", id: "emma-doe-granddaughter" },
  { icon: "👦", name: "Lucas Doe", relationship: "Grandson", href: "#lucas-doe-grandson", id: "lucas-doe-grandson" },
];

const treeGenerations = [
  [
    { icon: "🕊", name: "Eleanor Doe", relationship: "John's grandmother" },
  ],
  [
    { icon: "🕊", name: "Robert William Doe", relationship: "James's grandfather" },
    { icon: "🕊", name: "Margaret Doe", relationship: "James's grandmother" },
  ],
  [
    { icon: "👤", name: "John Michael Doe", relationship: "John" },
    { icon: "❤️", name: "Mary Elizabeth Doe", relationship: "Wife" },
  ],
  [
    { icon: "❤️", name: "James Michael Doe", relationship: "Son" },
    { icon: "❤️", name: "Sarah Doe", relationship: "Daughter-in-law" },
    { icon: "👧", name: "Emma Rose Doe", relationship: "Daughter" },
  ],
  [
    { icon: "👧", name: "Emma Doe", relationship: "Granddaughter" },
    { icon: "👦", name: "Lucas Doe", relationship: "Grandson" },
  ],
];

const frequentlyVisited = [
  { icon: "❤️", name: "Sarah Doe", href: "#sarah-doe" },
  { icon: "👧", name: "Emma Doe", href: "#emma-doe-granddaughter" },
  { icon: "❤️", name: "James Michael Doe", href: "/james-doe" },
  { icon: "❤️", name: "Mary Elizabeth Doe", href: "/mary-doe" },
];

const familyEvents = [
  { icon: "🎂", title: "Emma Doe Birthday", date: "November 18" },
  { icon: "❤️", title: "James & Sarah Anniversary", date: "June 14" },
  { icon: "🎓", title: "Lucas Doe Graduation", date: "May 25" },
];

export default async function ProfilePreviewPage() {
  const language = await getRequestLanguage();
  const text = johnExampleMessages[language];
  const common = doeCommon[language];
  const translatedTree = treeGenerations.map((generation, index) =>
    generation.map((person, personIndex) => ({ ...person, relationship: text.treeRelationships[index][personIndex] })),
  );
  return (
    <main className="min-h-screen overflow-hidden bg-[color:var(--nsg-background)] text-slate-100">
      <header className="border-b border-[color:var(--nsg-accent)]/20 bg-[color:var(--nsg-accent)]/[0.05] px-6 py-5 text-center sm:px-8">
        <p className="text-sm font-semibold text-[color:var(--nsg-accent-light)]">
          {text.featured}
        </p>
        <p className="mt-1 text-sm leading-6 text-slate-300">
          {text.featuredIntro}
        </p>
      </header>
      <section className="px-4 pt-4 sm:px-8 sm:pt-8">
        <figure
          aria-label={text.portraitArea}
          className="relative mx-auto h-[55svh] min-h-[24rem] max-h-[46rem] max-w-6xl overflow-hidden rounded-[1.75rem] border border-[color:var(--nsg-accent)]/25 bg-gradient-to-br from-[#344255] via-[#172437] to-[#101827] shadow-2xl shadow-black/30 sm:rounded-[2rem]"
        >
          <Image
            src="/mature-man-portrait.jpg"
            alt={text.portrait}
            fill
            priority
            sizes="(max-width: 640px) calc(100vw - 2rem), (max-width: 1280px) calc(100vw - 4rem), 1152px"
            className="object-cover object-[center_35%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,color-mix(in_srgb,var(--nsg-accent)_20%,transparent),transparent_58%)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[color:var(--nsg-background)] via-transparent to-[color:var(--nsg-background)]/10"
          />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5 sm:p-8">
            <span className="text-[0.65rem] font-medium uppercase tracking-[0.24em] text-[color:var(--nsg-accent-light)]/80">
              {common.moments}
            </span>
          </div>
        </figure>

        <div className="mx-auto max-w-4xl px-2 pb-12 pt-8 text-center sm:pb-16 sm:pt-10">
          <h1 className="font-serif text-4xl tracking-tight text-white sm:text-5xl md:text-6xl">
            John Michael Doe
          </h1>
          <p className="mt-4 font-serif text-base text-slate-300 sm:text-lg">
            {text.roles[0]} <span className="px-1 text-[color:var(--nsg-accent)]">•</span> {text.roles[1]}{" "}
            <span className="px-1 text-[color:var(--nsg-accent)]">•</span> {text.roles[2]}
          </p>
          <div className="mx-auto mt-8 grid max-w-2xl grid-cols-2 overflow-hidden rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] text-left">
            <div className="border-r border-[color:var(--nsg-border)]/10 p-5 sm:p-7">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">
                {common.bornIn}
              </p>
              <p className="mt-2 font-serif text-base text-white sm:text-lg">
                San Diego, California
              </p>
            </div>
            <div className="p-5 sm:p-7">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">
                {common.livesIn}
              </p>
              <p className="mt-2 font-serif text-base text-white sm:text-lg">
                Nashville, Tennessee
              </p>
            </div>
          </div>

          <div className="mx-auto mt-8 max-w-2xl text-left">
            <h2 className="font-serif text-xl text-white sm:text-2xl">
              {text.about}
            </h2>
            <p className="mt-4 leading-7 text-slate-300">
              {text.biography}
            </p>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">
              {text.motto}
            </p>
            <p className="mt-2 font-serif text-lg italic text-[color:var(--nsg-accent-light)]">
              {text.mottoText}
            </p>
          </div>

          <div className="mx-auto mt-8 max-w-2xl text-left">
            <h2 className="font-serif text-xl text-white sm:text-2xl">
              {common.milestones}
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:gap-4">
              <div className="rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-4 sm:p-5">
                <dt className="text-xs uppercase tracking-[0.16em] text-slate-500">
                  {common.born}
                </dt>
                <dd className="mt-2 text-sm text-slate-200 sm:text-base">
                  {text.born}
                </dd>
              </div>
              <div className="rounded-xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-4 sm:p-5">
                <dt className="text-xs uppercase tracking-[0.16em] text-slate-500">
                  {common.married}
                </dt>
                <dd className="mt-2 text-sm text-slate-200 sm:text-base">
                  {text.married}
                </dd>
              </div>
            </dl>
          </div>

          <FirstMessage language={language} />
          <Link
            href="/profile-preview#family-tree-heading"
            className="mt-3 inline-flex w-full max-w-2xl justify-center rounded-full border border-[color:var(--nsg-accent)]/60 bg-transparent px-7 py-3.5 text-sm font-semibold tracking-wide text-[color:var(--nsg-accent-light)] transition hover:border-[color:var(--nsg-accent)] hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
          >
            {text.viewTree}
          </Link>
        </div>
      </section>

      <section className="border-y border-[color:var(--nsg-border)]/10 bg-slate-950/30 px-6 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
              {text.storiesHeading}
            </p>
            <h2 className="mt-3 font-serif text-3xl text-white sm:text-4xl">
              {common.shared}
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {sharedMoments.map((moment, index) => (
              <article
                key={moment.title}
                className="overflow-hidden rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03]"
              >
                <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-gradient-to-br from-[#4a3e34] via-[#92805f] to-[#33423b]">
                  {moment.image ? (
                    <Image src={moment.image} alt={text.sharedAlts[index]} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw" className="object-cover" />
                  ) : (
                    <span className="text-xs font-medium uppercase tracking-[0.18em] text-white/80">{text.photoSoon}</span>
                  )}
                </div>
                <div className="p-5">
                  <h3 className="font-serif text-lg text-white">{text.sharedTitles[index]}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{text.sharedStories[index]}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16 sm:px-8 sm:py-20">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {common.future}
          </p>
          <h2 className="mt-3 font-serif text-3xl text-white sm:text-4xl">
            {text.privacy}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
            {text.privacyIntro}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {personalMoments.map((moment, index) => (
            <ProtectedMoment key={moment} id={moment.toLowerCase().replace(/[^a-z0-9]+/g, "-")} title={text.personalTitles[index]} language={language} />
          ))}
        </div>
        <div className="mt-8 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--nsg-accent)]">
            Cannot Open Until™
          </p>
          <p className="mt-3 max-w-3xl leading-7 text-slate-300">
            {common.reserved}
          </p>
        </div>
      </section>

      <section aria-labelledby="family-tree-heading" className="px-6 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {text.generations}
          </p>
          <h2 id="family-tree-heading" className="mt-3 font-serif text-3xl text-white sm:text-4xl">
            {text.treeHeading}
          </h2>
          <p className="mt-4 max-w-3xl leading-7 text-slate-400">
            {text.treeIntro}
          </p>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            {text.treeExample}
          </p>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            {text.treeLines}
          </p>
          <ol className="mt-8">
            {translatedTree.map((generation, index) => (
              <li key={generation[0].name}>
                {index > 0 && <div aria-hidden="true" className="mx-auto h-6 w-px bg-[color:var(--nsg-accent)]/40" />}
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                  {generation.map((person) => (
                    <li key={person.name} className="rounded-2xl border border-[color:var(--nsg-accent)]/20 bg-white/[0.03] p-4 text-center sm:p-5">
                      <span aria-hidden="true" className="text-xl">{person.icon}</span>
                      <p className="mt-2 font-serif text-base text-white sm:text-lg">{person.name}</p>
                      <p className="mt-1 text-sm text-slate-400">{person.relationship}</p>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="future-makers-heading" className="px-6 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">{text.futureHeading}</p>
          <h2 id="future-makers-heading" className="mt-3 font-serif text-3xl text-white sm:text-4xl">Future Moment Makers™</h2>
          <p className="mt-4 max-w-3xl leading-7 text-slate-400">{text.futureIntro}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {text.futureNames.map((name, index) => (
              <li key={name} className="rounded-2xl border border-[color:var(--nsg-accent)]/25 bg-[color:var(--nsg-accent)]/[0.04] p-5 sm:p-6">
                <span aria-hidden="true" className="text-xl">✨</span>
                <p className="mt-3 font-serif text-lg text-white">{name}</p>
                <p className="mt-1 text-sm text-slate-400">{text.futureDescriptions[index]}</p>
              </li>
            ))}
            <li className="rounded-2xl border border-[color:var(--nsg-accent)]/25 bg-[color:var(--nsg-accent)]/[0.04] p-5 sm:p-6">
              <span aria-hidden="true" className="text-xl">✨</span>
              <p className="mt-3 font-serif text-lg text-white">Debbie Doe</p>
              <p className="mt-1 text-sm text-slate-400">{text.debbie}</p>
              <Link href="/future-moment-maker" className="mt-3 inline-block text-sm text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">{text.exploreDebbie}</Link>
            </li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="placeholders-heading" className="border-y border-[color:var(--nsg-border)]/10 bg-slate-950/30 px-6 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">{text.remembering}</p>
          <h2 id="placeholders-heading" className="mt-3 font-serif text-3xl text-white sm:text-4xl">{text.placeholders}</h2>
          <p className="mt-4 max-w-3xl leading-7 text-slate-400">{text.placeholdersIntro}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...translatedTree[0], ...translatedTree[1]].map((person) => (
              <li key={person.name} className="rounded-2xl border border-[color:var(--nsg-accent)]/25 bg-[color:var(--nsg-accent)]/[0.04] p-5 sm:p-6">
                <span aria-hidden="true" className="text-xl">🕊</span>
                <p className="mt-3 font-serif text-lg text-white">{person.name}</p>
                <p className="mt-1 text-sm text-slate-400">{person.relationship}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="calendar-heading" className="px-6 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">{text.calendarPreview}</p>
          <h2 id="calendar-heading" className="mt-3 font-serif text-3xl text-white sm:text-4xl">{text.events}</h2>
          <p className="mt-4 text-sm leading-6 text-slate-400">{text.eventIntro}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {familyEvents.map((event, index) => (
              <li key={event.title} className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-6">
                <span aria-hidden="true" className="text-xl">{event.icon}</span>
                <p className="mt-3 font-serif text-lg text-white">{text.eventTitles[index]}</p>
                <p className="mt-1 text-sm text-slate-400">{text.eventDates[index]}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="most-visited-heading" className="px-6 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">{text.closeAtHand}</p>
          <h2 id="most-visited-heading" className="mt-3 font-serif text-3xl text-white sm:text-4xl">{text.visited}</h2>
          <p className="mt-4 max-w-3xl leading-7 text-slate-400">{text.visitedIntro}</p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {frequentlyVisited.map((person) => (
              <li key={person.name}>
                <Link href={person.href} className="flex min-h-16 items-center gap-3 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-4 text-sm font-medium text-slate-200 transition hover:border-[color:var(--nsg-accent)]/40 hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
                  <span aria-hidden="true">{person.icon}</span>{person.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-y border-[color:var(--nsg-border)]/10 bg-slate-950/30 px-6 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {common.connected}
          </p>
          <h2 className="mt-3 font-serif text-3xl text-white sm:text-4xl">
            Connected Lives™
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lovedOnes.map((person, index) => (
              <article
                key={person.name}
                id={"id" in person ? person.id : undefined}
                className="scroll-mt-6 flex items-center gap-4 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-6"
              >
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/30 bg-[color:var(--nsg-accent)]/10 text-xl"
                >
                  {person.icon}
                </span>
                <div>
                  <h3 className="font-serif text-lg text-white">
                    {"id" in person ? person.name : <Link
                      href={person.href}
                      className="transition hover:text-[color:var(--nsg-accent-light)] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                    >
                      {person.name}
                    </Link>}
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    {text.relationships[index]}
                  </p>
                  {person.name === "Mary Elizabeth Doe" && (
                    <Link
                      href="/mary-doe"
                      className="mt-2 inline-flex text-sm font-medium text-[color:var(--nsg-accent-light)] transition hover:text-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                    >
                      {text.viewMary}
                    </Link>
                  )}
                  {person.name === "Robert “Bobby” Hayes" && (
                    <Link
                      href="/bobby-hayes"
                      className="mt-2 inline-flex text-sm font-medium text-[color:var(--nsg-accent-light)] transition hover:text-[color:var(--nsg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]"
                    >
                      {text.viewBobby}
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-16 sm:px-8 sm:py-20">
        <Link
          href="/legacy-frame"
          aria-label={common.learnFrame}
          className="group mx-auto grid max-w-6xl items-center gap-10 rounded-3xl border border-[color:var(--nsg-accent)]/20 bg-gradient-to-br from-slate-900 to-slate-950 p-7 transition hover:border-[color:var(--nsg-accent)]/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] sm:p-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14 lg:p-14"
        >
          <div className="flex justify-center">
            <div className="w-full max-w-xs rounded-[1.75rem] border border-[color:var(--nsg-accent)]/35 bg-[color:var(--nsg-surface)] p-3 shadow-2xl shadow-black/30">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem]">
                <Image
                  src="/images/legacy-frame-upload.png"
                  alt={common.frameAlt}
                  fill
                  sizes="(max-width: 640px) 80vw, 288px"
                  className="object-cover object-top"
                />
              </div>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
              Legacy Frame™
            </p>
            <h2 className="mt-3 font-serif text-3xl text-white sm:text-4xl">
              {common.keepClose}
            </h2>
            <p className="mt-5 leading-7 text-slate-300">
              {text.frameDescription}
              <br />
              {text.alwaysConnected}
              <br />
              {text.alwaysClose}
            </p>
            <span
              className="mt-7 inline-flex rounded-full border border-[color:var(--nsg-accent)]/60 px-7 py-3.5 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition group-hover:border-[color:var(--nsg-accent)] group-hover:bg-[color:var(--nsg-accent)]/10"
            >
              {common.learnMore}
            </span>
          </div>
        </Link>
      </section>

      <footer className="border-t border-[color:var(--nsg-border)]/10 px-6 py-8 text-center">
        <p className="font-serif text-lg text-white"><Link href="/" className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">Never Say Goodbye</Link></p>
        <p className="mt-2 text-sm text-slate-400">{common.tagline}</p>
        <p className="mt-4 text-xs tracking-wide text-slate-500">
          NeverSayGoodbye.life
        </p>
      </footer>
    </main>
  );
}
