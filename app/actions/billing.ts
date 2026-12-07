"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { BillingError, cancelMembershipAtPeriodEnd, createCheckout } from "@/lib/billing";
import { isBillingProductKey } from "@/lib/billing-catalog";
import { BillingConfigurationError } from "@/lib/stripe";
import { getGuestLanguage } from "@/lib/request-language";
import { billingMessages, spanishBillingConfigurationErrors, spanishBillingErrors } from "@/lib/locales/billing";

export type BillingActionState = { error?: string; success?: string };

export async function beginCheckout(
  _state: BillingActionState,
  form: FormData,
): Promise<BillingActionState> {
  const user = await getCurrentUser();
  const language = user?.preferredLanguage ?? await getGuestLanguage();
  const messages = billingMessages[language];
  if (!user) return { error: messages.signInCheckout };
  const product = form.get("product");
  if (!isBillingProductKey(product)) return { error: messages.invalidPurchase };

  let url: string;
  try {
    url = await createCheckout(user, product);
  } catch (error) {
    if (error instanceof BillingError) return { error: language === "en" ? error.message : spanishBillingErrors[error.code] };
    if (error instanceof BillingConfigurationError) return { error: language === "en" ? error.message : spanishBillingConfigurationErrors[error.code] };
    throw error;
  }
  redirect(url);
}

export async function cancelMembership(
  _state: BillingActionState,
  form: FormData,
): Promise<BillingActionState> {
  const user = await getCurrentUser();
  const language = user?.preferredLanguage ?? await getGuestLanguage();
  const messages = billingMessages[language];
  if (!user) return { error: messages.signInManage };
  if (form.get("confirm") !== "on") return { error: messages.confirmRequired };

  try {
    const periodEnd = await cancelMembershipAtPeriodEnd(user.id);
    revalidatePath("/my-profile/membership");
    const date = new Intl.DateTimeFormat(language === "es" ? "es" : "en-US", { dateStyle: "long" })
      .format(new Date(periodEnd * 1000));
    return { success: messages.cancellationSuccess(date) };
  } catch (error) {
    if (error instanceof BillingError) return { error: language === "en" ? error.message : spanishBillingErrors[error.code] };
    if (error instanceof BillingConfigurationError) return { error: language === "en" ? error.message : spanishBillingConfigurationErrors[error.code] };
    throw error;
  }
}
