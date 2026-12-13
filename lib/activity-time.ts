import type { Language } from "@/lib/language";

export function formatActivityTime(value: string, timeZone: string | null, now: number, language: Language = "en") {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return language === "es" ? "Fecha no disponible" : "Date unavailable";
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 60) return language === "es" ? "Ahora mismo" : "Just now";
  if (seconds < 2 * 86400) {
    const unit = seconds >= 86400 ? ["day", 86400] as const
      : seconds >= 3600 ? ["hour", 3600] as const : ["minute", 60] as const;
    const count = Math.floor(seconds / unit[1]);
    if (language === "es") {
      const names = { day: ["día", "días"], hour: ["hora", "horas"], minute: ["minuto", "minutos"] };
      return `hace ${count} ${names[unit[0]][count === 1 ? 0 : 1]}`;
    }
    return `${count} ${unit[0]}${count === 1 ? "" : "s"} ago`;
  }
  const zone = timeZone ?? "UTC";
  const locale = language === "es" ? "es-ES" : "en-US";
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: zone, month: "short", day: "numeric", year: "numeric",
  }).format(timestamp);
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: zone, hour: "numeric", minute: "2-digit",
  }).format(timestamp);
  return `${date} · ${time}`;
}
