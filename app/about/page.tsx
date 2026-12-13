import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { aboutMessages } from "@/lib/locales/about";
import { getRequestLanguage } from "@/lib/request-language";
import { metadataMessages } from "@/lib/locales/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getRequestLanguage()].about;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

export default function AboutPage() {
  return <Suspense fallback={null}><AboutContent /></Suspense>;
}

async function AboutContent() {
  const language = await getRequestLanguage();
  const messages = aboutMessages[language];
  return (
    <main lang={language} className="min-h-screen bg-[color:var(--nsg-background)] px-6 py-12 text-slate-100 sm:px-8 sm:py-16">
      <article className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="text-sm text-slate-400 underline decoration-white/20 underline-offset-4 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]"
        >
          Never Say Goodbye
        </Link>

        <header className="mt-10 border-b border-[color:var(--nsg-border)]/10 pb-8">
          <h1 className="font-serif text-3xl leading-tight text-white sm:text-4xl">
            {messages.heading[0]}
            <br />
            {messages.heading[1]}
          </h1>
          <div className="mt-4 max-w-2xl space-y-3 leading-7 text-slate-400">
            {messages.introduction.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        </header>

        <div className="divide-y divide-white/10">
          {messages.sections.map((section) => (
            <section key={section.title} className="py-7 sm:py-8">
              <h2 className="font-serif text-xl text-white">{section.title}</h2>
              <div className="mt-3 space-y-3 text-sm leading-7 text-slate-400 sm:text-base">
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph} className="whitespace-pre-line">{paragraph}</p>
                ))}
                {section.features?.map((feature) => (
                  <div key={feature.title}>
                    <h3 className="font-medium text-slate-200">{feature.title}</h3>
                    <p className="mt-3">{feature.description}</p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
