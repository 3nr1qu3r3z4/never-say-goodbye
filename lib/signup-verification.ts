import "server-only";

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { getSql } from "@/lib/db";
import { getEmailConfig, sendEmail } from "@/lib/email";
import { signupVerificationMessages } from "@/lib/locales/signup-verification";
import type { Language } from "@/lib/language";

export function newVerificationToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashVerificationToken(token) };
}

export function hashVerificationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function signResendCursor(email: string, password: string, cursor: string) {
  return createHmac("sha256", getEmailConfig().apiKey)
    .update(JSON.stringify(["signup-resend", email, password, cursor]))
    .digest("hex");
}

export function validResendCursor(email: string, password: string, cursor: unknown, signature: unknown): cursor is string {
  if (typeof cursor !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cursor)
    || typeof signature !== "string" || !/^[0-9a-f]{64}$/.test(signature)) return false;
  return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(signResendCursor(email, password, cursor), "hex"));
}

export async function verificationRateLimit(scope: "email" | "ip" | "verify", value?: string) {
  const config = getEmailConfig();
  const ip = (await headers()).get("x-vercel-forwarded-for");
  if (!value && !ip && process.env.VERCEL) throw new Error("Client address is unavailable.");
  const subject = value ?? ip ?? "local";
  const key = createHmac("sha256", config.apiKey).update(`signup:${scope}:${subject}`).digest("hex");
  const max = scope === "email" ? 5 : 30;
  const minSeconds = scope === "email" ? 60 : 0;
  const rows = await getSql()`
    INSERT INTO signup_verification_limits (key_hash) VALUES (${key})
    ON CONFLICT (key_hash) DO UPDATE SET
      window_started_at = CASE WHEN signup_verification_limits.window_started_at <= clock_timestamp() - interval '1 hour'
        THEN clock_timestamp() ELSE signup_verification_limits.window_started_at END,
      attempt_count = CASE WHEN signup_verification_limits.window_started_at <= clock_timestamp() - interval '1 hour'
        THEN 1 ELSE signup_verification_limits.attempt_count + 1 END,
      last_attempt_at = clock_timestamp()
    WHERE signup_verification_limits.last_attempt_at <= clock_timestamp() - (${minSeconds} * interval '1 second')
      AND (signup_verification_limits.window_started_at <= clock_timestamp() - interval '1 hour'
        OR signup_verification_limits.attempt_count < ${max})
    RETURNING key_hash
  `;
  return rows.length > 0;
}

export async function sendSignupVerification(email: string, language: Language, token: string) {
  const config = getEmailConfig();
  const messages = signupVerificationMessages[language];
  const link = `${config.origin}/verify-email#token=${token}`;
  await sendEmail(config, email, messages.emailSubject, messages.emailBody(link), "signup-verification");
}
