"use client";

import type { Language } from "@/lib/language";
import { legacyTreeTemplate, legacyTreeText } from "@/lib/locales/legacy-tree";

export default function FamilyDateLink({ treeId, type, id, name, language = "en" }: {
  treeId: string;
  type: "user" | "placeholder" | "future";
  id: string;
  name: string;
  language?: Language;
}) {
  const text = (value: string) => legacyTreeText(language, value);
  return (
    <a href={`#family-dates-${encodeURIComponent(treeId)}`}
      aria-label={legacyTreeTemplate(language, "Edit dates for {name}", { name })}
      onClick={() => window.dispatchEvent(new CustomEvent("nsg:edit-family-dates", { detail: { treeId, type, id } }))}
      className="mt-2 inline-flex min-h-11 items-center text-xs font-medium text-[color:var(--nsg-accent-light)] underline underline-offset-4">
      {text("📅 Edit Dates")}
    </a>
  );
}
