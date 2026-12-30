import "server-only";

import { neon } from "@neondatabase/serverless";

export function getSql() {
  const useDefaultDatabase = process.env.VERCEL_ENV === "production"
    || (!process.env.VERCEL_ENV && process.env.NODE_ENV === "development");
  const connectionString = useDefaultDatabase
    ? process.env.DATABASE_URL
    : process.env.CLAIM_PREVIEW_DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      useDefaultDatabase
        ? "Database is not configured. Set DATABASE_URL to a managed PostgreSQL connection string."
        : "The isolated replacement preview database is not configured.",
    );
  }
  return neon(connectionString);
}
