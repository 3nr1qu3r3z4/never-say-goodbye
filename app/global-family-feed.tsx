"use client";

import { usePathname } from "next/navigation";
import FamilyFeed from "./family-feed";
import type { Language } from "@/lib/language";

const publicPages = new Set([
  "/", "/about", "/what-nsg-offers", "/pricing", "/help", "/legacy-frame",
  "/login", "/signup", "/forgot-password", "/forgot-username", "/reset-password",
  "/profile-preview", "/future-moment-maker", "/bobby-hayes", "/emma-doe", "/james-doe", "/mary-doe",
  "/cannot-open-until/preview",
]);

export default function GlobalFamilyFeed({ language }: { language: Language }) {
  const pathname = usePathname();
  if (!pathname) return null;
  let end = pathname.length;
  while (end > 0 && pathname.charCodeAt(end - 1) === 47) end--;
  const path = pathname.slice(0, end) || "/";
  if (publicPages.has(path) || path === "/moments-for-us" || path === "/moment-maker" || path.startsWith("/moment-maker/")) return null;
  return <FamilyFeed preferOwnedTree={path === "/family-calendar"} language={language} />;
}
