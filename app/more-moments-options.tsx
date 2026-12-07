import { membershipPrice, moreMomentsOffer, videoUpgradePlan, type MembershipPlan } from "@/lib/membership-plans";
import { CheckoutButton } from "@/app/billing/billing-buttons";
import { isBillingProductKey } from "@/lib/billing-catalog";
import type { Language } from "@/lib/language";
import { membershipMessages } from "@/lib/locales/membership";
import { signupMessages } from "@/lib/locales/signup";

export default function MoreMomentsOptions({ plan, checkoutEnabled, language = "en" }: { plan: MembershipPlan["id"] | null; checkoutEnabled: boolean; language?: Language }) {
  const offer = moreMomentsOffer(plan);
  const upgrade = videoUpgradePlan(plan);
  const messages = membershipMessages[language];
  const prices = signupMessages[language];
  const addOnProduct = plan === "free" ? "more-moments-free"
    : plan === "legacy-plus" ? "more-moments-legacy-plus" : null;
  if (!offer && !upgrade) return null;
  if (!checkoutEnabled) return <p>{messages.paidUnavailable}</p>;
  return (
    <div className="space-y-3">
      {offer && <div>
        <p className="font-semibold text-white">More Moments™</p>
        <p>{messages.additionalVideos(offer.videos, (offer.priceCents / 100).toFixed(2))}</p>
        {addOnProduct && (
          <CheckoutButton product={addOnProduct} label={messages.purchaseVideos(offer.videos)} language={language} />
        )}
      </div>}
      {offer && upgrade && <p>{messages.or}</p>}
      {upgrade && <div>
        <p className="font-semibold text-white">{messages.upgrade(upgrade.name)}</p>
        {upgrade.limits.videos.kind === "total" && <p>{messages.totalVideos(upgrade.limits.videos.total.toLocaleString(language === "es" ? "es-ES" : "en-US"), membershipPrice(upgrade, { free: prices.priceFree, monthly: prices.priceMonthly, oneTime: prices.priceOneTime }))}</p>}
        {isBillingProductKey(upgrade.id) && (
          <CheckoutButton product={upgrade.id} label={messages.upgrade(upgrade.name)} language={language} />
        )}
      </div>}
    </div>
  );
}
