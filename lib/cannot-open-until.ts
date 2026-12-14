import "server-only";

import { getSql } from "@/lib/db";
import type { AccessibleMoment } from "@/lib/moment-access";

export function cannotOpenUntilPreviewEnabled(userId: string | null | undefined) {
  return Boolean(userId) && (process.env.CANNOT_OPEN_UNTIL_PREVIEW_USER_IDS ?? "")
    .split(",").some((id) => id.trim() !== "" && id.trim() === userId);
}

export function cannotOpenUntilEnabled(userId?: string | null) {
  return process.env.CANNOT_OPEN_UNTIL_ENABLED === "true" || cannotOpenUntilPreviewEnabled(userId)
    || (Boolean(userId) && (process.env.CANNOT_OPEN_UNTIL_EXISTING_USER_IDS ?? "")
      .split(",").some((id) => id.trim() !== "" && id.trim() === userId));
}

function recipientDeletionGuard(sql: ReturnType<typeof getSql>) {
  if (process.env.ACCOUNT_REMOVAL_RETENTION_ENABLED !== "true") return true;
  return sql.unsafe(`NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id = m.user_id
    AND NOT COALESCE(s.manual_released_at <= d.requested_at OR s.unlock_at <= d.requested_at, FALSE))`);
}

export async function getAccessibleTimeCapsule(viewerId: string | null, momentId: string): Promise<AccessibleMoment | null> {
  if (!viewerId || !cannotOpenUntilEnabled(viewerId)) return null;
  const sql = getSql();
  const deletionGuard = recipientDeletionGuard(sql);
  // Wait for in-flight edits, then read from a fresh statement snapshot.
  const [, moments] = await sql.transaction([
    sql`SELECT s.moment_id FROM cannot_open_until_settings s
      JOIN moments m ON m.id = s.moment_id
      WHERE m.id = ${momentId} AND (m.user_id = ${viewerId} OR s.recipient_user_id = ${viewerId})
      FOR SHARE OF s`,
    sql`
    SELECT m.id, m.audience, m.title, m.story, m.tags,
           m.details_json::jsonb ->> 'writtenMessage' AS "writtenMessage",
           m.details_json::jsonb -> 'attachmentNames' ->> 'photo' AS "photoName",
           m.details_json::jsonb ->> 'photoData' AS "photoData",
           m.details_json::jsonb -> 'attachmentNames' ->> 'video' AS "videoName",
           m.details_json::jsonb -> 'attachmentNames' ->> 'voice' AS "voiceName",
           EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached') AS "hasVideo",
           EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached') AS "hasAudio",
           NULL::text AS "audioRevision",
           COALESCE(m.details_json::jsonb ->> 'photoData', '') <> '' AS "hasPhoto",
           BTRIM(COALESCE(m.details_json::jsonb ->> 'writtenMessage', '')) <> '' AS "hasMessage",
           m.created_at AS "createdAt",
           COALESCE(NULLIF(BTRIM(u.display_name), ''), 'Moment Maker') AS "authorName",
           m.user_id AS "authorId", (m.user_id = ${viewerId}) AS "isAuthor"
    FROM moments m JOIN users u ON u.id = m.user_id
    LEFT JOIN cannot_open_until_settings s ON s.moment_id = m.id
    WHERE m.id = ${momentId} AND m.kind = 'cannot-open-until'
      AND (
        m.user_id = ${viewerId}
        OR (
          m.archived_at IS NULL AND s.status = 'active' AND s.recipient_user_id = ${viewerId}
          AND (s.manual_released_at IS NOT NULL OR s.unlock_at <= clock_timestamp())
          AND ${deletionGuard}
        )
      )
  `,
  ], { isolationLevel: "ReadCommitted" });
  const [moment] = moments as AccessibleMoment[];
  if (moment || process.env.ACCOUNT_REMOVAL_RETENTION_ENABLED !== "true") return moment ?? null;
  const [retained] = await sql`
    SELECT m.id, m.audience, m.title, m.story, m.tags,
      m.details_json::jsonb ->> 'writtenMessage' AS "writtenMessage",
      m.details_json::jsonb -> 'attachmentNames' ->> 'photo' AS "photoName",
      m.details_json::jsonb ->> 'photoData' AS "photoData",
      m.details_json::jsonb -> 'attachmentNames' ->> 'video' AS "videoName",
      m.details_json::jsonb -> 'attachmentNames' ->> 'voice' AS "voiceName",
      EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached') AS "hasVideo",
      EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached') AS "hasAudio",
      NULL::text AS "audioRevision", NULL::text AS "photoRevision",
      COALESCE(m.details_json::jsonb ->> 'photoData', '') <> '' AS "hasPhoto",
      BTRIM(COALESCE(m.details_json::jsonb ->> 'writtenMessage', '')) <> '' AS "hasMessage",
      m.created_at AS "createdAt", r.sender_display_name AS "authorName",
      NULL::text AS "authorId", FALSE AS "isAuthor",
      NULL::text AS "dateTaken", NULL::text AS "photoUploadedAt", NULL::text AS "videoUploadedAt"
    FROM moments m JOIN retained_moment_deliveries r ON r.moment_id = m.id
    WHERE m.id = ${momentId} AND m.user_id IS NULL AND m.kind = 'cannot-open-until'
      AND m.archived_at IS NULL AND r.recipient_user_id = ${viewerId}
  ` as AccessibleMoment[];
  return retained ?? null;
}

