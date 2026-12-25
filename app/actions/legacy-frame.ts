"use server";

import { getSql } from "@/lib/db";
import { emailPattern } from "@/lib/account-validation";
import { getRequestLanguage } from "@/lib/request-language";
import { frameMessages } from "@/lib/locales/legacy-frame";

export type LegacyFrameInterestState = {
  error?: string;
  success?: string;
};

export async function submitLegacyFrameInterest(
  _previousState: LegacyFrameInterestState,
  formData: FormData,
): Promise<LegacyFrameInterestState> {
  const messages = frameMessages[await getRequestLanguage()];
  const field = formData.get("email");
  const email = typeof field === "string" ? field.trim().toLowerCase() : "";

  if (
    email.length > 254 ||
    !emailPattern.test(email)
  ) {
    return { error: messages.invalid };
  }

  try {
    const sql = getSql();
    await sql`
      INSERT INTO legacy_frame_interests (email, created_at)
      VALUES (${email}, ${new Date().toISOString()})
      ON CONFLICT DO NOTHING
    `;
  } catch (error) {
    console.error("[legacy-frame] Could not record interest.", {
      errorType: error instanceof Error ? error.name : "unknown",
    });
    return { error: messages.saveFailed };
  }

  return {
    success: messages.success,
  };
}
