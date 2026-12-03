import "server-only";

import { getSql } from "@/lib/db";

export type EditableFutureMoment = {
  id: string;
  futureId: string;
  title: string;
  story: string;
  tags: string;
  updatedAt: string;
  hasMessage: boolean;
  hasPhoto: boolean;
  hasAudio: boolean;
  hasVideo: boolean;
};

export async function getEditableFutureMoment(ownerId: string, momentId: string, futureId: string | null = null) {
  const [moment] = await getSql()`
    SELECT m.id, f.id AS "futureId", m.title, m.story, m.tags, m.updated_at AS "updatedAt",
      BTRIM(COALESCE(m.details_json::jsonb ->> 'writtenMessage', '')) <> '' AS "hasMessage",
      COALESCE(m.details_json::jsonb ->> 'photoData', '') <> '' AS "hasPhoto",
      EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached') AS "hasAudio",
      EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached') AS "hasVideo"
    FROM moments m JOIN future_moment_makers f ON f.id = m.future_moment_maker_id
    WHERE m.id = ${momentId} AND m.user_id = ${ownerId} AND m.kind = 'future-moment-maker'
      AND m.archived_at IS NULL AND f.owner_user_id = ${ownerId}
      AND f.status = 'awaiting-claim' AND f.archived_at IS NULL
      AND (${futureId}::text IS NULL OR f.id = ${futureId})
  ` as EditableFutureMoment[];
  return moment ?? null;
}
