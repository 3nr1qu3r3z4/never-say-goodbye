import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import WeeklyMomentMakers from "../weekly-moment-makers";
import HomepageVideo from "../homepage-video";
import { getRequestLanguage } from "@/lib/request-language";
import { offersMessages } from "@/lib/locales/offers";
import { metadataMessages } from "@/lib/locales/metadata";

export async function generateMetadata() {
  const { title, description } = metadataMessages[await getRequestLanguage()].offers;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

export default function Page() {
  return <Suspense fallback={null}><OffersContent /></Suspense>;
}

async function OffersContent() {
  const language = await getRequestLanguage();
  const messages = offersMessages[language];
  const howItWorks = messages.steps.map((step, index) => ({ ...step, number: String(index + 1).padStart(2, "0") }));
  const sealedMessages = ["🎂", "💍", "⏳"].map((icon, index) => ({ icon, title: messages.sealed[index] }));
  return (
    <main lang={language} className="overflow-hidden bg-[color:var(--nsg-background)] text-slate-100">
      <header className="mx-auto max-w-7xl px-6 pt-12 text-center sm:px-8 sm:pt-16">
        <h1 className="font-serif text-4xl text-white sm:text-5xl">{messages.heading}</h1>
      </header>

      <section aria-labelledby="message-for-the-future" className="border-y border-[color:var(--nsg-border)]/10 bg-slate-950/30 px-6 py-16 text-center sm:px-8 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <h2 id="message-for-the-future" className="font-serif text-3xl text-white sm:text-4xl">{messages.futureHeading}</h2>
          <p className="mx-auto mt-4 max-w-2xl leading-7 text-slate-300">
            {messages.futureIntro}
          </p>
          <div className="mt-8">
            <HomepageVideo language={language} />
          </div>
          <h3 className="mt-7 font-serif text-2xl text-white">Cannot Open Until™</h3>
          <p className="mt-1 text-sm font-semibold text-[color:var(--nsg-accent-light)]">{messages.capsule}</p>
          <p className="mx-auto mt-3 max-w-2xl leading-7 text-slate-400">
            {messages.restricted}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {messages.legacyWithLove}
          </p>
          <h2 className="mt-4 font-serif text-3xl text-white sm:text-4xl">
            {messages.howItWorks}
          </h2>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
          {howItWorks.map((item) => (
            <article
              key={item.number}
              className={`rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 sm:p-7 ${item.number === "05" || item.number === "06" ? "sm:col-span-2" : ""}`}
            >
              <span className="font-serif text-sm tracking-[0.2em] text-[color:var(--nsg-accent)]">
                {item.number}
              </span>
              <h3 className="mt-6 font-serif text-xl text-white">
                {item.title}
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-400">
                {item.description}
              </p>
              {item.additionalDescription && (
                <p className="mt-3 text-sm leading-7 text-slate-400">
                  {item.additionalDescription}
                </p>
              )}
              {item.closingDescription && (
                <p className="mt-3 text-sm leading-7 text-slate-400">
                  {item.closingDescription}
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

      <section
        id="legacy-profile"
        aria-labelledby="meet-moment-makers"
        className="border-y border-[color:var(--nsg-border)]/10 bg-slate-950/30 px-6 py-16 sm:px-8 sm:py-20"
      >
        <div className="mx-auto max-w-6xl">
          <div className="max-w-3xl">
            <h2 id="meet-moment-makers" className="font-serif text-3xl text-white sm:text-4xl">
              {messages.meet}
            </h2>
            <p className="mt-4 leading-7 text-slate-400">
              {messages.meetDescription}
            </p>
          </div>

          <h3 className="mt-10 font-serif text-2xl text-white">{messages.featured}</h3>
          <article className="mt-4 flex flex-col gap-6 rounded-3xl border border-[color:var(--nsg-accent)]/30 bg-gradient-to-br from-slate-800/80 to-slate-900 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="relative h-32 w-32 shrink-0 overflow-hidden rounded-2xl border border-[color:var(--nsg-accent)]/30">
              <Image src="/mature-man-portrait.jpg" alt={messages.portrait} fill sizes="128px" className="object-cover object-[center_35%]" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--nsg-accent)]">{messages.example}</p>
              <h4 className="mt-2 font-serif text-2xl text-white">John Michael Doe</h4>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
                {messages.johnDescription}
              </p>
              <Link
                href="/profile-preview"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--nsg-accent)]/50 px-6 py-2 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition hover:bg-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
              >
                {messages.viewProfile}
              </Link>
            </div>
          </article>
          <h3 id="weekly-moment-makers-heading" className="mt-10 font-serif text-2xl text-white">{messages.featuredWeek}</h3>
          <Suspense fallback={<p className="mt-4 text-sm text-slate-400">{messages.loading}</p>}>
            <WeeklyMomentMakers language={language} />
          </Suspense>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20 text-center sm:px-8 sm:py-28">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
          {messages.upcoming}
        </p>
        <h2 className="mt-4 font-serif text-3xl text-white sm:text-4xl">
          Cannot Open Until™
        </h2>
        <p className="mx-auto mt-5 max-w-2xl leading-7 text-slate-400">
          {messages.meaningful}
        </p>
        <div className="mt-10 grid gap-4 text-left md:grid-cols-3">
          {sealedMessages.map((message) => (
            <article
              key={message.title}
              className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-7 transition hover:border-[color:var(--nsg-accent)]/40 sm:p-8"
            >
              <span aria-hidden="true" className="text-3xl">
                {message.icon}
              </span>
              <h3 className="mt-5 font-serif text-xl text-white">
                {message.title}
              </h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                {messages.sealedDescription}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-[color:var(--nsg-border)]/10 bg-gradient-to-r from-slate-950/60 via-slate-900/60 to-slate-950/60 px-6 py-20 sm:px-8 sm:py-28">
        <Link
          href="/legacy-frame"
          aria-label={messages.frameLink}
          className="group mx-auto grid max-w-6xl items-center gap-12 focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[color:var(--nsg-accent)] lg:grid-cols-2 lg:gap-20"
        >
          <div className="order-2 flex justify-center lg:order-1">
            <div className="w-full max-w-sm">
              <div className="relative mx-auto aspect-[4/5] w-full max-w-[18rem] overflow-hidden rounded-xl shadow-2xl shadow-black/30 transition group-hover:shadow-[color:var(--nsg-accent)]/15">
                <Image
                  src="/images/legacy-frame-upload.png"
                  alt={messages.frameAlt}
                  fill
                  sizes="(max-width: 640px) 80vw, 288px"
                  className="object-cover object-top"
                />
              </div>
              <p className="mt-5 text-center text-xs uppercase tracking-[0.22em] text-[color:var(--nsg-accent)]">
                Legacy Frame™
              </p>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
              LEGACY FRAME™
            </p>
            <h2 className="mt-4 font-serif text-3xl text-white sm:text-4xl">
              {messages.frameHeading}
            </h2>
            <p className="mt-5 leading-7 text-slate-300">
              {messages.frameDescription}
              <br />
              {messages.alwaysConnected}
              <br />
              {messages.alwaysClose}
            </p>
            <span
              className="mt-8 inline-flex rounded-full border border-[color:var(--nsg-accent)]/60 px-7 py-3.5 text-sm font-semibold text-[color:var(--nsg-accent-light)] transition group-hover:border-[color:var(--nsg-accent)] group-hover:bg-[color:var(--nsg-accent)]/10"
            >
              {messages.learnMore}
            </span>
          </div>
        </Link>
      </section>

      <div className="mx-auto max-w-7xl px-6 sm:px-8">
        <section className="mt-12 rounded-3xl border border-[color:var(--nsg-accent)]/25 bg-white/[0.03] p-6 sm:p-8">
          <h2 className="font-serif text-3xl text-white">Never Forget™ Family Calendar</h2>
          <p className="mt-4 max-w-3xl leading-7 text-slate-300">{messages.calendarDescription}</p>
          <Link href="/family-calendar" className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4">{messages.calendarLink}</Link>
        </section>
      </div>

      <section
        id="features"
        className="mx-auto max-w-7xl px-6 py-20 text-center sm:px-8 sm:py-28"
      >
        <div className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-2">
          {[
            {
              name: "Connected Lives™",
              href: "/connected-lives",
              description: messages.features[0],
            },
            {
              name: "Legacy Tree™",
              href: "/legacy-tree",
              description: messages.features[1],
            },
            {
              name: "Future Moment Makers™",
              href: "/future-moment-maker",
              description: messages.features[2],
            },
            {
              name: "Cannot Open Until™",
              href: "/create-moment/cannot-open-until",
              description: messages.features[3],
            },
          ].map((feature) => (
            <Link
              key={feature.name}
              href={feature.href}
              className="cursor-pointer rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] px-6 py-10 transition duration-200 hover:-translate-y-1 hover:border-[color:var(--nsg-accent)]/40 hover:bg-white/[0.06] hover:shadow-lg hover:shadow-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] sm:px-10"
            >
              <h3 className="font-serif text-2xl text-white">
                {feature.name}
              </h3>
              <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-400">
                {feature.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section id="digital-media-rights" aria-labelledby="digital-media-rights-heading" className="border-t border-[color:var(--nsg-border)]/10 bg-slate-950/30 px-6 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">{messages.digitalRights.label}</p>
            <h2 id="digital-media-rights-heading" className="mt-4 font-serif text-3xl text-white sm:text-4xl">{messages.digitalRights.heading}</h2>
            <p className="mt-5 leading-7 text-slate-300">{messages.digitalRights.intro}</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {messages.digitalRights.questions.map((item) => (
              <article key={item.question} className="rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 sm:p-7">
                <h3 className="font-serif text-xl text-white">{item.question}</h3>
                <p className="mt-4 font-semibold text-[color:var(--nsg-accent-light)]">{item.answer}</p>
                <p className="mt-2 text-sm leading-7 text-slate-300">{item.description}</p>
              </article>
            ))}
          </div>
          <div className="mt-12 text-center font-serif text-xl leading-8 text-white">
            {messages.digitalRights.closing.map((line) => <p key={line}>{line}</p>)}
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-x-6 text-sm text-[color:var(--nsg-accent-light)]">
            <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">{messages.digitalRights.privacyLink}</Link>
            <Link href="/terms" className="inline-flex min-h-11 items-center underline underline-offset-4">{messages.digitalRights.termsLink}</Link>
          </div>
        </div>
      </section>

    </main>
  );
}
