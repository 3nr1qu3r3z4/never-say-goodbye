import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { getSql } from "@/lib/db";
import { getEmailConfig, sendEmail } from "@/lib/email";
import { isLanguage } from "@/lib/language";

type Notice = {
  id: string;
  email: string;
  language: string;
  kind: "approaching" | "final" | "released";
  isOwner: boolean;
};

const messages = {
  en: {
    approaching: ["Inactivity release reminder", "An opted-in Cannot Open Until message is approaching its inactivity release. Sign in to review it."],
    final: ["Final inactivity release reminder", "An opted-in Cannot Open Until message is near its inactivity release or may already have been released. Sign in to review it."],
    releasedOwner: ["Inactivity release", "An opted-in Cannot Open Until message was released due to account inactivity."],
    releasedRecipient: ["A message has been released", "A Cannot Open Until message was released due to account inactivity. Sign in to view your received messages."],
  },
  es: {
    approaching: ["Recordatorio de liberación por inactividad", "Un mensaje Cannot Open Until seleccionado se acerca a su liberación por inactividad. Inicia sesión para revisarlo."],
    final: ["Último recordatorio de liberación por inactividad", "Un mensaje Cannot Open Until seleccionado está próximo a liberarse por inactividad o ya podría haberse liberado. Inicia sesión para revisarlo."],
    releasedOwner: ["Liberación por inactividad", "Un mensaje Cannot Open Until seleccionado se liberó por inactividad de la cuenta."],
    releasedRecipient: ["Se liberó un mensaje", "Un mensaje Cannot Open Until se liberó por inactividad de la cuenta. Inicia sesión para ver tus mensajes recibidos."],
  },
} as const;

async function deliverNotices(sql: ReturnType<typeof getSql>, kind: "warning" | "release", until: number) {
  let failed = false;
  while (Date.now() < until) {
    const token = randomUUID();
    const notices = await sql`
      WITH eligible AS (
        SELECT n.id FROM cannot_open_until_inactivity_notices n
        JOIN cannot_open_until_inactivity p ON p.moment_id = n.moment_id
        JOIN users owner ON owner.id = p.owner_user_id AND owner.account_status = 'active'
        JOIN moments m ON m.id = p.moment_id AND m.archived_at IS NULL
        JOIN cannot_open_until_settings s ON s.moment_id = p.moment_id AND s.status = 'active'
        WHERE n.sent_at IS NULL AND n.discarded_at IS NULL
          AND (n.claimed_at IS NULL OR n.claimed_at < clock_timestamp() - interval '15 minutes')
          AND p.paused_at IS NULL AND p.enabled AND n.cycle_deadline = p.deadline_at
          AND ((${kind} = 'release' AND n.kind = 'released' AND p.released_at IS NOT NULL)
            OR (${kind} = 'warning' AND n.kind <> 'released' AND p.released_at IS NULL
              AND s.manual_released_at IS NULL AND s.unlock_at > clock_timestamp()))
          AND (n.user_id = p.owner_user_id OR (n.kind = 'released' AND s.recipient_user_id = n.user_id))
        ORDER BY n.id LIMIT 10 FOR UPDATE OF n SKIP LOCKED
      ), claimed AS (
        UPDATE cannot_open_until_inactivity_notices n SET claimed_at = clock_timestamp(), claim_token = ${token}
        FROM eligible WHERE n.id = eligible.id RETURNING n.*
      )
      SELECT claimed.id::text, u.email, u.preferred_language AS language, claimed.kind,
        (claimed.user_id = p.owner_user_id) AS "isOwner"
      FROM claimed JOIN users u ON u.id = claimed.user_id
      JOIN cannot_open_until_inactivity p ON p.moment_id = claimed.moment_id
    ` as Notice[];
    if (!notices.length) break;
    await Promise.all(notices.map(async (notice) => {
      try {
        if (!isLanguage(notice.language)) throw new Error("Invalid account language.");
        const email = messages[notice.language];
        const copy = notice.kind === "released"
          ? notice.isOwner ? email.releasedOwner : email.releasedRecipient
          : email[notice.kind];
        const config = getEmailConfig();
        await sendEmail(config, notice.email, copy[0], `${copy[1]}\n\n${config.origin}/cannot-open-until${notice.isOwner ? "" : "/inbox"}`, "inactivity-release", `nsg-inactivity-${notice.id}`);
        await sql`UPDATE cannot_open_until_inactivity_notices SET attempted_at = clock_timestamp(),
          sent_at = clock_timestamp(), claim_token = NULL
          WHERE id = ${notice.id}::bigint AND claim_token = ${token} AND sent_at IS NULL`;
      } catch (error) {
        console.error("[inactivity-release] Notice delivery failed.", { errorType: error instanceof Error ? error.name : "unknown" });
        await sql`UPDATE cannot_open_until_inactivity_notices SET attempted_at = clock_timestamp(), claim_token = NULL
          WHERE id = ${notice.id}::bigint AND claim_token = ${token} AND sent_at IS NULL`;
        failed = true;
      }
    }));
  }
  return failed;
}

