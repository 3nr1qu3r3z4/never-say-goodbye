"use server";

import { createHash, createHmac, randomBytes } from "node:crypto";
import { getSql } from "@/lib/db";
import { hashSecret } from "@/lib/password";
import { emailPattern } from "@/lib/account-validation";
import { getRecoveryConfig, sendRecoveryEmail } from "@/lib/recovery-email";
import { isLanguage } from "@/lib/language";
import { recoveryEmails } from "@/lib/locales/recovery-email";
import { getRequestLanguage } from "@/lib/request-language";
import { recoveryMessages } from "@/lib/locales/recovery";

export type RecoveryState = { error?: string; message?: string };

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function requestRecovery(
  purpose: "username" | "password",
  formData: FormData,
): Promise<RecoveryState> {
  const messages = recoveryMessages[await getRequestLanguage()];
  const rawEmail = formData.get("email");
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (email.length > 254 || !emailPattern.test(email)) {
    return { error: messages.emailInvalid };
  }

  const message =
    purpose === "username"
      ? messages.usernameSent
      : messages.passwordSent;

  let stage = "configuration";
  try {
    const config = getRecoveryConfig();
    const sql = getSql();
    const emailHash = createHmac("sha256", config.rateLimitSecret)
      .update(email)
      .digest("hex");
    stage = "throttling";
    const attempts = await sql`
      INSERT INTO account_recovery_attempts (email_hash, purpose, requested_at)
      VALUES (${emailHash}, ${purpose}, CURRENT_TIMESTAMP)
      ON CONFLICT (email_hash, purpose)
      DO UPDATE SET requested_at = EXCLUDED.requested_at
      WHERE account_recovery_attempts.requested_at < CURRENT_TIMESTAMP - INTERVAL '1 minute'
      RETURNING email_hash
    `;
    if (!attempts.length) {
      console.warn("[account-recovery] Recovery request throttled.", { purpose });
      return { message };
    }

    stage = "account lookup";
    const [user] = (await sql`
      SELECT id, email, username, preferred_language AS "preferredLanguage"
      FROM users
      WHERE LOWER(email) = ${email}
      LIMIT 1
    `) as { id: string; email: string; username: string; preferredLanguage: string }[];
    if (!user) return { message };
    if (!isLanguage(user.preferredLanguage)) {
      throw new Error("Invalid account language for recovery email.");
    }
    const emailMessages = recoveryEmails[user.preferredLanguage];

    if (purpose === "username") {
      stage = "username email";
      await sendRecoveryEmail(
        config,
        user.email,
        emailMessages.usernameSubject,
        emailMessages.usernameText(user.username),
      );
    } else {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = hashToken(token);
      stage = "reset token storage";
      await sql`
        INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
        VALUES (${user.id}, ${tokenHash}, CURRENT_TIMESTAMP + INTERVAL '30 minutes')
        ON CONFLICT (user_id)
        DO UPDATE SET token_hash = EXCLUDED.token_hash,
                      expires_at = EXCLUDED.expires_at,
                      created_at = CURRENT_TIMESTAMP
      `;
      const resetUrl = `${config.origin}/reset-password#token=${token}`;
      stage = "password email";
      await sendRecoveryEmail(
        config,
        user.email,
        emailMessages.passwordSubject,
        emailMessages.passwordText(resetUrl),
      );
    }
    return { message };
  } catch (error) {
    console.error("[account-recovery] Recovery request failed.", {
      purpose,
      stage,
      errorType: error instanceof Error ? error.name : "unknown",
    });
    return { error: messages.requestFailed };
  }
}

export async function recoverUsername(
  _previousState: RecoveryState,
  formData: FormData,
): Promise<RecoveryState> {
  return requestRecovery("username", formData);
}

export async function recoverPassword(
  _previousState: RecoveryState,
  formData: FormData,
): Promise<RecoveryState> {
  return requestRecovery("password", formData);
}

export async function resetPassword(
  _previousState: RecoveryState,
  formData: FormData,
): Promise<RecoveryState> {
  const messages = recoveryMessages[await getRequestLanguage()];
  const token = formData.get("token");
  const password = formData.get("password");
  const confirmation = formData.get("confirmPassword");
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return { error: messages.invalid };
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    return { error: messages.passwordLength };
  }
  if (password !== confirmation) {
    return { error: messages.mismatch };
  }

  let stage = "token lookup";
  try {
    const sql = getSql();
    const tokenHash = hashToken(token);
    const [validToken] = await sql`
      SELECT user_id FROM password_reset_tokens
      WHERE token_hash = ${tokenHash} AND expires_at > CURRENT_TIMESTAMP
    `;
    if (!validToken) return { error: messages.invalid };

    stage = "password hashing";
    const passwordHash = await hashSecret(password);
    stage = "password update";
    const [updated] = await sql`
      WITH consumed AS (
        DELETE FROM password_reset_tokens
        WHERE token_hash = ${tokenHash} AND expires_at > CURRENT_TIMESTAMP
        RETURNING user_id
      ),
      changed AS (
        UPDATE users
        SET password_hash = ${passwordHash}, updated_at = ${new Date().toISOString()}
        FROM consumed
        WHERE users.id = consumed.user_id
        RETURNING users.id
      ),
      revoked AS (
        DELETE FROM sessions
        WHERE user_id IN (SELECT id FROM changed)
        RETURNING user_id
      )
      SELECT id FROM changed
    `;
    if (!updated) return { error: messages.invalid };
    return { message: messages.resetSuccess };
  } catch (error) {
    console.error("[account-recovery] Password reset failed.", {
      stage,
      errorType: error instanceof Error ? error.name : "unknown",
    });
    return { error: messages.requestFailed };
  }
}
