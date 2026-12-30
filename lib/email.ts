import "server-only";

export type EmailConfig = {
  apiKey: string;
  from: string;
  origin: string;
};

export function getEmailConfig(): EmailConfig {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? process.env.RECOVERY_FROM_EMAIL;
  const appUrl = process.env.VERCEL_ENV === "preview"
    ? process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`
    : process.env.APP_URL;
  if (!apiKey || !from || !appUrl) {
    throw new Error("Email delivery is not configured.");
  }
  const url = new URL(appUrl);
  if (
    (url.protocol !== "https:" &&
      !(process.env.NODE_ENV !== "production" && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error("Application URL is invalid.");
  }
  return { apiKey, from, origin: url.origin };
}

export async function sendEmail(
  config: EmailConfig,
  to: string,
  subject: string,
  text: string,
  logPrefix: "account-recovery" | "connected-lives-invitation" | "inactivity-release" | "account-email-change" | "signup-verification",
  idempotencyKey?: string,
) {
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify({ from: config.from, to: [to], subject, text }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    console.error(`[${logPrefix}] Email delivery request failed.`);
    throw new Error("Email delivery failed.");
  }
  if (!response.ok) {
    console.error(`[${logPrefix}] Email delivery rejected.`, {
      status: response.status,
    });
    throw new Error("Email delivery failed.");
  }
}
