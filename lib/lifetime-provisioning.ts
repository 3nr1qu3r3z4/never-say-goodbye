import "server-only";

import { requireFounder } from "@/lib/admin";
import { getSql } from "@/lib/db";

export async function provisionLegacyForever(userId: string, username: string, membership: string) {
  const founder = await requireFounder();
  if (process.env.MEMBERSHIP_LIFETIME_PROVISIONING_ENABLED !== "true") {
    throw new Error("Lifetime provisioning is not enabled.");
  }
  if (!userId.trim() || userId.length > 200 || !username.trim() || !membership.trim()) {
    throw new Error("Lifetime provisioning requires a reviewed account.");
  }
  const sql = getSql();
  const [row] = await sql`
    SELECT provision_reviewed_legacy_forever(${userId}, ${founder.id}, ${username}, ${membership}) AS result
  ` as { result: string }[];
  if (!row || (row.result !== "provisioned" && row.result !== "already_active" &&
      row.result !== "review_changed" && row.result !== "account_missing")) {
    throw new Error("Lifetime provisioning returned an unexpected result.");
  }
  return row.result;
}
