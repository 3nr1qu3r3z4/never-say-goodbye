import type { AccessibleMoment } from "@/lib/moment-access";

type Filters = { taken: string; uploaded: string; author: string; topic: string; order: string };

function day(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) ? date.toISOString().slice(0, 10) : "";
}

export function filterMomentsForUs(moments: AccessibleMoment[], filters: Filters) {
  const filtered = moments.filter((moment) =>
    (!filters.taken || moment.dateTaken === filters.taken) &&
    (!filters.uploaded || [moment.photoUploadedAt, moment.videoUploadedAt].some((value) => day(value) === filters.uploaded)) &&
    (!filters.author || moment.authorId === filters.author) &&
    (!filters.topic || moment.tags.toLowerCase().includes(filters.topic.trim().toLowerCase()))
  );
  return filters.order === "oldest" ? filtered.reverse() : filtered;
}
