import "server-only";

import { BlobNotFoundError, del } from "@vercel/blob";
import { getSql } from "@/lib/db";

type MediaJob = {
  requestId: string;
  mediaKind: "audio" | "video";
  mediaId: string;
  pathname: string;
  leaseToken: string;
};

export async function processAccountDeletionMedia(limit = 20, requestId: string | null = null) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("Invalid account deletion media batch size.");
  }
  const sql = getSql();
  let processed = 0;
  let failed = false;
  for (let i = 0; i < limit; i += 1) {
    const [job] = await sql`
      WITH due AS (
        SELECT request_id, media_kind, media_id FROM account_deletion_media_jobs
        WHERE (${requestId}::uuid IS NULL OR request_id = ${requestId}::uuid)
          AND ((state = 'pending' AND next_attempt_at <= clock_timestamp())
          OR (state = 'processing' AND lease_expires_at <= clock_timestamp()))
        ORDER BY next_attempt_at, request_id, media_kind, media_id
        FOR UPDATE SKIP LOCKED LIMIT 1
      )
      UPDATE account_deletion_media_jobs j SET state = 'processing',
        attempts = attempts + 1, lease_token = gen_random_uuid(),
        lease_expires_at = clock_timestamp() + interval '10 minutes'
      FROM due
      WHERE j.request_id = due.request_id AND j.media_kind = due.media_kind AND j.media_id = due.media_id
      RETURNING j.request_id AS "requestId", j.media_kind AS "mediaKind", j.media_id AS "mediaId",
        j.pathname, j.lease_token AS "leaseToken"
    ` as MediaJob[];
    if (!job) break;
    try {
      const [reference] = await sql`
        SELECT EXISTS (
          SELECT 1 FROM moment_audio WHERE pathname = ${job.pathname}
          UNION ALL SELECT 1 FROM moment_videos WHERE pathname = ${job.pathname}
        ) AS referenced
      ` as { referenced: boolean }[];
      if (!reference || typeof reference.referenced !== "boolean") {
        throw new Error("Media reference check failed.");
      }
      if (!reference.referenced) {
        try {
          await del(job.pathname);
        } catch (error) {
          if (!(error instanceof BlobNotFoundError)) throw error;
        }
      }
      const completed = await sql`
        UPDATE account_deletion_media_jobs SET state = ${reference.referenced ? "shared_reference" : "completed"},
          lease_token = NULL, lease_expires_at = NULL, last_error_code = NULL
        WHERE request_id = ${job.requestId}::uuid AND media_kind = ${job.mediaKind}
          AND media_id = ${job.mediaId} AND state = 'processing' AND lease_token = ${job.leaseToken}::uuid
        RETURNING media_id
      `;
      if (completed.length !== 1) throw new Error("Media cleanup lease was lost.");
      processed += 1;
    } catch (error) {
      failed = true;
      console.error("[account-deletion] Media cleanup failed; it will be retried.", {
        errorType: error instanceof Error ? error.name : "unknown",
      });
      await sql`
        UPDATE account_deletion_media_jobs SET state = 'pending', lease_token = NULL, lease_expires_at = NULL,
          last_error_code = 'blob_cleanup_failed',
          next_attempt_at = clock_timestamp() + LEAST(attempts, 30) * interval '1 minute'
        WHERE request_id = ${job.requestId}::uuid AND media_kind = ${job.mediaKind}
          AND media_id = ${job.mediaId} AND state = 'processing' AND lease_token = ${job.leaseToken}::uuid
      `;
    }
  }
  for (let i = 0; i < limit; i += 1) {
    const [job] = await sql`
      WITH due AS (
        SELECT pathname FROM account_deletion_upload_tombstones
        WHERE (state = 'pending' AND next_attempt_at <= clock_timestamp())
          OR (state = 'processing' AND lease_expires_at <= clock_timestamp())
        ORDER BY next_attempt_at, pathname FOR UPDATE SKIP LOCKED LIMIT 1
      )
      UPDATE account_deletion_upload_tombstones t SET state = 'processing', attempts = attempts + 1,
        lease_token = gen_random_uuid(), lease_expires_at = clock_timestamp() + interval '10 minutes'
      FROM due WHERE t.pathname = due.pathname
      RETURNING t.pathname, t.lease_token AS "leaseToken"
    ` as { pathname: string; leaseToken: string }[];
    if (!job) break;
    try {
      const [reference] = await sql`
        SELECT EXISTS (
          SELECT 1 FROM moment_audio WHERE pathname = ${job.pathname}
          UNION ALL SELECT 1 FROM moment_videos WHERE pathname = ${job.pathname}
        ) AS referenced
      ` as { referenced: boolean }[];
      if (!reference || typeof reference.referenced !== "boolean") throw new Error("Media reference check failed.");
      if (!reference.referenced) {
        try {
          await del(job.pathname);
        } catch (error) {
          if (!(error instanceof BlobNotFoundError)) throw error;
        }
      }
      await sql`
        UPDATE account_deletion_upload_tombstones SET state = 'waiting', lease_token = NULL, lease_expires_at = NULL
        WHERE pathname = ${job.pathname} AND state = 'processing' AND lease_token = ${job.leaseToken}::uuid
      `;
      processed += 1;
    } catch (error) {
      failed = true;
      console.error("[account-deletion] Late upload cleanup failed; it will be retried.", {
        errorType: error instanceof Error ? error.name : "unknown",
      });
      await sql`
        UPDATE account_deletion_upload_tombstones SET state = 'pending', lease_token = NULL,
          lease_expires_at = NULL, next_attempt_at = clock_timestamp() + LEAST(attempts, 30) * interval '1 minute'
        WHERE pathname = ${job.pathname} AND state = 'processing' AND lease_token = ${job.leaseToken}::uuid
      `;
    }
  }
  return { processed, failed };
}
