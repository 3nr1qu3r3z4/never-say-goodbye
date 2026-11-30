export function formatActivityTime(value: string, timeZone: string | null, now: number) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "Date unavailable";
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 2 * 86400) {
    const unit = seconds >= 86400 ? ["day", 86400] as const
      : seconds >= 3600 ? ["hour", 3600] as const : ["minute", 60] as const;
    const count = Math.floor(seconds / unit[1]);
    return `${count} ${unit[0]}${count === 1 ? "" : "s"} ago`;
  }
  const zone = timeZone ?? "UTC";
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, month: "short", day: "numeric", year: "numeric",
  }).format(timestamp);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hour: "numeric", minute: "2-digit",
  }).format(timestamp);
  return `${date} · ${time}`;
}