export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[inactivity-release] CRON_SECRET is not configured.");
    return new Response("Inactivity release is not configured.", { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (process.env.INACTIVITY_RELEASE_ENABLED !== "true") return new Response(null, { status: 204 });

  const sql = getSql();
  let failed = false;
  const until = Date.now() + 20_000;
  await sql`
    INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline)
    SELECT p.moment_id, p.owner_user_id, warning.kind, p.deadline_at
    FROM cannot_open_until_inactivity p
    JOIN users u ON u.id = p.owner_user_id AND u.account_status = 'active'
    JOIN moments m ON m.id = p.moment_id AND m.user_id = p.owner_user_id AND m.archived_at IS NULL
    JOIN cannot_open_until_settings s ON s.moment_id = p.moment_id AND s.status = 'active'
    CROSS JOIN (VALUES ('approaching', 7), ('final', 1)) AS warning(kind, days_before)
    WHERE p.enabled AND p.paused_at IS NULL AND p.released_at IS NULL
      AND s.manual_released_at IS NULL AND s.unlock_at > clock_timestamp()
      AND clock_timestamp() >= p.deadline_at - make_interval(days => warning.days_before)
    ON CONFLICT DO NOTHING
  `;
  if (await deliverNotices(sql, "warning", until)) failed = true;
  let cursor = "";
  for (;;) {
    const owners = await sql`
      SELECT DISTINCT p.owner_user_id AS id
      FROM cannot_open_until_inactivity p
      JOIN users u ON u.id = p.owner_user_id AND u.account_status = 'active'
      JOIN moments m ON m.id = p.moment_id AND m.user_id = p.owner_user_id AND m.archived_at IS NULL
      JOIN cannot_open_until_settings s ON s.moment_id = p.moment_id AND s.status = 'active'
      WHERE p.enabled AND p.paused_at IS NULL AND p.released_at IS NULL AND p.deadline_at <= clock_timestamp()
        AND s.manual_released_at IS NULL AND s.unlock_at > clock_timestamp() AND p.owner_user_id > ${cursor}
      ORDER BY p.owner_user_id LIMIT 100
    ` as { id: string }[];
    if (!owners.length) break;
    for (const owner of owners) {
      try {
        await sql`SELECT release_inactive_time_capsules(${owner.id})`;
      } catch (error) {
        console.error("[inactivity-release] Release processing failed.", { errorType: error instanceof Error ? error.name : "unknown" });
        failed = true;
      }
    }
    cursor = owners[owners.length - 1].id;
  }

  await sql`
    UPDATE cannot_open_until_inactivity_notices n SET discarded_at = clock_timestamp()
    FROM cannot_open_until_inactivity p
    WHERE n.moment_id = p.moment_id AND n.kind <> 'released' AND n.sent_at IS NULL
      AND n.discarded_at IS NULL AND (NOT p.enabled OR n.cycle_deadline <> p.deadline_at)
  `;
  if (await deliverNotices(sql, "release", Math.max(until, Date.now() + 10_000))) failed = true;
  return failed ? new Response("Some inactivity operations failed and will be retried.", { status: 500 }) : new Response(null, { status: 204 });
}
