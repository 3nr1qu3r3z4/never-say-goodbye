import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { membershipPlans, membershipPrice } from "@/lib/membership-plans";
import { isCheckoutEnabled } from "@/lib/checkout-enabled";
import { getRequestLanguage } from "@/lib/request-language";
import { getHelpGuides, helpMessages } from "@/lib/locales/help";
import { signupMessages } from "@/lib/locales/signup";
import { metadataMessages } from "@/lib/locales/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getRequestLanguage()].help;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

const sectionClassName = "scroll-mt-6 rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5 sm:p-7";
const linkClassName = "inline-flex min-h-11 items-center text-sm font-semibold text-[color:var(--nsg-accent-light)] underline decoration-[color:var(--nsg-accent)]/40 underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]";

export default function HelpPage() {
  return <Suspense fallback={null}><HelpContent /></Suspense>;
}

async function HelpContent() {
  const language = await getRequestLanguage();
  const messages = helpMessages[language];
  const guides = getHelpGuides(language);
  const prices = signupMessages[language];
  const checkoutEnabled = isCheckoutEnabled();
  return (
    <main lang={language} className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <header className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--nsg-accent)]">{messages.eyebrow}</p>
          <h1 className="mt-3 font-serif text-4xl text-white sm:text-5xl">{messages.title}</h1>
          <p className="mt-5 text-lg text-slate-300">{messages.intro}</p>
          <p className="mt-2 font-serif text-xl text-[color:var(--nsg-accent-light)]">{messages.tagline}</p>
        </header>

        <nav aria-label={messages.topics} className="mt-8 flex flex-wrap gap-2">
          {[...guides, { id: "membership", title: messages.membership }, { id: "support", title: messages.support }, { id: "ideas", title: messages.ideas }].map((section) => (
            <a key={section.id} href={`#${section.id}`} className="inline-flex min-h-11 items-center rounded-full border border-[color:var(--nsg-border)]/10 px-4 text-sm text-slate-300 hover:border-[color:var(--nsg-accent)]/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
              {section.title}
            </a>
          ))}
        </nav>

        <div className="mt-10 space-y-5">
          {guides.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className={sectionClassName}>
              <h2 id={`${section.id}-heading`} className="font-serif text-2xl text-white">{section.title}</h2>
              {section.id === "getting-started" && (
                <p className="mt-4 rounded-xl border border-[color:var(--nsg-accent)]/30 bg-[color:var(--nsg-accent)]/[0.06] p-4 text-sm leading-6 text-slate-200">
                  <strong className="text-[color:var(--nsg-accent-light)]">{messages.important}</strong> {messages.importantText}
                </p>
              )}
              <div className="mt-4 divide-y divide-white/10">
                {section.questions.map((item) => (
                  <details key={item.question} className="group">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold text-slate-200 hover:text-[color:var(--nsg-accent-light)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)] [&::-webkit-details-marker]:hidden">
                      {item.question}<span aria-hidden="true" className="text-[color:var(--nsg-accent)] group-open:rotate-45">+</span>
                    </summary>
                    {"answer" in item && item.answer && <p className="pb-4 text-sm leading-6 text-slate-400">{item.answer}</p>}
                    {"steps" in item && item.steps && (
                      <ol className="list-decimal space-y-2 pb-4 pl-5 text-sm leading-6 text-slate-400">
                        {item.steps.map((step) => <li key={step}>{step}</li>)}
                      </ol>
                    )}
                  </details>
                ))}
              </div>
              <div className="mt-4 rounded-xl border border-dashed border-[color:var(--nsg-border)]/20 px-4 py-5 text-sm text-slate-500">
                {messages.screenshot} {section.screenshot}
              </div>
              <Link href={section.href} className={`mt-3 ${linkClassName}`}>{section.link} <span aria-hidden="true" className="ml-2">→</span></Link>
            </section>
          ))}

          <section id="membership" aria-labelledby="membership-heading" className={sectionClassName}>
            <h2 id="membership-heading" className="font-serif text-2xl text-white">{messages.membership}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">{messages.freeStart} {checkoutEnabled ? messages.paidEnabled : messages.paidDisabled} {messages.beta}</p>
            <p className="mt-3 text-sm leading-6 text-slate-400">{messages.transfer}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {membershipPlans.map((plan) => (
                <div key={plan.id} className={`rounded-xl border p-4 ${plan.mostPopular ? "border-[color:var(--nsg-accent)]/60" : "border-[color:var(--nsg-border)]/10"}`}>
                  <h3 className="font-semibold text-white">{plan.name}{plan.mostPopular && <span className="ml-2 text-xs text-[color:var(--nsg-accent-light)]">{messages.popular}</span>}</h3>
                  <p className="mt-1 font-serif text-[color:var(--nsg-accent-light)]">{membershipPrice(plan, { free: prices.priceFree, monthly: prices.priceMonthly, oneTime: prices.priceOneTime })}</p>
                  <p className="mt-2 text-sm text-slate-400">{plan.billing === "free" ? messages.freeAvailable : checkoutEnabled ? messages.paidAvailable : messages.purchasesUnavailable}</p>
                </div>
              ))}
            </div>
            <Link href="/pricing" className={`mt-4 ${linkClassName}`}>{messages.compare} <span aria-hidden="true" className="ml-2">→</span></Link>
          </section>

          <section id="support" aria-labelledby="support-heading" className={sectionClassName}>
            <h2 id="support-heading" className="font-serif text-2xl text-white">{messages.support}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">{messages.supportBefore} <a className={linkClassName} href="mailto:NeverSayGoodbye.life@yahoo.com">NeverSayGoodbye.life@yahoo.com</a>{messages.supportAfter}</p>
            <p className="mt-3 text-sm leading-6 text-slate-400">{messages.supportInstructions}</p>
            <p className="mt-3 text-sm leading-6 text-slate-400">{messages.forgotBefore} <Link href="/forgot-password" className={linkClassName}>{messages.forgot}</Link> {messages.forgotAfter}</p>
          </section>

          <section id="ideas" aria-labelledby="ideas-heading" className={sectionClassName}>
            <h2 id="ideas-heading" className="font-serif text-2xl text-white">{messages.ideas}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">{messages.ideasIntro}</p>
            <p className="mt-3 text-sm leading-6 text-slate-400">{messages.ideasBefore} <a className={linkClassName} href="mailto:NeverSayGoodbye.life@yahoo.com">NeverSayGoodbye.life@yahoo.com</a>{messages.ideasAfter}</p>
            <p className="mt-4 font-serif text-lg text-slate-200">{messages.closing}</p>
          </section>
        </div>
      </div>
    </main>
  );
}
