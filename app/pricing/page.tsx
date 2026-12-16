import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/entitlements";
import { CheckoutButton } from "@/app/billing/billing-buttons";
import { isBillingProductKey } from "@/lib/billing-catalog";
import { membershipPlans, membershipPrice, moreMomentsOffers } from "@/lib/membership-plans";
import { isCheckoutEnabled } from "@/lib/checkout-enabled";
import { getRequestLanguage } from "@/lib/request-language";
import { localizedPlanFeatures, localizedPlanTagline, pricingMessages } from "@/lib/locales/pricing";
import { signupMessages } from "@/lib/locales/signup";
import { metadataMessages } from "@/lib/locales/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = metadataMessages[await getRequestLanguage()].pricing;
  return { title, description, openGraph: { title, description }, twitter: { title, description } };
}

export const instant = false;

export default async function PricingPage() {
  const user = await getCurrentUser();
  const language = await getRequestLanguage();
  const messages = pricingMessages[language];
  const prices = signupMessages[language];
  const isForeverMember = user?.membership === "legacy-forever";
  const checkoutEnabled = isCheckoutEnabled();
  const previewPurchases = !checkoutEnabled && process.env.VERCEL_ENV === "preview" &&
    process.env.MEMBERSHIP_PURCHASE_UI_PREVIEW === "true";
  const showPurchasePrompts = (checkoutEnabled || previewPurchases) && (!user ||
    (!isForeverMember && (await getEntitlements(user.id)).betaAccess === "not-grandfathered"));
  return (
    <main lang={language} className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-12 text-slate-100 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-7xl">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--nsg-accent)]">{messages.eyebrow}</p>
          <h1 className="mt-4 font-serif text-4xl text-white sm:text-5xl">{messages.heading}</h1>
          <p className="mt-4 leading-7 text-slate-300">{showPurchasePrompts ? messages.choose : messages.explore}</p>
        </header>
        <div id="membership-plans" className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {membershipPlans.map((plan) => (
            <section key={plan.id} className={`flex min-w-0 flex-col rounded-3xl border bg-white/[0.03] p-6 ${plan.mostPopular && (!user || showPurchasePrompts) ? "border-[color:var(--nsg-accent)]/70 shadow-lg shadow-[color:var(--nsg-accent)]/10" : "border-[color:var(--nsg-border)]/10"}`}>
              <div className="flex flex-wrap gap-2">
                {plan.mostPopular && (!user || showPurchasePrompts) && <span className="rounded-full bg-[color:var(--nsg-accent)]/20 px-3 py-1 text-xs font-semibold text-[color:var(--nsg-accent-light)]">{messages.popular}</span>}
                {!plan.available && plan.billing === "free" && <span className="rounded-full border border-[color:var(--nsg-border)]/15 px-3 py-1 text-xs font-semibold text-slate-300">{messages.comingSoon}</span>}
              </div>
              <h2 className="mt-4 font-serif text-2xl text-white">{plan.name}</h2>
              <p className="mt-2 text-xl font-semibold text-[color:var(--nsg-accent-light)]">{membershipPrice(plan, { free: prices.priceFree, monthly: prices.priceMonthly, oneTime: prices.priceOneTime })}</p>
              <p className="mt-4 text-sm leading-6 text-slate-400">{localizedPlanTagline(plan, language)}</p>
              <ul className="mt-6 flex-1 space-y-3 text-sm leading-5 text-slate-200">
                {localizedPlanFeatures(plan, language).map((feature) => (
                  <li key={feature.text} className="flex gap-2">
                    <span aria-hidden="true" className="text-[color:var(--nsg-accent)]">{feature.planned ? "◷" : "✓"}</span>
                    <span>{feature.text}{feature.planned && <span className="text-slate-400"> ({messages.comingSoon})</span>}</span>
                  </li>
                ))}
              </ul>
              {plan.billing === "free" ? (
                <Link href={user ? "/my-profile/membership" : "/signup"} className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-5 text-center text-sm font-semibold text-[color:var(--nsg-background)] hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
                  {user ? messages.viewUsage : messages.createFree}
                </Link>
              ) : !showPurchasePrompts ? null : (
                <div className="mt-auto">
                  {user && isBillingProductKey(plan.id) ? (
                    <CheckoutButton product={plan.id} label={messages.choosePlan(plan.name)} language={language} />
                  ) : (
                    <Link href="/login" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--nsg-border)]/20 px-5 text-center text-sm font-semibold text-slate-200 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
                      {messages.signIn}
                    </Link>
                  )}
                  {previewPurchases && <p className="mt-2 text-xs text-slate-300">{messages.previewCheckoutUnavailable}</p>}
                </div>
              )}
            </section>
          ))}
        </div>
        <section id="more-moments" aria-labelledby="more-moments-heading" className="mx-auto mt-8 max-w-4xl rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 text-sm leading-6 text-slate-300 sm:p-8">
          <h2 id="more-moments-heading" className="font-serif text-2xl text-white">More Moments™</h2>
          {showPurchasePrompts && <p className="mt-3">{messages.extraPrompt}</p>}
          <ul className="mt-3 space-y-2">
            <li>Free Legacy™: +{moreMomentsOffers.free.videos} {messages.videos} · ${(moreMomentsOffers.free.priceCents / 100).toFixed(2)} {messages.oneTime}</li>
            <li>Legacy Plus™: +{moreMomentsOffers["legacy-plus"].videos} {messages.videos} · ${(moreMomentsOffers["legacy-plus"].priceCents / 100).toFixed(2)} {messages.oneTime}</li>
          </ul>
          {showPurchasePrompts && user?.membership === "free" && <CheckoutButton product="more-moments-free" label={messages.purchaseVideos(moreMomentsOffers.free.videos)} language={language} />}
          {showPurchasePrompts && user?.membership === "legacy-plus" && <CheckoutButton product="more-moments-legacy-plus" label={messages.purchaseVideos(moreMomentsOffers["legacy-plus"].videos)} language={language} />}
          {showPurchasePrompts && !user && <Link href="/signup" className="mt-5 inline-flex min-h-11 items-center font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4">{messages.createPurchase}</Link>}
          {previewPurchases && showPurchasePrompts && (!user || user.membership === "free" || user.membership === "legacy-plus") && (
            <p className="mt-2 text-xs text-slate-300">{messages.previewCheckoutUnavailable}</p>
          )}
          <p className="mt-3">{messages.capacity} {checkoutEnabled ? messages.available : prices.unavailable + "."}</p>
        </section>
        <section aria-labelledby="membership-information-heading" className="mx-auto mt-12 max-w-4xl rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 sm:p-8">
          <h2 id="membership-information-heading" className="font-serif text-3xl text-white">{messages.information}</h2>
          <p className="mt-3 text-sm leading-6 text-slate-400">{messages.billing}</p>
          <div className="mt-8 space-y-8 text-sm leading-6 text-slate-300">
            <section aria-labelledby="cancel-anytime-heading">
              <h3 id="cancel-anytime-heading" className="font-serif text-2xl text-white">{messages.cancel}</h3>
              <p className="mt-3">{messages.memoriesYours}</p>
              <p className="mt-2">{messages.cancelDetails}</p>
            </section>
            <section aria-labelledby="cancellation-heading">
              <h3 id="cancellation-heading" className="font-serif text-2xl text-white">{messages.cancelHeading}</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                <li>{messages.accountActive}</li>
                <li>{messages.memoriesPreserved}</li>
                <li>{messages.accessible}</li>
                <li>{checkoutEnabled ? messages.renew : messages.purchasesUnavailable}</li>
              </ul>
            </section>
            <section aria-labelledby="over-limit-heading">
              <h3 id="over-limit-heading" className="font-serif text-2xl text-white">{messages.overLimit}</h3>
              <p className="mt-3">{messages.preserved}{showPurchasePrompts && ` ${messages.upgrade}`}</p>
              <p className="mt-2">{messages.neverDelete}</p>
            </section>
            <section aria-labelledby="promise-heading">
              <h3 id="promise-heading" className="font-serif text-2xl text-white">{messages.promise}</h3>
              <p className="mt-3">{messages.promiseIntro}</p>
              <p className="mt-2">{messages.promiseDetails}</p>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
