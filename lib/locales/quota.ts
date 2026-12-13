import type { Language } from "@/lib/language";

type QuotaKey = "photos" | "stories" | "audioMoments" | "videos" | "futureMomentMakers" | "cannotOpenUntil";

const labels: Record<Language, Record<QuotaKey, string>> = {
  en: {
    photos: "photo", stories: "story", audioMoments: "audio Moment", videos: "video",
    futureMomentMakers: "Future Moment Maker™", cannotOpenUntil: "Cannot Open Until™ Moment",
  },
  es: {
    photos: "fotos", stories: "historias", audioMoments: "momentos de audio", videos: "videos",
    futureMomentMakers: "Future Moment Makers™", cannotOpenUntil: "momentos Cannot Open Until™",
  },
};

export function quotaMessage(key: string, language: Language): string | null {
  if (!Object.hasOwn(labels[language], key)) return null;
  const label = labels[language][key as QuotaKey];
  return language === "en"
    ? `This would exceed your plan's ${label} limit. Manage content or choose an eligible plan.`
    : `Esto superaría el límite de ${label} de tu plan. Administra tu contenido o elige un plan disponible.`;
}
