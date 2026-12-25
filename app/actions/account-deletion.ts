"use server";

import { after } from "next/server";
import { clearCurrentSessionCookie, getCurrentSessionHash, getCurrentUser } from "@/lib/auth";
import { processAccountDeletions } from "@/lib/account-deletion-worker";
import { getSql } from "@/lib/db";
import { verifySecret } from "@/lib/password";

export type AccountDeletionState = {
  status?: "invalid" | "incorrectPassword" | "unavailable" | "requiresReview" | "requiresTransfer" | "unknown" | "submitted";
};

export async function requestAccountDeletion(
  _previous: AccountDeletionState,
  formData: FormData,
): Promise<AccountDeletionState> {
  if (process.env.ACCOUNT_DELETION_ENABLED !== "true" ||
      process.env.ACCOUNT_REMOVAL_RETENTION_ENABLED !== "true") {
    return { status: "unavailable" };
  }
  if (formData.get("confirmation") !== "DELETE MY ACCOUNT") return { status: "invalid" };
  const password = formData.get("password");
  if (typeof password !== "string" || !password || password.length > 128) {
    return { status: "incorrectPassword" };
  }
  const user = await getCurrentUser();
  const sessionHash = await getCurrentSessionHash();
  if (!user || !sessionHash) return { status: "unavailable" };
  const sql = getSql();
  const [credentials] = await sql`
    SELECT password_hash AS "passwordHash" FROM users WHERE id = ${user.id}
  ` as { passwordHash: string }[];
  if (!credentials || !(await verifySecret(password, credentials.passwordHash))) {
    return { status: "incorrectPassword" };
  }

  let requestId: string;
  try {
    const [request] = await sql`
      SELECT request_account_deletion(${user.id}, ${sessionHash}, ${credentials.passwordHash}) AS id
    ` as { id: string }[];
    if (!request?.id) throw new Error("Deletion request returned no identifier.");
    requestId = request.id;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "NSG01") {
      return { status: "requiresReview" };
    }
    if (error && typeof error === "object" && "code" in error && error.code === "NSG02") {
      return { status: "requiresTransfer" };
    }
    console.error("[account-deletion] The request outcome could not be confirmed.");
    return { status: "unknown" };
  }
  after(async () => {
    try {
      await processAccountDeletions(requestId);
    } catch (error) {
      console.error("[account-deletion] Immediate processing failed; scheduled cleanup will retry.", {
        errorType: error instanceof Error ? error.name : "unknown",
      });
    }
  });
  await clearCurrentSessionCookie();
  return { status: "submitted" };
}
