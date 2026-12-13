import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { momentStartMessages } from "@/lib/locales/moment-start";
import { metadataMessages } from "@/lib/locales/metadata";
import { getRequestLanguage } from "@/lib/request-language";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getRequestLanguage()].createMoment;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}
export const instant = false;

export default async function CreateMomentPage() {
  const user = await requireUser();
  const messages = momentStartMessages[user.preferredLanguage];
  const timeCapsuleEnabled = cannotOpenUntilEnabled(user.id);
  const momentTypes = [
    { href: "/create-moment/shared", icon: "❤️", title: messages.shared, description: messages.sharedDescription },
    { href: "/create-moment/personal", icon: "🔒", title: messages.personal, description: messages.personalDescription },
    { href: "/create-moment/cannot-open-until", icon: "⏳", title: "Cannot Open Until™", description: messages.capsuleDescription },
    { href: "/create-moment/future-moment-maker", icon: "✨", title: "Future Moment Maker™", description: messages.futureDescription },
  ];
  return (
    <main lang={user.preferredLanguage} className="relative min-h-screen overflow-hidden bg-[color:var(--nsg-background)] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--nsg-accent)_12%,transparent),transparent_58%)]"
      />
      <div className="relative mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
        <Link
          href="/dashboard"
          className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400 transition hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
        >
          {messages.myLegacy}
        </Link>

        <header className="mx-auto mt-10 max-w-2xl text-center sm:mt-14">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">
            {messages.eyebrow}
          </p>
          <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-white sm:text-5xl">
            {messages.heading}
          </h1>
          <p className="mx-auto mt-4 max-w-xl font-serif text-lg leading-7 text-slate-300 sm:text-xl">
            {messages.subtitle}
          </p>
          <p className="mt-6 text-sm text-slate-400">
            {messages.choose}
          </p>
        </header>

        <section
          aria-label={messages.chooseLabel}
          className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-2"
        >
          {momentTypes.map((type) => (
            <Link
              key={type.href}
              href={type.href}
              className="group flex min-h-44 flex-col rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 transition duration-200 hover:-translate-y-1 hover:border-[color:var(--nsg-accent)]/45 hover:bg-white/[0.06] hover:shadow-xl hover:shadow-[color:var(--nsg-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
            >
              <span aria-hidden="true" className="text-3xl">
                {type.icon}
              </span>
              <h2 className="mt-4 font-serif text-xl text-white transition group-hover:text-[color:var(--nsg-accent-light)]">
                {type.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {type.href === "/create-moment/cannot-open-until" && !timeCapsuleEnabled
                  ? messages.capsuleRestricted
                  : type.description}
              </p>
            </Link>
          ))}
        </section>

        <footer className="py-12 text-center">
          <p className="font-serif text-xl leading-relaxed text-white">
            {messages.build}
            <br />
            {messages.leave}
          </p>
        </footer>
      </div>
    </main>
  );
}
