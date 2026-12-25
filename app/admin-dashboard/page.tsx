import type { Metadata } from "next";
import Link from "next/link";
import { getAdminDashboardData } from "@/lib/admin-dashboard-data";
import { getRequestLanguage } from "@/lib/request-language";
import type { Language } from "@/lib/language";
import { adminDashboardMessages } from "@/lib/locales/admin-dashboard";
import { PeriodStat } from "./period-stat";

export async function generateMetadata(): Promise<Metadata> {
  const title = `${adminDashboardMessages[await getRequestLanguage()].title} | Never Say Goodbye`;
  return { title, openGraph: { title }, twitter: { title }, robots: { index: false, follow: false } };
}
export const instant = false;

const cardClass = "rounded-xl border border-slate-700 bg-slate-900 p-5";

function Stat({ label, value, language, note }: { label: string; value: string | number; language: Language; note?: string }) {
  return <div className={cardClass}><dt className="text-sm text-slate-400">{label}</dt><dd className="mt-3 font-serif text-3xl text-white">{typeof value === "number" ? value.toLocaleString(language === "es" ? "es" : "en-US") : value}</dd>{note && <p className="mt-2 text-xs text-slate-400">{note}</p>}</div>;
}

export default async function AdminDashboardPage() {
  const { counts, signups, checkoutEnabled, analyticsStatus, visitors, signupTrackingSince, created, deleted } = await getAdminDashboardData();
  const language = await getRequestLanguage();
  const m = adminDashboardMessages[language];
  const labels = { today: m.today, week: m.week, month: m.month, period: m.period, unavailable: m.unavailable };
  const stat = (label: string, value: string | number, note?: string) => <Stat label={label} value={value} language={language} note={note} />;
  const visitorNote = analyticsStatus === "enabled" ? m.visitorHelp : analyticsStatus === "disabled" ? m.analyticsDisabled : m.analyticsMisconfigured;

  return (
    <main className="min-h-screen px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-6xl space-y-10">
        <header>
          <Link href="/dashboard" className="text-sm text-[color:var(--nsg-accent-light)] hover:underline">{m.back}</Link>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-serif text-4xl text-white">{m.title}</h1>
            <form action="/admin-dashboard" method="get">
              <button type="submit" className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--nsg-accent)]">{m.refresh}</button>
            </form>
          </div>
          <p className="mt-3 text-slate-400">{m.intro}</p>
          <Link href="/admin-dashboard/lifetime" className="mt-4 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">{m.provisioning}</Link>
          <Link href="/admin-dashboard/users" className="ml-5 mt-4 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">User Management</Link>
        </header>

        <section aria-labelledby="overview-heading">
          <h2 id="overview-heading" className="mb-4 font-serif text-2xl">{m.overview}</h2>
          <dl className="grid gap-4 md:grid-cols-2">
            <PeriodStat label={m.accounts} counts={created} note={`${m.signupHelp} ${signupTrackingSince}. ${m.signupEarlier}`} language={language} labels={labels} />
            {stat(m.sessions, counts.activeUsers, m.sessionHelp)}
            <PeriodStat label={m.visitors} counts={visitors} note={visitorNote} language={language} labels={labels} />
            {stat(m.totalAccounts, counts.users, m.totalHelp)}
            <PeriodStat label={m.deleted} counts={deleted} note={m.deletedHelp} language={language} labels={labels} />
          </dl>
          <p className="mt-3 text-sm text-slate-400">{m.periodHelp}</p>
        </section>

        <section aria-labelledby="billing-heading">
          <h2 id="billing-heading" className="mb-4 font-serif text-2xl">{m.billing}</h2>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stat(m.checkout, checkoutEnabled ? m.enabled : m.disabled)}
            {stat(m.forever, counts.foreverAccounts)}
            {stat(m.subscriptions, counts.activeSubscriptions)}
            {stat(m.orders, counts.pendingOrders)}
          </dl>
          <p className="mt-3 text-sm text-slate-400">{m.billingHelp}</p>
        </section>

        <section aria-labelledby="signups-heading">
          <h2 id="signups-heading" className="mb-4 font-serif text-2xl">{m.signups}</h2>
          {signups.length === 0 ? <p className="text-slate-400">{m.noSignups}</p> : (
            <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="text-slate-400"><tr><th className="p-3">{m.name}</th><th className="p-3">{m.email}</th><th className="p-3">{m.joinDate}</th><th className="p-3">{m.profile}</th></tr></thead>
                <tbody>{signups.map((signup) => <tr key={`${signup.email}-${signup.createdAt}`} className="border-t border-slate-700"><td className="p-3">{signup.name}</td><td className="p-3">{signup.email}</td><td className="p-3">{language === "es" ? signup.createdAt.slice(0, 10).replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1") : signup.createdAt.slice(0, 10)}</td><td className="p-3">{signup.complete ? m.complete : m.incomplete}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="support-heading">
          <h2 id="support-heading" className="mb-4 font-serif text-2xl">{m.support}</h2>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stat(m.received, m.unavailable)}
            {stat(m.open, m.unavailable)}
            {stat(m.resolved, m.unavailable)}
            <PeriodStat label={m.complaints} counts={null} language={language} labels={labels} />
          </dl>
          <p className="mt-3 text-sm text-slate-400">{m.supportHelp}</p>
        </section>
      </div>
    </main>
  );
}
