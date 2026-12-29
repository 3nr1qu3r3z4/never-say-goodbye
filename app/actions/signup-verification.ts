"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getSql } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { emailPattern } from "@/lib/account-validation";
import { verifySecret } from "@/lib/password";
import { isLanguage } from "@/lib/language";
import { getGuestLanguage } from "@/lib/request-language";
import { signupVerificationMessages } from "@/lib/locales/signup-verification";
import { hashVerificationToken, newVerificationToken, sendSignupVerification, signResendCursor, validResendCursor, verificationRateLimit } from "@/lib/signup-verification";
import { linkConnectedLivesInvitationToUser } from "@/lib/connected-lives-invitations";
import { attributeSignup } from "@/lib/site-analytics";

export type SignupVerificationState = { error?: string; message?: string; success?: boolean; cursor?: string; cursorSignature?: string };

export async function resendSignupVerification(previousState: SignupVerificationState, form: FormData): Promise<SignupVerificationState> {
  const m = signupVerificationMessages[await getGuestLanguage()];
  const rawEmail = form.get("email");
  const password = form.get("password");
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (email.length > 254 || !emailPattern.test(email) || typeof password !== "string" || password.length < 8 || password.length > 128) {
    return { error: m.invalidCredentials };
  }
  try {
    const cursor = validResendCursor(email, password, previousState.cursor, previousState.cursorSignature) ? previousState.cursor : "";
    const continuation = cursor ? { cursor, cursorSignature: previousState.cursorSignature } : {};
    if (!await verificationRateLimit("ip") || !await verificationRateLimit("email", email)) return { ...continuation, error: m.throttled };
    const sql = getSql();
    const candidates = await sql`
      SELECT id, password_hash AS "passwordHash", details->>'preferredLanguage' AS language
      FROM pending_signups WHERE email = ${email} AND expires_at > clock_timestamp() AND id > ${cursor}
      ORDER BY id LIMIT 21
    ` as { id: string; passwordHash: string; language: string }[];
    let match: typeof candidates[number] | undefined;
    for (const candidate of candidates.slice(0, 20)) {
      if (await verifySecret(password, candidate.passwordHash)) {
        match = candidate;
        break;
      }
    }
    if (!match) {
      if (candidates.length > 20) {
        const nextCursor = candidates[19].id;
        return { cursor: nextCursor, cursorSignature: signResendCursor(email, password, nextCursor), message: m.continueSearch };
      }
      return { message: m.resent };
    }
    if (!isLanguage(match.language)) throw new Error("Invalid pending registration language.");
    const verification = newVerificationToken();
    const updated = await sql`
      UPDATE pending_signups SET token_hash = ${verification.hash},
        token_expires_at = LEAST(expires_at, clock_timestamp() + interval '24 hours')
      WHERE id = ${match.id} AND password_hash = ${match.passwordHash} AND expires_at > clock_timestamp()
      RETURNING id
    `;
    if (updated.length) await sendSignupVerification(email, match.language, verification.token);
    return { message: m.resent };
  } catch (error) {
    console.error("[signup-verification] Resend failed.", { errorType: error instanceof Error ? error.name : "unknown" });
    return { error: m.failed };
  }
}

export async function activateSignup(_state: SignupVerificationState, form: FormData): Promise<SignupVerificationState> {
  const m = signupVerificationMessages[await getGuestLanguage()];
  const token = form.get("token");
  const password = form.get("password");
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return { error: m.invalid };
  if (typeof password !== "string" || password.length < 8 || password.length > 128) return { error: m.invalidCredentials };
  let destination = "/dashboard?welcome=1";
  try {
    if (!await verificationRateLimit("verify")) return { error: m.throttled };
    const sql = getSql();
    const tokenHash = hashVerificationToken(token);
    const [pending] = await sql`
      SELECT password_hash AS "passwordHash" FROM pending_signups
      WHERE token_hash = ${tokenHash} AND token_expires_at > clock_timestamp() AND expires_at > clock_timestamp()
    ` as { passwordHash: string }[];
    if (!pending) return { error: m.invalid };
    if (!await verifySecret(password, pending.passwordHash)) return { error: m.invalidCredentials };
    const [activated] = await sql`
      SELECT user_id AS "userId", user_email AS email
      FROM activate_pending_signup(${tokenHash}, ${pending.passwordHash}, ${randomUUID()})
    ` as { userId: string; email: string }[];
    if (!activated) return { error: m.invalid };
    try {
      const invitation = await linkConnectedLivesInvitationToUser(activated.userId, activated.email);
      if (invitation.status !== "none") destination = "/connected-lives/invitation";
      await attributeSignup();
    } catch (error) {
      console.error("[signup-verification] Post-activation processing failed.", { errorType: error instanceof Error ? error.name : "unknown" });
    }
    try {
      await createSession(activated.userId);
    } catch (error) {
      console.error("[signup-verification] Verified sign-in failed.", { errorType: error instanceof Error ? error.name : "unknown" });
      return { success: true };
    }
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505") return { error: m.taken };
    console.error("[signup-verification] Activation failed.", { errorType: error instanceof Error ? error.name : "unknown" });
    return { error: m.failed };
  }
  redirect(destination);
}
