import "server-only";

import { getSql } from "@/lib/db";
import { momentsForUsEnabled } from "@/lib/moments-for-us-enabled";

export const startPages = [
  { value: "moments-for-us", label: "Moments for Us™" },
  { value: "my-legacy", label: "My Legacy™" },
  { value: "family-tree", label: "Family Tree™" },
] as const;

export type StartPage = (typeof startPages)[number]["value"];

export function isStartPage(value: unknown): value is StartPage {
  return startPages.some((page) => page.value === value);
}

export function startPagePath(page: StartPage): string {
  switch (page) {
    case "moments-for-us":
      return momentsForUsEnabled() ? "/moments-for-us" : "/dashboard";
    case "my-legacy":
      return "/dashboard";
    case "family-tree":
      return "/legacy-tree";
  }
}

export async function getUserStartPage(userId: string, sql = getSql()): Promise<string> {
  // Temporary: Neon HTTP queries use the same client but may use different database sessions.
  if (process.env.VERCEL_ENV === "preview" &&
      process.env.VERCEL_GIT_COMMIT_REF === "feature/smt-academy-lesson-1") {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("Cannot identify the database endpoint.");
    const endpointLabelMatchesPreview = new URL(connectionString).hostname.split(".")[0] === "ep-green-leaf-beegbdza-pooler";
    const [identity] = (await sql`
      SELECT current_database() AS "databaseName", current_user AS "databaseUser",
             current_schema() AS "currentSchema",
             EXISTS (
               SELECT 1 FROM pg_catalog.pg_attribute
               WHERE attrelid = to_regclass('users')
                 AND attname = 'default_start_page' AND attnum > 0 AND NOT attisdropped
             ) AS "columnExists"
    `) as {
      databaseName: string; databaseUser: string; currentSchema: string | null;
      columnExists: boolean;
    }[];
    if (!identity) throw new Error("Could not determine the Preview database identity.");
    console.info("[auth] Preview database identity.", {
      databaseName: identity.databaseName,
      databaseUser: identity.databaseUser,
      currentSchema: identity.currentSchema,
      columnExists: identity.columnExists,
      endpointLabelMatchesPreview,
    });
  }
  const [user] = (await sql`
    SELECT default_start_page AS "defaultStartPage" FROM users WHERE id = ${userId}
  `) as { defaultStartPage: string }[];
  if (!user || !isStartPage(user.defaultStartPage)) {
    throw new Error("Could not determine the account's default start page.");
  }
  return startPagePath(user.defaultStartPage);
}
