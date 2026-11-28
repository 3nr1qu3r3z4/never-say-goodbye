BEGIN;

CREATE OR REPLACE FUNCTION enforce_membership_quota(
  p_owner TEXT, p_policies JSONB, p_operation TEXT, p_moment_id TEXT,
  p_kind TEXT, p_story TEXT, p_photo TEXT, p_audio TEXT, p_video TEXT
) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_membership TEXT;
  v_policy JSONB;
  v_item moments%ROWTYPE;
  v_photo INTEGER := 0;
  v_story INTEGER := 0;
  v_audio INTEGER := 0;
  v_video INTEGER := 0;
  v_capsule INTEGER := 0;
  v_current INTEGER;
  v_limit INTEGER;
  v_entry RECORD;
BEGIN
  SELECT membership INTO v_membership FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membership account is unavailable'; END IF;
  IF v_membership IN ('tier-2', 'tier-3') OR NOT EXISTS (
    SELECT 1 FROM beta_access_reviews WHERE user_id = p_owner AND status = 'not-grandfathered'
  ) THEN RETURN; END IF;
  v_policy := p_policies -> v_membership;
  IF v_policy IS NULL OR NOT (v_policy ?& ARRAY['photos', 'stories', 'audioMoments', 'videos', 'cannotOpenUntil'])
      OR v_policy -> 'videos' ->> 'kind' IS DISTINCT FROM 'total'
      OR NOT (v_policy -> 'videos' ? 'total') THEN
    RAISE EXCEPTION 'Membership quota policy is unavailable';
  END IF;

  IF p_operation = 'publish' THEN
    v_photo := CASE WHEN p_photo = 'replace' THEN 1 ELSE 0 END;
    v_story := CASE WHEN COALESCE(p_story, '') ~ '[^[:space:]]' THEN 1 ELSE 0 END;
    v_audio := CASE WHEN p_audio = 'replace' THEN 1 ELSE 0 END;
    v_video := CASE WHEN p_video = 'replace' THEN 1 ELSE 0 END;
    v_capsule := CASE WHEN p_kind = 'cannot-open-until' THEN 1 ELSE 0 END;
  ELSIF p_operation IN ('restore', 'edit') THEN
    SELECT * INTO v_item FROM moments WHERE id = p_moment_id AND user_id = p_owner FOR UPDATE;
    IF NOT FOUND THEN RETURN; END IF;
    IF p_operation = 'restore' AND v_item.archived_at IS NULL THEN RETURN; END IF;
    IF p_operation = 'edit' AND v_item.archived_at IS NOT NULL THEN RETURN; END IF;
    IF p_operation = 'restore' THEN
      v_photo := CASE WHEN COALESCE(v_item.details_json::jsonb ->> 'photoData', '') <> '' THEN 1 ELSE 0 END;
      v_story := CASE WHEN v_item.story ~ '[^[:space:]]' THEN 1 ELSE 0 END;
      v_audio := (SELECT COUNT(*)::int FROM moment_audio WHERE moment_id = v_item.id AND state = 'attached');
      v_video := (SELECT COUNT(*)::int FROM moment_videos WHERE moment_id = v_item.id AND state = 'attached');
      v_capsule := CASE WHEN v_item.kind = 'cannot-open-until' THEN 1 ELSE 0 END;
    ELSE
      v_photo := CASE WHEN p_photo = 'replace' AND COALESCE(v_item.details_json::jsonb ->> 'photoData', '') = '' THEN 1 ELSE 0 END;
      v_story := CASE WHEN COALESCE(p_story, '') ~ '[^[:space:]]' AND v_item.story !~ '[^[:space:]]' THEN 1 ELSE 0 END;
      v_audio := CASE WHEN p_audio = 'replace' AND NOT EXISTS (
        SELECT 1 FROM moment_audio WHERE moment_id = v_item.id AND state = 'attached') THEN 1 ELSE 0 END;
      v_video := CASE WHEN p_video = 'replace' AND NOT EXISTS (
        SELECT 1 FROM moment_videos WHERE moment_id = v_item.id AND state = 'attached') THEN 1 ELSE 0 END;
    END IF;
  ELSE
    RAISE EXCEPTION 'Unknown membership quota operation';
  END IF;

  FOR v_entry IN SELECT * FROM (VALUES
    ('photos', v_photo), ('stories', v_story), ('audioMoments', v_audio),
    ('videos', v_video), ('cannotOpenUntil', v_capsule)
  ) AS increments(feature, amount) WHERE amount > 0 LOOP
    v_limit := CASE WHEN v_entry.feature = 'videos' THEN (v_policy -> 'videos' ->> 'total')::integer
      ELSE (v_policy ->> v_entry.feature)::integer END;
    IF v_limit IS NULL THEN CONTINUE; END IF;
    CASE v_entry.feature
      WHEN 'photos' THEN SELECT COUNT(*)::int INTO v_current FROM moments
        WHERE user_id = p_owner AND archived_at IS NULL AND COALESCE(details_json::jsonb ->> 'photoData', '') <> '';
      WHEN 'stories' THEN SELECT COUNT(*)::int INTO v_current FROM moments
        WHERE user_id = p_owner AND archived_at IS NULL AND story ~ '[^[:space:]]';
      WHEN 'audioMoments' THEN SELECT COUNT(*)::int INTO v_current FROM moment_audio a JOIN moments m ON m.id = a.moment_id
        WHERE m.user_id = p_owner AND m.archived_at IS NULL AND a.state = 'attached';
      WHEN 'videos' THEN SELECT COUNT(*)::int INTO v_current FROM moment_videos v JOIN moments m ON m.id = v.moment_id
        WHERE m.user_id = p_owner AND m.archived_at IS NULL AND v.state = 'attached';
      WHEN 'cannotOpenUntil' THEN SELECT COUNT(*)::int INTO v_current FROM moments
        WHERE user_id = p_owner AND archived_at IS NULL AND kind = 'cannot-open-until';
    END CASE;
    IF v_current + v_entry.amount > v_limit THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'NSG_MEMBERSHIP_QUOTA:' || v_entry.feature;
    END IF;
  END LOOP;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('039_membership_quotas')
ON CONFLICT (version) DO NOTHING;

COMMIT;
