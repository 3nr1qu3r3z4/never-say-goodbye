"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { Language } from "@/lib/language";

const ErrorLanguageContext = createContext<Language | null>(null);

export function ErrorLanguageProvider({ language, children }: { language: Language; children: ReactNode }) {
  return <ErrorLanguageContext.Provider value={language}>{children}</ErrorLanguageContext.Provider>;
}

export function useErrorLanguage() {
  const language = useContext(ErrorLanguageContext);
  if (!language) throw new Error("Error language is unavailable.");
  return language;
}

export function useErrorTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      if (document.title === title) document.title = previous;
    };
  }, [title]);
}
