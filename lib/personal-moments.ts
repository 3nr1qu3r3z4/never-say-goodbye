import "server-only";

import { getSql } from "@/lib/db";

export type PersonalMoment = {
  id: string;
  title: string;
  story: string;
  tags: string;
  writtenMessage: string | null;
  photoData: string | null;
  hasPhoto: boolean;
  hasAudio: boolean;
  hasVideo: boolean;
  authorName: string;
  recipientName: string;
  isAuthor: boolean;
  createdAt: string;
};

export async function getPersonalMoments(viewerId: string, momentId: string | null = null, includePhoto = false) {
  const sql = getSql();
  const moments = await sql`
    SELECT m.id, m.title, m.story, m.tags,
      m.details_json::jsonb ->> 'writtenMessage' AS "writtenMessage",
      CASE WHEN ${includePhoto}::boolean THEN m.details_json::jsonb ->> 'photoData' END AS "photoData",
      COALESCE(m.details_json::jsonb ->> 'photoData', '') <> '' AS "hasPhoto",
      EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached') AS "hasAudio",
      EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached') AS "hasVideo",
      author.display_name AS "authorName", recipient.display_name AS "recipientName",
      (m.user_id = ${viewerId}) AS "isAuthor", m.created_at AS "createdAt"
    FROM moments m JOIN personal_moment_recipients r ON r.moment_id = m.id
    JOIN users author ON author.id = m.user_id
    JOIN users recipient ON recipient.id = r.recipient_user_id
    WHERE (${momentId}::text IS NULL OR m.id = ${momentId})
      AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
      AND m.access_code_hash IS NULL
      AND m.content_json::jsonb <@ '["written", "photo", "voice", "video"]'::jsonb
      AND (m.user_id = ${viewerId} OR personal_moment_recipient_has_access(m.id, ${viewerId}))
    ORDER BY m.created_at DESC, m.id DESC
  ` as PersonalMoment[];
  if (process.env.ACCOUNT_REMOVAL_RETENTION_ENABLED !== "true") return moments;
  const retained = await sql`
    SELECT m.id, m.title, m.story, m.tags,
      m.details_json::jsonb ->> 'writtenMessage' AS "writtenMessage",
      CASE WHEN ${includePhoto}::boolean THEN m.details_json::jsonb ->> 'photoData' END AS "photoData",
      COALESCE(m.details_json::jsonb ->> 'photoData', '') <> '' AS "hasPhoto",
      EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached') AS "hasAudio",
      EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached') AS "hasVideo",
      r.sender_display_name AS "authorName", recipient.display_name AS "recipientName",
      FALSE AS "isAuthor", m.created_at AS "createdAt"
    FROM moments m JOIN retained_moment_deliveries r ON r.moment_id = m.id
    JOIN users recipient ON recipient.id = r.recipient_user_id
    WHERE r.recipient_user_id = ${viewerId} AND m.user_id IS NULL
      AND (${momentId}::text IS NULL OR m.id = ${momentId})
      AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
      AND m.access_code_hash IS NULL
      AND m.content_json::jsonb <@ '["written", "photo", "voice", "video"]'::jsonb
    ORDER BY m.created_at DESC, m.id DESC
  ` as PersonalMoment[];
  return [...new Map([...moments, ...retained].map((item) => [item.id, item])).values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

export async function getAccessiblePersonalMoment(viewerId: string | null, momentId: string, includePhoto = false) {
  if (!viewerId) return null;
  const [moment] = await getPersonalMoments(viewerId, momentId, includePhoto);
  return moment ?? null;
}
