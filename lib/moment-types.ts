import type { DelayUnit } from "./time-capsule-schedule";

export type MomentKind =
  | "shared"
  | "personal"
  | "cannot-open-until"
  | "future-moment-maker";

export type ContentKind = "photo" | "video" | "voice" | "written";
export type MediaContentKind = Exclude<ContentKind, "written">;
export type Audience = "public" | "connections" | "family" | "private";
export type ReleaseKind = "date" | "occasion";
export type AttachmentNames = Partial<Record<MediaContentKind, string>>;
export type TimeCapsuleRecipientKind = "current" | "future" | "placeholder";
export type InactivityDuration = "" | "30" | "60" | "90" | "180";

export type MomentDraft = {
  title: string;
  story: string;
  tags: string;
  content: ContentKind[];
  attachmentNames: AttachmentNames;
  photoData: string;
  videoUploadId: string;
  audioUploadId?: string;
  dateTaken?: string;
  writtenMessage: string;
  audience: Audience;
  accessCodeRequired: boolean;
  accessCode: string;
  releaseKind: ReleaseKind;
  releaseDate: string;
  occasion: string;
  customOccasionDate: string;
  recipientName: string;
  relationship: string;
  createRecipient: boolean;
  familyPlaceholderId: string;
  personalRecipientKind?: "connection" | "family" | "";
  personalRecipientId?: string;
  timeCapsuleRecipientKind?: TimeCapsuleRecipientKind | "";
  timeCapsuleRecipientId?: string;
  releaseTimezone?: string;
  timeCapsuleReleaseMode?: "date" | "delay";
  releaseTime?: string;
  delayChoice?: string;
  delayAmount?: string;
  delayUnit?: DelayUnit;
  inactivityDuration?: InactivityDuration;
};

export const initialMomentDraft: MomentDraft = {
  title: "",
  story: "",
  tags: "",
  content: [],
  attachmentNames: {},
  photoData: "",
  videoUploadId: "",
  audioUploadId: "",
  dateTaken: "",
  writtenMessage: "",
  audience: "connections",
  accessCodeRequired: false,
  accessCode: "",
  releaseKind: "date",
  releaseDate: "",
  occasion: "18th Birthday",
  customOccasionDate: "",
  recipientName: "",
  relationship: "",
  createRecipient: false,
  familyPlaceholderId: "",
  personalRecipientKind: "connection",
  personalRecipientId: "",
  timeCapsuleRecipientKind: "",
  timeCapsuleRecipientId: "",
  releaseTimezone: "UTC",
  timeCapsuleReleaseMode: "date",
  releaseTime: "00:00",
  delayChoice: "60",
  delayAmount: "1",
  delayUnit: "hours",
  inactivityDuration: "",
};
