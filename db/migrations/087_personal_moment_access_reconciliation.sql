BEGIN;

LOCK TABLE public.moments, public.personal_moment_recipients, public.retained_moment_deliveries,
  public.moment_audio, public.moment_videos IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE legacy_remaining BOOLEAN;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.schema_migrations WHERE version = '084_legacy_personal_deliveries') THEN
    RAISE EXCEPTION 'Legacy delivery reconciliation 084 is required first';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.personal_moment_recipients'::regclass
      AND attname = 'sender_display_name' AND NOT attisdropped
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_attribute
      WHERE attrelid = 'public.personal_moment_recipients'::regclass
        AND attname = 'sender_display_name' AND atttypid = 'text'::regtype AND NOT attisdropped
    ) THEN
      RAISE EXCEPTION 'Unexpected legacy sender attribution column type';
    END IF;
    EXECUTE $check$
      SELECT EXISTS (
        SELECT 1 FROM public.moments m
        JOIN public.personal_moment_recipients r ON r.moment_id = m.id
        WHERE m.user_id = r.recipient_user_id AND r.sender_display_name IS NOT NULL
          AND m.kind = 'personal' AND m.audience = 'private' AND m.access_code_hash IS NULL
          AND m.content_json::jsonb <@ '["written"]'::jsonb
          AND COALESCE(m.details_json::jsonb ->> 'photoData', '') = ''
          AND NOT EXISTS (SELECT 1 FROM public.moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached')
          AND NOT EXISTS (SELECT 1 FROM public.moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached')
      )
    $check$ INTO legacy_remaining;
    IF legacy_remaining THEN
      RAISE EXCEPTION 'Unreconciled legacy Personal Moment deliveries require review';
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_language l ON l.oid = p.prolang
    WHERE p.oid = pg_catalog.to_regprocedure('public.personal_moment_recipient_has_access(text,text)')
      AND pg_catalog.md5(pg_catalog.replace(p.prosrc, chr(13) || chr(10), chr(10))) IN (
        'c322357b99ca3f934b4cef94b1e9d64b', 'f6cfe194b12b9cac9cceb65ae7bd1f75'
      )
      AND l.lanname = 'sql' AND p.prokind = 'f' AND p.prorettype = 'boolean'::regtype
      AND p.proargnames = ARRAY['p_moment', 'p_viewer']::text[] AND p.pronargdefaults = 0
      AND NOT p.proisstrict AND NOT p.proretset AND p.procost = 100 AND p.prorows = 0 AND p.prosupport = 0
      AND p.provolatile = 's' AND NOT p.prosecdef AND p.proparallel = 'u'
      AND NOT p.proleakproof AND p.proconfig IS NULL AND p.proacl IS NULL
  ) THEN
    RAISE EXCEPTION 'Personal Moment access function does not match a reviewed baseline';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.personal_moment_recipient_has_access(p_moment TEXT, p_viewer TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM personal_moment_recipients r JOIN moments m ON m.id = r.moment_id
    WHERE m.id = p_moment AND r.recipient_user_id = p_viewer AND m.user_id <> p_viewer
      AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
      AND m.access_code_hash IS NULL
      AND m.content_json::jsonb <@ '["written", "photo", "voice", "video"]'::jsonb
      AND (
        (r.relationship_kind = 'connection' AND (r.preserved_after_connection_removal OR EXISTS (
          SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
            AND (r.relationship_id IS NULL OR c.id = r.relationship_id)
            AND ((c.owner_user_id = m.user_id AND c.connected_user_id = p_viewer)
              OR (c.connected_user_id = m.user_id AND c.owner_user_id = p_viewer)))))
        OR (r.relationship_kind = 'family' AND EXISTS (
          SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON a.tree_id = b.tree_id
          WHERE a.user_id = m.user_id AND b.user_id = p_viewer
            AND (r.relationship_id IS NULL OR a.tree_id = r.relationship_id)))
      )
  );
$$;

INSERT INTO public.schema_migrations (version) VALUES ('087_personal_moment_access_reconciliation')
ON CONFLICT (version) DO NOTHING;
COMMIT;
