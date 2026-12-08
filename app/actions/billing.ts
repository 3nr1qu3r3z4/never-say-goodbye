"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { BillingError, cancelMembershipAtPeriodEnd, createCheckout } from "@/lib/billing";
import { isBillingProductKey } from "@/lib/billing-catalog";
import { BillingConfigurationError } from "@/lib/stripe";
import { getGuestLanguage } from "@/lib/request-language";
import type { Language } from "@/lib/language";
import { billingMessages, customerBillingConfigurationErrors, customerBillingErrors } from "@/lib/locales/billing";

export type BillingActionState = { error?: string; success?: string };

function billingFailure(error: unknown, language: Language): BillingActionState {
  if (error instanceof BillingError) {
    if (error.code in customerBillingErrors.en) {
      console.error("Billing action failed", { code: error.code, message: error.message });
    }
    return { error: customerBillingErrors[language][error.code] ?? error.message };
  }
  if (error instanceof BillingConfigurationError) {
    console.error("Billing configuration failed", { code: error.code, message: error.message });
    return { error: customerBillingConfigurationErrors[language][error.code] };
  }
  throw error;
}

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
    return billingFailure(error, language);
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
    return billingFailure(error, language);
  }
}
