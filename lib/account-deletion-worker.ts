import "server-only";

import { getSql } from "@/lib/db";
import { processAccountDeletionMedia } from "@/lib/account-deletion-media";
import { processAccountDeletionBilling } from "@/lib/account-deletion-billing";

export async function processAccountDeletions(requestId: string | null = null) {
  const sql = getSql();
  const requests = await sql`
    SELECT id FROM account_deletion_requests
    WHERE (${requestId}::uuid IS NULL OR id = ${requestId}::uuid)
      AND local_cleanup_at IS NULL AND next_attempt_at <= clock_timestamp()
    ORDER BY next_attempt_at, id LIMIT 10
  ` as { id: string }[];
  let failed = false;
  for (const item of requests) {
    try {
      await sql`SELECT prepare_account_deletion_cleanup(${item.id}::uuid)`;
    } catch (error) {
      failed = true;
      console.error("[account-deletion] Local cleanup failed; it will be retried.", {
        errorType: error instanceof Error ? error.name : "unknown",
      });
      await sql`
        UPDATE account_deletion_requests SET attempts = attempts + 1,
          last_error_code = 'local_cleanup_failed',
          next_attempt_at = clock_timestamp() + LEAST(attempts + 1, 30) * interval '1 minute'
        WHERE id = ${item.id}::uuid AND local_cleanup_at IS NULL
      `;
    }
  }
  const billing = await processAccountDeletionBilling(10, requestId);
  const media = await processAccountDeletionMedia(20, requestId);
  const ready = await sql`
    SELECT r.id FROM account_deletion_requests r
    WHERE (${requestId}::uuid IS NULL OR r.id = ${requestId}::uuid)
      AND r.local_cleanup_at IS NOT NULL AND r.billing_closed_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM account_deletion_media_jobs j WHERE j.request_id = r.id
        AND j.state NOT IN ('completed', 'shared_reference'))
    ORDER BY r.requested_at, r.id LIMIT 10
  ` as { id: string }[];
  for (const item of ready) {
    try {
      await sql`SELECT finalize_account_deletion(${item.id}::uuid)`;
    } catch (error) {
      failed = true;
      console.error("[account-deletion] Finalization failed; it will be retried.", {
        errorType: error instanceof Error ? error.name : "unknown",
      });
    }
  }
  return { failed: failed || billing.failed || media.failed };
}
