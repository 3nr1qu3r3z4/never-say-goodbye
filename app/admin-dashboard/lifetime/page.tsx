import type { Metadata } from "next";
import Link from "next/link";
import { requireFounder } from "@/lib/admin";
import { getSql } from "@/lib/db";
import LifetimeGrantControls from "./grant-controls";
import { getRequestLanguage } from "@/lib/request-language";
import { lifetimeProvisioningMessages } from "@/lib/locales/lifetime-provisioning";

export async function generateMetadata(): Promise<Metadata> {
  const title = `${lifetimeProvisioningMessages[await getRequestLanguage()].title} | Never Say Goodbye`;
  return { title, openGraph: { title }, twitter: { title }, robots: { index: false, follow: false } };
}
export const instant = false;

export default async function LifetimeProvisioningPage() {
  const founder = await requireFounder();
  const language = founder.preferredLanguage;
  const m = lifetimeProvisioningMessages[language];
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
        <Link href="/admin-dashboard" className="text-sm text-[color:var(--nsg-accent-light)] underline">{m.back}</Link>
        <h1 className="mt-6 font-serif text-4xl text-white">{m.heading}</h1>
        <p className="mt-4 leading-7 text-slate-300">{m.intro}</p>
        {enabled ? <>
          <LifetimeGrantControls language={language} />
          <section aria-labelledby="grant-history" className="mt-10">
            <h2 id="grant-history" className="font-serif text-2xl text-white">{m.recent}</h2>
            {grants.length === 0 ? <p className="mt-3 text-slate-400">{m.none}</p>
              : <ul className="mt-4 space-y-3">{grants.map((grant, index) => <li key={`${grant.recipientId}:${grant.grantedAt}:${index}`} className="rounded-xl border border-[color:var(--nsg-border)]/15 p-4 text-sm text-slate-300">
                  <p>{m.recipient} {grant.recipientUsername ? `@${grant.recipientUsername}` : m.deleted} ({grant.recipientId ?? m.unavailable})</p>
                  <p>{m.authorized} {grant.founderUsername ? `@${grant.founderUsername}` : m.deleted} ({grant.founderId ?? m.unavailable})</p>
                  <p>{m.previous} {grant.previousMembership} · {language === "es" ? grant.grantedAt.replace(/^(\d{4})-(\d{2})-(\d{2})/, "$3/$2/$1") : grant.grantedAt}</p>
                </li>)}</ul>}
          </section>
        </> : <p className="mt-6 rounded-xl border border-[color:var(--nsg-border)]/20 p-4 text-slate-300">{m.disabled}</p>}
      </div>
    </main>
  );
}
