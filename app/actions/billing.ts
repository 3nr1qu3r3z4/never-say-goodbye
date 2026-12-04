"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { BillingError, cancelMembershipAtPeriodEnd, createCheckout } from "@/lib/billing";
import { isBillingProductKey } from "@/lib/billing-catalog";
import { BillingConfigurationError } from "@/lib/stripe";

export type BillingActionState = { error?: string; success?: string };

export async function beginCheckout(
  _state: BillingActionState,
  form: FormData,
): Promise<BillingActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in before starting checkout." };
  const product = form.get("product");
  if (!isBillingProductKey(product)) return { error: "Choose a valid purchase." };

  let url: string;
  try {
    url = await createCheckout(user, product);
  } catch (error) {
    if (error instanceof BillingError || error instanceof BillingConfigurationError) {
      return { error: error.message };
    }
    throw error;
  }
  redirect(url);
}

export async function cancelMembership(
  _state: BillingActionState,
  form: FormData,
): Promise<BillingActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to manage your membership." };
  if (form.get("confirm") !== "on") return { error: "Confirm cancellation to continue." };

  try {
    const periodEnd = await cancelMembershipAtPeriodEnd(user.id);
    revalidatePath("/my-profile/membership");
    const date = new Intl.DateTimeFormat("en-US", { dateStyle: "long" })
      .format(new Date(periodEnd * 1000));
    return { success: `Your membership is set to end on ${date}. Access remains active until then.` };
  } catch (error) {
    if (error instanceof BillingError || error instanceof BillingConfigurationError) {
      return { error: error.message };
    }
    throw error;
  }
}
