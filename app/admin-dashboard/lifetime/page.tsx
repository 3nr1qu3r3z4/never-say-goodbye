import type { Metadata } from "next";
import Link from "next/link";
import { requireFounder } from "@/lib/admin";
import { getSql } from "@/lib/db";
import LifetimeGrantControls from "./grant-controls";

export const metadata: Metadata = {
  title: "Lifetime Provisioning | Never Say Goodbye",
  robots: { index: false, follow: false },
};
export const instant = false;

export default async function LifetimeProvisioningPage() {
  await requireFounder();
  const enabled = process.env.MEMBERSHIP_LIFETIME_PROVISIONING_ENABLED === "true";
  const grants = enabled ? await getSql()`
    SELECT g.recipient_user_id AS "recipientId", recipient.username AS "recipientUsername",
      g.granted_by_user_id AS "founderId", founder.username AS "founderUsername",
      g.previous_membership AS "previousMembership", g.granted_at::text AS "grantedAt"
    FROM lifetime_provisioning_grants g
    LEFT JOIN users recipient ON recipient.id = g.recipient_user_id
    LEFT JOIN users founder ON founder.id = g.granted_by_user_id
    ORDER BY g.granted_at DESC, g.membership_id DESC LIMIT 20
  ` as { recipientId: string | null; recipientUsername: string | null; founderId: string | null;
    founderUsername: string | null; previousMembership: string; grantedAt: string }[] : [];

  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <Link href="/admin-dashboard" className="text-sm text-[color:var(--nsg-accent-light)] underline">Founder Dashboard</Link>
        <h1 className="mt-6 font-serif text-4xl text-white">Legacy Forever Provisioning</h1>
        <p className="mt-4 leading-7 text-slate-300">Manually grant Legacy Forever without a payment. Each new grant records the authorizing founder and previous membership. Lifetime ownership can be transferred once; the recipient cannot transfer it again.</p>
        {enabled ? <>
          <LifetimeGrantControls />
          <section aria-labelledby="grant-history" className="mt-10">
            <h2 id="grant-history" className="font-serif text-2xl text-white">Recent grants</h2>
            {grants.length === 0 ? <p className="mt-3 text-slate-400">No manual grants recorded.</p>
              : <ul className="mt-4 space-y-3">{grants.map((grant, index) => <li key={`${grant.recipientId}:${grant.grantedAt}:${index}`} className="rounded-xl border border-[color:var(--nsg-border)]/15 p-4 text-sm text-slate-300">
                  <p>Recipient: {grant.recipientUsername ? `@${grant.recipientUsername}` : "Deleted account"} ({grant.recipientId ?? "unavailable"})</p>
                  <p>Authorized by: {grant.founderUsername ? `@${grant.founderUsername}` : "Deleted account"} ({grant.founderId ?? "unavailable"})</p>
                  <p>Previous plan: {grant.previousMembership} · {grant.grantedAt}</p>
                </li>)}</ul>}
          </section>
        </> : <p className="mt-6 rounded-xl border border-[color:var(--nsg-border)]/20 p-4 text-slate-300">Lifetime provisioning is disabled.</p>}
      </div>
    </main>
  );
}
