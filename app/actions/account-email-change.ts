"use server";

import { createHash, randomBytes } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { getEmailConfig, sendEmail } from "@/lib/email";
import { emailPattern } from "@/lib/account-validation";
import { verifySecret } from "@/lib/password";
import { accountEmailChangeMessages } from "@/lib/locales/account-email-change";
import { getRequestLanguage } from "@/lib/request-language";

export type AccountEmailChangeState = { error?: string; success?: boolean };

export async function requestAccountEmailChange(_state: AccountEmailChangeState, form: FormData): Promise<AccountEmailChangeState> {
  const user = await getCurrentUser();
  const m = accountEmailChangeMessages[user?.preferredLanguage ?? await getRequestLanguage()];
  if (!user || process.env.INACTIVITY_RELEASE_ENABLED !== "true") return { error: m.failed };
  const rawEmail = form.get("email");
  const password = form.get("password");
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (email.length > 254 || !emailPattern.test(email) || email === user.email.toLowerCase() ||
      typeof password !== "string" || password.length > 128 || !password.length) return { error: m.invalid };

  const sql = getSql();
  let tokenHash = "";
  try {
    const config = getEmailConfig();
    const attempts = await sql`
      INSERT INTO account_email_change_attempts (user_id, attempted_at) VALUES (${user.id}, clock_timestamp())
      ON CONFLICT (user_id) DO UPDATE SET attempted_at = EXCLUDED.attempted_at
      WHERE account_email_change_attempts.attempted_at < clock_timestamp() - interval '1 minute'
      RETURNING user_id
    `;
    if (!attempts.length) return { error: m.throttled };
    const [account] = await sql`SELECT email, password_hash AS "passwordHash" FROM users WHERE id = ${user.id} AND account_status = 'active'` as { email: string; passwordHash: string }[];
    if (!account || !await verifySecret(password, account.passwordHash)) return { error: m.invalid };
    const taken = await sql`SELECT id FROM users WHERE lower(email) = ${email} LIMIT 1`;
    if (taken.length) return { error: m.invalid };

    await sendEmail(config, account.email,
      user.preferredLanguage === "es" ? "Solicitud de cambio de correo" : "Email change requested",
      user.preferredLanguage === "es" ? "Se solicitó cambiar el correo de tu cuenta. Si no fuiste tú, restablece tu contraseña de inmediato." : "A change to your account email was requested. If this was not you, reset your password immediately.",
      "account-email-change");
    const token = randomBytes(32).toString("base64url");
    tokenHash = createHash("sha256").update(token).digest("hex");
    const inserted = await sql`
      INSERT INTO account_email_change_requests (user_id, old_email, password_hash, new_email, token_hash, expires_at)
      SELECT id, email, password_hash, ${email}, ${tokenHash}, clock_timestamp() + interval '30 minutes'
      FROM users WHERE id = ${user.id} AND email = ${account.email}
        AND password_hash = ${account.passwordHash} AND account_status = 'active'
      ON CONFLICT (user_id) DO UPDATE SET old_email = EXCLUDED.old_email,
        password_hash = EXCLUDED.password_hash, new_email = EXCLUDED.new_email,
        token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at
      RETURNING user_id
    `;
    if (!inserted.length) return { error: m.failed };
    const link = `${config.origin}/email-preferences/confirm#token=${token}`;
    await sendEmail(config, email,
      user.preferredLanguage === "es" ? "Confirma tu nuevo correo" : "Confirm your new email",
      user.preferredLanguage === "es" ? `Confirma tu nuevo correo mientras tienes sesión iniciada. El enlace caduca en 30 minutos:\n\n${link}` : `Confirm your new email while signed in. This link expires in 30 minutes:\n\n${link}`,
      "account-email-change");
    return { success: true };
  } catch (error) {
    console.error("[account-email-change] Request failed.", { errorType: error instanceof Error ? error.name : "unknown" });
    if (tokenHash) await sql`DELETE FROM account_email_change_requests WHERE user_id = ${user.id} AND token_hash = ${tokenHash}`;
    return { error: m.failed };
  }
}

export async function confirmAccountEmailChange(_state: AccountEmailChangeState, form: FormData): Promise<AccountEmailChangeState> {
  const user = await getCurrentUser();
  const m = accountEmailChangeMessages[user?.preferredLanguage ?? await getRequestLanguage()];
  const token = form.get("token");
  if (!user || process.env.INACTIVITY_RELEASE_ENABLED !== "true" || typeof token !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(token)) return { error: m.invalidLink };
  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const [result] = await getSql()`SELECT confirm_account_email_change(${user.id}, ${tokenHash}) AS changed` as { changed: boolean }[];
    return result?.changed ? { success: true } : { error: m.invalidLink };
  } catch (error) {
    console.error("[account-email-change] Confirmation failed.", { errorType: error instanceof Error ? error.name : "unknown" });
    return { error: m.failed };
  }
}
