import type { Metadata } from "next";
import Link from "next/link";
import { getAdminDashboardData } from "@/lib/admin-dashboard-data";
import { getRequestLanguage } from "@/lib/request-language";
import type { Language } from "@/lib/language";
import { adminDashboardMessages } from "@/lib/locales/admin-dashboard";

export async function generateMetadata(): Promise<Metadata> {
  const title = `${adminDashboardMessages[await getRequestLanguage()].title} | Never Say Goodbye`;
  return { title, openGraph: { title }, twitter: { title }, robots: { index: false, follow: false } };
}
export const instant = false;

const cardClass = "rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5";

function Stat({ label, value, language }: { label: string; value: string | number; language: Language }) {
  return <div className={cardClass}><dt className="text-sm text-slate-400">{label}</dt><dd className="mt-2 font-serif text-3xl text-white">{typeof value === "number" ? value.toLocaleString(language === "es" ? "es" : "en-US") : value}</dd></div>;
}

export default async function AdminDashboardPage() {
  const { counts, signups, checkoutEnabled } = await getAdminDashboardData();
  const language = await getRequestLanguage();
  const m = adminDashboardMessages[language];
  const stat = (label: string, value: string | number) => <Stat label={label} value={value} language={language} />;

  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-6xl space-y-10">
        <header>
          <Link href="/dashboard" className="text-sm text-[color:var(--nsg-accent-light)] hover:underline">{m.back}</Link>
          <h1 className="mt-5 font-serif text-4xl text-white">{m.title}</h1>
          <p className="mt-3 text-slate-400">{m.intro}</p>
          <Link href="/admin-dashboard/lifetime" className="mt-4 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">{m.provisioning}</Link>
          <Link href="/admin-dashboard/cannot-open-until" className="ml-5 mt-4 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">{m.diagnostics}</Link>
        </header>

        <section aria-labelledby="overview-heading">
          <h2 id="overview-heading" className="mb-4 font-serif text-2xl">{m.overview}</h2>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stat(m.accounts, counts.users)}
            {stat(m.profiles, counts.completedProfiles)}
            {stat(m.firstMoments, counts.membersWithMoments)}
            {stat(m.connections, counts.acceptedConnections)}
            {stat(m.photos, counts.profilePhotos)}
          </dl>
          <p className="mt-3 text-sm text-slate-400">{m.overviewHelp}</p>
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

        <section aria-labelledby="signups-heading" className={cardClass}>
          <h2 id="signups-heading" className="font-serif text-2xl">{m.signups}</h2>
          {signups.length === 0 ? <p className="mt-4 text-slate-400">{m.noSignups}</p> : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="text-slate-400"><tr><th className="p-2">{m.name}</th><th className="p-2">{m.email}</th><th className="p-2">{m.joinDate}</th><th className="p-2">{m.profile}</th></tr></thead>
                <tbody>{signups.map((signup) => <tr key={`${signup.email}-${signup.createdAt}`} className="border-t border-[color:var(--nsg-border)]/10"><td className="p-2">{signup.name}</td><td className="p-2">{signup.email}</td><td className="p-2">{language === "es" ? signup.createdAt.slice(0, 10).replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1") : signup.createdAt.slice(0, 10)}</td><td className="p-2">{signup.complete ? m.complete : m.incomplete}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="activity-heading">
          <h2 id="activity-heading" className="mb-4 font-serif text-2xl">{m.activity}</h2>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stat(m.future, counts.futureMakers)}
            {stat(m.placeholders, counts.placeholders)}
            {stat(m.treeMembers, counts.treeMembers)}
            {stat(m.drafts, counts.drafts)}
            {stat(m.moments, counts.moments)}
            {stat(m.requests, counts.pendingConnections)}
          </dl>
          <p className="mt-3 text-sm text-slate-400">{m.activityHelp}</p>
        </section>
      </div>
    </main>
  );
}
