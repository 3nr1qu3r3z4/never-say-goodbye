import type { Metadata } from "next";
import Link from "next/link";
import { getRequestLanguage } from "@/lib/request-language";
import { policyPages, supportEmail } from "@/lib/locales/policy-pages";

type PolicyKind = "privacy" | "terms" | "support";

export async function policyMetadata(kind: PolicyKind): Promise<Metadata> {
  const content = policyPages[await getRequestLanguage()][kind];
  const title = `${content.title} | Never Say Goodbye`;
  const description = content.sections[0].blocks.find((block) => "text" in block);
  const text = description && "text" in description ? description.text : content.title;
  return { title, description: text, openGraph: { title, description: text }, twitter: { title, description: text } };
}

export default async function PolicyDocument({ kind }: { kind: PolicyKind }) {
  const language = await getRequestLanguage();
  const content = policyPages[language][kind];
  const contactLabel = language === "es" ? "Contacto y asistencia" : "Contact & Support";
  return (
    <main lang={language} className="min-h-screen bg-[color:var(--nsg-background)] px-6 py-12 text-slate-100 sm:px-8 sm:py-16">
      <article className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm text-slate-400 underline decoration-white/20 underline-offset-4 hover:text-white">
          Never Say Goodbye
        </Link>
        <header className="mt-10 border-b border-[color:var(--nsg-border)]/10 pb-8">
          <h1 className="font-serif text-3xl text-white sm:text-4xl">{content.title}</h1>
          {content.updated && <p className="mt-4 text-sm text-slate-400">{content.updated}</p>}
        </header>
        <div className="divide-y divide-white/10">
          {content.sections.map((section, index) => (
            <section key={section.title} className="py-7 sm:py-8">
              <h2 className="font-serif text-xl text-white">{section.title}</h2>
              <div className="mt-3 space-y-3 text-sm leading-7 text-slate-400 sm:text-base">
                {section.blocks.map((block, blockIndex) => {
                  if ("heading" in block) return <h3 key={blockIndex} className="pt-2 font-semibold text-slate-200">{block.heading}</h3>;
                  if ("items" in block) return <ul key={blockIndex} className="list-disc space-y-1 pl-6">{block.items.map((item) => <li key={item}>{item}</li>)}</ul>;
                  const parts = block.text.split(supportEmail);
                  return <p key={blockIndex}>{parts[0]}{parts.length > 1 && <><a href={`mailto:${supportEmail}`} className="text-[color:var(--nsg-accent-light)] underline underline-offset-4">{supportEmail}</a>{parts[1]}</>}</p>;
                })}
                {kind !== "support" && index === content.sections.length - 1 && (
                  <Link href="/contact-support" className="inline-flex min-h-11 items-center text-[color:var(--nsg-accent-light)] underline underline-offset-4">{contactLabel}</Link>
                )}
              </div>
            </section>
          ))}
        </div>
        <p className="border-t border-[color:var(--nsg-border)]/10 py-8 font-serif text-lg text-slate-200">{content.closing}</p>
      </article>
    </main>
  );
}