export type TimeCapsuleListing = {
  id: string;
  title: string;
  sender: string;
  releaseDate: string;
  releaseTimezone: string;
  unlockAt: string;
  released: boolean;
  releasedByInactivity?: boolean;
};

async function findReceivedTimeCapsules(viewerId: string, momentId: string | null): Promise<TimeCapsuleListing[]> {
  if (!cannotOpenUntilEnabled(viewerId)) return [];
  const sql = getSql();
  const deletionGuard = recipientDeletionGuard(sql);
  const [, moments] = await sql.transaction([
    sql`SELECT s.moment_id FROM cannot_open_until_settings s
      WHERE s.status = 'active' AND s.recipient_user_id = ${viewerId}
        AND (${momentId}::text IS NULL OR s.moment_id = ${momentId})
      ORDER BY s.moment_id FOR SHARE OF s`,
    sql`
    SELECT m.id, m.title, COALESCE(NULLIF(BTRIM(u.display_name), ''), 'Moment Maker') AS sender,
           s.release_date::text AS "releaseDate", s.release_timezone AS "releaseTimezone",
           to_char(s.unlock_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "unlockAt",
           (s.manual_released_at IS NOT NULL OR s.unlock_at <= clock_timestamp()) AS released
    FROM cannot_open_until_settings s
    JOIN moments m ON m.id = s.moment_id
    JOIN users u ON u.id = m.user_id
    WHERE m.kind = 'cannot-open-until' AND m.archived_at IS NULL
      AND s.status = 'active' AND s.recipient_user_id = ${viewerId}
      AND (${momentId}::text IS NULL OR m.id = ${momentId})
      AND ${deletionGuard}
    ORDER BY s.unlock_at, m.id
  `,
  ], { isolationLevel: "ReadCommitted" });
  let listings = moments as TimeCapsuleListing[];
  if (process.env.ACCOUNT_REMOVAL_RETENTION_ENABLED === "true") {
    const retained = await sql`
      SELECT m.id, m.title, r.sender_display_name AS sender,
        s.release_date::text AS "releaseDate", s.release_timezone AS "releaseTimezone",
        to_char(s.unlock_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "unlockAt",
        TRUE AS released, r.released_by_inactivity AS "releasedByInactivity"
      FROM moments m JOIN retained_moment_deliveries r ON r.moment_id = m.id
      JOIN cannot_open_until_settings s ON s.moment_id = m.id
      WHERE m.user_id IS NULL AND m.kind = 'cannot-open-until' AND m.archived_at IS NULL
        AND r.recipient_user_id = ${viewerId}
        AND (${momentId}::text IS NULL OR m.id = ${momentId})
    ` as TimeCapsuleListing[];
    listings = [...new Map([...listings, ...retained].map((item) => [item.id, item])).values()]
      .sort((a, b) => a.unlockAt.localeCompare(b.unlockAt) || a.id.localeCompare(b.id));
  }
  if (process.env.INACTIVITY_RELEASE_ENABLED !== "true" || !listings.length) return listings;
  const releases = await sql`
    SELECT p.moment_id AS id FROM cannot_open_until_inactivity p
    JOIN cannot_open_until_settings s ON s.moment_id = p.moment_id
    JOIN moments m ON m.id = p.moment_id
    WHERE p.released_at IS NOT NULL AND s.recipient_user_id = ${viewerId}
      AND s.status = 'active' AND m.archived_at IS NULL
      AND (${momentId}::text IS NULL OR p.moment_id = ${momentId})
  ` as { id: string }[];
  const releasedIds = new Set(releases.map((release) => release.id));
  return listings.map((listing) => ({
    ...listing,
    releasedByInactivity: listing.releasedByInactivity || releasedIds.has(listing.id),
  }));
}

export async function getReceivedTimeCapsules(viewerId: string): Promise<TimeCapsuleListing[]> {
  return findReceivedTimeCapsules(viewerId, null);
}

export async function getReceivedTimeCapsule(viewerId: string, momentId: string): Promise<TimeCapsuleListing | null> {
  const moments = await findReceivedTimeCapsules(viewerId, momentId);
  return moments[0] ?? null;
}
