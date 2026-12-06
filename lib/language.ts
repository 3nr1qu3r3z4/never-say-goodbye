export const supportedLanguages = ["en", "es"] as const;
export type Language = (typeof supportedLanguages)[number];
export const languageNames: Record<Language, string> = { en: "English", es: "Español" };

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && supportedLanguages.some((language) => language === value);
}

export function detectBrowserLanguage(acceptLanguage: string | null): Language {
  const firstLanguage = acceptLanguage?.split(",", 1)[0]?.split(";", 1)[0]?.trim().toLowerCase();
  return firstLanguage && /^es(?:-|$)/.test(firstLanguage) ? "es" : "en";
}

export function resolveLanguage(
  accountLanguage: Language | null,
  visitorLanguage: unknown,
  acceptLanguage: string | null,
): Language {
  if (accountLanguage) return accountLanguage;
  if (isLanguage(visitorLanguage)) return visitorLanguage;
  return detectBrowserLanguage(acceptLanguage);
}
