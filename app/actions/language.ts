"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { isLanguage, type Language } from "@/lib/language";
import { getRequestLanguage, languageCookieName } from "@/lib/request-language";
import { getTranslations } from "@/lib/translations";

export type LanguageResult = { error?: string; savedLanguage?: Language };

export async function saveLanguage(
  _previous: LanguageResult,
  formData: FormData,
): Promise<LanguageResult> {
  const language = formData.get("language");
  const messages = getTranslations(await getRequestLanguage()).languageSettings;
  if (!isLanguage(language)) return { error: messages.invalid };

  const user = await getCurrentUser();
  if (user) {
    const sql = getSql();
    const [updated] = await sql`
      UPDATE users SET preferred_language = ${language}, updated_at = ${new Date().toISOString()}
      WHERE id = ${user.id}
      RETURNING id
    `;
    if (!updated) return { error: messages.missingProfile };
  }

  const cookieStore = await cookies();
  cookieStore.set(languageCookieName, language, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  });
  revalidatePath("/", "layout");
  return { savedLanguage: language };
}
