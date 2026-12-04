import type { Metadata } from "next";
import Link from "next/link";
import { membershipPlans, membershipPrice, moreMomentsOffers } from "@/lib/membership-plans";

export const metadata: Metadata = {
  title: "Membership Plans & Pricing | Never Say Goodbye",
  description: "Explore the planned Never Say Goodbye membership options.",
};

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-12 text-slate-100 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-7xl">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--nsg-accent)]">A legacy for every family</p>
          <h1 className="mt-4 font-serif text-4xl text-white sm:text-5xl">Membership Plans &amp; Pricing</h1>
          <p className="mt-4 leading-7 text-slate-300">Choose the future plan that feels right for your story.</p>
        </header>
        <div className="mx-auto mt-8 max-w-4xl rounded-2xl border border-[color:var(--nsg-accent)]/30 bg-[color:var(--nsg-accent)]/[0.07] p-5 text-sm leading-6 text-slate-200">
          These plans are a preview of our future membership model. During beta, everyone keeps their current access without the listed plan limits. Only Free Legacy signup is available; paid plans are coming soon.
          {" "}Cannot Open Until™ access is currently limited to approved accounts.
        </div>
        <div id="membership-plans" className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {membershipPlans.map((plan) => (
            <section key={plan.id} className={`flex min-w-0 flex-col rounded-3xl border bg-white/[0.03] p-6 ${plan.mostPopular ? "border-[color:var(--nsg-accent)]/70 shadow-lg shadow-[color:var(--nsg-accent)]/10" : "border-[color:var(--nsg-border)]/10"}`}>
              <div className="flex flex-wrap gap-2">
                {plan.mostPopular && <span className="rounded-full bg-[color:var(--nsg-accent)]/20 px-3 py-1 text-xs font-semibold text-[color:var(--nsg-accent-light)]">⭐ Most Popular</span>}
                {!plan.available && <span className="rounded-full border border-[color:var(--nsg-border)]/15 px-3 py-1 text-xs font-semibold text-slate-300">Coming Soon</span>}
              </div>
              <section aria-labelledby="membership-information-heading" className="mx-auto mt-12 max-w-4xl rounded-3xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-6 sm:p-8">
                <h2 id="membership-information-heading" className="font-serif text-3xl text-white">Membership Information</h2>
                <p className="mt-3 text-sm leading-6 text-slate-400">The following describes our planned membership model. Paid memberships, cancellation, and More Moments™ purchases are not available yet.</p>
                <div className="mt-8 space-y-8 text-sm leading-6 text-slate-300">
                  <section aria-labelledby="cancel-anytime-heading">
                    <h3 id="cancel-anytime-heading" className="font-serif text-2xl text-white">Cancel Anytime</h3>
                    <p className="mt-3">Your memories remain yours.</p>
                    <p className="mt-2">You may cancel Legacy Plus™ or Family Legacy™ at any time. Membership benefits remain active through the end of the current billing period.</p>
                  </section>
                  <section aria-labelledby="cancellation-heading">
                    <h3 id="cancellation-heading" className="font-serif text-2xl text-white">What Happens When I Cancel?</h3>
                    <ul className="mt-3 list-disc space-y-2 pl-5">
                      <li>Your account remains active.</li>
                      <li>Your memories remain preserved.</li>
                      <li>Your Legacy Tree™, Connected Lives™, Family Calendar™, Stories, Photos, Shared Moments™, Personal Moments™, and Audio Moments™ remain accessible according to your membership level and permissions.</li>
                      <li>You may renew your membership at any time.</li>
                    </ul>
                  </section>
                  <section aria-labelledby="over-limit-heading">
                    <h3 id="over-limit-heading" className="font-serif text-2xl text-white">If Your Content Exceeds Free Legacy™ Limits</h3>
                    <p className="mt-3">Existing content remains preserved and accessible. You cannot add new content in a category above its limit until you upgrade your membership. For videos, More Moments™ will provide another option.</p>
                    <p className="mt-2">NSG will never automatically delete preserved memories because a paid membership has ended.</p>
                  </section>
                  <section id="more-moments" aria-labelledby="more-moments-heading">
                    <h3 id="more-moments-heading" className="font-serif text-2xl text-white">More Moments™ <span className="text-sm font-sans text-slate-400">(Coming Soon)</span></h3>
                    <p className="mt-3">Need room for additional memories without changing plans?</p>
                    <ul className="mt-3 space-y-2">
                      <li>Free Legacy™: +{moreMomentsOffers.free.videos} Videos · ${(moreMomentsOffers.free.priceCents / 100).toFixed(2)} One-Time</li>
                      <li>Legacy Plus™: +{moreMomentsOffers["legacy-plus"].videos} Videos · ${(moreMomentsOffers["legacy-plus"].priceCents / 100).toFixed(2)} One-Time</li>
                    </ul>
                    <p className="mt-3">More Moments™ will add permanent video capacity to the account that does not expire. It is not available for Family Legacy™ or Legacy Forever™.</p>
                  </section>
                  <section aria-labelledby="promise-heading">
                    <h3 id="promise-heading" className="font-serif text-2xl text-white">Our Promise</h3>
                    <p className="mt-3">Your legacy should never be locked away.</p>
                    <p className="mt-2">Memberships help support the preservation of your memories and family history, but NSG will never delete preserved memories solely because a paid membership has ended.</p>
                  </section>
                </div>
              </section>
              <h2 className="mt-4 font-serif text-2xl text-white">{plan.name}</h2>
              <p className="mt-2 text-xl font-semibold text-[color:var(--nsg-accent-light)]">{membershipPrice(plan)}</p>
              <p className="mt-4 text-sm leading-6 text-slate-400">{plan.tagline}</p>
              <ul className="mt-6 flex-1 space-y-3 text-sm leading-5 text-slate-200">
                {plan.features.map((feature) => (
                  <li key={feature.text} className="flex gap-2">
                    <span aria-hidden="true" className="text-[color:var(--nsg-accent)]">{feature.planned ? "◷" : "✓"}</span>
                    <span>{feature.text}{feature.planned && <span className="text-slate-400"> (Coming Soon)</span>}</span>
                  </li>
                ))}
              </ul>
              {plan.available && <Link href="/signup" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--nsg-accent)] px-5 text-center text-sm font-semibold text-[color:var(--nsg-background)] hover:bg-[color:var(--nsg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">Create a Free Account</Link>}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
