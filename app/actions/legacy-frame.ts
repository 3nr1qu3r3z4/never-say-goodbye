"use server";

import { getSql } from "@/lib/db";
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
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return { error: messages.invalid };
  }

  const sql = getSql();
  await sql`
    INSERT INTO legacy_frame_interests (email, created_at)
    VALUES (${email}, ${new Date().toISOString()})
    ON CONFLICT DO NOTHING
  `;

  return {
    success: messages.success,
  };
}
