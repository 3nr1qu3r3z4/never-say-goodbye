import "server-only";

import { cookies, headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { resolveLanguage } from "@/lib/language";

export const languageCookieName = "nsg_language";

export async function getGuestLanguage() {
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  return resolveLanguage(null, cookieStore.get(languageCookieName)?.value, requestHeaders.get("accept-language"));
}

export async function getRequestLanguage() {
  const user = await getCurrentUser();
  if (user) return user.preferredLanguage;
  return getGuestLanguage();
}
