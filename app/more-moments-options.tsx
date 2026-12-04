import { membershipPrice, moreMomentsOffer, videoUpgradePlan, type MembershipPlan } from "@/lib/membership-plans";
import { CheckoutButton } from "@/app/billing/billing-buttons";
import { isBillingProductKey } from "@/lib/billing-catalog";

export default function MoreMomentsOptions({ plan, checkoutEnabled }: { plan: MembershipPlan["id"] | null; checkoutEnabled: boolean }) {
  const offer = moreMomentsOffer(plan);
  const upgrade = videoUpgradePlan(plan);
  const addOnProduct = plan === "free" ? "more-moments-free"
    : plan === "legacy-plus" ? "more-moments-legacy-plus" : null;
  if (!offer && !upgrade) return null;
  if (!checkoutEnabled) return <p>Paid purchases are temporarily unavailable.</p>;
  return (
    <div className="space-y-3">
      {offer && <div>
        <p className="font-semibold text-white">More Moments™</p>
        <p>+{offer.videos} Additional Videos · ${(offer.priceCents / 100).toFixed(2)} One-Time</p>
        {addOnProduct && (
          <CheckoutButton product={addOnProduct} label={`Purchase +${offer.videos} Videos`} />
        )}
      </div>}
      {offer && upgrade && <p>or</p>}
      {upgrade && <div>
        <p className="font-semibold text-white">Upgrade to {upgrade.name}™</p>
        {upgrade.limits.videos.kind === "total" && <p>{upgrade.limits.videos.total.toLocaleString("en-US")} Total Videos · {membershipPrice(upgrade)}</p>}
        {isBillingProductKey(upgrade.id) && (
          <CheckoutButton product={upgrade.id} label={`Upgrade to ${upgrade.name}™`} />
        )}
      </div>}
    </div>
  );
}
