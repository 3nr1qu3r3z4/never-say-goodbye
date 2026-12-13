"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { cannotOpenUntilEnabled } from "@/lib/cannot-open-until";
import { getSql } from "@/lib/db";

export type InactivityState = { error?: string; success?: boolean };

export async function saveInactivityProtection(_state: InactivityState, form: FormData): Promise<InactivityState> {
  const user = await getCurrentUser();
  const spanish = user?.preferredLanguage === "es";
  const unavailable = spanish ? "No se pudo actualizar la protección. Inténtalo de nuevo." : "Protection could not be updated. Please try again.";
  if (!user || process.env.INACTIVITY_RELEASE_ENABLED !== "true" || !cannotOpenUntilEnabled(user.id)) return { error: unavailable };
  const momentId = form.get("momentId");
  const duration = form.get("duration");
  if (typeof momentId !== "string" || !momentId || typeof duration !== "string" ||
      !["off", "30", "60", "90", "180"].includes(duration)) return { error: unavailable };
  try {
    const [result] = await getSql()`
      SELECT configure_time_capsule_inactivity(${user.id}, ${momentId},
        ${duration === "off" ? null : Number(duration)}::integer) AS saved
    ` as { saved: boolean }[];
    if (!result?.saved) return { error: unavailable };
  } catch (error) {
    console.error("[inactivity-release] Saving protection failed.", { errorType: error instanceof Error ? error.name : "unknown" });
    return { error: unavailable };
  }
  revalidatePath("/cannot-open-until/[id]", "page");
  return { success: true };
}
