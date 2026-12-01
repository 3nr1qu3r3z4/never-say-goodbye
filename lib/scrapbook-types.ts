import type { AccessibleMoment } from "@/lib/moment-access";

export type HonoredMemory = {
  source: "honored-life";
  id: string;
  treeId: string;
  title: string;
  story: string;
  hasPhoto: boolean;
  photoRevision: string;
  authorId: string | null;
  authorName: string | null;
  createdAt: string;
  tags: string;
  dateTaken: null;
  photoUploadedAt: null;
  videoUploadedAt: null;
};

export type ScrapbookMemory = (AccessibleMoment & { source: "moment" }) | HonoredMemory;
