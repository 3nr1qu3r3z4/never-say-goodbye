import "server-only";

import { getSql } from "@/lib/db";

export async function recordDeletedUpload(pathname: string) {
  const sql = getSql();
  await sql`
    UPDATE account_deletion_upload_tombstones SET state = 'pending', next_attempt_at = clock_timestamp(),
      lease_token = NULL, lease_expires_at = NULL
    WHERE pathname = ${pathname}
  `;
}
