BEGIN;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN (
    'connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined',
    'legacy_tree_request', 'private_moment_access_request',
    'future_moment_maker_invitation', 'family_placeholder_request',
    'cannot_open_until_received', 'family_shout_out', 'family_update', 'shared_moment',
    'personal_moment_received', 'family_calendar_event'
  )
);

INSERT INTO schema_migrations (version) VALUES ('056_family_calendar_feed_activity')
ON CONFLICT (version) DO NOTHING;
COMMIT;
