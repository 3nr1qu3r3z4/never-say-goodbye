import type { ScrapbookMemory } from "@/lib/scrapbook-types";
import { validCalendarDate } from "@/lib/family-calendar";

export type ScrapbookOrder = "newest" | "oldest" | "taken" | "uploaded";

function uploadTime(value: string | null) {
  if (!value || !validCalendarDate(value.slice(0, 10))) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function sortDate(moment: ScrapbookMemory, order: "taken" | "uploaded") {
  if (order === "taken") {
    return moment.dateTaken && validCalendarDate(moment.dateTaken)
      ? Date.parse(`${moment.dateTaken}T00:00:00Z`) : null;
  }
  const dates = [uploadTime(moment.photoUploadedAt), uploadTime(moment.videoUploadedAt)]
    .filter((time): time is number => time !== null);
  return dates.length ? Math.max(...dates) : null;
}

export function sortMomentsForUs(moments: ScrapbookMemory[], order: ScrapbookOrder) {
  const sorted = [...moments];
  if (order === "oldest") return sorted.reverse();
  if (order === "taken" || order === "uploaded") {
    return sorted.sort((a, b) => {
      const aDate = sortDate(a, order);
      const bDate = sortDate(b, order);
      if (aDate === null) return bDate === null ? 0 : 1;
      if (bDate === null) return -1;
      return bDate - aDate;
    });
  }
  return sorted;
}
