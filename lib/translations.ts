import type { Language } from "@/lib/language";
import { en } from "@/lib/locales/en";
import { es } from "@/lib/locales/es";

type WidenStrings<T> = { [K in keyof T]: T[K] extends string ? string : WidenStrings<T[K]> };
export type Translation = WidenStrings<typeof en>;

const translations: Record<Language, Translation> = { en, es };

export function getTranslations(language: Language): Translation {
  return translations[language];
}
