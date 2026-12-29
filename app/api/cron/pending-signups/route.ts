import { connection } from "next/server";
import { getSql } from "@/lib/db";

export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[pending-signups] CRON_SECRET is not configured.");
    return new Response("Retention is not configured.", { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const sql = getSql();
  await sql.transaction([
    sql`DELETE FROM pending_signups WHERE expires_at <= clock_timestamp()`,
    sql`DELETE FROM signup_verification_limits WHERE last_attempt_at < clock_timestamp() - interval '24 hours'`,
  ]);
  return new Response(null, { status: 204 });
}
