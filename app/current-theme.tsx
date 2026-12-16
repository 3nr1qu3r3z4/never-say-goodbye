import { getCurrentUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/entitlements";
import { isSiteTheme } from "@/lib/site-themes";
import ThemeSync from "./theme-sync";

export default async function CurrentTheme() {
  const user = await getCurrentUser();
  const theme = user?.siteTheme ?? "classic";
  if (!isSiteTheme(theme)) {
    console.error("[appearance] Unrecognized saved site theme:", theme);
    throw new Error("Your saved site theme is not recognized.");
  }
  const available = !user || theme === "classic" || (await getEntitlements(user.id)).currentThemes.includes(theme);
  return <ThemeSync theme={available ? theme : "classic"} />;
}
