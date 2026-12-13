import "server-only";

import { getEmailConfig, sendEmail } from "@/lib/email";

export function getRecoveryConfig() {
  const rateLimitSecret = process.env.RECOVERY_RATE_LIMIT_SECRET;
  if (!rateLimitSecret || rateLimitSecret.length < 32) {
    throw new Error("Account recovery is not configured.");
  }
  return { ...getEmailConfig(), rateLimitSecret };
}

export async function sendRecoveryEmail(
  config: ReturnType<typeof getRecoveryConfig>,
  to: string,
  subject: string,
  text: string,
) {
  await sendEmail(config, to, subject, text, "account-recovery");
}
