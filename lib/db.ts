import "server-only";

import { neon } from "@neondatabase/serverless";

export function getSql() {
  const connectionString = process.env.CLAIM_PREVIEW_DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "The isolated replacement preview database is not configured.",
    );
  }
  return neon(connectionString);
}
