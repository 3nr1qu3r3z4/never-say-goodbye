import "server-only";

export function personalMomentSendingEnabled(userId?: string | null) {
  return process.env.PERSONAL_MOMENT_SENDING_ENABLED === "true" ||
    (Boolean(userId) && (process.env.PERSONAL_MOMENT_PREVIEW_USER_IDS ?? "")
      .split(",").some((id) => id.trim() !== "" && id.trim() === userId));
}

export function personalMomentMediaEnabled(userId?: string | null) {
  return personalMomentSendingEnabled(userId) && process.env.PERSONAL_MOMENT_MEDIA_ENABLED === "true";
}
