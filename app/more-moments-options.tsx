import Link from "next/link";
import { membershipPrice, moreMomentsOffer, videoUpgradePlan, type MembershipPlan } from "@/lib/membership-plans";

export default function MoreMomentsOptions({ plan }: { plan: MembershipPlan["id"] | null }) {
  const offer = moreMomentsOffer(plan);
  const upgrade = videoUpgradePlan(plan);
  if (!offer && !upgrade) return null;
  return (
    <div className="space-y-3">
      {offer && <div>
        <p className="font-semibold text-white">More Moments™</p>
        <p>+{offer.videos} Additional Videos · ${(offer.priceCents / 100).toFixed(2)} One-Time</p>
        <Link href="/pricing#more-moments" className="inline-flex min-h-11 items-center font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
          More Moments™ · Coming Soon
        </Link>
      </div>}
      {offer && upgrade && <p>or</p>}
      {upgrade && <div>
        <p className="font-semibold text-white">Upgrade to {upgrade.name}™</p>
        {upgrade.limits.videos.kind === "total" && <p>{upgrade.limits.videos.total.toLocaleString("en-US")} Total Videos · {membershipPrice(upgrade)}</p>}
        <Link href="/pricing#membership-plans" className="inline-flex min-h-11 items-center font-semibold text-[color:var(--nsg-accent-light)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--nsg-accent)]">
          View {upgrade.name}™ · Coming Soon
        </Link>
      </div>}
      <p className="text-xs text-slate-400">{offer ? "More Moments™ and paid upgrades are coming soon." : "Paid upgrades are coming soon."} Purchases are not available yet.</p>
    </div>
  );
}
