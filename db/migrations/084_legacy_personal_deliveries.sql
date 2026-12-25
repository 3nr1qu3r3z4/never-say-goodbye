BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE version = '084_legacy_personal_deliveries') THEN
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'personal_moment_recipients'
      AND column_name = 'sender_display_name' AND data_type = 'text'
  ) THEN
    LOCK TABLE moments, personal_moment_recipients, retained_moment_deliveries,
      moment_audio, moment_videos IN SHARE ROW EXCLUSIVE MODE;
    EXECUTE $migration$
      INSERT INTO retained_moment_deliveries (moment_id, recipient_user_id, sender_display_name)
      SELECT m.id, r.recipient_user_id, r.sender_display_name
      FROM moments m JOIN personal_moment_recipients r ON r.moment_id = m.id
      WHERE m.user_id = r.recipient_user_id AND r.sender_display_name IS NOT NULL
        AND m.kind = 'personal' AND m.audience = 'private' AND m.access_code_hash IS NULL
        AND m.content_json::jsonb <@ '["written"]'::jsonb
        AND COALESCE(m.details_json::jsonb ->> 'photoData', '') = ''
        AND NOT EXISTS (SELECT 1 FROM moment_videos v WHERE v.moment_id = m.id AND v.state = 'attached')
        AND NOT EXISTS (SELECT 1 FROM moment_audio a WHERE a.moment_id = m.id AND a.state = 'attached')
    $migration$;
    EXECUTE $migration$
      UPDATE moments m SET user_id = NULL
      FROM personal_moment_recipients r JOIN retained_moment_deliveries d ON d.moment_id = r.moment_id
      WHERE m.id = r.moment_id AND m.user_id = r.recipient_user_id
        AND d.recipient_user_id = r.recipient_user_id AND d.sender_display_name = r.sender_display_name
    $migration$;
  END IF;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('084_legacy_personal_deliveries')
ON CONFLICT (version) DO NOTHING;
COMMIT;
