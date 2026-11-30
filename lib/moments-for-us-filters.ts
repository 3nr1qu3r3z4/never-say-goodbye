import type { ScrapbookMemory } from "@/lib/scrapbook-types";
import { validCalendarDate } from "@/lib/family-calendar";

export type ScrapbookOrder = "newest" | "oldest" | "taken" | "uploaded";
type Filters = { author: string; topic: string; order: ScrapbookOrder };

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

export function filterMomentsForUs(moments: ScrapbookMemory[], filters: Filters) {
  const filtered = moments.filter((moment) =>
    (!filters.author || moment.authorId === filters.author) &&
    (!filters.topic || moment.tags.toLowerCase().includes(filters.topic.trim().toLowerCase()))
  );
  if (filters.order === "oldest") return filtered.reverse();
  if (filters.order === "taken" || filters.order === "uploaded") {
    const order = filters.order;
    return filtered.sort((a, b) => {
      const aDate = sortDate(a, order);
      const bDate = sortDate(b, order);
      if (aDate === null) return bDate === null ? 0 : 1;
      if (bDate === null) return -1;
      return bDate - aDate;
    });
  }
  return filtered;
}
