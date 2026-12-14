import { connection } from "next/server";
import { processAccountDeletions } from "@/lib/account-deletion-worker";

export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[account-deletion] CRON_SECRET is not configured.");
    return new Response("Account deletion cleanup is not configured.", { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await processAccountDeletions();
  if (result.failed) return new Response("Account deletion cleanup will be retried.", { status: 500 });
  return new Response(null, { status: 204 });
}
