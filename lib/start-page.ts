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

export async function getUserStartPage(userId: string): Promise<string> {
  const sql = getSql();
  const [user] = (await sql`
    SELECT default_start_page AS "defaultStartPage" FROM users WHERE id = ${userId}
  `) as { defaultStartPage: string }[];
  if (!user || !isStartPage(user.defaultStartPage)) {
    throw new Error("Could not determine the account's default start page.");
  }
  return startPagePath(user.defaultStartPage);
}
