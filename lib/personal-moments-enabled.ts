import "server-only";

export function personalMomentSendingEnabled(_userId?: string | null) {
  void _userId;
  return process.env.PERSONAL_MOMENT_SENDING_ENABLED !== "false";
}

export function personalMomentMediaEnabled(userId?: string | null) {
  return personalMomentSendingEnabled(userId) && process.env.PERSONAL_MOMENT_MEDIA_ENABLED !== "false";
}
