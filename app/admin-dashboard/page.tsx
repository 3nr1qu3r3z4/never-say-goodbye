import type { Metadata } from "next";
import Link from "next/link";
import { getAdminDashboardData } from "@/lib/admin-dashboard-data";

export const metadata: Metadata = {
  title: "Admin Dashboard | Never Say Goodbye",
  robots: { index: false, follow: false },
};
export const instant = false;

const cardClass = "rounded-2xl border border-[color:var(--nsg-border)]/10 bg-white/[0.03] p-5";

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className={cardClass}><dt className="text-sm text-slate-400">{label}</dt><dd className="mt-2 font-serif text-3xl text-white">{typeof value === "number" ? value.toLocaleString("en-US") : value}</dd></div>;
}

export default async function AdminDashboardPage() {
  const { counts, signups, checkoutEnabled } = await getAdminDashboardData();

  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-6xl space-y-10">
        <header>
          <Link href="/dashboard" className="text-sm text-[color:var(--nsg-accent-light)] hover:underline">← My Legacy</Link>
          <h1 className="mt-5 font-serif text-4xl text-white">Admin Dashboard</h1>
          <p className="mt-3 text-slate-400">Platform health and founder controls.</p>
          <Link href="/admin-dashboard/lifetime" className="mt-4 inline-block text-sm text-[color:var(--nsg-accent-light)] underline">Legacy Forever Provisioning</Link>
        </header>

        <section aria-labelledby="overview-heading">
          <h2 id="overview-heading" className="mb-4 font-serif text-2xl">Founder Overview</h2>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Accounts Created" value={counts.users} />
            <Stat label="Profiles Completed" value={counts.completedProfiles} />
            <Stat label="First Moments Created" value={counts.membersWithMoments} />
            <Stat label="Connected Lives Established" value={counts.acceptedConnections} />
            <Stat label="Current Profile Photos" value={counts.profilePhotos} />
          </dl>
          <p className="mt-3 text-sm text-slate-400">Current accounts and profiles are counted. A completed profile has a photo and a non-empty bio. First Moments counts members with at least one published Moment; established connections are accepted connections.</p>
        </section>

        <section aria-labelledby="billing-heading">
          <h2 id="billing-heading" className="mb-4 font-serif text-2xl">Billing Status</h2>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Checkout Status" value={checkoutEnabled ? "Enabled" : "Disabled"} />
            <Stat label="Legacy Forever Accounts" value={counts.foreverAccounts} />
            <Stat label="Active Subscriptions" value={counts.activeSubscriptions} />
            <Stat label="Pending Orders" value={counts.pendingOrders} />
          </dl>
          <p className="mt-3 text-sm text-slate-400">Checkout status reflects the configured switch, not a payment test. Active subscriptions exclude past-due subscriptions; pending orders include all purchase types.</p>
        </section>

        <section aria-labelledby="signups-heading" className={cardClass}>
          <h2 id="signups-heading" className="font-serif text-2xl">Recent Signups</h2>
          {signups.length === 0 ? <p className="mt-4 text-slate-400">No registered users yet.</p> : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="text-slate-400"><tr><th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Join Date (UTC)</th><th className="p-2">Profile</th></tr></thead>
                <tbody>{signups.map((signup) => <tr key={`${signup.email}-${signup.createdAt}`} className="border-t border-[color:var(--nsg-border)]/10"><td className="p-2">{signup.name}</td><td className="p-2">{signup.email}</td><td className="p-2">{signup.createdAt.slice(0, 10)}</td><td className="p-2">{signup.complete ? "Complete" : "Incomplete"}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="activity-heading">
          <h2 id="activity-heading" className="mb-4 font-serif text-2xl">Platform Activity</h2>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Stat label="Future Moment Makers" value={counts.futureMakers} />
            <Stat label="Family Placeholders" value={counts.placeholders} />
            <Stat label="Legacy Tree Memberships" value={counts.treeMembers} />
            <Stat label="Draft Moments" value={counts.drafts} />
            <Stat label="Published Moments" value={counts.moments} />
            <Stat label="Pending Connection Requests" value={counts.pendingConnections} />
          </dl>
          <p className="mt-3 text-sm text-slate-400">Published Moments and Future Moment Makers include archived records.</p>
        </section>
      </div>
    </main>
  );
}
