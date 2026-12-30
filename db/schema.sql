CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  username TEXT NOT NULL DEFAULT ('member_' || replace(gen_random_uuid()::text, '-', '')),
  password_hash TEXT NOT NULL,
  first_name TEXT NOT NULL,
  middle_name TEXT,
  last_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  display_style TEXT NOT NULL CHECK (display_style IN ('full-name', 'first-last', 'custom')),
  membership TEXT NOT NULL CHECK (membership IN ('free', 'tier-2', 'tier-3')),
  site_theme TEXT NOT NULL DEFAULT 'classic',
  theme_access_grandfathered BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_language VARCHAR(2) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'es')),
  time_zone TEXT,
  default_start_page TEXT NOT NULL DEFAULT 'moments-for-us' CHECK (default_start_page IN ('moments-for-us', 'my-legacy', 'family-tree')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'inactive', 'memorialized', 'frozen')),
  discoverability TEXT NOT NULL DEFAULT 'searchable' CHECK (discoverability IN ('private', 'searchable', 'public')),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  public_profile_photo BOOLEAN NOT NULL DEFAULT TRUE,
  public_profile_bio BOOLEAN NOT NULL DEFAULT TRUE,
  public_birthplace BOOLEAN NOT NULL DEFAULT FALSE,
  public_location BOOLEAN NOT NULL DEFAULT TRUE,
  public_shared_moments BOOLEAN NOT NULL DEFAULT TRUE,
  public_connected_lives BOOLEAN NOT NULL DEFAULT TRUE,
  public_legacy_tree BOOLEAN NOT NULL DEFAULT TRUE,
  public_future_moment_makers BOOLEAN NOT NULL DEFAULT FALSE,
  public_personal_moments BOOLEAN NOT NULL DEFAULT FALSE,
  private_moment_access_requests BOOLEAN NOT NULL DEFAULT TRUE,
  tree_participation TEXT NOT NULL DEFAULT 'owner',
  family_contributions BOOLEAN NOT NULL DEFAULT TRUE,
  connected_life_contributions BOOLEAN NOT NULL DEFAULT TRUE,
  require_moment_approval BOOLEAN NOT NULL DEFAULT TRUE,
  profile_photo_data TEXT,
  bio TEXT NOT NULL DEFAULT '',
  descriptor_one TEXT NOT NULL DEFAULT '',
  descriptor_two TEXT NOT NULL DEFAULT '',
  descriptor_three TEXT NOT NULL DEFAULT '',
  birthplace TEXT,
  location TEXT,
  personal_motto TEXT,
  birth_date DATE,
  birth_year INTEGER CHECK (birth_year BETWEEN 1000 AND 9999),
  memorial_date DATE,
  share_birthday BOOLEAN NOT NULL DEFAULT FALSE,
  share_birthday_year BOOLEAN NOT NULL DEFAULT FALSE,
  birthday_reminder_dismissed_at TIMESTAMPTZ,
  share_anniversary BOOLEAN NOT NULL DEFAULT FALSE,
  share_memorial_date BOOLEAN NOT NULL DEFAULT FALSE,
  share_relationship_milestones BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique_idx ON users (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique_idx ON users (LOWER(username));

CREATE TABLE IF NOT EXISTS beta_access_reviews (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('grandfathered', 'not-grandfathered')),
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS site_analytics_visitors (
  visitor_id TEXT PRIMARY KEY,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  signup_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS site_analytics_visitors_last_seen_idx
  ON site_analytics_visitors (last_seen_at);

CREATE TABLE IF NOT EXISTS site_analytics_visitor_days (
  visitor_id TEXT NOT NULL REFERENCES site_analytics_visitors(visitor_id) ON DELETE CASCADE,
  visit_date DATE NOT NULL,
  PRIMARY KEY (visitor_id, visit_date)
);
CREATE INDEX IF NOT EXISTS site_analytics_visitor_days_date_idx
  ON site_analytics_visitor_days (visit_date);

CREATE TABLE IF NOT EXISTS site_analytics_daily (
  visit_date DATE PRIMARY KEY,
  visits BIGINT NOT NULL DEFAULT 0 CHECK (visits >= 0)
);

CREATE TABLE IF NOT EXISTS email_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  new_connection_requests BOOLEAN NOT NULL DEFAULT TRUE,
  connection_request_accepted BOOLEAN NOT NULL DEFAULT TRUE,
  new_photo_shared BOOLEAN NOT NULL DEFAULT TRUE,
  new_video_shared BOOLEAN NOT NULL DEFAULT TRUE,
  new_audio_message_shared BOOLEAN NOT NULL DEFAULT TRUE,
  shared_moments BOOLEAN NOT NULL DEFAULT TRUE,
  legacy_successor_updates BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS profile_visits (
  viewer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visit_date DATE NOT NULL DEFAULT ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date),
  PRIMARY KEY (viewer_user_id, profile_user_id, visit_date),
  CHECK (viewer_user_id <> profile_user_id)
);
CREATE INDEX IF NOT EXISTS profile_visits_date_idx ON profile_visits (visit_date);

CREATE TABLE IF NOT EXISTS account_status_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  previous_status TEXT NOT NULL CHECK (previous_status IN ('active', 'inactive', 'memorialized', 'frozen')),
  new_status TEXT NOT NULL CHECK (new_status IN ('active', 'inactive', 'memorialized', 'frozen')),
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  changed_by_database_role TEXT NOT NULL DEFAULT CURRENT_USER,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (previous_status <> new_status)
);
CREATE INDEX IF NOT EXISTS account_status_history_user_idx
  ON account_status_history (user_id, changed_at, id);

CREATE OR REPLACE FUNCTION record_account_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO account_status_history (user_id, previous_status, new_status)
  VALUES (NEW.id, OLD.account_status, NEW.account_status);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_account_status_history ON users;
CREATE TRIGGER users_account_status_history
  AFTER UPDATE OF account_status ON users
  FOR EACH ROW
  WHEN (OLD.account_status IS DISTINCT FROM NEW.account_status)
  EXECUTE FUNCTION record_account_status_change();

CREATE TABLE IF NOT EXISTS admin_account_restrictions (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK (state IN ('suspended', 'banned')),
  reason TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS admin_account_actions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  target_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  reason TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS admin_account_warnings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  target_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  issued_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  notify_member BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS membership_allowances (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  photos INTEGER,
  stories INTEGER,
  audio_moments INTEGER,
  videos INTEGER,
  cannot_open_until INTEGER,
  future_moment_makers INTEGER,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS membership_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  previous_membership TEXT NOT NULL,
  new_membership TEXT NOT NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS weekly_moment_maker_settings (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  profile_count INTEGER NOT NULL DEFAULT 6 CHECK (profile_count BETWEEN 0 AND 100)
);

INSERT INTO weekly_moment_maker_settings (singleton, profile_count)
VALUES (TRUE, 6)
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS weekly_moment_maker_weeks (
  week_start DATE PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS weekly_moment_maker_selections (
  week_start DATE NOT NULL REFERENCES weekly_moment_maker_weeks(week_start) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position > 0),
  PRIMARY KEY (week_start, user_id),
  UNIQUE (week_start, position)
);
CREATE INDEX IF NOT EXISTS weekly_moment_maker_selections_user_idx
  ON weekly_moment_maker_selections (user_id, week_start DESC);

CREATE OR REPLACE FUNCTION get_weekly_moment_makers()
RETURNS TABLE (
  "id" TEXT,
  "displayName" TEXT,
  "descriptorOne" TEXT,
  "descriptorTwo" TEXT,
  "descriptorThree" TEXT,
  "location" TEXT,
  "profilePhoto" TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
  current_week DATE := date_trunc('week', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date;
  configured_count INTEGER;
BEGIN
  PERFORM pg_advisory_xact_lock(734210013);
  SELECT s.profile_count INTO STRICT configured_count
  FROM weekly_moment_maker_settings AS s
  WHERE s.singleton = TRUE;

  IF NOT EXISTS (
    SELECT 1 FROM weekly_moment_maker_weeks AS w WHERE w.week_start = current_week
  ) THEN
    INSERT INTO weekly_moment_maker_weeks (week_start) VALUES (current_week);

    INSERT INTO weekly_moment_maker_selections (week_start, user_id, position)
    SELECT current_week, candidates.id, row_number() OVER (
      ORDER BY candidates.last_featured ASC NULLS FIRST, candidates.created_at, candidates.id
    )::integer
    FROM (
      SELECT u.id, u.created_at, history.last_featured
      FROM users AS u
      LEFT JOIN (
        SELECT selection.user_id, MAX(selection.week_start) AS last_featured
        FROM weekly_moment_maker_selections AS selection
        GROUP BY selection.user_id
      ) AS history ON history.user_id = u.id
      WHERE u.featured = TRUE
        AND u.discoverability IN ('searchable', 'public')
        AND (history.last_featured IS NULL OR history.last_featured < current_week - 28)
      ORDER BY history.last_featured ASC NULLS FIRST, u.created_at, u.id
      LIMIT configured_count
    ) AS candidates;
  END IF;

  RETURN QUERY
  SELECT u.id,
         COALESCE(NULLIF(BTRIM(u.display_name), ''), 'Moment Maker'),
         COALESCE(u.descriptor_one, ''),
         COALESCE(u.descriptor_two, ''),
         COALESCE(u.descriptor_three, ''),
         CASE WHEN u.public_location THEN COALESCE(u.location, '') ELSE '' END,
         CASE WHEN u.public_profile_photo THEN NULLIF(u.profile_photo_data, '') ELSE NULL END
  FROM weekly_moment_maker_selections AS selection
  JOIN users AS u ON u.id = selection.user_id
  WHERE selection.week_start = current_week
    AND u.featured = TRUE
    AND u.discoverability IN ('searchable', 'public')
  ORDER BY selection.position;
END;
$$;

CREATE TABLE IF NOT EXISTS legacy_frame_interests (
  email TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS legacy_frame_interests_email_unique_idx
  ON legacy_frame_interests (LOWER(email));

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS account_recovery_attempts (
  email_hash TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('username', 'password')),
  requested_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (email_hash, purpose)
);

CREATE TABLE IF NOT EXISTS legacy_trees (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS legacy_tree_members (
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'contributor', 'member')),
  relationship TEXT NOT NULL DEFAULT 'Family Member',
  line_partner_type TEXT,
  line_partner_id TEXT,
  allow_milestone_admin BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TEXT NOT NULL,
  CHECK ((line_partner_type IS NULL AND line_partner_id IS NULL) OR
         (line_partner_type IS NOT NULL AND line_partner_type IN ('member', 'placeholder', 'future') AND line_partner_id IS NOT NULL)),
  PRIMARY KEY (tree_id, user_id)
);
CREATE INDEX IF NOT EXISTS legacy_tree_members_user_idx ON legacy_tree_members(user_id);

CREATE TABLE IF NOT EXISTS family_placeholders (
  id TEXT PRIMARY KEY,
  legacy_tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  line_partner_type TEXT,
  line_partner_id TEXT,
  birth_year INTEGER,
  death_year INTEGER,
  birth_date DATE,
  memorial_date DATE,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((line_partner_type IS NULL AND line_partner_id IS NULL) OR
         (line_partner_type IS NOT NULL AND line_partner_type IN ('member', 'placeholder', 'future') AND line_partner_id IS NOT NULL)),
  CHECK (birth_year IS NULL OR birth_year BETWEEN 1000 AND 9999),
  CHECK (death_year IS NULL OR death_year BETWEEN 1000 AND 9999),
  CHECK (
    birth_year IS NULL OR death_year IS NULL OR death_year >= birth_year
  )
);
CREATE INDEX IF NOT EXISTS family_placeholders_tree_idx
  ON family_placeholders(legacy_tree_id, created_at);

CREATE TABLE IF NOT EXISTS honored_lives (
  family_placeholder_id TEXT UNIQUE REFERENCES family_placeholders(id) ON DELETE SET NULL,
  passing_date DATE,
  short_story TEXT NOT NULL DEFAULT '',
  profile_photo_data TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  contributor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  show_on_tree BOOLEAN NOT NULL DEFAULT TRUE,
  id TEXT PRIMARY KEY,
  name TEXT,
  relationship TEXT,
  birth_date DATE,
  birth_year INTEGER,
  death_year INTEGER,
  memorial_date DATE,
  detached_notes TEXT,
  detached_notes_visible BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT honored_lives_detached_details_check
    CHECK (family_placeholder_id IS NOT NULL OR (name IS NOT NULL AND relationship IS NOT NULL))
);

CREATE OR REPLACE FUNCTION honored_life_assign_id()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS NULL THEN NEW.id := NEW.family_placeholder_id; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS honored_life_assign_id_before_insert ON honored_lives;
CREATE TRIGGER honored_life_assign_id_before_insert
  BEFORE INSERT ON honored_lives FOR EACH ROW EXECUTE FUNCTION honored_life_assign_id();

CREATE OR REPLACE FUNCTION honored_life_initialize_details()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE honored_lives h SET
    name = p.name, relationship = p.relationship, birth_date = p.birth_date,
    birth_year = p.birth_year, death_year = p.death_year, memorial_date = p.memorial_date
  FROM family_placeholders p
  WHERE h.id = NEW.id AND h.family_placeholder_id = p.id AND h.name IS NULL;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS honored_life_initialize_details_after_insert ON honored_lives;
CREATE CONSTRAINT TRIGGER honored_life_initialize_details_after_insert
  AFTER INSERT ON honored_lives DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION honored_life_initialize_details();

CREATE OR REPLACE FUNCTION preserve_honored_life_before_placeholder_delete()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM honored_lives WHERE family_placeholder_id = OLD.id)
    AND EXISTS (SELECT 1 FROM legacy_trees WHERE id = OLD.legacy_tree_id)
    AND EXISTS (SELECT 1 FROM users WHERE id = OLD.created_by_user_id)
    AND EXISTS (
    SELECT 1 FROM legacy_tree_members WHERE tree_id = OLD.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = OLD.id
    UNION ALL
    SELECT 1 FROM family_placeholders WHERE legacy_tree_id = OLD.legacy_tree_id AND id <> OLD.id AND line_partner_type = 'placeholder' AND line_partner_id = OLD.id
    UNION ALL
    SELECT 1 FROM future_moment_makers WHERE legacy_tree_id = OLD.legacy_tree_id AND line_partner_type = 'placeholder' AND line_partner_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Cannot remove a tree entry while others are positioned relative to it';
  END IF;
  UPDATE honored_lives SET
    name = COALESCE(name, OLD.name), relationship = COALESCE(relationship, OLD.relationship),
    birth_date = CASE WHEN name IS NULL THEN OLD.birth_date ELSE birth_date END,
    birth_year = CASE WHEN name IS NULL THEN OLD.birth_year ELSE birth_year END,
    death_year = CASE WHEN name IS NULL THEN OLD.death_year ELSE death_year END,
    memorial_date = CASE WHEN name IS NULL THEN OLD.memorial_date ELSE memorial_date END,
    detached_notes = OLD.notes, detached_notes_visible = COALESCE(contributor_user_id = OLD.created_by_user_id, FALSE),
    show_on_tree = FALSE
  WHERE family_placeholder_id = OLD.id;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS preserve_honored_life_before_placeholder_delete ON family_placeholders;
CREATE TRIGGER preserve_honored_life_before_placeholder_delete
  BEFORE DELETE ON family_placeholders FOR EACH ROW EXECUTE FUNCTION preserve_honored_life_before_placeholder_delete();

CREATE TABLE IF NOT EXISTS legacy_successors (
  id TEXT PRIMARY KEY,
  legacy_tree_id TEXT REFERENCES legacy_trees(id) ON DELETE SET NULL,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  successor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  successor_name TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'successor',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'revoked', 'designated')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (owner_user_id != successor_user_id)
);
CREATE INDEX IF NOT EXISTS legacy_successors_tree_idx ON legacy_successors(legacy_tree_id);
CREATE INDEX IF NOT EXISTS legacy_successors_user_idx ON legacy_successors(successor_user_id);
CREATE UNIQUE INDEX IF NOT EXISTS legacy_successors_owner_designated_idx
  ON legacy_successors(owner_user_id) WHERE status = 'designated';

CREATE TABLE IF NOT EXISTS connected_lives (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  connected_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  relationship_type TEXT CHECK (
    relationship_type IN ('family', 'close_friend', 'mentor', 'other', 'parent', 'child', 'sibling', 'spouse_partner')
  ),
  accepted_at TIMESTAMPTZ,
  relationship_subject_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  anniversary_date DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (owner_user_id != connected_user_id)
);
CREATE INDEX IF NOT EXISTS connected_lives_owner_idx ON connected_lives(owner_user_id, status);
CREATE INDEX IF NOT EXISTS connected_lives_connected_idx ON connected_lives(connected_user_id, status);

CREATE TABLE IF NOT EXISTS connected_lives_invitations (
  id TEXT PRIMARY KEY,
  inviter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitee_email TEXT NOT NULL CHECK (char_length(invitee_email) BETWEEN 3 AND 254),
  invitee_email_normalized TEXT NOT NULL,
  personal_message TEXT CHECK (personal_message IS NULL OR char_length(personal_message) <= 500),
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'signed_up', 'accepted', 'declined', 'expired', 'cancelled')),
  email_status TEXT NOT NULL DEFAULT 'not_sent'
    CHECK (email_status IN ('not_sent', 'sending', 'sent', 'failed')),
  recipient_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  connection_id TEXT UNIQUE REFERENCES connected_lives(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  signed_up_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  declined_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  history_cleared_at TIMESTAMPTZ
    CHECK (history_cleared_at IS NULL OR status IN ('accepted', 'declined', 'cancelled')),
  sent_at TIMESTAMPTZ,
  last_sent_at TIMESTAMPTZ,
  send_count INTEGER NOT NULL DEFAULT 0 CHECK (send_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (invitee_email_normalized = lower(btrim(invitee_email))),
  CHECK ((status = 'signed_up' AND recipient_user_id IS NOT NULL) OR status <> 'signed_up'),
  CHECK ((status = 'accepted' AND connection_id IS NOT NULL) OR status <> 'accepted')
);
CREATE UNIQUE INDEX IF NOT EXISTS connected_lives_invitations_active_email_idx
  ON connected_lives_invitations (inviter_user_id, invitee_email_normalized)
  WHERE status IN ('pending', 'signed_up');
CREATE INDEX IF NOT EXISTS connected_lives_invitations_inviter_idx
  ON connected_lives_invitations (inviter_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS connected_lives_invitations_recipient_idx
  ON connected_lives_invitations (recipient_user_id, status);
CREATE INDEX IF NOT EXISTS connected_lives_invitations_email_idx
  ON connected_lives_invitations (invitee_email_normalized, created_at DESC);

CREATE TABLE IF NOT EXISTS connected_lives_invitation_sends (
  id TEXT PRIMARY KEY,
  invitation_id TEXT NOT NULL REFERENCES connected_lives_invitations(id) ON DELETE CASCADE,
  inviter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS connected_lives_invitation_sends_inviter_idx
  ON connected_lives_invitation_sends (inviter_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS connected_lives_invitation_sends_invitation_idx
  ON connected_lives_invitation_sends (invitation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS recent_activity_acknowledgments (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, activity_id, occurred_at)
);

CREATE TABLE IF NOT EXISTS connected_lives_person_tags (
  id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL REFERENCES connected_lives(id) ON DELETE CASCADE,
  subject_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS connected_lives_person_tags_unique_idx
  ON connected_lives_person_tags (connection_id, subject_user_id, lower(btrim(label)));

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (
    type IN (
      'connected_lives_request',
      'connected_lives_accepted',
      'connected_lives_declined',
      'legacy_tree_request',
      'private_moment_access_request',
      'future_moment_maker_invitation',
      'family_placeholder_request',
      'cannot_open_until_received',
      'family_shout_out', 'family_update', 'shared_moment', 'personal_moment_received'
    )
  ),
  related_entity_type TEXT NOT NULL,
  related_entity_id TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (recipient_user_id, type, related_entity_type, related_entity_id)
);
CREATE INDEX IF NOT EXISTS notifications_recipient_unread_idx
  ON notifications(recipient_user_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS future_moment_makers (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  legacy_tree_id TEXT REFERENCES legacy_trees(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  line_partner_type TEXT,
  line_partner_id TEXT,
  status TEXT NOT NULL DEFAULT 'awaiting-claim' CHECK (status IN ('awaiting-claim', 'claimed', 'archived')),
  archived_at TIMESTAMPTZ,
  expected_birth_date DATE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((line_partner_type IS NULL AND line_partner_id IS NULL) OR
         (line_partner_type IS NOT NULL AND line_partner_type IN ('member', 'placeholder', 'future') AND line_partner_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS future_moment_makers_owner_idx ON future_moment_makers(owner_user_id, status);

CREATE TABLE IF NOT EXISTS family_relationship_milestones (
  id TEXT PRIMARY KEY,
  connection_id TEXT REFERENCES connected_lives(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  event_date DATE NOT NULL,
  repeats_yearly BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS family_relationship_milestones_connection_idx
  ON family_relationship_milestones (connection_id);

CREATE TABLE IF NOT EXISTS family_tree_milestones (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  placeholder_id TEXT REFERENCES family_placeholders(id) ON DELETE CASCADE,
  future_id TEXT REFERENCES future_moment_makers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('birthday', 'anniversary', 'wedding', 'graduation', 'custom')),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  year INTEGER CHECK (year BETWEEN 1000 AND 9999),
  month INTEGER CHECK (month BETWEEN 1 AND 12),
  day INTEGER CHECK (day BETWEEN 1 AND 31),
  repeats_yearly BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (num_nonnulls(user_id, placeholder_id, future_id) = 1),
  CHECK (day IS NULL OR month IS NOT NULL),
  CHECK (day IS NULL OR day <= CASE
    WHEN month = 2 THEN CASE WHEN year IS NULL OR (year % 4 = 0 AND (year % 100 <> 0 OR year % 400 = 0)) THEN 29 ELSE 28 END
    WHEN month IN (4, 6, 9, 11) THEN 30 ELSE 31 END),
  CHECK (NOT repeats_yearly OR (month IS NOT NULL AND day IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS family_tree_milestones_tree_idx ON family_tree_milestones (tree_id);
CREATE UNIQUE INDEX IF NOT EXISTS family_tree_milestones_user_birthday_idx
  ON family_tree_milestones (tree_id, user_id) WHERE kind = 'birthday' AND user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS family_tree_milestones_placeholder_birthday_idx
  ON family_tree_milestones (tree_id, placeholder_id) WHERE kind = 'birthday' AND placeholder_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS family_tree_milestones_future_birthday_idx
  ON family_tree_milestones (tree_id, future_id) WHERE kind = 'birthday' AND future_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS family_calendar_events (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  creator_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  event_date DATE NOT NULL,
  repeats_yearly BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS family_calendar_events_tree_date_idx
  ON family_calendar_events (tree_id, event_date);

CREATE TABLE IF NOT EXISTS family_calendar_notes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL CHECK (char_length(event_id) BETWEEN 1 AND 512),
  occurrence_date DATE NOT NULL,
  note TEXT NOT NULL CHECK (char_length(btrim(note)) BETWEEN 1 AND 1000),
  PRIMARY KEY (user_id, tree_id, event_id, occurrence_date)
);

CREATE TABLE IF NOT EXISTS family_event_updates (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL CHECK (char_length(event_id) BETWEEN 1 AND 512),
  occurrence_date DATE NOT NULL,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS family_event_updates_event_idx
  ON family_event_updates (tree_id, event_id, occurrence_date, created_at, id);
CREATE INDEX IF NOT EXISTS family_event_updates_tree_created_idx
  ON family_event_updates (tree_id, created_at DESC, id);

CREATE TABLE IF NOT EXISTS family_bulletins (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS family_bulletins_tree_created_idx
  ON family_bulletins (tree_id, created_at DESC, id);

CREATE TABLE IF NOT EXISTS family_calendar_import_settings (
  tree_id TEXT PRIMARY KEY REFERENCES legacy_trees(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS family_calendar_reminders (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  day_of BOOLEAN NOT NULL DEFAULT FALSE,
  one_day_before BOOLEAN NOT NULL DEFAULT FALSE,
  one_week_before BOOLEAN NOT NULL DEFAULT FALSE,
  one_month_before BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS moments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  future_moment_maker_id TEXT REFERENCES future_moment_makers(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('shared', 'personal', 'cannot-open-until', 'future-moment-maker')),
  title TEXT NOT NULL,
  story TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '',
  content_json TEXT NOT NULL DEFAULT '[]',
  details_json TEXT NOT NULL DEFAULT '{}',
  audience TEXT NOT NULL DEFAULT 'connections' CHECK (audience IN ('public', 'connections', 'family', 'private')),
  access_code_hash TEXT,
  release_date TEXT,
  occasion TEXT,
  family_placeholder_id TEXT REFERENCES family_placeholders(id) ON DELETE SET NULL,
  archived_at TIMESTAMPTZ,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS moments_user_kind_idx ON moments(user_id, kind, created_at);

CREATE TABLE IF NOT EXISTS moments_for_us_mutes (
  viewer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ,
  PRIMARY KEY (viewer_user_id, author_user_id),
  CHECK (viewer_user_id <> author_user_id)
);

CREATE TABLE IF NOT EXISTS personal_moment_recipients (
  moment_id TEXT PRIMARY KEY REFERENCES moments(id) ON DELETE CASCADE,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relationship_kind TEXT NOT NULL CHECK (relationship_kind IN ('connection', 'family')),
  relationship_id TEXT,
  preserved_after_connection_removal BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS personal_moment_recipients_user_idx ON personal_moment_recipients(recipient_user_id);

CREATE TABLE IF NOT EXISTS cannot_open_until_settings (
  moment_id TEXT PRIMARY KEY REFERENCES moments(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'review_required' CHECK (status IN ('review_required', 'active')),
  recipient_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  connection_id TEXT REFERENCES connected_lives(id) ON DELETE SET NULL,
  release_date DATE,
  release_timezone TEXT,
  unlock_at TIMESTAMPTZ,
  manual_released_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((recipient_user_id IS NULL) = (connection_id IS NULL)),
  CHECK (status <> 'active' OR
    (release_date IS NOT NULL AND release_timezone IS NOT NULL AND unlock_at IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS cannot_open_until_recipient_idx
  ON cannot_open_until_settings(recipient_user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS cannot_open_until_connection_idx
  ON cannot_open_until_settings(connection_id) WHERE connection_id IS NOT NULL;

CREATE OR REPLACE FUNCTION validate_cannot_open_until_assignment()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM moments WHERE id = NEW.moment_id AND kind = 'cannot-open-until') THEN
    RAISE EXCEPTION 'Cannot Open Until settings require a matching Moment';
  END IF;
  IF NEW.recipient_user_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM connected_lives c JOIN moments m ON m.id = NEW.moment_id
    WHERE c.id = NEW.connection_id AND c.status = 'accepted'
      AND m.user_id <> NEW.recipient_user_id
      AND ((c.owner_user_id = m.user_id AND c.connected_user_id = NEW.recipient_user_id)
        OR (c.connected_user_id = m.user_id AND c.owner_user_id = NEW.recipient_user_id))
    FOR UPDATE OF c
  ) THEN
    RAISE EXCEPTION 'Recipient must be an accepted Connected Lives member';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS cannot_open_until_validate_assignment ON cannot_open_until_settings;
CREATE TRIGGER cannot_open_until_validate_assignment
  BEFORE INSERT OR UPDATE OF moment_id, recipient_user_id, connection_id ON cannot_open_until_settings
  FOR EACH ROW EXECUTE FUNCTION validate_cannot_open_until_assignment();

CREATE OR REPLACE FUNCTION protect_released_time_capsule()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  released BOOLEAN;
BEGIN
  IF OLD.kind <> 'cannot-open-until' THEN RETURN NEW; END IF;
  SELECT (status = 'active' AND (manual_released_at IS NOT NULL OR unlock_at <= clock_timestamp()))
    INTO released FROM cannot_open_until_settings WHERE moment_id = OLD.id FOR UPDATE;
  IF COALESCE(released, FALSE) AND
      ROW(NEW.kind, NEW.title, NEW.story, NEW.tags, NEW.content_json, NEW.details_json,
          NEW.audience, NEW.access_code_hash, NEW.release_date, NEW.occasion)
      IS DISTINCT FROM
      ROW(OLD.kind, OLD.title, OLD.story, OLD.tags, OLD.content_json, OLD.details_json,
          OLD.audience, OLD.access_code_hash, OLD.release_date, OLD.occasion) THEN
    RAISE EXCEPTION 'Released Cannot Open Until Moments are read-only';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS moments_protect_released_time_capsule ON moments;
CREATE TRIGGER moments_protect_released_time_capsule BEFORE UPDATE ON moments
  FOR EACH ROW EXECUTE FUNCTION protect_released_time_capsule();

CREATE OR REPLACE FUNCTION protect_released_time_capsule_schedule()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'active' AND (OLD.manual_released_at IS NOT NULL OR OLD.unlock_at <= clock_timestamp())
      AND ROW(NEW.status, NEW.release_date, NEW.release_timezone, NEW.unlock_at, NEW.manual_released_at)
          IS DISTINCT FROM ROW(OLD.status, OLD.release_date, OLD.release_timezone, OLD.unlock_at, OLD.manual_released_at) THEN
    RAISE EXCEPTION 'Released Cannot Open Until schedules are read-only';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS cannot_open_until_protect_released_schedule ON cannot_open_until_settings;
CREATE TRIGGER cannot_open_until_protect_released_schedule BEFORE UPDATE ON cannot_open_until_settings
  FOR EACH ROW EXECUTE FUNCTION protect_released_time_capsule_schedule();

CREATE OR REPLACE FUNCTION invalidate_cannot_open_until_assignments()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'accepted' AND (TG_OP = 'DELETE' OR NEW.status <> 'accepted'
      OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
      OR NEW.connected_user_id IS DISTINCT FROM OLD.connected_user_id) THEN
    UPDATE cannot_open_until_settings
    SET recipient_user_id = NULL, connection_id = NULL, updated_at = clock_timestamp()
    WHERE connection_id = OLD.id;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS connected_lives_invalidate_cannot_open_until ON connected_lives;
CREATE TRIGGER connected_lives_invalidate_cannot_open_until
  BEFORE UPDATE OF status, owner_user_id, connected_user_id OR DELETE ON connected_lives
  FOR EACH ROW EXECUTE FUNCTION invalidate_cannot_open_until_assignments();

CREATE OR REPLACE FUNCTION invalidate_cannot_open_until_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE cannot_open_until_settings
  SET recipient_user_id = NULL, connection_id = NULL, updated_at = clock_timestamp()
  WHERE recipient_user_id = OLD.id;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS users_invalidate_cannot_open_until ON users;
CREATE TRIGGER users_invalidate_cannot_open_until
  BEFORE DELETE ON users FOR EACH ROW EXECUTE FUNCTION invalidate_cannot_open_until_recipient();

CREATE TABLE IF NOT EXISTS moment_videos (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  moment_id TEXT UNIQUE REFERENCES moments(id) ON DELETE SET NULL,
  pathname TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 104857600),
  state TEXT NOT NULL CHECK (state IN ('pending', 'ready', 'attached', 'deleting')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  uploaded_at TIMESTAMPTZ,
  last_used_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS moment_videos_cleanup_idx
  ON moment_videos (state, last_used_at);
CREATE TABLE IF NOT EXISTS moment_audio (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  moment_id TEXT UNIQUE REFERENCES moments(id) ON DELETE SET NULL,
  pathname TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 104857600),
  state TEXT NOT NULL CHECK (state IN ('pending', 'ready', 'attached', 'deleting')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS moment_audio_cleanup_idx
  ON moment_audio (state, last_used_at);

CREATE OR REPLACE FUNCTION personal_moment_recipient_has_access(p_moment TEXT, p_viewer TEXT)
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

CREATE OR REPLACE FUNCTION deliver_personal_moment(p_owner TEXT, p_moment TEXT, p_kind TEXT, p_recipient TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  selected_relationship_id TEXT;
BEGIN
  PERFORM 1 FROM moments m WHERE m.id = p_moment AND m.user_id = p_owner
    AND m.kind = 'personal' AND m.audience = 'private' AND m.archived_at IS NULL
    AND m.access_code_hash IS NULL
    AND m.content_json::jsonb <@ '["written", "photo", "voice", "video"]'::jsonb
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Personal Moment is unavailable'; END IF;
  IF p_recipient IS NULL OR p_recipient = p_owner THEN RAISE EXCEPTION 'Personal recipient is unavailable'; END IF;
  IF p_kind = 'connection' THEN
    SELECT c.id INTO selected_relationship_id FROM connected_lives c WHERE c.status = 'accepted'
      AND ((c.owner_user_id = p_owner AND c.connected_user_id = p_recipient)
        OR (c.connected_user_id = p_owner AND c.owner_user_id = p_recipient))
      ORDER BY c.id LIMIT 1 FOR SHARE;
  ELSIF p_kind = 'family' THEN
    SELECT a.tree_id INTO selected_relationship_id FROM legacy_tree_members a
      JOIN legacy_tree_members b ON b.tree_id = a.tree_id
      WHERE a.user_id = p_owner AND b.user_id = p_recipient
      ORDER BY a.tree_id LIMIT 1 FOR SHARE OF a, b;
  ELSE
    RAISE EXCEPTION 'Personal recipient is unavailable';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Personal recipient is unavailable'; END IF;
  INSERT INTO personal_moment_recipients (moment_id, recipient_user_id, relationship_kind, relationship_id)
    VALUES (p_moment, p_recipient, p_kind, selected_relationship_id);
  INSERT INTO notifications
    (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id, message, created_at, updated_at)
    VALUES (gen_random_uuid()::text, p_recipient, p_owner, 'personal_moment_received', 'moment',
      p_moment, '', clock_timestamp()::text, clock_timestamp()::text);
END;
$$;

CREATE OR REPLACE FUNCTION protect_released_time_capsule_media()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  target_id TEXT;
  released BOOLEAN;
BEGIN
  IF TG_OP = 'UPDATE' AND
      ROW(NEW.moment_id, NEW.state, NEW.pathname, NEW.filename, NEW.content_type, NEW.size_bytes)
      IS NOT DISTINCT FROM
      ROW(OLD.moment_id, OLD.state, OLD.pathname, OLD.filename, OLD.content_type, OLD.size_bytes) THEN
    RETURN NEW;
  END IF;
  FOR target_id IN
    SELECT DISTINCT id FROM (
      SELECT CASE WHEN TG_OP <> 'INSERT' THEN OLD.moment_id END AS id
      UNION ALL
      SELECT CASE WHEN TG_OP <> 'DELETE' THEN NEW.moment_id END AS id
    ) ids WHERE id IS NOT NULL ORDER BY id
  LOOP
    SELECT (s.status = 'active' AND (s.manual_released_at IS NOT NULL OR s.unlock_at <= clock_timestamp()))
      INTO released
      FROM cannot_open_until_settings s
      JOIN moments m ON m.id = s.moment_id AND m.kind = 'cannot-open-until'
      WHERE s.moment_id = target_id FOR UPDATE OF s;
    IF COALESCE(released, FALSE) THEN
      RAISE EXCEPTION 'Released Cannot Open Until media is read-only';
    END IF;
  END LOOP;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS moment_videos_protect_time_capsule ON moment_videos;
CREATE TRIGGER moment_videos_protect_time_capsule
  BEFORE INSERT OR UPDATE OR DELETE ON moment_videos
  FOR EACH ROW EXECUTE FUNCTION protect_released_time_capsule_media();
DROP TRIGGER IF EXISTS moment_audio_protect_time_capsule ON moment_audio;
CREATE TRIGGER moment_audio_protect_time_capsule
  BEFORE INSERT OR UPDATE OR DELETE ON moment_audio
  FOR EACH ROW EXECUTE FUNCTION protect_released_time_capsule_media();

DROP TRIGGER IF EXISTS moments_check_time_capsule_at_commit ON moments;
CREATE CONSTRAINT TRIGGER moments_check_time_capsule_at_commit
  AFTER UPDATE ON moments DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION protect_released_time_capsule();
DROP TRIGGER IF EXISTS moment_videos_check_time_capsule_at_commit ON moment_videos;
CREATE CONSTRAINT TRIGGER moment_videos_check_time_capsule_at_commit
  AFTER INSERT OR UPDATE OR DELETE ON moment_videos DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION protect_released_time_capsule_media();
DROP TRIGGER IF EXISTS moment_audio_check_time_capsule_at_commit ON moment_audio;
CREATE CONSTRAINT TRIGGER moment_audio_check_time_capsule_at_commit
  AFTER INSERT OR UPDATE OR DELETE ON moment_audio DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION protect_released_time_capsule_media();

CREATE OR REPLACE FUNCTION save_cannot_open_until_content(
  p_owner TEXT, p_id TEXT, p_version TEXT, p_title TEXT, p_story TEXT, p_tags TEXT,
  p_message TEXT, p_photo_action TEXT, p_photo_data TEXT, p_photo_name TEXT,
  p_video_action TEXT, p_video_id TEXT, p_audio_action TEXT, p_audio_id TEXT
) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  item moments%ROWTYPE;
  settings cannot_open_until_settings%ROWTYPE;
  details JSONB;
  content JSONB;
  video_name TEXT;
  audio_name TEXT;
BEGIN
  SELECT * INTO item FROM moments
    WHERE id = p_id AND user_id = p_owner AND kind = 'cannot-open-until' FOR UPDATE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  SELECT * INTO settings FROM cannot_open_until_settings WHERE moment_id = p_id FOR UPDATE;
  IF FOUND AND settings.status = 'active'
      AND (settings.manual_released_at IS NOT NULL OR settings.unlock_at <= clock_timestamp()) THEN
    RETURN 'released';
  END IF;
  IF item.updated_at <> p_version THEN RETURN 'conflict'; END IF;
  IF p_photo_action NOT IN ('keep', 'replace', 'remove')
      OR p_video_action NOT IN ('keep', 'replace', 'remove')
      OR p_audio_action NOT IN ('keep', 'replace', 'remove') THEN
    RETURN 'invalid';
  END IF;
  IF p_video_action = 'replace' THEN
    SELECT filename INTO video_name FROM moment_videos
      WHERE id = p_video_id AND user_id = p_owner AND state = 'ready' AND moment_id IS NULL FOR UPDATE;
    IF NOT FOUND THEN RETURN 'video_unavailable'; END IF;
  END IF;
  IF p_audio_action = 'replace' THEN
    SELECT filename INTO audio_name FROM moment_audio
      WHERE id = p_audio_id AND user_id = p_owner AND state = 'ready' AND moment_id IS NULL FOR UPDATE;
    IF NOT FOUND THEN RETURN 'audio_unavailable'; END IF;
  END IF;
  details := item.details_json::jsonb;
  details := jsonb_set(details, '{writtenMessage}', to_jsonb(p_message), TRUE);
  IF jsonb_typeof(details->'attachmentNames') IS DISTINCT FROM 'object' THEN
    details := jsonb_set(details, '{attachmentNames}', '{}'::jsonb, TRUE);
  END IF;
  content := item.content_json::jsonb - 'written';
  IF p_message <> '' THEN content := content || '"written"'::jsonb; END IF;
  IF p_photo_action <> 'keep' THEN
    details := jsonb_set(details, '{photoData}', to_jsonb(CASE WHEN p_photo_action = 'replace' THEN p_photo_data ELSE '' END), TRUE);
    details := details #- '{attachmentNames,photo}';
    content := content - 'photo';
    IF p_photo_action = 'replace' THEN
      details := jsonb_set(details, '{attachmentNames,photo}', to_jsonb(p_photo_name), TRUE);
      content := content || '"photo"'::jsonb;
    END IF;
  END IF;
  IF p_video_action <> 'keep' THEN
    UPDATE moment_videos SET moment_id = NULL, state = 'deleting'
      WHERE moment_id = p_id AND state = 'attached';
    details := details #- '{attachmentNames,video}';
    content := content - 'video';
    IF p_video_action = 'replace' THEN
      UPDATE moment_videos SET moment_id = p_id, state = 'attached', last_used_at = clock_timestamp()
        WHERE id = p_video_id;
      details := jsonb_set(details, '{attachmentNames,video}', to_jsonb(video_name), TRUE);
      content := content || '"video"'::jsonb;
    END IF;
  END IF;
  IF p_audio_action <> 'keep' THEN
    UPDATE moment_audio SET moment_id = NULL, state = 'deleting'
      WHERE moment_id = p_id AND state = 'attached';
    details := details #- '{attachmentNames,voice}';
    content := content - 'voice';
    IF p_audio_action = 'replace' THEN
      UPDATE moment_audio SET moment_id = p_id, state = 'attached', last_used_at = clock_timestamp()
        WHERE id = p_audio_id;
      details := jsonb_set(details, '{attachmentNames,voice}', to_jsonb(audio_name), TRUE);
      content := content || '"voice"'::jsonb;
    END IF;
  END IF;
  UPDATE moments SET title = p_title, story = p_story, tags = p_tags,
    details_json = details::text, content_json = content::text,
    updated_at = to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
    WHERE id = p_id;
  RETURN 'saved';
END;
$$;
CREATE INDEX IF NOT EXISTS moments_family_placeholder_idx
  ON moments(family_placeholder_id);

CREATE TABLE IF NOT EXISTS drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('shared', 'personal', 'cannot-open-until', 'future-moment-maker')),
  title TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL,
  access_code_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS drafts_user_kind_idx ON drafts(user_id, kind, updated_at DESC);

CREATE OR REPLACE FUNCTION lock_personal_moment_draft(p_owner TEXT, p_draft TEXT, p_payload TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  item drafts%ROWTYPE;
BEGIN
  SELECT * INTO item FROM drafts WHERE id = p_draft AND user_id = p_owner FOR UPDATE;
  IF NOT FOUND OR item.kind <> 'personal' OR item.access_code_hash IS NOT NULL
      OR item.payload_json IS DISTINCT FROM p_payload THEN
    RAISE EXCEPTION 'Personal draft changed';
  END IF;
END;
$$;

INSERT INTO schema_migrations (version)
VALUES ('001_initial_schema')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('002_profile_photo')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('003_profile_details')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('004_profile_words')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('005_profile_fields')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('006_legacy_control_visibility')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('007_family_placeholders')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('008_lives_notifications')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('009_connected_lives_relationship_type')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('010_account_recovery')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('011_profile_birthplace')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('012_profile_location_visibility')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('013_weekly_moment_makers')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('014_family_calendar')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('015_connected_lives_directory')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('016_account_status')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('017_profile_visits')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('018_email_preferences'), ('019_site_analytics'), ('020_honored_lives')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('021_moment_videos'), ('022_family_bulletins'), ('023_tree_milestones')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('026_moment_audio')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('027_beta_access_reviews')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('030_cannot_open_until')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('031_cannot_open_until_media')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version)
VALUES ('032_cannot_open_until_commit_guard')
ON CONFLICT (version) DO NOTHING;

BEGIN;

ALTER TABLE cannot_open_until_settings
  ADD COLUMN IF NOT EXISTS recipient_kind TEXT,
  ADD COLUMN IF NOT EXISTS intended_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS future_recipient_id TEXT REFERENCES future_moment_makers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS placeholder_recipient_id TEXT REFERENCES family_placeholders(id) ON DELETE SET NULL;

DO $$
DECLARE constraint_name TEXT;
BEGIN
  FOR constraint_name IN SELECT conname FROM pg_constraint
    WHERE conrelid = 'cannot_open_until_settings'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%recipient_user_id%'
      AND pg_get_constraintdef(oid) LIKE '%connection_id%'
  LOOP
    EXECUTE format('ALTER TABLE cannot_open_until_settings DROP CONSTRAINT %I', constraint_name);
  END LOOP;
END;
$$;

DROP TRIGGER IF EXISTS cannot_open_until_validate_assignment ON cannot_open_until_settings;
UPDATE cannot_open_until_settings SET recipient_kind = 'current', intended_user_id = recipient_user_id
  WHERE recipient_kind IS NULL AND recipient_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS cannot_open_until_claims (
  id TEXT PRIMARY KEY,
  moment_id TEXT NOT NULL REFERENCES moments(id) ON DELETE CASCADE,
  recipient_kind TEXT NOT NULL CHECK (recipient_kind IN ('future', 'placeholder')),
  recipient_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  claimant_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending', 'approved', 'declined', 'revoked')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  requested_at TIMESTAMPTZ,
  decided_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS cannot_open_until_claims_moment_idx
  ON cannot_open_until_claims(moment_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS cannot_open_until_claims_active_idx
  ON cannot_open_until_claims(moment_id, recipient_kind, recipient_id)
  WHERE status IN ('open', 'pending', 'approved');

CREATE TABLE IF NOT EXISTS cannot_open_until_recipient_bindings (
  recipient_kind TEXT NOT NULL CHECK (recipient_kind IN ('future', 'placeholder')),
  recipient_id TEXT NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (recipient_kind, recipient_id)
);

CREATE OR REPLACE FUNCTION delete_time_capsule_recipient_binding()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM cannot_open_until_recipient_bindings
    WHERE recipient_kind = TG_ARGV[0] AND recipient_id = OLD.id;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS future_delete_time_capsule_binding ON future_moment_makers;
CREATE TRIGGER future_delete_time_capsule_binding AFTER DELETE ON future_moment_makers
  FOR EACH ROW EXECUTE FUNCTION delete_time_capsule_recipient_binding('future');
DROP TRIGGER IF EXISTS placeholder_delete_time_capsule_binding ON family_placeholders;
CREATE TRIGGER placeholder_delete_time_capsule_binding AFTER DELETE ON family_placeholders
  FOR EACH ROW EXECUTE FUNCTION delete_time_capsule_recipient_binding('placeholder');

CREATE OR REPLACE FUNCTION validate_cannot_open_until_assignment()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE owner_id TEXT;
BEGIN
  SELECT user_id INTO owner_id FROM moments
    WHERE id = NEW.moment_id AND kind = 'cannot-open-until';
  IF NOT FOUND THEN RAISE EXCEPTION 'Cannot Open Until settings require a matching Moment'; END IF;
  IF NEW.recipient_kind IS NOT NULL AND NEW.recipient_kind NOT IN ('current', 'future', 'placeholder') THEN
    RAISE EXCEPTION 'Invalid intended recipient';
  END IF;
  IF (NEW.intended_user_id IS NOT NULL AND NEW.recipient_kind IS DISTINCT FROM 'current')
      OR (NEW.future_recipient_id IS NOT NULL AND NEW.recipient_kind IS DISTINCT FROM 'future')
      OR (NEW.placeholder_recipient_id IS NOT NULL AND NEW.recipient_kind IS DISTINCT FROM 'placeholder')
      OR NEW.intended_user_id = owner_id THEN
    RAISE EXCEPTION 'Invalid intended recipient';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'active'
      AND (OLD.manual_released_at IS NOT NULL OR OLD.unlock_at <= clock_timestamp())
      AND ROW(NEW.recipient_kind, NEW.intended_user_id, NEW.future_recipient_id, NEW.placeholder_recipient_id)
        IS DISTINCT FROM ROW(OLD.recipient_kind, OLD.intended_user_id, OLD.future_recipient_id, OLD.placeholder_recipient_id)
      AND NOT (NEW.recipient_kind IS NOT DISTINCT FROM OLD.recipient_kind
        AND (NEW.intended_user_id IS NOT DISTINCT FROM OLD.intended_user_id OR NEW.intended_user_id IS NULL)
        AND (NEW.future_recipient_id IS NOT DISTINCT FROM OLD.future_recipient_id OR NEW.future_recipient_id IS NULL)
        AND (NEW.placeholder_recipient_id IS NOT DISTINCT FROM OLD.placeholder_recipient_id OR NEW.placeholder_recipient_id IS NULL)) THEN
    RAISE EXCEPTION 'Released Cannot Open Until recipients cannot be changed';
  END IF;
  IF (NEW.recipient_kind = 'current' AND NEW.intended_user_id IS NULL)
      OR (NEW.recipient_kind = 'future' AND NEW.future_recipient_id IS NULL)
      OR (NEW.recipient_kind = 'placeholder' AND NEW.placeholder_recipient_id IS NULL) THEN
    NEW.recipient_user_id := NULL;
    NEW.connection_id := NULL;
  END IF;
  IF NEW.recipient_user_id IS NOT NULL THEN
    IF NEW.recipient_user_id = owner_id OR (
      (NEW.recipient_kind = 'current' AND NEW.recipient_user_id = NEW.intended_user_id)
      OR (NEW.recipient_kind IN ('future', 'placeholder') AND EXISTS (
        SELECT 1 FROM cannot_open_until_claims c
        WHERE c.moment_id = NEW.moment_id AND c.recipient_kind = NEW.recipient_kind
          AND c.recipient_id = COALESCE(NEW.future_recipient_id, NEW.placeholder_recipient_id)
          AND c.claimant_user_id = NEW.recipient_user_id AND c.status = 'approved'
      ))
    ) IS NOT TRUE THEN RAISE EXCEPTION 'Recipient access requires an approved intended recipient'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER cannot_open_until_validate_assignment
  BEFORE INSERT OR UPDATE ON cannot_open_until_settings
  FOR EACH ROW EXECUTE FUNCTION validate_cannot_open_until_assignment();

CREATE OR REPLACE FUNCTION check_time_capsule_recipient_at_commit()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'active' AND (OLD.manual_released_at IS NOT NULL OR OLD.unlock_at <= clock_timestamp())
      AND ROW(NEW.status, NEW.release_date, NEW.release_timezone, NEW.unlock_at, NEW.manual_released_at)
        IS DISTINCT FROM ROW(OLD.status, OLD.release_date, OLD.release_timezone, OLD.unlock_at, OLD.manual_released_at) THEN
    RAISE EXCEPTION 'Released Cannot Open Until schedules are read-only';
  END IF;
  IF OLD.status = 'active' AND (OLD.manual_released_at IS NOT NULL OR OLD.unlock_at <= clock_timestamp())
      AND ROW(NEW.recipient_kind, NEW.intended_user_id, NEW.future_recipient_id, NEW.placeholder_recipient_id)
        IS DISTINCT FROM ROW(OLD.recipient_kind, OLD.intended_user_id, OLD.future_recipient_id, OLD.placeholder_recipient_id)
      AND NOT (NEW.recipient_kind IS NOT DISTINCT FROM OLD.recipient_kind
        AND (NEW.intended_user_id IS NOT DISTINCT FROM OLD.intended_user_id OR NEW.intended_user_id IS NULL)
        AND (NEW.future_recipient_id IS NOT DISTINCT FROM OLD.future_recipient_id OR NEW.future_recipient_id IS NULL)
        AND (NEW.placeholder_recipient_id IS NOT DISTINCT FROM OLD.placeholder_recipient_id OR NEW.placeholder_recipient_id IS NULL)) THEN
    RAISE EXCEPTION 'Released Cannot Open Until recipients cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS cannot_open_until_recipient_at_commit ON cannot_open_until_settings;
CREATE CONSTRAINT TRIGGER cannot_open_until_recipient_at_commit
  AFTER UPDATE ON cannot_open_until_settings DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_time_capsule_recipient_at_commit();

CREATE OR REPLACE FUNCTION invalidate_cannot_open_until_assignments()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF OLD.status = 'accepted' AND (NEW.status <> 'accepted'
      OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
      OR NEW.connected_user_id IS DISTINCT FROM OLD.connected_user_id) THEN
    UPDATE cannot_open_until_settings s
    SET recipient_user_id = NULL, connection_id = NULL, updated_at = clock_timestamp()
    FROM moments m WHERE m.id = s.moment_id AND (
      (m.user_id = OLD.owner_user_id AND (
        s.intended_user_id = OLD.connected_user_id OR s.recipient_user_id = OLD.connected_user_id
        OR EXISTS (SELECT 1 FROM cannot_open_until_claims c
          WHERE c.moment_id = s.moment_id AND c.claimant_user_id = OLD.connected_user_id
            AND c.status IN ('pending', 'approved') AND c.recipient_kind = s.recipient_kind
            AND c.recipient_id = COALESCE(s.future_recipient_id, s.placeholder_recipient_id))))
      OR (m.user_id = OLD.connected_user_id AND (
        s.intended_user_id = OLD.owner_user_id OR s.recipient_user_id = OLD.owner_user_id
        OR EXISTS (SELECT 1 FROM cannot_open_until_claims c
          WHERE c.moment_id = s.moment_id AND c.claimant_user_id = OLD.owner_user_id
            AND c.status IN ('pending', 'approved') AND c.recipient_kind = s.recipient_kind
            AND c.recipient_id = COALESCE(s.future_recipient_id, s.placeholder_recipient_id)))));
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION invalidate_cannot_open_until_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE cannot_open_until_settings
    SET recipient_user_id = NULL, connection_id = NULL,
      intended_user_id = CASE WHEN intended_user_id = OLD.id THEN NULL ELSE intended_user_id END,
      updated_at = clock_timestamp()
    WHERE recipient_user_id = OLD.id OR intended_user_id = OLD.id;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION activate_recipient_time_capsule(
  p_owner TEXT, p_moment TEXT, p_kind TEXT, p_recipient TEXT, p_date DATE, p_timezone TEXT
) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE opening TIMESTAMPTZ;
BEGIN
  PERFORM 1 FROM moments WHERE id = p_moment AND user_id = p_owner AND kind = 'cannot-open-until' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Moment is unavailable'; END IF;
  IF p_kind = 'current' THEN
    PERFORM 1 FROM users u WHERE u.id = p_recipient AND u.id <> p_owner AND (
      u.discoverability IN ('searchable', 'public') OR EXISTS (
        SELECT 1 FROM connected_lives c WHERE c.status = 'accepted' AND
          ((c.owner_user_id = p_owner AND c.connected_user_id = u.id)
            OR (c.connected_user_id = p_owner AND c.owner_user_id = u.id))
      ) OR EXISTS (SELECT 1 FROM cannot_open_until_settings s
        WHERE s.moment_id = p_moment AND s.recipient_kind = 'current' AND s.intended_user_id = u.id));
  ELSIF p_kind = 'future' THEN
    PERFORM 1 FROM future_moment_makers f WHERE f.id = p_recipient AND f.archived_at IS NULL
      AND f.status <> 'archived' AND (f.owner_user_id = p_owner OR EXISTS (
        SELECT 1 FROM legacy_tree_members t WHERE t.tree_id = f.legacy_tree_id AND t.user_id = p_owner));
  ELSIF p_kind = 'placeholder' THEN
    PERFORM 1 FROM family_placeholders f WHERE f.id = p_recipient AND f.death_year IS NULL
      AND NOT EXISTS (SELECT 1 FROM honored_lives h WHERE h.family_placeholder_id = f.id)
      AND EXISTS (SELECT 1 FROM legacy_tree_members t WHERE t.tree_id = f.legacy_tree_id AND t.user_id = p_owner);
  ELSE
    RAISE EXCEPTION 'Recipient is unavailable';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recipient is unavailable'; END IF;
  SELECT MIN(t.instant) INTO opening FROM pg_timezone_names z
    CROSS JOIN LATERAL generate_series(p_date::timestamp AT TIME ZONE 'UTC' - INTERVAL '15 hours',
      p_date::timestamp AT TIME ZONE 'UTC' + INTERVAL '36 hours', INTERVAL '1 minute') t(instant)
    WHERE z.name = p_timezone AND (t.instant AT TIME ZONE z.name)::date = p_date;
  IF opening IS NULL OR opening <= clock_timestamp() THEN RAISE EXCEPTION 'Choose a valid future date and time zone'; END IF;
  INSERT INTO cannot_open_until_settings
    (moment_id, status, recipient_kind, intended_user_id, future_recipient_id, placeholder_recipient_id,
     recipient_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
  VALUES (p_moment, 'active', p_kind, CASE WHEN p_kind = 'current' THEN p_recipient END,
    CASE WHEN p_kind = 'future' THEN p_recipient END, CASE WHEN p_kind = 'placeholder' THEN p_recipient END,
    CASE WHEN p_kind = 'current' THEN p_recipient END, NULL, p_date, p_timezone, opening, clock_timestamp())
  ON CONFLICT (moment_id) DO UPDATE SET status = 'active', recipient_kind = EXCLUDED.recipient_kind,
    intended_user_id = EXCLUDED.intended_user_id, future_recipient_id = EXCLUDED.future_recipient_id,
    placeholder_recipient_id = EXCLUDED.placeholder_recipient_id,
    recipient_user_id = CASE WHEN cannot_open_until_settings.status = 'active'
      AND ROW(cannot_open_until_settings.recipient_kind, cannot_open_until_settings.intended_user_id,
        cannot_open_until_settings.future_recipient_id, cannot_open_until_settings.placeholder_recipient_id)
      IS NOT DISTINCT FROM ROW(EXCLUDED.recipient_kind, EXCLUDED.intended_user_id,
        EXCLUDED.future_recipient_id, EXCLUDED.placeholder_recipient_id)
      THEN cannot_open_until_settings.recipient_user_id
      ELSE EXCLUDED.recipient_user_id END,
    connection_id = NULL, release_date = EXCLUDED.release_date, release_timezone = EXCLUDED.release_timezone,
    unlock_at = EXCLUDED.unlock_at, reviewed_at = EXCLUDED.reviewed_at, updated_at = clock_timestamp();
END;
$$;

CREATE OR REPLACE FUNCTION create_time_capsule_claim(p_owner TEXT, p_moment TEXT, p_claim TEXT, p_hash TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE s cannot_open_until_settings%ROWTYPE; target TEXT;
BEGIN
  SELECT settings.* INTO s FROM cannot_open_until_settings settings
    JOIN moments m ON m.id = settings.moment_id
    WHERE m.id = p_moment AND m.user_id = p_owner AND settings.status = 'active'
    FOR UPDATE OF settings;
  IF NOT FOUND OR s.recipient_kind NOT IN ('future', 'placeholder') OR s.recipient_user_id IS NOT NULL THEN
    RAISE EXCEPTION 'Claim is unavailable';
  END IF;
  target := COALESCE(s.future_recipient_id, s.placeholder_recipient_id);
  IF target IS NULL OR EXISTS (SELECT 1 FROM cannot_open_until_claims
      WHERE moment_id = p_moment AND recipient_kind = s.recipient_kind AND recipient_id = target
        AND status IN ('pending', 'approved')) THEN
    RAISE EXCEPTION 'Claim is unavailable';
  END IF;
  UPDATE cannot_open_until_claims SET status = 'revoked', decided_at = clock_timestamp()
    WHERE moment_id = p_moment AND status = 'open';
  INSERT INTO cannot_open_until_claims
    (id, moment_id, recipient_kind, recipient_id, token_hash, expires_at)
    VALUES (p_claim, p_moment, s.recipient_kind, target, p_hash, clock_timestamp() + INTERVAL '7 days');
END;
$$;

CREATE OR REPLACE FUNCTION decide_time_capsule_claim(p_owner TEXT, p_claim TEXT, p_approve BOOLEAN)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE s cannot_open_until_settings%ROWTYPE; claim cannot_open_until_claims%ROWTYPE;
BEGIN
  SELECT settings.* INTO s FROM cannot_open_until_settings settings
    JOIN moments m ON m.id = settings.moment_id JOIN cannot_open_until_claims c ON c.moment_id = m.id
    WHERE c.id = p_claim AND m.user_id = p_owner AND settings.status = 'active'
    FOR UPDATE OF settings;
  IF NOT FOUND THEN RAISE EXCEPTION 'Claim is unavailable'; END IF;
  SELECT * INTO claim FROM cannot_open_until_claims WHERE id = p_claim AND status = 'pending' FOR UPDATE;
  IF NOT FOUND OR claim.claimant_user_id IS NULL OR claim.claimant_user_id = p_owner
      OR claim.recipient_kind IS DISTINCT FROM s.recipient_kind
      OR claim.recipient_id IS DISTINCT FROM COALESCE(s.future_recipient_id, s.placeholder_recipient_id)
      OR s.recipient_user_id IS NOT NULL THEN
    RAISE EXCEPTION 'Claim is unavailable';
  END IF;
  IF p_approve THEN
    IF claim.recipient_kind = 'future' THEN
      PERFORM 1 FROM future_moment_makers WHERE id = claim.recipient_id FOR UPDATE;
    ELSE
      PERFORM 1 FROM family_placeholders WHERE id = claim.recipient_id FOR UPDATE;
    END IF;
    IF NOT FOUND THEN RAISE EXCEPTION 'Claim is unavailable'; END IF;
    INSERT INTO cannot_open_until_recipient_bindings (recipient_kind, recipient_id, user_id)
      VALUES (claim.recipient_kind, claim.recipient_id, claim.claimant_user_id)
      ON CONFLICT (recipient_kind, recipient_id) DO NOTHING;
    IF NOT EXISTS (SELECT 1 FROM cannot_open_until_recipient_bindings
        WHERE recipient_kind = claim.recipient_kind AND recipient_id = claim.recipient_id
          AND user_id = claim.claimant_user_id) THEN
      RAISE EXCEPTION 'Claim does not match the confirmed recipient';
    END IF;
  END IF;
  UPDATE cannot_open_until_claims SET status = CASE WHEN p_approve THEN 'approved' ELSE 'declined' END,
    decided_at = clock_timestamp() WHERE id = p_claim;
  IF p_approve THEN
    UPDATE cannot_open_until_settings SET recipient_user_id = claim.claimant_user_id, updated_at = clock_timestamp()
      WHERE moment_id = s.moment_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION revoke_time_capsule_claim_access()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'approved' AND (NEW.status <> 'approved'
      OR NEW.claimant_user_id IS DISTINCT FROM OLD.claimant_user_id) THEN
    UPDATE cannot_open_until_settings SET recipient_user_id = NULL, connection_id = NULL,
      updated_at = clock_timestamp()
    WHERE moment_id = OLD.moment_id AND recipient_user_id = OLD.claimant_user_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS cannot_open_until_claim_revoke ON cannot_open_until_claims;
CREATE TRIGGER cannot_open_until_claim_revoke BEFORE UPDATE ON cannot_open_until_claims
  FOR EACH ROW EXECUTE FUNCTION revoke_time_capsule_claim_access();

INSERT INTO schema_migrations (version) VALUES ('033_time_capsule_recipients')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

CREATE OR REPLACE FUNCTION activate_recipient_time_capsule(
  p_owner TEXT, p_moment TEXT, p_kind TEXT, p_recipient TEXT,
  p_date DATE, p_timezone TEXT, p_time TIME, p_delay_minutes INTEGER
) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  opening TIMESTAMPTZ;
  previous cannot_open_until_settings%ROWTYPE;
  matches INTEGER;
  local_opening TIMESTAMP;
BEGIN
  PERFORM 1 FROM moments WHERE id = p_moment AND user_id = p_owner AND kind = 'cannot-open-until' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Moment is unavailable'; END IF;
  IF p_kind = 'current' THEN
    PERFORM 1 FROM users u WHERE u.id = p_recipient AND u.id <> p_owner AND (
      u.discoverability IN ('searchable', 'public') OR EXISTS (
        SELECT 1 FROM connected_lives c WHERE c.status = 'accepted' AND
          ((c.owner_user_id = p_owner AND c.connected_user_id = u.id)
            OR (c.connected_user_id = p_owner AND c.owner_user_id = u.id))
      ) OR EXISTS (SELECT 1 FROM cannot_open_until_settings s
        WHERE s.moment_id = p_moment AND s.recipient_kind = 'current' AND s.intended_user_id = u.id));
  ELSIF p_kind = 'future' THEN
    PERFORM 1 FROM future_moment_makers f WHERE f.id = p_recipient AND f.archived_at IS NULL
      AND f.status <> 'archived' AND (f.owner_user_id = p_owner OR EXISTS (
        SELECT 1 FROM legacy_tree_members t WHERE t.tree_id = f.legacy_tree_id AND t.user_id = p_owner));
  ELSIF p_kind = 'placeholder' THEN
    PERFORM 1 FROM family_placeholders f WHERE f.id = p_recipient AND f.death_year IS NULL
      AND NOT EXISTS (SELECT 1 FROM honored_lives h WHERE h.family_placeholder_id = f.id)
      AND EXISTS (SELECT 1 FROM legacy_tree_members t WHERE t.tree_id = f.legacy_tree_id AND t.user_id = p_owner);
  ELSE
    RAISE EXCEPTION 'Recipient is unavailable';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recipient is unavailable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_timezone) THEN
    RAISE EXCEPTION 'Choose a valid time zone';
  END IF;
  SELECT * INTO previous FROM cannot_open_until_settings WHERE moment_id = p_moment FOR UPDATE;
  IF p_delay_minutes IS NOT NULL THEN
    IF p_date IS NOT NULL OR p_time IS NOT NULL OR p_delay_minutes < 1 OR p_delay_minutes > 525600
        OR previous.status = 'active' THEN
      RAISE EXCEPTION 'Choose a valid delay of at most 365 days';
    END IF;
    opening := clock_timestamp() + p_delay_minutes * INTERVAL '1 minute';
  ELSE
    IF p_date IS NULL OR p_time IS NULL OR EXTRACT(SECOND FROM p_time) <> 0 THEN
      RAISE EXCEPTION 'Choose a valid future date and time';
    END IF;
    local_opening := p_date + p_time;
    IF previous.status = 'active'
        AND date_trunc('minute', previous.unlock_at AT TIME ZONE p_timezone) = local_opening THEN
      opening := previous.unlock_at;
    ELSE
      SELECT COUNT(*), MIN(t.instant) INTO matches, opening
      FROM generate_series(local_opening AT TIME ZONE 'UTC' - INTERVAL '16 hours',
        local_opening AT TIME ZONE 'UTC' + INTERVAL '16 hours', INTERVAL '1 minute') t(instant)
      WHERE t.instant AT TIME ZONE p_timezone = local_opening;
      IF matches <> 1 THEN
        RAISE EXCEPTION 'Choose a date and time that exists exactly once in the selected time zone';
      END IF;
    END IF;
  END IF;
  IF opening <= clock_timestamp() THEN RAISE EXCEPTION 'Choose a valid future date and time'; END IF;
  INSERT INTO cannot_open_until_settings
    (moment_id, status, recipient_kind, intended_user_id, future_recipient_id, placeholder_recipient_id,
     recipient_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
  VALUES (p_moment, 'active', p_kind, CASE WHEN p_kind = 'current' THEN p_recipient END,
    CASE WHEN p_kind = 'future' THEN p_recipient END, CASE WHEN p_kind = 'placeholder' THEN p_recipient END,
    CASE WHEN p_kind = 'current' THEN p_recipient END, NULL, (opening AT TIME ZONE p_timezone)::date,
    p_timezone, opening, clock_timestamp())
  ON CONFLICT (moment_id) DO UPDATE SET status = 'active', recipient_kind = EXCLUDED.recipient_kind,
    intended_user_id = EXCLUDED.intended_user_id, future_recipient_id = EXCLUDED.future_recipient_id,
    placeholder_recipient_id = EXCLUDED.placeholder_recipient_id,
    recipient_user_id = CASE WHEN cannot_open_until_settings.status = 'active'
      AND ROW(cannot_open_until_settings.recipient_kind, cannot_open_until_settings.intended_user_id,
        cannot_open_until_settings.future_recipient_id, cannot_open_until_settings.placeholder_recipient_id)
      IS NOT DISTINCT FROM ROW(EXCLUDED.recipient_kind, EXCLUDED.intended_user_id,
        EXCLUDED.future_recipient_id, EXCLUDED.placeholder_recipient_id)
      THEN cannot_open_until_settings.recipient_user_id
      ELSE EXCLUDED.recipient_user_id END,
    connection_id = NULL, release_date = EXCLUDED.release_date, release_timezone = EXCLUDED.release_timezone,
    unlock_at = EXCLUDED.unlock_at, reviewed_at = EXCLUDED.reviewed_at, updated_at = clock_timestamp();
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('034_time_capsule_opening_time')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_membership_check;
ALTER TABLE users ADD CONSTRAINT users_membership_check
  CHECK (membership IN ('free', 'tier-2', 'tier-3', 'legacy-plus', 'family-legacy', 'legacy-forever'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp();

CREATE TABLE IF NOT EXISTS lifetime_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  current_owner_user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS successor_assignments (
  owner_user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  successor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  inactivity_days INTEGER NOT NULL CHECK (inactivity_days IN (30, 60, 90)),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  CHECK (owner_user_id <> successor_user_id)
);

CREATE TABLE IF NOT EXISTS successor_transfers (
  membership_id UUID PRIMARY KEY REFERENCES lifetime_memberships(id),
  original_owner_user_id TEXT NOT NULL UNIQUE,
  successor_user_id TEXT NOT NULL,
  successor_previous_membership TEXT NOT NULL,
  transferred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  CHECK (original_owner_user_id <> successor_user_id)
);

CREATE OR REPLACE FUNCTION successor_can_manage(p_owner TEXT)
RETURNS BOOLEAN LANGUAGE SQL VOLATILE AS $$
  SELECT EXISTS (
    SELECT 1 FROM users u
    JOIN lifetime_memberships m ON m.current_owner_user_id = u.id
    WHERE u.id = p_owner AND u.membership = 'legacy-forever'
      AND NOT EXISTS (SELECT 1 FROM successor_transfers t WHERE t.membership_id = m.id)
      AND NOT EXISTS (SELECT 1 FROM successor_transfers t WHERE t.original_owner_user_id = u.id)
  )
$$;

CREATE OR REPLACE FUNCTION successor_can_select(p_owner TEXT, p_successor TEXT)
RETURNS BOOLEAN LANGUAGE SQL VOLATILE AS $$
  SELECT EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = p_successor AND u.id <> p_owner AND u.membership <> 'legacy-forever'
      AND (
        u.discoverability IN ('searchable', 'public')
        OR EXISTS (
          SELECT 1 FROM connected_lives c WHERE c.status = 'accepted'
            AND ((c.owner_user_id = p_owner AND c.connected_user_id = u.id)
              OR (c.connected_user_id = p_owner AND c.owner_user_id = u.id))
        )
        OR EXISTS (
          SELECT 1 FROM successor_assignments a
          WHERE a.owner_user_id = p_owner AND a.successor_user_id = u.id
        )
      )
  )
$$;

CREATE OR REPLACE FUNCTION successor_save_assignment(p_owner TEXT, p_successor TEXT, p_days INTEGER)
RETURNS TEXT LANGUAGE plpgsql AS $$
BEGIN
  IF p_days NOT IN (30, 60, 90) OR p_days IS NULL THEN
    RETURN 'invalid_trigger';
  END IF;
  PERFORM id FROM users WHERE id IN (p_owner, p_successor) ORDER BY id FOR UPDATE;
  IF NOT successor_can_manage(p_owner) THEN RETURN 'ineligible'; END IF;
  IF NOT successor_can_select(p_owner, p_successor) THEN RETURN 'invalid_successor'; END IF;
  INSERT INTO successor_assignments (owner_user_id, successor_user_id, inactivity_days)
  VALUES (p_owner, p_successor, p_days)
  ON CONFLICT (owner_user_id) DO UPDATE SET
    successor_user_id = EXCLUDED.successor_user_id,
    inactivity_days = EXCLUDED.inactivity_days,
    updated_at = clock_timestamp();
  RETURN 'saved';
END
$$;

CREATE OR REPLACE FUNCTION successor_transfer(p_owner TEXT, p_successor TEXT, p_due_only BOOLEAN)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  v_membership UUID;
  v_previous TEXT;
  v_assignment successor_assignments%ROWTYPE;
  v_activity TIMESTAMPTZ;
BEGIN
  PERFORM id FROM users WHERE id IN (p_owner, p_successor) ORDER BY id FOR UPDATE;
  IF NOT successor_can_manage(p_owner) THEN RETURN 'ineligible'; END IF;
  IF p_due_only THEN
    SELECT * INTO v_assignment FROM successor_assignments WHERE owner_user_id = p_owner FOR UPDATE;
    IF NOT FOUND OR v_assignment.successor_user_id IS DISTINCT FROM p_successor THEN RETURN 'not_due'; END IF;
    SELECT last_activity_at INTO v_activity FROM users WHERE id = p_owner;
    IF v_activity + make_interval(days => v_assignment.inactivity_days) > clock_timestamp() THEN
      RETURN 'not_due';
    END IF;
  ELSIF NOT successor_can_select(p_owner, p_successor) THEN
    RETURN 'invalid_successor';
  END IF;
  SELECT membership INTO v_previous FROM users WHERE id = p_successor AND id <> p_owner;
  IF NOT FOUND OR v_previous = 'legacy-forever' THEN RETURN 'invalid_successor'; END IF;
  SELECT id INTO v_membership FROM lifetime_memberships
    WHERE current_owner_user_id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RETURN 'ineligible'; END IF;
  UPDATE users SET membership = 'free' WHERE id = p_owner;
  UPDATE users SET membership = 'legacy-forever' WHERE id = p_successor;
  UPDATE lifetime_memberships SET current_owner_user_id = p_successor WHERE id = v_membership;
  INSERT INTO successor_transfers (membership_id, original_owner_user_id, successor_user_id, successor_previous_membership)
  VALUES (v_membership, p_owner, p_successor, v_previous);
  DELETE FROM successor_assignments WHERE owner_user_id IN (p_owner, p_successor);
  RETURN 'transferred';
END
$$;

INSERT INTO schema_migrations (version) VALUES ('035_successor_membership_transfer')
ON CONFLICT (version) DO NOTHING;

COMMIT;

INSERT INTO schema_migrations (version) VALUES ('036_family_calendar_notes')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version) VALUES ('037_family_event_updates')
ON CONFLICT (version) DO NOTHING;

CREATE OR REPLACE FUNCTION enforce_membership_family_audience(p_owner TEXT, p_audience TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_membership TEXT;
BEGIN
  SELECT membership INTO v_membership FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Membership account is unavailable';
  END IF;
  IF p_audience <> 'family'
      AND v_membership IN ('free', 'legacy-plus', 'family-legacy', 'legacy-forever')
      AND EXISTS (
        SELECT 1 FROM beta_access_reviews
        WHERE user_id = p_owner AND status = 'not-grandfathered'
      ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'NSG_MEMBERSHIP_FAMILY_ONLY';
  END IF;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('038_membership_family_audience')
ON CONFLICT (version) DO NOTHING;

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

CREATE TABLE IF NOT EXISTS lifetime_provisioning_grants (
  membership_id UUID PRIMARY KEY REFERENCES lifetime_memberships(id),
  recipient_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  granted_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  previous_membership TEXT NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE OR REPLACE FUNCTION provision_legacy_forever(p_owner TEXT, p_granted_by TEXT)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  v_previous TEXT;
  v_membership UUID;
BEGIN
  IF p_owner IS NULL OR p_granted_by IS NULL THEN
    RAISE EXCEPTION 'Lifetime grant requires an account and an authorizer';
  END IF;
  SELECT membership INTO v_previous FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lifetime grant account is unavailable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_granted_by) THEN
    RAISE EXCEPTION 'Lifetime grant authorizer is unavailable';
  END IF;
  IF v_previous IN ('tier-2', 'tier-3') THEN
    RAISE EXCEPTION 'Legacy membership requires explicit review';
  END IF;
  SELECT id INTO v_membership FROM lifetime_memberships WHERE current_owner_user_id = p_owner;
  IF FOUND THEN
    IF v_previous <> 'legacy-forever' THEN
      RAISE EXCEPTION 'Lifetime membership ownership is inconsistent';
    END IF;
    RETURN 'already_active';
  END IF;
  IF EXISTS (SELECT 1 FROM successor_transfers WHERE original_owner_user_id = p_owner) THEN
    RAISE EXCEPTION 'Previously transferred membership requires explicit review';
  END IF;
  INSERT INTO lifetime_memberships (current_owner_user_id)
    VALUES (p_owner) RETURNING id INTO v_membership;
  UPDATE users SET membership = 'legacy-forever' WHERE id = p_owner;
  INSERT INTO lifetime_provisioning_grants
    (membership_id, recipient_user_id, granted_by_user_id, previous_membership)
  VALUES (v_membership, p_owner, p_granted_by, v_previous);
  RETURN 'provisioned';
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('040_lifetime_provisioning')
ON CONFLICT (version) DO NOTHING;

CREATE OR REPLACE FUNCTION provision_reviewed_legacy_forever(
  p_owner TEXT, p_granted_by TEXT, p_username TEXT, p_membership TEXT
) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  v_username TEXT;
  v_membership TEXT;
BEGIN
  IF p_owner IS NULL OR p_granted_by IS NULL OR p_username IS NULL OR p_membership IS NULL THEN
    RAISE EXCEPTION 'Lifetime grant requires a reviewed account and an authorizer';
  END IF;
  SELECT username, membership INTO v_username, v_membership FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RETURN 'account_missing'; END IF;
  IF v_username <> p_username THEN RETURN 'review_changed'; END IF;
  IF v_membership <> p_membership AND NOT (
    v_membership = 'legacy-forever' AND EXISTS (
      SELECT 1 FROM lifetime_memberships WHERE current_owner_user_id = p_owner
    )
  ) THEN RETURN 'review_changed'; END IF;
  RETURN provision_legacy_forever(p_owner, p_granted_by);
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('041_reviewed_lifetime_grants')
ON CONFLICT (version) DO NOTHING;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN (
    'connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined',
    'legacy_tree_request', 'private_moment_access_request',
    'future_moment_maker_invitation', 'family_placeholder_request',
    'cannot_open_until_received'
  )
);

CREATE OR REPLACE FUNCTION notify_time_capsule_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_now TEXT := clock_timestamp()::text;
BEGIN
  IF NEW.status <> 'active' OR NEW.recipient_user_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'active'
      AND OLD.recipient_user_id IS NOT DISTINCT FROM NEW.recipient_user_id THEN
    RETURN NEW;
  END IF;
  INSERT INTO notifications
    (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id,
     message, read_at, created_at, updated_at)
  SELECT gen_random_uuid()::text, NEW.recipient_user_id, m.user_id,
    'cannot_open_until_received', 'moment', m.id,
    'Someone left you a Cannot Open Until™ Moment', NULL, v_now, v_now
  FROM moments m WHERE m.id = NEW.moment_id AND m.kind = 'cannot-open-until'
  ON CONFLICT (recipient_user_id, type, related_entity_type, related_entity_id)
  DO UPDATE SET id = EXCLUDED.id, actor_user_id = EXCLUDED.actor_user_id,
    read_at = NULL, created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS cannot_open_until_recipient_activity ON cannot_open_until_settings;
CREATE TRIGGER cannot_open_until_recipient_activity
  AFTER INSERT OR UPDATE ON cannot_open_until_settings
  FOR EACH ROW EXECUTE FUNCTION notify_time_capsule_recipient();

INSERT INTO schema_migrations (version) VALUES ('042_cannot_open_until_activity')
ON CONFLICT (version) DO NOTHING;

BEGIN;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN (
    'connected_lives_request', 'connected_lives_accepted', 'connected_lives_declined',
    'legacy_tree_request', 'private_moment_access_request',
    'future_moment_maker_invitation', 'family_placeholder_request',
    'cannot_open_until_received', 'family_shout_out', 'family_update', 'shared_moment',
    'personal_moment_received'
  )
);

CREATE OR REPLACE FUNCTION notify_family_feed_tree_activity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  activity_type TEXT;
  entity_type TEXT;
BEGIN
  IF TG_TABLE_NAME = 'family_bulletins' THEN
    activity_type := 'family_shout_out';
    entity_type := 'family_bulletin';
  ELSE
    activity_type := 'family_update';
    entity_type := 'family_event_update';
  END IF;
  INSERT INTO notifications
    (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id,
     message, created_at, updated_at)
  SELECT gen_random_uuid()::text, member.user_id, NEW.author_user_id, activity_type,
    entity_type, NEW.id, '', clock_timestamp()::text, clock_timestamp()::text
  FROM legacy_tree_members member
  WHERE member.tree_id = NEW.tree_id AND member.user_id <> NEW.author_user_id
  ON CONFLICT (recipient_user_id, type, related_entity_type, related_entity_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS family_bulletin_activity ON family_bulletins;
CREATE TRIGGER family_bulletin_activity AFTER INSERT ON family_bulletins
  FOR EACH ROW EXECUTE FUNCTION notify_family_feed_tree_activity();
DROP TRIGGER IF EXISTS family_event_update_activity ON family_event_updates;
CREATE TRIGGER family_event_update_activity AFTER INSERT ON family_event_updates
  FOR EACH ROW EXECUTE FUNCTION notify_family_feed_tree_activity();

CREATE OR REPLACE FUNCTION notify_family_feed_shared_moment()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind <> 'shared' OR NEW.archived_at IS NOT NULL OR NEW.access_code_hash IS NOT NULL
      OR NEW.audience = 'private' THEN RETURN NEW; END IF;
  INSERT INTO notifications
    (id, recipient_user_id, actor_user_id, type, related_entity_type, related_entity_id,
     message, created_at, updated_at)
  SELECT gen_random_uuid()::text, viewer.id, NEW.user_id, 'shared_moment', 'moment',
    NEW.id, '', clock_timestamp()::text, clock_timestamp()::text
  FROM users viewer
  JOIN users author ON author.id = NEW.user_id
  WHERE viewer.id <> NEW.user_id
    AND (
      EXISTS (SELECT 1 FROM connected_lives cl WHERE cl.status = 'accepted'
        AND ((cl.owner_user_id = NEW.user_id AND cl.connected_user_id = viewer.id)
          OR (cl.connected_user_id = NEW.user_id AND cl.owner_user_id = viewer.id)))
      OR EXISTS (SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON a.tree_id = b.tree_id
        WHERE a.user_id = NEW.user_id AND b.user_id = viewer.id)
    )
    AND (
      (NEW.audience = 'public' AND author.discoverability IN ('searchable', 'public')
        AND author.public_shared_moments)
      OR (NEW.audience = 'connections' AND EXISTS (
        SELECT 1 FROM connected_lives cl WHERE cl.status = 'accepted'
          AND ((cl.owner_user_id = NEW.user_id AND cl.connected_user_id = viewer.id)
            OR (cl.connected_user_id = NEW.user_id AND cl.owner_user_id = viewer.id))))
      OR (NEW.audience = 'family' AND EXISTS (
        SELECT 1 FROM legacy_tree_members a JOIN legacy_tree_members b ON a.tree_id = b.tree_id
        WHERE a.user_id = NEW.user_id AND b.user_id = viewer.id))
    )
  ON CONFLICT (recipient_user_id, type, related_entity_type, related_entity_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS shared_moment_activity ON moments;
CREATE TRIGGER shared_moment_activity AFTER INSERT ON moments
  FOR EACH ROW EXECUTE FUNCTION notify_family_feed_shared_moment();

INSERT INTO schema_migrations (version) VALUES ('043_family_feed_activity')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;
CREATE OR REPLACE FUNCTION lock_account_time_zone(p_user TEXT, p_expected TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  actual TEXT;
BEGIN
  SELECT time_zone INTO actual FROM users WHERE id = p_user FOR UPDATE;
  IF actual IS NULL OR actual IS DISTINCT FROM p_expected THEN
    RAISE EXCEPTION 'Account time zone changed';
  END IF;
END;
$$;
INSERT INTO schema_migrations (version) VALUES ('044_account_time_zone')
ON CONFLICT (version) DO NOTHING;
COMMIT;

INSERT INTO schema_migrations (version) VALUES ('045_personal_moment_recipients')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version) VALUES ('046_moments_for_us')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version) VALUES ('053_honored_life_tree_visibility')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version) VALUES ('054_independent_honored_lives')
ON CONFLICT (version) DO NOTHING;

CREATE OR REPLACE FUNCTION remove_connected_life(p_connection_id TEXT, p_actor_id TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE connection connected_lives%ROWTYPE;
BEGIN
  SELECT * INTO connection FROM connected_lives
    WHERE id = p_connection_id AND status = 'accepted'
      AND p_actor_id IN (owner_user_id, connected_user_id)
    FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;

  UPDATE personal_moment_recipients r
  SET preserved_after_connection_removal = TRUE, relationship_id = NULL
  FROM moments m
  WHERE r.moment_id = m.id AND r.relationship_kind = 'connection'
    AND (r.relationship_id IS NULL OR r.relationship_id = connection.id)
    AND ((m.user_id = connection.owner_user_id AND r.recipient_user_id = connection.connected_user_id)
      OR (m.user_id = connection.connected_user_id AND r.recipient_user_id = connection.owner_user_id));

  DELETE FROM connected_lives WHERE id = connection.id;
  RETURN TRUE;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('055_remove_connected_life')
ON CONFLICT (version) DO NOTHING;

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

INSERT INTO schema_migrations (version) VALUES ('057_birthday_privacy_and_reminder')
ON CONFLICT (version) DO NOTHING;

BEGIN;

CREATE TABLE stripe_customers (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  stripe_customer_id TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE billing_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_key TEXT NOT NULL CHECK (product_key IN (
    'legacy-plus', 'family-legacy', 'legacy-forever',
    'more-moments-free', 'more-moments-legacy-plus'
  )),
  price_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  currency TEXT NOT NULL CHECK (currency = 'usd'),
  billing_type TEXT NOT NULL CHECK (billing_type IN ('subscription', 'one-time')),
  status TEXT NOT NULL CHECK (status IN (
    'pending', 'active', 'past_due', 'paid', 'canceled', 'expired', 'failed'
  )),
  previous_membership TEXT CHECK (previous_membership IN (
    'free', 'tier-2', 'tier-3', 'legacy-plus', 'family-legacy', 'legacy-forever'
  )),
  stripe_customer_id TEXT NOT NULL,
  checkout_session_id TEXT UNIQUE,
  payment_intent_id TEXT UNIQUE,
  subscription_id TEXT UNIQUE,
  initial_payment_verified_at TIMESTAMPTZ,
  video_capacity INTEGER NOT NULL DEFAULT 0 CHECK (video_capacity >= 0),
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  CHECK (
    (billing_type = 'subscription' AND product_key IN ('legacy-plus', 'family-legacy'))
    OR (billing_type = 'one-time' AND product_key IN (
      'legacy-forever', 'more-moments-free', 'more-moments-legacy-plus'
    ))
  ),
  CHECK (billing_type <> 'subscription' OR status NOT IN ('active', 'past_due')
    OR initial_payment_verified_at IS NOT NULL),
  CHECK (
    (product_key = 'more-moments-free' AND video_capacity = 10)
    OR (product_key = 'more-moments-legacy-plus' AND video_capacity = 25)
    OR (product_key NOT IN ('more-moments-free', 'more-moments-legacy-plus') AND video_capacity = 0)
  )
);
CREATE INDEX billing_orders_user_created_idx ON billing_orders(user_id, created_at DESC);
CREATE UNIQUE INDEX billing_orders_one_pending_order_idx ON billing_orders(user_id)
  WHERE status = 'pending';
CREATE UNIQUE INDEX billing_orders_one_current_subscription_idx ON billing_orders(user_id)
  WHERE billing_type = 'subscription' AND status IN ('pending', 'active', 'past_due');

CREATE TABLE stripe_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  order_id UUID NOT NULL REFERENCES billing_orders(id) ON DELETE CASCADE,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE OR REPLACE FUNCTION apply_stripe_billing_event(
  p_event_id TEXT,
  p_event_type TEXT,
  p_order_id UUID,
  p_checkout_session_id TEXT,
  p_customer_id TEXT,
  p_payment_intent_id TEXT,
  p_subscription_id TEXT,
  p_price_id TEXT,
  p_amount_cents INTEGER,
  p_currency TEXT,
  p_payment_status TEXT,
  p_subscription_status TEXT,
  p_current_period_end TIMESTAMPTZ,
  p_cancel_at_period_end BOOLEAN
) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  v_order billing_orders%ROWTYPE;
  v_membership TEXT;
  v_customer_id TEXT;
  v_next_status TEXT;
BEGIN
  IF p_event_type NOT IN (
    'checkout.session.completed', 'checkout.session.expired',
    'checkout.session.async_payment_succeeded',
    'customer.subscription.created', 'customer.subscription.updated',
    'customer.subscription.deleted'
  ) THEN
    RETURN 'ignored';
  END IF;

  SELECT * INTO v_order FROM billing_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Stripe event references an unknown billing order'; END IF;

  INSERT INTO stripe_webhook_events (event_id, event_type, order_id)
  VALUES (p_event_id, p_event_type, p_order_id)
  ON CONFLICT (event_id) DO NOTHING;
  IF NOT FOUND THEN RETURN 'duplicate'; END IF;

  SELECT membership INTO v_membership FROM users WHERE id = v_order.user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Billing account is unavailable'; END IF;
  IF v_order.status IN ('canceled', 'expired', 'failed')
    AND p_event_type <> 'checkout.session.expired' THEN
    RETURN v_order.status;
  END IF;

  IF p_checkout_session_id IS NOT NULL
    AND v_order.checkout_session_id IS NOT NULL
    AND v_order.checkout_session_id <> p_checkout_session_id THEN
    RAISE EXCEPTION 'Checkout session does not match the billing order';
  END IF;
  IF p_customer_id IS NOT NULL THEN
    SELECT stripe_customer_id INTO v_customer_id
      FROM stripe_customers WHERE user_id = v_order.user_id;
    IF v_customer_id IS DISTINCT FROM p_customer_id
      OR v_order.stripe_customer_id IS DISTINCT FROM p_customer_id THEN
      RAISE EXCEPTION 'Stripe customer does not match the billing order';
    END IF;
  END IF;
  IF p_price_id IS NOT NULL AND p_price_id IS DISTINCT FROM v_order.price_id THEN
    RAISE EXCEPTION 'Stripe price does not match the billing order';
  END IF;
  IF p_payment_intent_id IS NOT NULL AND v_order.payment_intent_id IS NOT NULL
    AND v_order.payment_intent_id <> p_payment_intent_id THEN
    RAISE EXCEPTION 'Payment intent does not match the billing order';
  END IF;
  IF p_subscription_id IS NOT NULL AND v_order.subscription_id IS NOT NULL
    AND v_order.subscription_id <> p_subscription_id THEN
    RAISE EXCEPTION 'Subscription does not match the billing order';
  END IF;

  IF p_event_type = 'checkout.session.expired' THEN
    UPDATE billing_orders SET status = 'expired', updated_at = clock_timestamp()
      WHERE id = v_order.id AND status = 'pending' AND initial_payment_verified_at IS NULL;
    IF FOUND THEN RETURN 'expired'; END IF;
    RETURN v_order.status;
  END IF;

  IF p_event_type IN ('checkout.session.completed', 'checkout.session.async_payment_succeeded') THEN
    IF p_amount_cents IS DISTINCT FROM v_order.amount_cents
      OR lower(COALESCE(p_currency, '')) <> v_order.currency THEN
      RAISE EXCEPTION 'Checkout amount or currency does not match the billing order';
    END IF;
    UPDATE billing_orders SET
      checkout_session_id = COALESCE(checkout_session_id, p_checkout_session_id),
      payment_intent_id = COALESCE(payment_intent_id, p_payment_intent_id),
      subscription_id = COALESCE(subscription_id, p_subscription_id),
      updated_at = clock_timestamp()
      WHERE id = v_order.id;
    IF p_payment_status IS DISTINCT FROM 'paid' THEN
      RETURN 'pending';
    END IF;

    IF v_order.billing_type = 'one-time' THEN
      UPDATE billing_orders SET status = 'paid',
        checkout_session_id = COALESCE(checkout_session_id, p_checkout_session_id),
        payment_intent_id = COALESCE(payment_intent_id, p_payment_intent_id),
        updated_at = clock_timestamp()
        WHERE id = v_order.id AND status IN ('pending', 'paid');
      IF v_order.product_key = 'legacy-forever'
        AND NOT EXISTS (
          SELECT 1 FROM lifetime_memberships WHERE current_owner_user_id = v_order.user_id
        ) THEN
        IF v_membership IN ('tier-2', 'tier-3') THEN
          RAISE EXCEPTION 'Legacy membership requires explicit review';
        END IF;
        IF EXISTS (
          SELECT 1 FROM successor_transfers
          WHERE original_owner_user_id = v_order.user_id OR successor_user_id = v_order.user_id
        ) THEN
          RAISE EXCEPTION 'Transferred lifetime ownership requires explicit review';
        END IF;
        INSERT INTO lifetime_memberships (current_owner_user_id) VALUES (v_order.user_id);
        UPDATE users SET membership = 'legacy-forever' WHERE id = v_order.user_id;
        INSERT INTO beta_access_reviews (user_id, status)
          VALUES (v_order.user_id, 'not-grandfathered')
          ON CONFLICT (user_id) DO NOTHING;
      END IF;
      IF v_order.product_key LIKE 'more-moments-%' THEN
        INSERT INTO beta_access_reviews (user_id, status)
          VALUES (v_order.user_id, 'not-grandfathered')
          ON CONFLICT (user_id) DO NOTHING;
      END IF;
      RETURN 'paid';
    END IF;

    UPDATE billing_orders SET initial_payment_verified_at =
      COALESCE(initial_payment_verified_at, clock_timestamp())
      WHERE id = v_order.id
      RETURNING initial_payment_verified_at INTO v_order.initial_payment_verified_at;
  ELSIF v_order.billing_type <> 'subscription' THEN
    RAISE EXCEPTION 'Subscription event references a one-time order';
  END IF;

  IF p_subscription_status IN ('canceled', 'incomplete_expired') THEN
    v_next_status := 'canceled';
  ELSIF v_order.initial_payment_verified_at IS NULL THEN
    RETURN 'pending';
  ELSIF p_subscription_status IN ('active', 'trialing') THEN
    v_next_status := 'active';
  ELSIF p_subscription_status IN ('past_due', 'unpaid') THEN
    v_next_status := 'past_due';
  ELSE
    RETURN 'pending';
  END IF;

  UPDATE billing_orders SET status = v_next_status,
    checkout_session_id = COALESCE(checkout_session_id, p_checkout_session_id),
    payment_intent_id = COALESCE(payment_intent_id, p_payment_intent_id),
    subscription_id = COALESCE(subscription_id, p_subscription_id),
    current_period_end = COALESCE(p_current_period_end, current_period_end),
    cancel_at_period_end = COALESCE(p_cancel_at_period_end, cancel_at_period_end),
    updated_at = clock_timestamp()
    WHERE id = v_order.id;

  IF v_next_status IN ('active', 'past_due') THEN
    IF v_membership IN ('tier-2', 'tier-3') THEN
      RAISE EXCEPTION 'Legacy membership requires explicit review';
    END IF;
    IF EXISTS (
      SELECT 1 FROM lifetime_memberships WHERE current_owner_user_id = v_order.user_id
    ) THEN
      RETURN 'lifetime_supersedes';
    END IF;
    UPDATE users SET membership = v_order.product_key WHERE id = v_order.user_id;
    INSERT INTO beta_access_reviews (user_id, status)
      VALUES (v_order.user_id, 'not-grandfathered')
      ON CONFLICT (user_id) DO NOTHING;
  ELSIF v_next_status = 'canceled' AND v_order.status IN ('active', 'past_due') THEN
    UPDATE users SET membership = v_order.previous_membership
      WHERE id = v_order.user_id AND membership = v_order.product_key
        AND v_order.previous_membership IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM lifetime_memberships WHERE current_owner_user_id = v_order.user_id
        );
  END IF;

  RETURN v_next_status;
END;
$$;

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
  v_video_addons INTEGER := 0;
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
  SELECT COALESCE(SUM(video_capacity), 0)::INTEGER INTO v_video_addons
    FROM billing_orders WHERE user_id = p_owner AND status = 'paid';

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
    v_limit := CASE WHEN v_entry.feature = 'videos'
      THEN (v_policy -> 'videos' ->> 'total')::integer + v_video_addons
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

INSERT INTO schema_migrations (version) VALUES ('058_stripe_billing')
ON CONFLICT (version) DO NOTHING;

COMMIT;

BEGIN;

CREATE OR REPLACE FUNCTION enforce_future_moment_maker_quota(
  p_owner TEXT, p_policies JSONB, p_operation TEXT, p_future_id TEXT
) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_membership TEXT;
  v_policy JSONB;
  v_limit INTEGER;
  v_current INTEGER;
BEGIN
  SELECT membership INTO v_membership FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Membership account is unavailable'; END IF;
  IF p_operation = 'restore' THEN
    PERFORM 1 FROM future_moment_makers
      WHERE id = p_future_id AND owner_user_id = p_owner
        AND (archived_at IS NOT NULL OR status = 'archived') FOR UPDATE;
    IF NOT FOUND THEN RETURN; END IF;
  ELSIF p_operation IS DISTINCT FROM 'create' THEN
    RAISE EXCEPTION 'Unknown Future Moment Maker quota operation';
  END IF;
  IF v_membership IN ('tier-2', 'tier-3') OR NOT EXISTS (
    SELECT 1 FROM beta_access_reviews WHERE user_id = p_owner AND status = 'not-grandfathered'
  ) THEN RETURN; END IF;
  v_policy := p_policies -> v_membership;
  IF v_policy IS NULL OR NOT (v_policy ? 'futureMomentMakers')
      OR jsonb_typeof(v_policy -> 'futureMomentMakers') NOT IN ('number', 'null') THEN
    RAISE EXCEPTION 'Future Moment Maker quota policy is unavailable';
  END IF;
  v_limit := (v_policy ->> 'futureMomentMakers')::integer;
  IF v_limit IS NULL THEN RETURN; END IF;
  SELECT COUNT(*)::integer INTO v_current FROM future_moment_makers
    WHERE owner_user_id = p_owner AND status <> 'archived' AND archived_at IS NULL;
  IF v_current + 1 > v_limit THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'NSG_MEMBERSHIP_QUOTA:futureMomentMakers';
  END IF;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('059_future_moment_maker_quota')
ON CONFLICT (version) DO NOTHING;

COMMIT;

INSERT INTO schema_migrations (version) VALUES ('060_preferred_language')
ON CONFLICT (version) DO NOTHING;

INSERT INTO schema_migrations (version) VALUES ('061_connected_lives_invitations')
ON CONFLICT (version) DO NOTHING;

-- BEGIN 066 inactivity release bootstrap
BEGIN;

CREATE TABLE IF NOT EXISTS cannot_open_until_inactivity (
  moment_id TEXT PRIMARY KEY REFERENCES moments(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  duration_days INTEGER NOT NULL CHECK (duration_days IN (30, 60, 90, 180)),
  activated_at TIMESTAMPTZ NOT NULL,
  last_login_evaluated_at TIMESTAMPTZ NOT NULL,
  deadline_at TIMESTAMPTZ NOT NULL,
  paused_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS cannot_open_until_inactivity_notices (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  moment_id TEXT NOT NULL REFERENCES moments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('approaching', 'final', 'released')),
  cycle_deadline TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  claimed_at TIMESTAMPTZ,
  claim_token TEXT,
  attempted_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  discarded_at TIMESTAMPTZ,
  UNIQUE (moment_id, user_id, kind, cycle_deadline)
);

CREATE INDEX IF NOT EXISTS cannot_open_until_inactivity_due_idx
  ON cannot_open_until_inactivity (deadline_at)
  WHERE enabled AND released_at IS NULL AND paused_at IS NULL;

CREATE TABLE IF NOT EXISTS account_email_change_attempts (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  attempted_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS account_email_change_requests (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  old_email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  new_email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE OR REPLACE FUNCTION confirm_account_email_change(p_user TEXT, p_token_hash TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE account_row users%ROWTYPE; request_row account_email_change_requests%ROWTYPE;
BEGIN
  SELECT * INTO account_row FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  SELECT * INTO request_row FROM account_email_change_requests
    WHERE user_id = p_user AND token_hash = p_token_hash AND expires_at > clock_timestamp() FOR UPDATE;
  IF NOT FOUND OR account_row.account_status <> 'active' OR account_row.email IS DISTINCT FROM request_row.old_email
      OR account_row.password_hash IS DISTINCT FROM request_row.password_hash THEN RETURN FALSE; END IF;
  UPDATE users SET email = request_row.new_email, updated_at = clock_timestamp() WHERE id = p_user;
  DELETE FROM account_email_change_requests WHERE user_id = p_user;
  DELETE FROM password_reset_tokens WHERE user_id = p_user;
  DELETE FROM sessions WHERE user_id = p_user;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION release_inactive_time_capsules(p_owner TEXT)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE item RECORD; released_count INTEGER := 0; recipient TEXT; released_time TIMESTAMPTZ;
BEGIN
  PERFORM 1 FROM users WHERE id = p_owner AND account_status = 'active' FOR UPDATE;
  IF NOT FOUND THEN RETURN 0; END IF;
  FOR item IN
    SELECT p.moment_id, p.deadline_at
    FROM cannot_open_until_inactivity p
    JOIN moments m ON m.id = p.moment_id AND m.user_id = p.owner_user_id
    WHERE p.owner_user_id = p_owner AND p.enabled AND p.released_at IS NULL
      AND p.paused_at IS NULL AND p.deadline_at <= clock_timestamp()
      AND m.archived_at IS NULL AND m.kind = 'cannot-open-until'
      AND EXISTS (SELECT 1 FROM cannot_open_until_inactivity_notices n
        WHERE n.moment_id = p.moment_id AND n.user_id = p.owner_user_id
          AND n.kind = 'approaching' AND n.cycle_deadline = p.deadline_at AND n.attempted_at IS NOT NULL)
      AND EXISTS (SELECT 1 FROM cannot_open_until_inactivity_notices n
        WHERE n.moment_id = p.moment_id AND n.user_id = p.owner_user_id
          AND n.kind = 'final' AND n.cycle_deadline = p.deadline_at AND n.attempted_at IS NOT NULL)
    ORDER BY p.moment_id FOR UPDATE OF m, p
  LOOP
    released_time := clock_timestamp();
    UPDATE cannot_open_until_settings s
      SET manual_released_at = released_time, updated_at = released_time
      WHERE s.moment_id = item.moment_id AND s.status = 'active'
        AND s.manual_released_at IS NULL AND s.unlock_at > released_time
      RETURNING s.recipient_user_id INTO recipient;
    IF FOUND THEN
      UPDATE cannot_open_until_inactivity SET released_at = released_time WHERE moment_id = item.moment_id;
      INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline)
        VALUES (item.moment_id, p_owner, 'approaching', item.deadline_at),
               (item.moment_id, p_owner, 'final', item.deadline_at),
               (item.moment_id, p_owner, 'released', item.deadline_at)
        ON CONFLICT DO NOTHING;
      IF recipient IS NOT NULL AND recipient <> p_owner THEN
        INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline)
          VALUES (item.moment_id, recipient, 'released', item.deadline_at)
          ON CONFLICT DO NOTHING;
      END IF;
      released_count := released_count + 1;
    END IF;
  END LOOP;
  RETURN released_count;
END;
$$;

CREATE OR REPLACE FUNCTION notify_inactivity_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.recipient_user_id IS NOT NULL AND NEW.recipient_user_id IS DISTINCT FROM OLD.recipient_user_id THEN
    INSERT INTO cannot_open_until_inactivity_notices (moment_id, user_id, kind, cycle_deadline)
      SELECT p.moment_id, NEW.recipient_user_id, 'released', p.deadline_at
      FROM cannot_open_until_inactivity p
      WHERE p.moment_id = NEW.moment_id AND p.released_at IS NOT NULL
      ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS cannot_open_until_inactivity_recipient_notice ON cannot_open_until_settings;
CREATE TRIGGER cannot_open_until_inactivity_recipient_notice
  AFTER UPDATE OF recipient_user_id ON cannot_open_until_settings FOR EACH ROW
  EXECUTE FUNCTION notify_inactivity_recipient();

CREATE OR REPLACE FUNCTION record_inactivity_login(p_owner TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE login_time TIMESTAMPTZ;
BEGIN
  PERFORM 1 FROM users WHERE id = p_owner FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable'; END IF;
  login_time := clock_timestamp();
  UPDATE cannot_open_until_inactivity
    SET last_login_evaluated_at = login_time,
        deadline_at = login_time + make_interval(days => duration_days),
        paused_at = CASE WHEN paused_at IS NULL THEN NULL ELSE login_time END
    WHERE owner_user_id = p_owner AND enabled AND released_at IS NULL
      AND (paused_at IS NOT NULL OR deadline_at > login_time);
END;
$$;

CREATE OR REPLACE FUNCTION configure_time_capsule_inactivity(
  p_owner TEXT, p_moment TEXT, p_duration INTEGER
) RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE changed_at TIMESTAMPTZ;
BEGIN
  IF p_duration IS NOT NULL AND p_duration NOT IN (30, 60, 90, 180) THEN
    RAISE EXCEPTION 'Invalid inactivity duration';
  END IF;
  PERFORM 1 FROM users WHERE id = p_owner AND account_status = 'active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable'; END IF;
  IF EXISTS (SELECT 1 FROM cannot_open_until_inactivity
    WHERE moment_id = p_moment AND owner_user_id = p_owner AND enabled
      AND paused_at IS NULL AND released_at IS NULL AND deadline_at <= clock_timestamp()) THEN
    RETURN FALSE;
  END IF;
  PERFORM 1 FROM moments m JOIN cannot_open_until_settings s ON s.moment_id = m.id
    WHERE m.id = p_moment AND m.user_id = p_owner AND m.kind = 'cannot-open-until'
      AND (p_duration IS NULL OR m.archived_at IS NULL) AND s.status = 'active'
      AND s.manual_released_at IS NULL AND s.unlock_at > clock_timestamp()
    FOR UPDATE OF m, s;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  IF p_duration IS NULL THEN
    UPDATE cannot_open_until_inactivity SET enabled = FALSE WHERE moment_id = p_moment AND owner_user_id = p_owner;
    RETURN TRUE;
  END IF;
  changed_at := clock_timestamp();
  INSERT INTO cannot_open_until_inactivity
    (moment_id, owner_user_id, enabled, duration_days, activated_at, last_login_evaluated_at, deadline_at)
  VALUES (p_moment, p_owner, TRUE, p_duration, changed_at, changed_at, changed_at + make_interval(days => p_duration))
  ON CONFLICT (moment_id) DO UPDATE SET
    enabled = TRUE, duration_days = EXCLUDED.duration_days, activated_at = EXCLUDED.activated_at,
    last_login_evaluated_at = EXCLUDED.last_login_evaluated_at, deadline_at = EXCLUDED.deadline_at,
    paused_at = NULL, released_at = NULL
  WHERE cannot_open_until_inactivity.owner_user_id = p_owner
    AND cannot_open_until_inactivity.released_at IS NULL;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION pause_inactivity_for_account()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.account_status = 'active' THEN
    UPDATE cannot_open_until_inactivity p
      SET deadline_at = p.deadline_at + (clock_timestamp() - p.paused_at), paused_at = NULL
      FROM moments m WHERE p.owner_user_id = NEW.id AND m.id = p.moment_id
        AND m.archived_at IS NULL AND p.paused_at IS NOT NULL AND p.released_at IS NULL;
  ELSE
    UPDATE cannot_open_until_inactivity
      SET paused_at = clock_timestamp()
      WHERE owner_user_id = NEW.id AND paused_at IS NULL AND released_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_pause_inactivity ON users;
CREATE TRIGGER users_pause_inactivity
  AFTER UPDATE OF account_status ON users FOR EACH ROW
  WHEN (OLD.account_status IS DISTINCT FROM NEW.account_status)
  EXECUTE FUNCTION pause_inactivity_for_account();

CREATE OR REPLACE FUNCTION pause_inactivity_for_archive()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.archived_at IS NOT NULL THEN
    UPDATE cannot_open_until_inactivity SET paused_at = clock_timestamp()
      WHERE moment_id = NEW.id AND paused_at IS NULL AND released_at IS NULL;
  ELSIF EXISTS (SELECT 1 FROM users WHERE id = NEW.user_id AND account_status = 'active') THEN
    UPDATE cannot_open_until_inactivity
      SET deadline_at = deadline_at + (clock_timestamp() - paused_at), paused_at = NULL
      WHERE moment_id = NEW.id AND paused_at IS NOT NULL AND released_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS moments_pause_inactivity ON moments;
CREATE TRIGGER moments_pause_inactivity
  AFTER UPDATE OF archived_at ON moments FOR EACH ROW
  WHEN (OLD.archived_at IS DISTINCT FROM NEW.archived_at)
  EXECUTE FUNCTION pause_inactivity_for_archive();

INSERT INTO schema_migrations (version) VALUES ('066_inactivity_release') ON CONFLICT (version) DO NOTHING;
COMMIT;
-- END 066 inactivity release bootstrap

BEGIN;
CREATE OR REPLACE FUNCTION enable_created_time_capsule_inactivity(
  p_owner TEXT, p_moment TEXT, p_duration INTEGER
) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  IF p_duration IS NULL OR NOT configure_time_capsule_inactivity(p_owner, p_moment, p_duration) THEN
    RAISE EXCEPTION 'Inactivity protection could not be enabled';
  END IF;
END;
$$;
INSERT INTO schema_migrations (version) VALUES ('067_inactivity_creation') ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

CREATE TABLE account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  preservation_completed_at TIMESTAMPTZ
);

CREATE FUNCTION protect_account_deletion_request_identity() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.requested_at IS DISTINCT FROM OLD.requested_at THEN
    RAISE EXCEPTION 'Account deletion request identity cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER account_deletion_request_identity_guard
  BEFORE UPDATE ON account_deletion_requests
  FOR EACH ROW EXECUTE FUNCTION protect_account_deletion_request_identity();

CREATE TABLE account_deletion_moment_classifications (
  request_id UUID NOT NULL REFERENCES account_deletion_requests(id) ON DELETE CASCADE,
  moment_id TEXT NOT NULL,
  classification TEXT NOT NULL CHECK (classification IN ('sender', 'recipient', 'shared')),
  PRIMARY KEY (request_id, moment_id)
);

CREATE TABLE retained_moment_deliveries (
  moment_id TEXT PRIMARY KEY REFERENCES moments(id) ON DELETE CASCADE,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  sender_display_name TEXT NOT NULL,
  released_by_inactivity BOOLEAN NOT NULL DEFAULT FALSE,
  retained_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX retained_moment_deliveries_recipient_idx
  ON retained_moment_deliveries (recipient_user_id);

CREATE FUNCTION protect_retained_moment_delivery() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Retained delivery ownership cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER retained_moment_delivery_immutable
  BEFORE UPDATE ON retained_moment_deliveries
  FOR EACH ROW EXECUTE FUNCTION protect_retained_moment_delivery();

ALTER TABLE moments ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE moments DROP CONSTRAINT moments_user_id_fkey;
ALTER TABLE moments ADD CONSTRAINT moments_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE moments ADD CONSTRAINT moments_retained_kind_check
  CHECK (user_id IS NOT NULL OR kind IN ('personal', 'cannot-open-until'));

CREATE FUNCTION check_retained_moment_delivery() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  target_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'moments' THEN target_id := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN target_id := OLD.moment_id;
  ELSE target_id := NEW.moment_id;
  END IF;
  IF EXISTS (
    SELECT 1 FROM moments m WHERE m.id = target_id AND
      ((m.user_id IS NULL) <> EXISTS (SELECT 1 FROM retained_moment_deliveries r WHERE r.moment_id = m.id))
  ) THEN
    RAISE EXCEPTION 'Detached Moments must have exactly one retained recipient';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER moments_retained_delivery_check
  AFTER INSERT OR UPDATE ON moments DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_retained_moment_delivery();
CREATE CONSTRAINT TRIGGER retained_delivery_moment_check
  AFTER INSERT OR UPDATE OR DELETE ON retained_moment_deliveries DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_retained_moment_delivery();

CREATE FUNCTION preserve_account_deletion_deliveries(p_request UUID)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  request account_deletion_requests%ROWTYPE;
  sender_name TEXT;
  preserved INTEGER;
BEGIN
  SELECT * INTO request FROM account_deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account deletion request not found'; END IF;
  IF request.preservation_completed_at IS NOT NULL THEN
    SELECT count(*) INTO preserved FROM account_deletion_moment_classifications
      WHERE request_id = p_request AND classification = 'recipient';
    RETURN preserved;
  END IF;

  SELECT display_name INTO sender_name FROM users
    WHERE id = request.user_id AND account_status = 'inactive' FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM sessions WHERE user_id = request.user_id) THEN
    RAISE EXCEPTION 'Account deletion access has not been disabled';
  END IF;
  PERFORM set_config('nsg.account_deletion_user', request.user_id, TRUE);

  PERFORM 1 FROM moments WHERE user_id = request.user_id ORDER BY id FOR UPDATE;
  PERFORM 1 FROM personal_moment_recipients r JOIN moments m ON m.id = r.moment_id
    WHERE m.user_id = request.user_id ORDER BY r.moment_id FOR UPDATE OF r;
  PERFORM 1 FROM cannot_open_until_settings s JOIN moments m ON m.id = s.moment_id
    WHERE m.user_id = request.user_id ORDER BY s.moment_id FOR UPDATE OF s;
  PERFORM 1 FROM moment_audio a JOIN moments m ON m.id = a.moment_id
    WHERE m.user_id = request.user_id ORDER BY a.id FOR UPDATE OF a;
  PERFORM 1 FROM moment_videos v JOIN moments m ON m.id = v.moment_id
    WHERE m.user_id = request.user_id ORDER BY v.id FOR UPDATE OF v;

  INSERT INTO account_deletion_moment_classifications (request_id, moment_id, classification)
  SELECT request.id, m.id, CASE
    WHEN m.kind = 'shared' THEN 'shared'
    WHEN m.kind = 'personal' AND EXISTS (
      SELECT 1 FROM personal_moment_recipients r
      WHERE r.moment_id = m.id AND r.recipient_user_id <> request.user_id
    ) THEN 'recipient'
    WHEN m.kind = 'cannot-open-until' AND EXISTS (
      SELECT 1 FROM cannot_open_until_settings s
      WHERE s.moment_id = m.id AND s.status = 'active'
        AND s.recipient_user_id IS NOT NULL AND s.recipient_user_id <> request.user_id
        AND (s.manual_released_at <= request.requested_at OR s.unlock_at <= request.requested_at)
    ) THEN 'recipient'
    ELSE 'sender'
  END
  FROM moments m WHERE m.user_id = request.user_id;

  INSERT INTO retained_moment_deliveries (moment_id, recipient_user_id, sender_display_name, released_by_inactivity)
  SELECT m.id, COALESCE(r.recipient_user_id, s.recipient_user_id), sender_name,
    EXISTS (SELECT 1 FROM cannot_open_until_inactivity i
      WHERE i.moment_id = m.id AND i.released_at <= request.requested_at)
  FROM account_deletion_moment_classifications c
  JOIN moments m ON m.id = c.moment_id AND m.user_id = request.user_id
  LEFT JOIN personal_moment_recipients r ON r.moment_id = m.id AND m.kind = 'personal'
  LEFT JOIN cannot_open_until_settings s ON s.moment_id = m.id AND m.kind = 'cannot-open-until'
  WHERE c.request_id = request.id AND c.classification = 'recipient';
  GET DIAGNOSTICS preserved = ROW_COUNT;

  UPDATE moment_audio a SET user_id = NULL
  FROM account_deletion_moment_classifications c
  WHERE c.request_id = request.id AND c.classification = 'recipient'
    AND a.moment_id = c.moment_id AND a.user_id = request.user_id;
  UPDATE moment_videos v SET user_id = NULL
  FROM account_deletion_moment_classifications c
  WHERE c.request_id = request.id AND c.classification = 'recipient'
    AND v.moment_id = c.moment_id AND v.user_id = request.user_id;
  UPDATE moments m SET user_id = NULL
  FROM account_deletion_moment_classifications c
  WHERE c.request_id = request.id AND c.classification = 'recipient'
    AND m.id = c.moment_id AND m.user_id = request.user_id;

  UPDATE cannot_open_until_settings s
    SET connection_id = NULL, future_recipient_id = NULL, placeholder_recipient_id = NULL
  FROM account_deletion_moment_classifications c
  WHERE c.request_id = request.id AND c.classification = 'recipient' AND s.moment_id = c.moment_id;
  DELETE FROM cannot_open_until_claims claim USING account_deletion_moment_classifications c
    WHERE c.request_id = request.id AND c.classification = 'recipient' AND claim.moment_id = c.moment_id;

  UPDATE account_deletion_requests SET preservation_completed_at = clock_timestamp()
    WHERE id = request.id;
  RETURN preserved;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('068_account_deletion_recipient_retention')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

ALTER TABLE account_deletion_requests
  ADD COLUMN state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'processing', 'completed')),
  ADD COLUMN next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  ADD COLUMN last_error_code TEXT;

CREATE FUNCTION prevent_deletion_pending_session() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM users WHERE id = NEW.user_id FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Account is unavailable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER sessions_block_pending_deletion
  BEFORE INSERT OR UPDATE OF user_id ON sessions
  FOR EACH ROW EXECUTE FUNCTION prevent_deletion_pending_session();

CREATE FUNCTION request_account_deletion(p_user TEXT, p_session_hash TEXT, p_password_hash TEXT)
RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  request_id UUID;
BEGIN
  PERFORM 1 FROM users WHERE id = p_user AND account_status = 'active'
    AND password_hash = p_password_hash FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM sessions WHERE user_id = p_user AND token_hash = p_session_hash
      AND expires_at::timestamptz > clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Account deletion authentication is unavailable';
  END IF;
  INSERT INTO account_deletion_requests (user_id) VALUES (p_user) RETURNING id INTO request_id;
  UPDATE users SET account_status = 'inactive', discoverability = 'private', featured = FALSE
    WHERE id = p_user;
  DELETE FROM sessions WHERE user_id = p_user;
  PERFORM preserve_account_deletion_deliveries(request_id);
  RETURN request_id;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('069_account_deletion_request')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

ALTER TABLE account_deletion_requests ADD COLUMN local_cleanup_at TIMESTAMPTZ;

CREATE TABLE account_deletion_media_jobs (
  request_id UUID NOT NULL REFERENCES account_deletion_requests(id) ON DELETE CASCADE,
  media_kind TEXT NOT NULL CHECK (media_kind IN ('audio', 'video')),
  media_id TEXT NOT NULL,
  pathname TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending', 'processing', 'completed', 'shared_reference')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  lease_token UUID,
  lease_expires_at TIMESTAMPTZ,
  last_error_code TEXT,
  PRIMARY KEY (request_id, media_kind, media_id)
);
CREATE INDEX account_deletion_media_jobs_due_idx
  ON account_deletion_media_jobs (next_attempt_at) WHERE state IN ('pending', 'processing');

CREATE TABLE account_deletion_upload_tombstones (
  pathname TEXT PRIMARY KEY,
  state TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'pending', 'processing')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  lease_token UUID,
  lease_expires_at TIMESTAMPTZ
);

CREATE FUNCTION account_deletion_owns_moment(p_user TEXT, p_moment TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM moments m LEFT JOIN retained_moment_deliveries r ON r.moment_id = m.id
    WHERE m.id = p_moment AND (m.user_id = p_user OR (m.user_id IS NULL AND r.recipient_user_id = p_user))
  );
$$;

CREATE FUNCTION prepare_account_deletion_cleanup(p_request UUID)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  request account_deletion_requests%ROWTYPE;
  job_count INTEGER;
BEGIN
  SELECT * INTO request FROM account_deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account deletion request not found'; END IF;
  IF request.local_cleanup_at IS NOT NULL THEN
    SELECT count(*) INTO job_count FROM account_deletion_media_jobs WHERE request_id = p_request;
    RETURN job_count;
  END IF;
  PERFORM 1 FROM users WHERE id = request.user_id AND account_status = 'inactive' FOR UPDATE;
  IF NOT FOUND OR request.preservation_completed_at IS NULL
    OR EXISTS (SELECT 1 FROM sessions WHERE user_id = request.user_id) THEN
    RAISE EXCEPTION 'Account deletion cleanup prerequisites are unavailable';
  END IF;
  PERFORM set_config('nsg.account_deletion_user', request.user_id, TRUE);

  INSERT INTO account_deletion_media_jobs (request_id, media_kind, media_id, pathname, state)
  WITH media AS (
    SELECT 'audio'::TEXT AS kind, id, user_id, moment_id, pathname FROM moment_audio
    UNION ALL
    SELECT 'video'::TEXT, id, user_id, moment_id, pathname FROM moment_videos
  ), candidates AS (
    SELECT * FROM media x WHERE
      account_deletion_owns_moment(request.user_id, x.moment_id)
      OR x.user_id = request.user_id
  )
  SELECT request.id, c.kind, c.id, c.pathname, CASE WHEN EXISTS (
    SELECT 1 FROM media other WHERE other.pathname = c.pathname
      AND (other.kind, other.id) <> (c.kind, c.id)
      AND NOT account_deletion_owns_moment(request.user_id, other.moment_id)
      AND other.user_id IS DISTINCT FROM request.user_id
  ) THEN 'shared_reference' ELSE 'pending' END
  FROM candidates c;
  GET DIAGNOSTICS job_count = ROW_COUNT;

  INSERT INTO account_deletion_upload_tombstones (pathname)
  SELECT pathname FROM moment_audio WHERE state = 'pending'
    AND (user_id = request.user_id OR account_deletion_owns_moment(request.user_id, moment_id))
  UNION
  SELECT pathname FROM moment_videos WHERE state = 'pending'
    AND (user_id = request.user_id OR account_deletion_owns_moment(request.user_id, moment_id))
  ON CONFLICT (pathname) DO NOTHING;

  DELETE FROM cannot_open_until_settings s
    WHERE account_deletion_owns_moment(request.user_id, s.moment_id);
  DELETE FROM moment_audio a USING account_deletion_media_jobs j
    WHERE j.request_id = request.id AND j.media_kind = 'audio' AND j.media_id = a.id;
  DELETE FROM moment_videos v USING account_deletion_media_jobs j
    WHERE j.request_id = request.id AND j.media_kind = 'video' AND j.media_id = v.id;
  UPDATE moment_audio SET user_id = NULL WHERE user_id = request.user_id;
  UPDATE moment_videos SET user_id = NULL WHERE user_id = request.user_id;
  DELETE FROM moments m WHERE account_deletion_owns_moment(request.user_id, m.id);
  DELETE FROM connected_lives_invitations
    WHERE inviter_user_id = request.user_id OR recipient_user_id = request.user_id;
  DELETE FROM connected_lives
    WHERE owner_user_id = request.user_id OR connected_user_id = request.user_id
      OR relationship_subject_user_id = request.user_id;
  DELETE FROM honored_lives WHERE contributor_user_id = request.user_id;
  DELETE FROM family_calendar_events WHERE creator_user_id = request.user_id;
  DELETE FROM legacy_trees WHERE owner_user_id = request.user_id;
  DELETE FROM legacy_tree_members WHERE user_id = request.user_id;
  DELETE FROM drafts WHERE user_id = request.user_id;
  DELETE FROM notifications WHERE recipient_user_id = request.user_id OR actor_user_id = request.user_id;
  DELETE FROM password_reset_tokens WHERE user_id = request.user_id;
  DELETE FROM account_email_change_requests WHERE user_id = request.user_id;
  UPDATE users SET email = 'deleted+' || request.id::TEXT || '@example.invalid',
    username = 'deleted_' || replace(request.id::TEXT, '-', ''),
    password_hash = 'disabled:' || request.id::TEXT,
    first_name = 'Deleted', middle_name = NULL, last_name = 'Account', display_name = 'Deleted Account',
    profile_photo_data = NULL, bio = '', descriptor_one = '', descriptor_two = '', descriptor_three = '',
    birthplace = NULL, location = NULL, personal_motto = NULL, birth_date = NULL, birth_year = NULL,
    memorial_date = NULL, share_birthday = FALSE, share_birthday_year = FALSE,
    share_anniversary = FALSE, share_memorial_date = FALSE, share_relationship_milestones = FALSE,
    public_profile_photo = FALSE, public_profile_bio = FALSE, public_birthplace = FALSE,
    public_location = FALSE, public_shared_moments = FALSE, public_connected_lives = FALSE,
    public_legacy_tree = FALSE, public_future_moment_makers = FALSE, public_personal_moments = FALSE
  WHERE id = request.user_id;

  UPDATE account_deletion_requests SET local_cleanup_at = clock_timestamp() WHERE id = request.id;
  RETURN job_count;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('070_account_deletion_cleanup')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

CREATE TABLE account_checkout_operations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp() + interval '10 minutes',
  finished_at TIMESTAMPTZ,
  customer_creation_email TEXT,
  customer_creation_name TEXT,
  customer_creation_pending BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX account_checkout_operations_user_idx ON account_checkout_operations (user_id, expires_at);

CREATE FUNCTION begin_account_checkout(p_user TEXT) RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  operation_id UUID;
BEGIN
  PERFORM 1 FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = p_user) THEN
    RAISE EXCEPTION 'Account checkout is unavailable';
  END IF;
  INSERT INTO account_checkout_operations (user_id) VALUES (p_user) RETURNING id INTO operation_id;
  RETURN operation_id;
END;
$$;

CREATE FUNCTION assert_account_checkout(p_user TEXT, p_operation UUID) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = p_user)
    OR NOT EXISTS (SELECT 1 FROM account_checkout_operations WHERE id = p_operation AND user_id = p_user
      AND finished_at IS NULL AND expires_at > clock_timestamp()) THEN
    RAISE EXCEPTION 'Account checkout is unavailable';
  END IF;
END;
$$;

CREATE FUNCTION finish_account_checkout(p_user TEXT, p_operation UUID) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE account_checkout_operations SET finished_at = clock_timestamp()
    WHERE id = p_operation AND user_id = p_user AND finished_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account checkout operation is unavailable'; END IF;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('071_account_deletion_billing_fence')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

ALTER TABLE account_deletion_requests
  ADD COLUMN billing_closed_at TIMESTAMPTZ,
  ADD COLUMN billing_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN billing_next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  ADD COLUMN billing_lease_token UUID,
  ADD COLUMN billing_lease_expires_at TIMESTAMPTZ,
  ADD COLUMN billing_last_error_code TEXT;

INSERT INTO schema_migrations (version) VALUES ('072_account_deletion_billing_jobs')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

CREATE FUNCTION prevent_pending_deletion_content_write() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  old_user TEXT;
  new_user TEXT;
  old_moment TEXT;
  new_moment TEXT;
  owner_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'moments' THEN
    IF TG_OP <> 'INSERT' THEN old_user := OLD.user_id; old_moment := OLD.id; END IF;
    IF TG_OP <> 'DELETE' THEN new_user := NEW.user_id; new_moment := NEW.id; END IF;
  ELSIF TG_TABLE_NAME IN ('moment_audio', 'moment_videos') THEN
    IF TG_OP <> 'INSERT' THEN old_user := OLD.user_id; old_moment := OLD.moment_id; END IF;
    IF TG_OP <> 'DELETE' THEN new_user := NEW.user_id; new_moment := NEW.moment_id; END IF;
  ELSE
    IF TG_OP <> 'INSERT' THEN old_moment := OLD.moment_id; END IF;
    IF TG_OP <> 'DELETE' THEN new_moment := NEW.moment_id; END IF;
  END IF;
  FOR owner_id IN
    SELECT DISTINCT id FROM (
      SELECT old_user AS id UNION ALL SELECT new_user
      UNION ALL SELECT m.user_id FROM moments m WHERE m.id IN (old_moment, new_moment)
      UNION ALL SELECT r.recipient_user_id FROM retained_moment_deliveries r
        WHERE r.moment_id IN (old_moment, new_moment)
    ) owners WHERE id IS NOT NULL ORDER BY id
  LOOP
    PERFORM 1 FROM users WHERE id = owner_id FOR SHARE;
    IF EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = owner_id)
      AND current_setting('nsg.account_deletion_user', TRUE) IS DISTINCT FROM owner_id THEN
      RAISE EXCEPTION 'Account deletion blocks content changes';
    END IF;
  END LOOP;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER moments_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON moments
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();
CREATE TRIGGER audio_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON moment_audio
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();
CREATE TRIGGER videos_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON moment_videos
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();
CREATE TRIGGER personal_recipients_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON personal_moment_recipients
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();
CREATE TRIGGER capsule_settings_deletion_fence BEFORE INSERT OR UPDATE OR DELETE ON cannot_open_until_settings
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_content_write();

CREATE FUNCTION prevent_pending_deletion_user_update() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id = OLD.id)
    AND current_setting('nsg.account_deletion_user', TRUE) IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Account deletion blocks account changes';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER users_deletion_fence BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION prevent_pending_deletion_user_update();

CREATE OR REPLACE FUNCTION request_account_deletion(p_user TEXT, p_session_hash TEXT, p_password_hash TEXT)
RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  request_id UUID;
BEGIN
  PERFORM 1 FROM users WHERE id = p_user AND account_status = 'active'
    AND password_hash = p_password_hash FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM sessions WHERE user_id = p_user AND token_hash = p_session_hash
      AND expires_at::timestamptz > clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Account deletion authentication is unavailable';
  END IF;
  INSERT INTO account_deletion_requests (user_id) VALUES (p_user) RETURNING id INTO request_id;
  PERFORM set_config('nsg.account_deletion_user', p_user, TRUE);
  UPDATE users SET account_status = 'inactive', discoverability = 'private', featured = FALSE
    WHERE id = p_user;
  DELETE FROM sessions WHERE user_id = p_user;
  PERFORM preserve_account_deletion_deliveries(request_id);
  PERFORM prepare_account_deletion_cleanup(request_id);
  RETURN request_id;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('073_account_deletion_fencing')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

CREATE TABLE account_deletion_audit (
  request_id UUID PRIMARY KEY,
  requested_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  media_jobs INTEGER NOT NULL CHECK (media_jobs >= 0)
);

CREATE TABLE account_deletion_accounting_records (
  order_id UUID PRIMARY KEY,
  request_id UUID NOT NULL REFERENCES account_deletion_audit(request_id),
  product_key TEXT NOT NULL,
  price_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  billing_type TEXT NOT NULL,
  status TEXT NOT NULL,
  payment_intent_id TEXT,
  subscription_id TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE FUNCTION finalize_account_deletion(p_request UUID) RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
  request account_deletion_requests%ROWTYPE;
  count_media INTEGER;
BEGIN
  SELECT * INTO request FROM account_deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN
    RETURN EXISTS (SELECT 1 FROM account_deletion_audit WHERE request_id = p_request);
  END IF;
  PERFORM 1 FROM users WHERE id = request.user_id AND account_status = 'inactive' FOR UPDATE;
  IF NOT FOUND OR request.local_cleanup_at IS NULL OR request.billing_closed_at IS NULL
    OR EXISTS (SELECT 1 FROM sessions WHERE user_id = request.user_id)
    OR EXISTS (SELECT 1 FROM account_deletion_media_jobs WHERE request_id = p_request
      AND state NOT IN ('completed', 'shared_reference'))
    OR EXISTS (SELECT 1 FROM moments WHERE user_id = request.user_id)
    OR EXISTS (SELECT 1 FROM retained_moment_deliveries WHERE recipient_user_id = request.user_id)
    OR EXISTS (SELECT 1 FROM moment_audio WHERE user_id = request.user_id)
    OR EXISTS (SELECT 1 FROM moment_videos WHERE user_id = request.user_id)
  THEN RAISE EXCEPTION 'Account deletion cleanup is incomplete'; END IF;
  PERFORM 1 FROM billing_orders WHERE user_id = request.user_id FOR UPDATE;
  SELECT count(*) INTO count_media FROM account_deletion_media_jobs WHERE request_id = p_request;
  INSERT INTO account_deletion_audit (request_id, requested_at, media_jobs)
    VALUES (request.id, request.requested_at, count_media);
  INSERT INTO account_deletion_accounting_records
    (order_id, request_id, product_key, price_id, amount_cents, currency, billing_type, status,
      payment_intent_id, subscription_id, created_at, updated_at)
  SELECT id, request.id, product_key, price_id, amount_cents, currency, billing_type, status,
    payment_intent_id, subscription_id, created_at, updated_at
  FROM billing_orders WHERE user_id = request.user_id;
  UPDATE successor_transfers SET original_owner_user_id = 'deleted_' || request.id::TEXT
    WHERE original_owner_user_id = request.user_id;
  UPDATE successor_transfers SET successor_user_id = 'deleted_' || request.id::TEXT
    WHERE successor_user_id = request.user_id;
  DELETE FROM account_status_history WHERE user_id = request.user_id;
  DELETE FROM account_deletion_requests WHERE id = request.id;
  DELETE FROM users WHERE id = request.user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account deletion finalization failed'; END IF;
  RETURN TRUE;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('074_account_deletion_finalization')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE IF NOT EXISTS account_signup_tracking (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  started_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO account_signup_tracking (singleton) VALUES (TRUE)
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS account_signup_daily (
  signup_date DATE PRIMARY KEY,
  signup_count BIGINT NOT NULL CHECK (signup_count >= 0)
);

CREATE OR REPLACE FUNCTION count_anonymous_signup() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO account_signup_daily (signup_date, signup_count)
  VALUES ((clock_timestamp() AT TIME ZONE 'UTC')::date, 1)
  ON CONFLICT (signup_date) DO UPDATE
    SET signup_count = account_signup_daily.signup_count + 1;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS count_anonymous_signup ON users;
CREATE TRIGGER count_anonymous_signup AFTER INSERT ON users
FOR EACH ROW EXECUTE FUNCTION count_anonymous_signup();

INSERT INTO schema_migrations (version) VALUES ('076_anonymous_signup_counts')
ON CONFLICT (version) DO NOTHING;

COMMIT;

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS theme_access_grandfathered BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '077_grandfather_theme_access') THEN
    -- NOSONAR - One-time historical backfill; no predicate should exclude existing accounts.
    UPDATE users SET theme_access_grandfathered = TRUE;
    INSERT INTO schema_migrations (version) VALUES ('077_grandfather_theme_access');
  END IF;
END;
$$;

COMMIT;

BEGIN;

ALTER TABLE legacy_trees ADD COLUMN IF NOT EXISTS positioning_anchor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE legacy_trees ADD COLUMN IF NOT EXISTS positioning_anchor_placeholder_id TEXT REFERENCES family_placeholders(id) ON DELETE SET NULL;
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS anonymized_tree_member BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE family_placeholders ALTER COLUMN created_by_user_id DROP NOT NULL;
ALTER TABLE future_moment_makers ALTER COLUMN owner_user_id DROP NOT NULL;

UPDATE legacy_trees SET positioning_anchor_user_id = owner_user_id
WHERE positioning_anchor_user_id IS NULL AND positioning_anchor_placeholder_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '086_family_tree_ownership_transfers');

CREATE OR REPLACE FUNCTION initialize_legacy_tree_anchor()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.positioning_anchor_user_id := NEW.owner_user_id;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS initialize_legacy_tree_anchor ON legacy_trees;
CREATE TRIGGER initialize_legacy_tree_anchor BEFORE INSERT ON legacy_trees
FOR EACH ROW EXECUTE FUNCTION initialize_legacy_tree_anchor();

CREATE OR REPLACE FUNCTION prevent_legacy_tree_anchor_removal()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM legacy_trees WHERE id = OLD.legacy_tree_id AND positioning_anchor_placeholder_id = OLD.id) THEN
    RAISE EXCEPTION 'The tree positioning reference cannot be removed';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS prevent_legacy_tree_anchor_removal ON family_placeholders;
CREATE TRIGGER prevent_legacy_tree_anchor_removal BEFORE DELETE ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION prevent_legacy_tree_anchor_removal();

CREATE OR REPLACE FUNCTION prevent_shared_legacy_tree_deletion()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = OLD.id AND user_id <> OLD.owner_user_id) THEN
    RAISE EXCEPTION 'Transfer ownership of the shared Legacy Tree before deleting the account' USING ERRCODE = 'NSG02';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS prevent_shared_legacy_tree_deletion ON legacy_trees;
CREATE TRIGGER prevent_shared_legacy_tree_deletion BEFORE DELETE ON legacy_trees
FOR EACH ROW EXECUTE FUNCTION prevent_shared_legacy_tree_deletion();

CREATE TABLE IF NOT EXISTS legacy_tree_ownership_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id TEXT NOT NULL,
  live_tree_id TEXT REFERENCES legacy_trees(id) ON DELETE SET NULL,
  original_owner_account_id TEXT NOT NULL,
  new_owner_account_id TEXT NOT NULL,
  original_owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  new_owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  original_owner_name TEXT NOT NULL,
  new_owner_name TEXT NOT NULL,
  authorization_method TEXT NOT NULL DEFAULT 'authenticated_confirmation'
    CHECK (authorization_method = 'authenticated_confirmation'),
  authorized_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  accepted_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'cancelled')),
  CHECK (original_owner_account_id <> new_owner_account_id),
  CHECK (live_tree_id IS NULL OR live_tree_id = tree_id),
  CHECK (original_owner_user_id IS NULL OR original_owner_user_id = original_owner_account_id),
  CHECK (new_owner_user_id IS NULL OR new_owner_user_id = new_owner_account_id),
  CHECK ((status = 'accepted') = (accepted_at IS NOT NULL)),
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL)),
  CHECK (status <> 'pending' OR (live_tree_id IS NOT NULL AND original_owner_user_id IS NOT NULL AND new_owner_user_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS legacy_tree_one_pending_transfer_idx
  ON legacy_tree_ownership_transfers (tree_id) WHERE status = 'pending';

CREATE OR REPLACE FUNCTION propose_legacy_tree_transfer(p_tree TEXT, p_owner TEXT, p_recipient TEXT)
RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  owner_name TEXT;
  recipient_name TEXT;
  result UUID;
BEGIN
  IF p_owner = p_recipient THEN RETURN NULL; END IF;
  PERFORM 1 FROM users WHERE id IN (p_owner, p_recipient) ORDER BY id FOR SHARE;
  SELECT display_name INTO owner_name FROM users WHERE id = p_owner AND account_status = 'active';
  SELECT display_name INTO recipient_name FROM users WHERE id = p_recipient AND account_status = 'active';
  IF owner_name IS NULL OR recipient_name IS NULL OR EXISTS (
    SELECT 1 FROM account_deletion_requests WHERE user_id IN (p_owner, p_recipient)
  ) THEN RETURN NULL; END IF;
  PERFORM 1 FROM legacy_trees WHERE id = p_tree AND owner_user_id = p_owner FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM legacy_tree_members WHERE tree_id = p_tree AND user_id = p_recipient
  ) OR EXISTS (
    SELECT 1 FROM legacy_tree_ownership_transfers WHERE tree_id = p_tree AND status = 'pending'
  ) THEN RETURN NULL; END IF;
  INSERT INTO legacy_tree_ownership_transfers
    (tree_id, live_tree_id, original_owner_account_id, new_owner_account_id,
     original_owner_user_id, new_owner_user_id, original_owner_name, new_owner_name)
  VALUES (p_tree, p_tree, p_owner, p_recipient, p_owner, p_recipient, owner_name, recipient_name)
  RETURNING id INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION accept_legacy_tree_transfer(p_transfer UUID, p_recipient TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
  offer legacy_tree_ownership_transfers%ROWTYPE;
BEGIN
  SELECT * INTO offer FROM legacy_tree_ownership_transfers WHERE id = p_transfer AND new_owner_user_id = p_recipient;
  IF NOT FOUND OR offer.status <> 'pending' THEN RETURN FALSE; END IF;
  PERFORM 1 FROM users WHERE id IN (offer.original_owner_user_id, p_recipient) ORDER BY id FOR SHARE;
  IF (SELECT count(*) FROM users WHERE id IN (offer.original_owner_user_id, p_recipient) AND account_status = 'active') <> 2
    OR EXISTS (SELECT 1 FROM account_deletion_requests WHERE user_id IN (offer.original_owner_user_id, p_recipient))
  THEN RETURN FALSE; END IF;
  PERFORM 1 FROM legacy_trees WHERE id = offer.tree_id AND owner_user_id = offer.original_owner_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  SELECT * INTO offer FROM legacy_tree_ownership_transfers
    WHERE id = p_transfer AND new_owner_user_id = p_recipient AND status = 'pending' FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM legacy_tree_members WHERE tree_id = offer.tree_id AND user_id = p_recipient
  ) THEN RETURN FALSE; END IF;
  UPDATE legacy_tree_members SET role = 'member'
    WHERE tree_id = offer.tree_id AND user_id = offer.original_owner_user_id;
  UPDATE legacy_tree_members SET role = 'owner' WHERE tree_id = offer.tree_id AND user_id = p_recipient;
  UPDATE legacy_trees SET owner_user_id = p_recipient, updated_at = clock_timestamp()::TEXT WHERE id = offer.tree_id;
  UPDATE legacy_tree_ownership_transfers SET status = 'accepted', accepted_at = clock_timestamp() WHERE id = p_transfer;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION cancel_legacy_tree_transfer(p_transfer UUID, p_user TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
BEGIN
  UPDATE legacy_tree_ownership_transfers SET status = 'cancelled', cancelled_at = clock_timestamp()
    WHERE id = p_transfer AND status = 'pending' AND p_user IN (original_owner_user_id, new_owner_user_id);
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION prevent_anonymized_tree_recipient()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.recipient_kind = 'placeholder' AND NEW.status = 'active' AND EXISTS (
    SELECT 1 FROM family_placeholders WHERE id = NEW.placeholder_recipient_id AND anonymized_tree_member
  ) THEN
    RAISE EXCEPTION 'Recipient is unavailable';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_anonymized_tree_recipient ON cannot_open_until_settings;
CREATE TRIGGER prevent_anonymized_tree_recipient BEFORE INSERT OR UPDATE ON cannot_open_until_settings
FOR EACH ROW EXECUTE FUNCTION prevent_anonymized_tree_recipient();

CREATE TABLE IF NOT EXISTS legacy_tree_relationships (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  from_kind TEXT NOT NULL CHECK (from_kind IN ('member', 'placeholder', 'future')),
  from_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('parent', 'partner', 'sibling')),
  to_kind TEXT NOT NULL CHECK (to_kind IN ('member', 'placeholder', 'future')),
  to_id TEXT NOT NULL,
  CHECK ((from_kind, from_id) <> (to_kind, to_id)),
  UNIQUE (tree_id, from_kind, from_id, kind, to_kind, to_id)
);
CREATE INDEX IF NOT EXISTS legacy_tree_relationships_to_idx
  ON legacy_tree_relationships (tree_id, to_kind, to_id);

CREATE OR REPLACE FUNCTION legacy_tree_person_exists(p_tree TEXT, p_kind TEXT, p_person TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT CASE p_kind
    WHEN 'member' THEN EXISTS (
      SELECT 1 FROM legacy_tree_members WHERE tree_id = p_tree AND user_id = p_person
      UNION ALL
      SELECT 1 FROM legacy_trees WHERE id = p_tree AND owner_user_id = p_person
    )
    WHEN 'placeholder' THEN EXISTS (
      SELECT 1 FROM family_placeholders WHERE legacy_tree_id = p_tree AND id = p_person
    )
    WHEN 'future' THEN EXISTS (
      SELECT 1 FROM future_moment_makers WHERE legacy_tree_id = p_tree AND id = p_person
    )
    ELSE FALSE
  END;
$$;

CREATE OR REPLACE FUNCTION legacy_tree_person_selectable(p_tree TEXT, p_kind TEXT, p_person TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT CASE p_kind
    WHEN 'member' THEN EXISTS (
      SELECT 1 FROM legacy_tree_members WHERE tree_id = p_tree AND user_id = p_person
      UNION ALL
      SELECT 1 FROM legacy_trees WHERE id = p_tree AND owner_user_id = p_person
    )
    WHEN 'placeholder' THEN EXISTS (
      SELECT 1 FROM family_placeholders p
      LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
      WHERE p.legacy_tree_id = p_tree AND p.id = p_person AND COALESCE(h.show_on_tree, TRUE)
    )
    WHEN 'future' THEN EXISTS (
      SELECT 1 FROM future_moment_makers
      WHERE legacy_tree_id = p_tree AND id = p_person AND status <> 'archived' AND archived_at IS NULL
    )
    ELSE FALSE
  END;
$$;

CREATE OR REPLACE VIEW legacy_tree_implicit_relationships AS
WITH people AS (
  SELECT tree_id, 'member'::TEXT AS person_kind, user_id AS person_id,
         relationship, line_partner_type, line_partner_id
  FROM legacy_tree_members
  UNION ALL
  SELECT legacy_tree_id, 'placeholder', id, relationship, line_partner_type, line_partner_id
  FROM family_placeholders
  UNION ALL
  SELECT legacy_tree_id, 'future', id, relationship, line_partner_type, line_partner_id
  FROM future_moment_makers WHERE legacy_tree_id IS NOT NULL AND status <> 'archived' AND archived_at IS NULL
), normalized AS (
  SELECT p.tree_id, p.person_kind, p.person_id,
         COALESCE(p.line_partner_type, CASE WHEN t.positioning_anchor_placeholder_id IS NOT NULL THEN 'placeholder' ELSE 'member' END) AS reference_kind,
         COALESCE(p.line_partner_id, t.positioning_anchor_placeholder_id, t.positioning_anchor_user_id, t.owner_user_id) AS reference_id,
         regexp_replace(lower(btrim(COALESCE(p.relationship, ''))), '[[:space:]-]+', '', 'g') AS label
  FROM people p JOIN legacy_trees t ON t.id = p.tree_id
)
SELECT tree_id, person_kind AS source_kind, person_id AS source_id,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN reference_kind ELSE person_kind END AS from_kind,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN reference_id ELSE person_id END AS from_id,
       CASE WHEN label IN ('spouse', 'partner', 'wife', 'husband') THEN 'partner'
            WHEN label IN ('sibling', 'brother', 'sister') THEN 'sibling'
            ELSE 'parent' END AS kind,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN person_kind ELSE reference_kind END AS to_kind,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN person_id ELSE reference_id END AS to_id
FROM normalized
WHERE label IN ('parent', 'mother', 'father', 'mom', 'mum', 'dad', 'mommy', 'daddy', 'mama',
                'child', 'son', 'daughter', 'spouse', 'partner', 'wife', 'husband',
                'sibling', 'brother', 'sister')
  AND (person_kind, person_id) <> (reference_kind, reference_id)
  AND legacy_tree_person_exists(tree_id, reference_kind, reference_id);

CREATE OR REPLACE FUNCTION validate_legacy_tree_relationship()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  swapped_kind TEXT;
  swapped_id TEXT;
  retaining_endpoint BOOLEAN := FALSE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(NEW.tree_id));
  IF NEW.kind IN ('partner', 'sibling') AND (NEW.from_kind, NEW.from_id) > (NEW.to_kind, NEW.to_id) THEN
    swapped_kind := NEW.from_kind;
    swapped_id := NEW.from_id;
    NEW.from_kind := NEW.to_kind;
    NEW.from_id := NEW.to_id;
    NEW.to_kind := swapped_kind;
    NEW.to_id := swapped_id;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    SELECT EXISTS (
      SELECT 1 FROM account_deletion_requests d
      JOIN users u ON u.id = d.user_id AND u.account_status = 'inactive'
      WHERE d.user_id = current_setting('nsg.account_deletion_user', TRUE)
        AND d.local_cleanup_at IS NULL AND d.preservation_completed_at IS NOT NULL
        AND (
          ((OLD.from_kind, OLD.from_id) = ('member', d.user_id)
            AND ((NEW.from_kind, NEW.from_id) = (OLD.to_kind, OLD.to_id)
              OR (NEW.to_kind, NEW.to_id) = (OLD.to_kind, OLD.to_id)))
          OR ((OLD.to_kind, OLD.to_id) = ('member', d.user_id)
            AND ((NEW.from_kind, NEW.from_id) = (OLD.from_kind, OLD.from_id)
              OR (NEW.to_kind, NEW.to_id) = (OLD.from_kind, OLD.from_id)))
        )
        AND EXISTS (
          SELECT 1 FROM family_placeholders p WHERE p.legacy_tree_id = NEW.tree_id AND p.anonymized_tree_member
            AND ((NEW.from_kind, NEW.from_id) = ('placeholder', p.id)
              OR (NEW.to_kind, NEW.to_id) = ('placeholder', p.id))
        )
    ) INTO retaining_endpoint;
  END IF;
  IF (NOT legacy_tree_person_selectable(NEW.tree_id, NEW.from_kind, NEW.from_id)
      AND NOT (retaining_endpoint AND legacy_tree_person_exists(NEW.tree_id, NEW.from_kind, NEW.from_id)
        AND ((NEW.from_kind, NEW.from_id) = (OLD.from_kind, OLD.from_id)
          OR (NEW.from_kind, NEW.from_id) = (OLD.to_kind, OLD.to_id))))
     OR (NOT legacy_tree_person_selectable(NEW.tree_id, NEW.to_kind, NEW.to_id)
      AND NOT (retaining_endpoint AND legacy_tree_person_exists(NEW.tree_id, NEW.to_kind, NEW.to_id)
        AND ((NEW.to_kind, NEW.to_id) = (OLD.from_kind, OLD.from_id)
          OR (NEW.to_kind, NEW.to_id) = (OLD.to_kind, OLD.to_id)))) THEN
    RAISE EXCEPTION 'Both people must belong to this tree' USING ERRCODE = '23503';
  END IF;
  IF EXISTS (
    SELECT 1 FROM legacy_tree_implicit_relationships r
    WHERE r.tree_id = NEW.tree_id AND r.kind = NEW.kind AND (
      (r.from_kind, r.from_id, r.to_kind, r.to_id) = (NEW.from_kind, NEW.from_id, NEW.to_kind, NEW.to_id)
      OR (NEW.kind IN ('partner', 'sibling') AND
          (r.from_kind, r.from_id, r.to_kind, r.to_id) = (NEW.to_kind, NEW.to_id, NEW.from_kind, NEW.from_id))
    )
  ) THEN
    RAISE EXCEPTION 'This relationship already exists' USING ERRCODE = '23505';
  END IF;
  IF NEW.kind = 'parent' AND EXISTS (
    WITH RECURSIVE edges AS (
      SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships
      WHERE tree_id = NEW.tree_id AND kind = 'parent' AND (TG_OP <> 'UPDATE' OR id <> OLD.id)
      UNION
      SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_implicit_relationships
      WHERE tree_id = NEW.tree_id AND kind = 'parent'
    ), descendants(person_kind, person_id) AS (
      SELECT NEW.to_kind, NEW.to_id
      UNION
      SELECT r.to_kind, r.to_id FROM edges r
      JOIN descendants d ON r.from_kind = d.person_kind AND r.from_id = d.person_id
    )
    SELECT 1 FROM descendants WHERE person_kind = NEW.from_kind AND person_id = NEW.from_id
  ) THEN
    RAISE EXCEPTION 'A parent relationship cannot create circular ancestry' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION validate_legacy_tree_implicit_relationship()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  person_tree TEXT;
  person_kind TEXT;
  person_id TEXT;
  candidate RECORD;
BEGIN
  IF TG_TABLE_NAME = 'legacy_tree_members' THEN
    person_tree := NEW.tree_id;
    person_kind := 'member';
    person_id := NEW.user_id;
  ELSIF TG_TABLE_NAME = 'family_placeholders' THEN
    person_tree := NEW.legacy_tree_id;
    person_kind := 'placeholder';
    person_id := NEW.id;
  ELSE
    person_tree := NEW.legacy_tree_id;
    person_kind := 'future';
    person_id := NEW.id;
  END IF;
  IF person_tree IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(person_tree));
  SELECT * INTO candidate FROM legacy_tree_implicit_relationships
  WHERE tree_id = person_tree AND source_kind = person_kind AND source_id = person_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF EXISTS (
    SELECT 1 FROM legacy_tree_relationships r
    WHERE r.tree_id = person_tree AND r.kind = candidate.kind AND (
      (r.from_kind, r.from_id, r.to_kind, r.to_id) = (candidate.from_kind, candidate.from_id, candidate.to_kind, candidate.to_id)
      OR (candidate.kind IN ('partner', 'sibling') AND
          (r.from_kind, r.from_id, r.to_kind, r.to_id) = (candidate.to_kind, candidate.to_id, candidate.from_kind, candidate.from_id))
    )
  ) THEN
    RAISE EXCEPTION 'This relationship already exists' USING ERRCODE = '23505';
  END IF;
  IF candidate.kind = 'parent' AND EXISTS (
    WITH RECURSIVE edges AS (
      SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_relationships
      WHERE tree_id = person_tree AND kind = 'parent'
      UNION
      SELECT from_kind, from_id, to_kind, to_id FROM legacy_tree_implicit_relationships
      WHERE tree_id = person_tree AND kind = 'parent'
        AND (source_kind, source_id) <> (person_kind, person_id)
    ), descendants(kind, id) AS (
      SELECT candidate.to_kind, candidate.to_id
      UNION
      SELECT e.to_kind, e.to_id FROM edges e
      JOIN descendants d ON e.from_kind = d.kind AND e.from_id = d.id
    )
    SELECT 1 FROM descendants WHERE kind = candidate.from_kind AND id = candidate.from_id
  ) THEN
    RAISE EXCEPTION 'A parent relationship cannot create circular ancestry' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_legacy_tree_relationship_before_write ON legacy_tree_relationships;
CREATE TRIGGER validate_legacy_tree_relationship_before_write
BEFORE INSERT OR UPDATE ON legacy_tree_relationships
FOR EACH ROW EXECUTE FUNCTION validate_legacy_tree_relationship();

DROP TRIGGER IF EXISTS validate_legacy_tree_member_relationship ON legacy_tree_members;
CREATE TRIGGER validate_legacy_tree_member_relationship
AFTER INSERT OR UPDATE OF relationship, line_partner_type, line_partner_id ON legacy_tree_members
FOR EACH ROW EXECUTE FUNCTION validate_legacy_tree_implicit_relationship();
DROP TRIGGER IF EXISTS validate_family_placeholder_relationship ON family_placeholders;
CREATE TRIGGER validate_family_placeholder_relationship
AFTER INSERT OR UPDATE OF relationship, line_partner_type, line_partner_id ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION validate_legacy_tree_implicit_relationship();
DROP TRIGGER IF EXISTS validate_future_moment_maker_relationship ON future_moment_makers;
CREATE TRIGGER validate_future_moment_maker_relationship
AFTER INSERT OR UPDATE OF relationship, line_partner_type, line_partner_id ON future_moment_makers
FOR EACH ROW EXECUTE FUNCTION validate_legacy_tree_implicit_relationship();

CREATE OR REPLACE FUNCTION remove_legacy_tree_person_relationships()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  old_tree TEXT;
  old_kind TEXT;
  old_person TEXT;
BEGIN
  IF TG_TABLE_NAME = 'legacy_tree_members' THEN
    old_tree := OLD.tree_id;
    old_kind := 'member';
    old_person := OLD.user_id;
  ELSIF TG_TABLE_NAME = 'family_placeholders' THEN
    old_tree := OLD.legacy_tree_id;
    old_kind := 'placeholder';
    old_person := OLD.id;
  ELSE
    old_tree := OLD.legacy_tree_id;
    old_kind := 'future';
    old_person := OLD.id;
  END IF;
  IF old_kind = 'member' AND EXISTS (
    SELECT 1 FROM legacy_trees WHERE id = old_tree AND owner_user_id = old_person
  ) THEN RETURN OLD; END IF;
  IF old_tree IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(old_tree));
    DELETE FROM legacy_tree_relationships
    WHERE tree_id = old_tree AND (
      (from_kind = old_kind AND from_id = old_person) OR
      (to_kind = old_kind AND to_id = old_person)
    );
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS remove_legacy_tree_member_relationships ON legacy_tree_members;
CREATE TRIGGER remove_legacy_tree_member_relationships
AFTER DELETE ON legacy_tree_members FOR EACH ROW EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS move_legacy_tree_member_relationships ON legacy_tree_members;
CREATE TRIGGER move_legacy_tree_member_relationships
AFTER UPDATE OF tree_id, user_id ON legacy_tree_members
FOR EACH ROW WHEN (OLD.tree_id IS DISTINCT FROM NEW.tree_id OR OLD.user_id IS DISTINCT FROM NEW.user_id)
EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS remove_family_placeholder_relationships ON family_placeholders;
CREATE TRIGGER remove_family_placeholder_relationships
AFTER DELETE ON family_placeholders FOR EACH ROW EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS move_family_placeholder_relationships ON family_placeholders;
CREATE TRIGGER move_family_placeholder_relationships
AFTER UPDATE OF legacy_tree_id, id ON family_placeholders
FOR EACH ROW WHEN (OLD.legacy_tree_id IS DISTINCT FROM NEW.legacy_tree_id OR OLD.id IS DISTINCT FROM NEW.id)
EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS remove_future_moment_maker_relationships ON future_moment_makers;
CREATE TRIGGER remove_future_moment_maker_relationships
AFTER DELETE ON future_moment_makers FOR EACH ROW EXECUTE FUNCTION remove_legacy_tree_person_relationships();
DROP TRIGGER IF EXISTS move_future_moment_maker_relationships ON future_moment_makers;
CREATE TRIGGER move_future_moment_maker_relationships
AFTER UPDATE OF legacy_tree_id, id ON future_moment_makers
FOR EACH ROW WHEN (OLD.legacy_tree_id IS DISTINCT FROM NEW.legacy_tree_id OR OLD.id IS DISTINCT FROM NEW.id)
EXECUTE FUNCTION remove_legacy_tree_person_relationships();

DO $$
BEGIN
  IF to_regprocedure('prepare_account_deletion_cleanup_before_tree_relationships(uuid)') IS NULL THEN
    ALTER FUNCTION prepare_account_deletion_cleanup(UUID) RENAME TO prepare_account_deletion_cleanup_before_tree_relationships;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION prepare_account_deletion_cleanup(p_request UUID)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  request account_deletion_requests%ROWTYPE;
  tree_record RECORD;
  former_member RECORD;
  anonymous_id TEXT;
BEGIN
  SELECT * INTO request FROM account_deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account deletion request not found'; END IF;
  IF request.local_cleanup_at IS NOT NULL THEN
    RETURN prepare_account_deletion_cleanup_before_tree_relationships(p_request);
  END IF;
  PERFORM 1 FROM users WHERE id = request.user_id AND account_status = 'inactive' FOR UPDATE;
  IF NOT FOUND OR request.preservation_completed_at IS NULL
    OR EXISTS (SELECT 1 FROM sessions WHERE user_id = request.user_id) THEN
    RAISE EXCEPTION 'Account deletion cleanup prerequisites are unavailable';
  END IF;
  PERFORM set_config('nsg.account_deletion_user', request.user_id, TRUE);

  LOCK TABLE honored_lives, family_placeholders, legacy_trees, legacy_tree_members IN SHARE ROW EXCLUSIVE MODE;
  IF to_regclass('honored_life_grants') IS NOT NULL THEN
    LOCK TABLE honored_life_grants IN SHARE ROW EXCLUSIVE MODE;
  END IF;
  LOCK TABLE future_moment_makers, legacy_tree_relationships IN SHARE ROW EXCLUSIVE MODE;
  UPDATE legacy_tree_ownership_transfers SET status = 'cancelled', cancelled_at = clock_timestamp()
    WHERE status = 'pending' AND request.user_id IN (original_owner_user_id, new_owner_user_id);
  FOR tree_record IN
    SELECT t.id, t.positioning_anchor_user_id
    FROM legacy_trees t
    WHERE t.owner_user_id <> request.user_id AND (
      t.positioning_anchor_user_id = request.user_id OR EXISTS (
        SELECT 1 FROM legacy_tree_relationships r WHERE r.tree_id = t.id AND
          ((r.from_kind = 'member' AND r.from_id = request.user_id) OR
           (r.to_kind = 'member' AND r.to_id = request.user_id))
        UNION ALL
        SELECT 1 FROM legacy_tree_implicit_relationships r
          WHERE r.tree_id = t.id AND r.source_kind = 'member' AND r.source_id = request.user_id
        UNION ALL
        SELECT 1 FROM legacy_tree_members m
          WHERE m.tree_id = t.id AND m.user_id = request.user_id
            AND regexp_replace(lower(btrim(m.relationship)), '[[:space:]-]+', '', 'g') IN
              ('grandparent', 'grandmother', 'grandfather', 'grandma', 'grandpa', 'grandmom', 'granddad',
               'nana', 'papa', 'grandchild', 'grandson', 'granddaughter',
               'aunt', 'uncle', 'cousin', 'greataunt', 'greatuncle', 'niece', 'nephew')
        UNION ALL
        SELECT 1 FROM legacy_tree_members m
          WHERE m.tree_id = t.id AND m.line_partner_type = 'member' AND m.line_partner_id = request.user_id
        UNION ALL
        SELECT 1 FROM family_placeholders p
          WHERE p.legacy_tree_id = t.id AND p.line_partner_type = 'member' AND p.line_partner_id = request.user_id
        UNION ALL
        SELECT 1 FROM future_moment_makers f
          WHERE f.legacy_tree_id = t.id AND f.line_partner_type = 'member' AND f.line_partner_id = request.user_id
      )
    )
    ORDER BY t.id
  LOOP
    PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(tree_record.id));
    SELECT relationship, line_partner_type, line_partner_id INTO former_member
      FROM legacy_tree_members WHERE tree_id = tree_record.id AND user_id = request.user_id;
    anonymous_id := gen_random_uuid()::TEXT;
    INSERT INTO family_placeholders
      (id, legacy_tree_id, created_by_user_id, name, relationship, anonymized_tree_member, created_at, updated_at)
    VALUES (anonymous_id, tree_record.id, NULL, 'Former family member', 'Family Member', TRUE,
      clock_timestamp()::TEXT, clock_timestamp()::TEXT);

    UPDATE legacy_tree_members SET line_partner_type = 'placeholder', line_partner_id = anonymous_id
      WHERE tree_id = tree_record.id AND line_partner_type = 'member' AND line_partner_id = request.user_id;
    UPDATE family_placeholders SET line_partner_type = 'placeholder', line_partner_id = anonymous_id
      WHERE legacy_tree_id = tree_record.id AND line_partner_type = 'member' AND line_partner_id = request.user_id;
    UPDATE future_moment_makers SET line_partner_type = 'placeholder', line_partner_id = anonymous_id
      WHERE legacy_tree_id = tree_record.id AND line_partner_type = 'member' AND line_partner_id = request.user_id;
    IF tree_record.positioning_anchor_user_id = request.user_id THEN
      UPDATE legacy_trees SET positioning_anchor_user_id = NULL, positioning_anchor_placeholder_id = anonymous_id
        WHERE id = tree_record.id;
    END IF;
    UPDATE legacy_tree_relationships SET
      from_kind = CASE WHEN from_kind = 'member' AND from_id = request.user_id THEN 'placeholder' ELSE from_kind END,
      from_id = CASE WHEN from_kind = 'member' AND from_id = request.user_id THEN anonymous_id ELSE from_id END,
      to_kind = CASE WHEN to_kind = 'member' AND to_id = request.user_id THEN 'placeholder' ELSE to_kind END,
      to_id = CASE WHEN to_kind = 'member' AND to_id = request.user_id THEN anonymous_id ELSE to_id END
      WHERE tree_id = tree_record.id AND
        ((from_kind = 'member' AND from_id = request.user_id) OR
         (to_kind = 'member' AND to_id = request.user_id));

    IF regexp_replace(lower(btrim(COALESCE(former_member.relationship, ''))), '[[:space:]-]+', '', 'g') IN
      ('grandparent', 'grandmother', 'grandfather', 'grandma', 'grandpa', 'grandmom', 'granddad',
       'nana', 'papa', 'grandchild', 'grandson', 'granddaughter',
       'aunt', 'uncle', 'cousin', 'greataunt', 'greatuncle', 'niece', 'nephew',
       'parent', 'mother', 'father', 'mom', 'mum', 'dad', 'mommy', 'daddy', 'mama',
       'child', 'son', 'daughter', 'spouse', 'partner', 'wife', 'husband',
       'sibling', 'brother', 'sister')
      AND (former_member.line_partner_type IS NULL OR
        legacy_tree_person_exists(tree_record.id, former_member.line_partner_type, former_member.line_partner_id)) THEN
      UPDATE family_placeholders SET relationship = former_member.relationship,
        line_partner_type = CASE WHEN former_member.line_partner_type = 'member'
          AND former_member.line_partner_id = request.user_id THEN 'placeholder' ELSE former_member.line_partner_type END,
        line_partner_id = CASE WHEN former_member.line_partner_type = 'member'
          AND former_member.line_partner_id = request.user_id THEN anonymous_id ELSE former_member.line_partner_id END
      WHERE id = anonymous_id;
    END IF;
  END LOOP;

  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '086_family_tree_ownership_transfers') THEN
    UPDATE family_placeholders p SET created_by_user_id = NULL FROM legacy_trees t
      WHERE t.id = p.legacy_tree_id AND t.owner_user_id <> request.user_id AND p.created_by_user_id = request.user_id;
    UPDATE future_moment_makers f SET owner_user_id = NULL FROM legacy_trees t
      WHERE t.id = f.legacy_tree_id AND t.owner_user_id <> request.user_id AND f.owner_user_id = request.user_id;
  END IF;
  RETURN prepare_account_deletion_cleanup_before_tree_relationships(p_request);
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('089_legacy_tree_relationships')
ON CONFLICT (version) DO NOTHING;
COMMIT;

BEGIN;

ALTER TABLE family_placeholders
  ALTER COLUMN legacy_tree_id DROP NOT NULL;
ALTER TABLE family_placeholders
  ADD COLUMN IF NOT EXISTS former_tree_id TEXT REFERENCES legacy_trees(id) ON DELETE SET NULL;
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS line_reference_unavailable BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE legacy_tree_members ADD COLUMN IF NOT EXISTS line_reference_unavailable BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE future_moment_makers ADD COLUMN IF NOT EXISTS line_reference_unavailable BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS family_placeholders_former_tree_idx
  ON family_placeholders (former_tree_id) WHERE legacy_tree_id IS NULL;

CREATE OR REPLACE FUNCTION preserve_anonymous_tree_reference_status()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.anonymized_tree_member AND NULLIF(current_setting('nsg.account_deletion_user', TRUE), '') IS NOT NULL THEN
    SELECT COALESCE(member.line_reference_unavailable, FALSE)
      INTO NEW.line_reference_unavailable
      FROM legacy_tree_members member
      WHERE member.tree_id = NEW.legacy_tree_id
        AND member.user_id = current_setting('nsg.account_deletion_user', TRUE);
    NEW.line_reference_unavailable := COALESCE(NEW.line_reference_unavailable, FALSE);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS preserve_anonymous_tree_reference_status ON family_placeholders;
CREATE TRIGGER preserve_anonymous_tree_reference_status BEFORE INSERT ON family_placeholders
  FOR EACH ROW EXECUTE FUNCTION preserve_anonymous_tree_reference_status();

CREATE OR REPLACE VIEW legacy_tree_implicit_relationships AS
WITH people AS (
  SELECT tree_id, 'member'::TEXT AS person_kind, user_id AS person_id,
         relationship, line_partner_type, line_partner_id, line_reference_unavailable
  FROM legacy_tree_members
  UNION ALL
  SELECT legacy_tree_id, 'placeholder', id, relationship, line_partner_type, line_partner_id, line_reference_unavailable
  FROM family_placeholders
  UNION ALL
  SELECT legacy_tree_id, 'future', id, relationship, line_partner_type, line_partner_id, line_reference_unavailable
  FROM future_moment_makers WHERE legacy_tree_id IS NOT NULL AND status <> 'archived' AND archived_at IS NULL
), normalized AS (
  SELECT p.tree_id, p.person_kind, p.person_id,
         COALESCE(p.line_partner_type, CASE WHEN t.positioning_anchor_placeholder_id IS NOT NULL THEN 'placeholder' ELSE 'member' END) AS reference_kind,
         COALESCE(p.line_partner_id, t.positioning_anchor_placeholder_id, t.positioning_anchor_user_id, t.owner_user_id) AS reference_id,
         regexp_replace(lower(btrim(COALESCE(p.relationship, ''))), '[[:space:]-]+', '', 'g') AS label
  FROM people p JOIN legacy_trees t ON t.id = p.tree_id
  WHERE NOT p.line_reference_unavailable
)
SELECT tree_id, person_kind AS source_kind, person_id AS source_id,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN reference_kind ELSE person_kind END AS from_kind,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN reference_id ELSE person_id END AS from_id,
       CASE WHEN label IN ('spouse', 'partner', 'wife', 'husband') THEN 'partner'
            WHEN label IN ('sibling', 'brother', 'sister') THEN 'sibling'
            ELSE 'parent' END AS kind,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN person_kind ELSE reference_kind END AS to_kind,
       CASE WHEN label IN ('child', 'son', 'daughter') THEN person_id ELSE reference_id END AS to_id
FROM normalized
WHERE label IN ('parent', 'mother', 'father', 'mom', 'mum', 'dad', 'mommy', 'daddy', 'mama',
                'child', 'son', 'daughter', 'spouse', 'partner', 'wife', 'husband',
                'sibling', 'brother', 'sister')
  AND (person_kind, person_id) <> (reference_kind, reference_id)
  AND legacy_tree_person_exists(tree_id, reference_kind, reference_id);

CREATE OR REPLACE FUNCTION activate_recipient_time_capsule(
  p_owner TEXT, p_moment TEXT, p_kind TEXT, p_recipient TEXT,
  p_date DATE, p_timezone TEXT, p_time TIME, p_delay_minutes INTEGER
) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  opening TIMESTAMPTZ;
  previous cannot_open_until_settings%ROWTYPE;
  matches INTEGER;
  local_opening TIMESTAMP;
BEGIN
  PERFORM 1 FROM moments WHERE id = p_moment AND user_id = p_owner AND kind = 'cannot-open-until' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Moment is unavailable'; END IF;
  IF p_kind = 'current' THEN
    PERFORM 1 FROM users u WHERE u.id = p_recipient AND u.id <> p_owner AND (
      u.discoverability IN ('searchable', 'public') OR EXISTS (
        SELECT 1 FROM connected_lives c WHERE c.status = 'accepted' AND
          ((c.owner_user_id = p_owner AND c.connected_user_id = u.id)
            OR (c.connected_user_id = p_owner AND c.owner_user_id = u.id))
      ) OR EXISTS (SELECT 1 FROM cannot_open_until_settings s
        WHERE s.moment_id = p_moment AND s.recipient_kind = 'current' AND s.intended_user_id = u.id));
  ELSIF p_kind = 'future' THEN
    PERFORM 1 FROM future_moment_makers f WHERE f.id = p_recipient AND f.archived_at IS NULL
      AND f.status <> 'archived' AND (f.owner_user_id = p_owner OR EXISTS (
        SELECT 1 FROM legacy_tree_members t WHERE t.tree_id = f.legacy_tree_id AND t.user_id = p_owner));
  ELSIF p_kind = 'placeholder' THEN
    PERFORM 1 FROM family_placeholders f WHERE f.id = p_recipient AND f.death_year IS NULL
      AND NOT EXISTS (SELECT 1 FROM honored_lives h WHERE h.family_placeholder_id = f.id)
      AND (EXISTS (SELECT 1 FROM legacy_tree_members t WHERE t.tree_id = f.legacy_tree_id AND t.user_id = p_owner)
        OR (f.legacy_tree_id IS NULL AND EXISTS (
          SELECT 1 FROM cannot_open_until_settings s
          WHERE s.moment_id = p_moment AND s.status = 'active' AND s.recipient_kind = 'placeholder'
            AND s.placeholder_recipient_id = f.id
        )));
  ELSE
    RAISE EXCEPTION 'Recipient is unavailable';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recipient is unavailable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_timezone) THEN
    RAISE EXCEPTION 'Choose a valid time zone';
  END IF;
  SELECT * INTO previous FROM cannot_open_until_settings WHERE moment_id = p_moment FOR UPDATE;
  IF p_delay_minutes IS NOT NULL THEN
    IF p_date IS NOT NULL OR p_time IS NOT NULL OR p_delay_minutes < 1 OR p_delay_minutes > 525600
        OR previous.status = 'active' THEN
      RAISE EXCEPTION 'Choose a valid delay of at most 365 days';
    END IF;
    opening := clock_timestamp() + p_delay_minutes * INTERVAL '1 minute';
  ELSE
    IF p_date IS NULL OR p_time IS NULL OR EXTRACT(SECOND FROM p_time) <> 0 THEN
      RAISE EXCEPTION 'Choose a valid future date and time';
    END IF;
    local_opening := p_date + p_time;
    IF previous.status = 'active'
        AND date_trunc('minute', previous.unlock_at AT TIME ZONE p_timezone) = local_opening THEN
      opening := previous.unlock_at;
    ELSE
      SELECT COUNT(*), MIN(t.instant) INTO matches, opening
      FROM generate_series(local_opening AT TIME ZONE 'UTC' - INTERVAL '16 hours',
        local_opening AT TIME ZONE 'UTC' + INTERVAL '16 hours', INTERVAL '1 minute') t(instant)
      WHERE t.instant AT TIME ZONE p_timezone = local_opening;
      IF matches <> 1 THEN
        RAISE EXCEPTION 'Choose a date and time that exists exactly once in the selected time zone';
      END IF;
    END IF;
  END IF;
  IF opening <= clock_timestamp() THEN RAISE EXCEPTION 'Choose a valid future date and time'; END IF;
  INSERT INTO cannot_open_until_settings
    (moment_id, status, recipient_kind, intended_user_id, future_recipient_id, placeholder_recipient_id,
     recipient_user_id, connection_id, release_date, release_timezone, unlock_at, reviewed_at)
  VALUES (p_moment, 'active', p_kind, CASE WHEN p_kind = 'current' THEN p_recipient END,
    CASE WHEN p_kind = 'future' THEN p_recipient END, CASE WHEN p_kind = 'placeholder' THEN p_recipient END,
    CASE WHEN p_kind = 'current' THEN p_recipient END, NULL, (opening AT TIME ZONE p_timezone)::date,
    p_timezone, opening, clock_timestamp())
  ON CONFLICT (moment_id) DO UPDATE SET status = 'active', recipient_kind = EXCLUDED.recipient_kind,
    intended_user_id = EXCLUDED.intended_user_id, future_recipient_id = EXCLUDED.future_recipient_id,
    placeholder_recipient_id = EXCLUDED.placeholder_recipient_id,
    recipient_user_id = CASE WHEN cannot_open_until_settings.status = 'active'
      AND ROW(cannot_open_until_settings.recipient_kind, cannot_open_until_settings.intended_user_id,
        cannot_open_until_settings.future_recipient_id, cannot_open_until_settings.placeholder_recipient_id)
      IS NOT DISTINCT FROM ROW(EXCLUDED.recipient_kind, EXCLUDED.intended_user_id,
        EXCLUDED.future_recipient_id, EXCLUDED.placeholder_recipient_id)
      THEN cannot_open_until_settings.recipient_user_id
      ELSE EXCLUDED.recipient_user_id END,
    connection_id = NULL, release_date = EXCLUDED.release_date, release_timezone = EXCLUDED.release_timezone,
    unlock_at = EXCLUDED.unlock_at, reviewed_at = EXCLUDED.reviewed_at, updated_at = clock_timestamp();
END;
$$;

INSERT INTO schema_migrations (version)
VALUES ('090_detachable_family_placeholders')
ON CONFLICT (version) DO NOTHING;

COMMIT;

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS pending_signups (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  details JSONB NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (clock_timestamp() + INTERVAL '7 days')
);
CREATE INDEX IF NOT EXISTS pending_signups_email_idx ON pending_signups (email, created_at DESC);
CREATE INDEX IF NOT EXISTS pending_signups_expiry_idx ON pending_signups (expires_at);

CREATE TABLE IF NOT EXISTS signup_verification_limits (
  key_hash TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  attempt_count INTEGER NOT NULL DEFAULT 1
);

CREATE OR REPLACE FUNCTION activate_pending_signup(p_token_hash TEXT, p_password_hash TEXT, p_tree_id TEXT)
RETURNS TABLE(user_id TEXT, user_email TEXT) LANGUAGE plpgsql AS $$
DECLARE pending pending_signups%ROWTYPE; verified_at TIMESTAMPTZ; created_text TEXT;
BEGIN
  SELECT * INTO pending FROM pending_signups
    WHERE token_hash = p_token_hash AND password_hash = p_password_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  verified_at := clock_timestamp();
  IF pending.token_expires_at <= verified_at OR pending.expires_at <= verified_at THEN RETURN; END IF;
  created_text := to_char(verified_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

  INSERT INTO users (
    id, email, username, password_hash, first_name, middle_name, last_name,
    display_name, display_style, membership, discoverability, featured,
    birth_date, share_birthday, preferred_language, email_verified_at, created_at, updated_at
  ) VALUES (
    pending.id, pending.email, pending.username, pending.password_hash,
    pending.details->>'firstName', NULLIF(pending.details->>'middleName', ''),
    pending.details->>'lastName', pending.details->>'displayName',
    pending.details->>'displayStyle', 'free', pending.details->>'discoverability',
    (pending.details->>'featured')::boolean, NULLIF(pending.details->>'birthDate', '')::date,
    COALESCE(NULLIF(pending.details->>'birthDate', '') IS NOT NULL, FALSE),
    pending.details->>'preferredLanguage', verified_at, created_text, created_text
  );
  INSERT INTO beta_access_reviews (user_id, status) VALUES (pending.id, 'not-grandfathered');
  INSERT INTO legacy_trees (id, owner_user_id, name, created_at, updated_at)
    VALUES (p_tree_id, pending.id, pending.details->>'treeName', created_text, created_text);
  INSERT INTO legacy_tree_members (tree_id, user_id, role, joined_at)
    VALUES (p_tree_id, pending.id, 'owner', created_text);
  DELETE FROM pending_signups WHERE id = pending.id;
  RETURN QUERY SELECT pending.id, pending.email;
END;
$$;

CREATE OR REPLACE FUNCTION confirm_account_email_change(p_user TEXT, p_token_hash TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE account_row users%ROWTYPE; request_row account_email_change_requests%ROWTYPE;
BEGIN
  SELECT * INTO account_row FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  SELECT * INTO request_row FROM account_email_change_requests
    WHERE user_id = p_user AND token_hash = p_token_hash AND expires_at > clock_timestamp() FOR UPDATE;
  IF NOT FOUND OR account_row.account_status <> 'active' OR account_row.email IS DISTINCT FROM request_row.old_email
      OR account_row.password_hash IS DISTINCT FROM request_row.password_hash THEN RETURN FALSE; END IF;
  UPDATE users SET email = request_row.new_email, email_verified_at = clock_timestamp(),
    updated_at = clock_timestamp() WHERE id = p_user;
  DELETE FROM account_email_change_requests WHERE user_id = p_user;
  DELETE FROM password_reset_tokens WHERE user_id = p_user;
  DELETE FROM sessions WHERE user_id = p_user;
  RETURN TRUE;
END;
$$;

INSERT INTO schema_migrations (version) VALUES ('091_signup_email_verification')
ON CONFLICT (version) DO NOTHING;

COMMIT;

BEGIN;

-- Backfill and trigger installation must observe the same existing tree state.
-- Old Preview request handlers should also be quiesced during deployment.
DO $$
BEGIN
  IF to_regclass('family_claim_requests') IS NOT NULL THEN
    LOCK TABLE family_claim_requests IN ACCESS EXCLUSIVE MODE;
  END IF;
END;
$$;
LOCK TABLE users, connected_lives, legacy_trees, legacy_tree_members, family_placeholders,
  future_moment_makers, honored_lives, pending_signups IN SHARE ROW EXCLUSIVE MODE;

-- These columns also exist in the old Preview; associations do not set them.
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS claimed_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE family_placeholders ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS connected_lives_placeholder_decisions (
  actor_user_id TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('keep_both', 'replaced')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (actor_user_id, connection_id)
);

-- Nullable live references permit normal account/tree/placeholder deletion.
-- Closed rows remain as structural audit history, not copies of private content.
CREATE TABLE IF NOT EXISTS connected_lives_placeholder_replacements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  connection_id TEXT REFERENCES connected_lives(id) ON DELETE SET NULL,
  member_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  tree_id TEXT REFERENCES legacy_trees(id) ON DELETE SET NULL,
  placeholder_id TEXT REFERENCES family_placeholders(id) ON DELETE SET NULL,
  replaced_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  attached BOOLEAN NOT NULL DEFAULT TRUE,
  ended_at TIMESTAMPTZ,
  end_reason TEXT,
  CHECK ((active AND ended_at IS NULL AND end_reason IS NULL
          AND actor_user_id IS NOT NULL AND connection_id IS NOT NULL AND member_user_id IS NOT NULL
          AND tree_id IS NOT NULL AND placeholder_id IS NOT NULL)
      OR (NOT active AND NOT attached AND ended_at IS NOT NULL AND end_reason IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS connected_lives_replacement_active_placeholder_idx
  ON connected_lives_placeholder_replacements (placeholder_id) WHERE active;
CREATE UNIQUE INDEX IF NOT EXISTS connected_lives_replacement_active_tree_member_idx
  ON connected_lives_placeholder_replacements (tree_id, member_user_id) WHERE active AND attached;
CREATE UNIQUE INDEX IF NOT EXISTS connected_lives_replacement_active_pair_idx
  ON connected_lives_placeholder_replacements (actor_user_id, connection_id) WHERE active;
REVOKE ALL ON connected_lives_placeholder_decisions, connected_lives_placeholder_replacements FROM PUBLIC;

-- A common unique row makes the member/owner/association invariant hold even
-- when a concurrent transaction uses an older repeatable-read snapshot.
CREATE TABLE IF NOT EXISTS connected_lives_tree_identity_slots (
  tree_id TEXT NOT NULL REFERENCES legacy_trees(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_present BOOLEAN NOT NULL DEFAULT FALSE,
  owner_present BOOLEAN NOT NULL DEFAULT FALSE,
  replacement_id UUID REFERENCES connected_lives_placeholder_replacements(id) ON DELETE SET NULL,
  PRIMARY KEY (tree_id, user_id),
  CHECK (replacement_id IS NULL OR (NOT member_present AND NOT owner_present))
);
REVOKE ALL ON connected_lives_tree_identity_slots FROM PUBLIC;
INSERT INTO connected_lives_tree_identity_slots(tree_id,user_id,member_present,owner_present)
SELECT tree_id, user_id, bool_or(is_member), bool_or(is_owner)
FROM (
  SELECT tree_id, user_id, TRUE AS is_member, FALSE AS is_owner FROM legacy_tree_members
  UNION ALL
  SELECT id, owner_user_id, FALSE, TRUE FROM legacy_trees
) people GROUP BY tree_id, user_id
ON CONFLICT (tree_id,user_id) DO UPDATE SET
  member_present = EXCLUDED.member_present, owner_present = EXCLUDED.owner_present;

CREATE TABLE IF NOT EXISTS connected_lives_legacy_signup_claim_archive (
  pending_signup_id TEXT PRIMARY KEY,
  selected_kind TEXT,
  selected_id TEXT,
  selection_hash TEXT,
  invitation_binding JSONB,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON connected_lives_legacy_signup_claim_archive FROM PUBLIC;

CREATE OR REPLACE FUNCTION archive_legacy_signup_claim()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE binding JSONB;
BEGIN
  IF to_regclass('pending_signup_invitations') IS NOT NULL THEN
    EXECUTE 'SELECT to_jsonb(b) FROM pending_signup_invitations b WHERE b.pending_signup_id = $1'
      INTO binding USING OLD.id;
  END IF;
  IF to_jsonb(OLD)->>'selected_kind' IS NOT NULL OR binding IS NOT NULL THEN
    INSERT INTO connected_lives_legacy_signup_claim_archive
      (pending_signup_id, selected_kind, selected_id, selection_hash, invitation_binding)
    VALUES (OLD.id, to_jsonb(OLD)->>'selected_kind', to_jsonb(OLD)->>'selected_id',
      to_jsonb(OLD)->>'selection_hash', binding)
    ON CONFLICT (pending_signup_id) DO NOTHING;
  END IF;
  RETURN OLD;
END;
$$;

-- Preserve the old Preview's claimed-record invariant on the clean baseline.
CREATE OR REPLACE FUNCTION prevent_replaced_placeholder_reattachment()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.claimed_at IS NOT NULL AND NEW.legacy_tree_id IS NOT NULL THEN
    RAISE EXCEPTION 'A claimed placeholder cannot be reattached';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_replaced_placeholder_reattachment ON family_placeholders;
CREATE TRIGGER prevent_replaced_placeholder_reattachment
BEFORE INSERT OR UPDATE OF claimed_at, legacy_tree_id ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION prevent_replaced_placeholder_reattachment();

CREATE OR REPLACE FUNCTION close_disconnected_placeholder_replacement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.active AND (NEW.actor_user_id IS NULL OR NEW.member_user_id IS NULL OR NEW.connection_id IS NULL
      OR NEW.tree_id IS NULL OR NEW.placeholder_id IS NULL) THEN
    NEW.active := FALSE;
    NEW.attached := FALSE;
    NEW.ended_at := clock_timestamp();
    NEW.end_reason := CASE WHEN NEW.actor_user_id IS NULL THEN 'actor_deleted'
      WHEN NEW.member_user_id IS NULL THEN 'member_deleted'
      WHEN NEW.connection_id IS NULL THEN 'connection_deleted'
      WHEN NEW.tree_id IS NULL THEN 'tree_deleted' ELSE 'placeholder_deleted' END;
  END IF;
  IF NOT NEW.active THEN NEW.attached := FALSE; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_disconnected_placeholder_replacement ON connected_lives_placeholder_replacements;
CREATE TRIGGER close_disconnected_placeholder_replacement
BEFORE UPDATE ON connected_lives_placeholder_replacements
FOR EACH ROW EXECUTE FUNCTION close_disconnected_placeholder_replacement();

CREATE OR REPLACE FUNCTION maintain_placeholder_identity_slot()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.active AND OLD.attached AND
      (NOT NEW.active OR NOT NEW.attached OR OLD.tree_id IS DISTINCT FROM NEW.tree_id
        OR OLD.member_user_id IS DISTINCT FROM NEW.member_user_id) THEN
    UPDATE connected_lives_tree_identity_slots SET replacement_id = NULL
      WHERE tree_id = OLD.tree_id AND user_id = OLD.member_user_id AND replacement_id = OLD.id;
  END IF;
  IF NEW.active AND NEW.attached AND (TG_OP = 'INSERT' OR NOT OLD.active OR NOT OLD.attached
      OR OLD.tree_id IS DISTINCT FROM NEW.tree_id OR OLD.member_user_id IS DISTINCT FROM NEW.member_user_id) THEN
    INSERT INTO connected_lives_tree_identity_slots(tree_id,user_id,replacement_id)
      VALUES (NEW.tree_id,NEW.member_user_id,NEW.id)
    ON CONFLICT (tree_id,user_id) DO UPDATE SET replacement_id = EXCLUDED.replacement_id
      WHERE connected_lives_tree_identity_slots.replacement_id IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Account is already represented in this tree' USING ERRCODE = '23505'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS maintain_placeholder_identity_slot ON connected_lives_placeholder_replacements;
CREATE TRIGGER maintain_placeholder_identity_slot
AFTER INSERT OR UPDATE ON connected_lives_placeholder_replacements
FOR EACH ROW EXECUTE FUNCTION maintain_placeholder_identity_slot();

CREATE OR REPLACE FUNCTION maintain_tree_member_identity_slot()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    UPDATE connected_lives_tree_identity_slots SET member_present = FALSE
      WHERE tree_id = OLD.tree_id AND user_id = OLD.user_id;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    INSERT INTO connected_lives_tree_identity_slots(tree_id,user_id,member_present)
      VALUES (NEW.tree_id,NEW.user_id,TRUE)
    ON CONFLICT (tree_id,user_id) DO UPDATE SET member_present = TRUE;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS maintain_tree_member_identity_slot ON legacy_tree_members;
CREATE TRIGGER maintain_tree_member_identity_slot
AFTER INSERT OR DELETE OR UPDATE OF tree_id, user_id ON legacy_tree_members
FOR EACH ROW EXECUTE FUNCTION maintain_tree_member_identity_slot();

CREATE OR REPLACE FUNCTION maintain_tree_owner_identity_slot()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    UPDATE connected_lives_tree_identity_slots SET owner_present = FALSE
      WHERE tree_id = OLD.id AND user_id = OLD.owner_user_id;
  END IF;
  INSERT INTO connected_lives_tree_identity_slots(tree_id,user_id,owner_present)
    VALUES (NEW.id,NEW.owner_user_id,TRUE)
  ON CONFLICT (tree_id,user_id) DO UPDATE SET owner_present = TRUE;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS maintain_tree_owner_identity_slot ON legacy_trees;
CREATE TRIGGER maintain_tree_owner_identity_slot
AFTER INSERT OR UPDATE OF owner_user_id ON legacy_trees
FOR EACH ROW EXECUTE FUNCTION maintain_tree_owner_identity_slot();

CREATE OR REPLACE FUNCTION close_changed_placeholder_replacement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'connected_lives' THEN
    UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
      end_reason = 'connection_changed'
    WHERE r.active AND r.connection_id = OLD.id AND (
      (NEW.owner_user_id = r.actor_user_id AND NEW.connected_user_id = r.member_user_id)
        OR (NEW.connected_user_id = r.actor_user_id AND NEW.owner_user_id = r.member_user_id)) IS NOT TRUE;
  ELSIF TG_TABLE_NAME = 'family_placeholders' THEN
    UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
      end_reason = 'placeholder_changed'
    WHERE r.active AND r.placeholder_id = OLD.id AND (
      NEW.id IS DISTINCT FROM OLD.id OR (NEW.legacy_tree_id IS NOT NULL AND NEW.legacy_tree_id <> r.tree_id)
      OR NEW.created_by_user_id IS DISTINCT FROM OLD.created_by_user_id
      OR NEW.anonymized_tree_member OR NEW.claimed_at IS NOT NULL);
    UPDATE connected_lives_placeholder_replacements r SET attached = (NEW.legacy_tree_id IS NOT DISTINCT FROM r.tree_id)
    WHERE r.active AND r.placeholder_id = OLD.id;
  ELSE
    UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
      end_reason = 'actor_left_tree'
    WHERE r.active AND r.tree_id = OLD.tree_id AND r.actor_user_id = OLD.user_id;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_changed_placeholder_replacement ON connected_lives;
CREATE TRIGGER close_changed_placeholder_replacement
AFTER UPDATE OF status, owner_user_id, connected_user_id ON connected_lives
FOR EACH ROW EXECUTE FUNCTION close_changed_placeholder_replacement();
DROP TRIGGER IF EXISTS close_changed_placeholder_replacement ON family_placeholders;
CREATE TRIGGER close_changed_placeholder_replacement
AFTER UPDATE OF id, legacy_tree_id, created_by_user_id, anonymized_tree_member, claimed_at ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION close_changed_placeholder_replacement();
DROP TRIGGER IF EXISTS close_changed_placeholder_replacement_delete ON legacy_tree_members;
CREATE TRIGGER close_changed_placeholder_replacement_delete
AFTER DELETE ON legacy_tree_members FOR EACH ROW EXECUTE FUNCTION close_changed_placeholder_replacement();
DROP TRIGGER IF EXISTS close_changed_placeholder_replacement_update ON legacy_tree_members;
CREATE TRIGGER close_changed_placeholder_replacement_update
AFTER UPDATE OF tree_id, user_id ON legacy_tree_members
FOR EACH ROW WHEN (OLD.tree_id IS DISTINCT FROM NEW.tree_id OR OLD.user_id IS DISTINCT FROM NEW.user_id)
EXECUTE FUNCTION close_changed_placeholder_replacement();

CREATE OR REPLACE FUNCTION close_owner_role_placeholder_replacements()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
    end_reason = 'management_authority_lost'
  WHERE r.active AND r.tree_id = NEW.tree_id AND r.actor_user_id = NEW.user_id
    AND NOT EXISTS (SELECT 1 FROM family_placeholders p
      WHERE p.id = r.placeholder_id AND p.created_by_user_id = r.actor_user_id);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_owner_role_placeholder_replacements ON legacy_tree_members;
CREATE TRIGGER close_owner_role_placeholder_replacements
AFTER UPDATE OF role ON legacy_tree_members
FOR EACH ROW WHEN (OLD.role IS DISTINCT FROM NEW.role AND NEW.role <> 'owner')
EXECUTE FUNCTION close_owner_role_placeholder_replacements();

-- Account inactivity suspends visibility; deletion still closes through FKs.
DROP TRIGGER IF EXISTS close_inactive_account_placeholder_replacements ON users;

CREATE OR REPLACE FUNCTION close_hidden_owner_placeholder_replacement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT NEW.show_on_tree THEN
    UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
      end_reason = 'placeholder_hidden'
    FROM family_placeholders p
    WHERE r.active AND r.placeholder_id = NEW.family_placeholder_id AND p.id = r.placeholder_id
      AND p.created_by_user_id IS DISTINCT FROM r.actor_user_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_hidden_owner_placeholder_replacement ON honored_lives;
CREATE TRIGGER close_hidden_owner_placeholder_replacement
AFTER INSERT OR UPDATE OF show_on_tree, family_placeholder_id ON honored_lives
FOR EACH ROW EXECUTE FUNCTION close_hidden_owner_placeholder_replacement();

-- Detach retains the mapping. Restore shares the graph lock with membership
-- changes and refuses a second representation of the same account.
CREATE OR REPLACE FUNCTION guard_associated_placeholder_tree_move()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE association RECORD;
BEGIN
  IF NEW.legacy_tree_id IS NOT DISTINCT FROM OLD.legacy_tree_id THEN RETURN NEW; END IF;
  FOR association IN SELECT r.tree_id, r.member_user_id FROM connected_lives_placeholder_replacements r
      WHERE r.active AND r.placeholder_id = OLD.id LOOP
    PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(association.tree_id));
    IF NEW.legacy_tree_id = association.tree_id AND (
      EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = association.tree_id AND user_id = association.member_user_id)
      OR EXISTS (SELECT 1 FROM legacy_trees WHERE id = association.tree_id AND owner_user_id = association.member_user_id)
      OR EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r WHERE r.active AND r.attached
        AND r.tree_id = association.tree_id AND r.member_user_id = association.member_user_id
        AND r.placeholder_id <> OLD.id)
    ) THEN
      RAISE EXCEPTION 'Account is already represented in this tree' USING ERRCODE = '23505';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_associated_placeholder_tree_move ON family_placeholders;
CREATE TRIGGER guard_associated_placeholder_tree_move
BEFORE UPDATE OF legacy_tree_id ON family_placeholders
FOR EACH ROW EXECUTE FUNCTION guard_associated_placeholder_tree_move();

-- No duplicate account node may be introduced while an association is active.
-- This does not block deletes, account deletion, or ordinary placeholder edits.
CREATE OR REPLACE FUNCTION prevent_associated_tree_member_duplicate()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.tree_id IS NOT DISTINCT FROM OLD.tree_id AND NEW.user_id IS NOT DISTINCT FROM OLD.user_id THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(NEW.tree_id));
  IF EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
      WHERE r.active AND r.attached AND r.tree_id = NEW.tree_id AND r.member_user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Account is already represented in this tree' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_associated_tree_member_duplicate ON legacy_tree_members;
CREATE TRIGGER prevent_associated_tree_member_duplicate
BEFORE INSERT OR UPDATE OF tree_id, user_id ON legacy_tree_members
FOR EACH ROW EXECUTE FUNCTION prevent_associated_tree_member_duplicate();

CREATE OR REPLACE FUNCTION prevent_associated_tree_owner_duplicate()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.owner_user_id IS NOT DISTINCT FROM OLD.owner_user_id THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(NEW.id));
  IF EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r
      WHERE r.active AND r.attached AND r.tree_id = NEW.id AND r.member_user_id = NEW.owner_user_id) THEN
    RAISE EXCEPTION 'Account is already represented in this tree' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prevent_associated_tree_owner_duplicate ON legacy_trees;
CREATE TRIGGER prevent_associated_tree_owner_duplicate
BEFORE UPDATE OF owner_user_id ON legacy_trees
FOR EACH ROW EXECUTE FUNCTION prevent_associated_tree_owner_duplicate();

CREATE OR REPLACE FUNCTION close_unauthorized_placeholder_replacements()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE connected_lives_placeholder_replacements r SET active = FALSE, ended_at = clock_timestamp(),
    end_reason = 'management_authority_lost'
  WHERE r.active AND r.tree_id = NEW.id AND r.actor_user_id IS DISTINCT FROM NEW.owner_user_id
    AND NOT EXISTS (SELECT 1 FROM family_placeholders p
      WHERE p.id = r.placeholder_id AND p.created_by_user_id = r.actor_user_id);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS close_unauthorized_placeholder_replacements ON legacy_trees;
CREATE TRIGGER close_unauthorized_placeholder_replacements
AFTER UPDATE OF owner_user_id ON legacy_trees
FOR EACH ROW EXECUTE FUNCTION close_unauthorized_placeholder_replacements();

-- Caller supplies the server-side authenticated session hash. The acting
-- creator or tree owner explicitly chooses both the connection and placeholder.
-- Results: kept_both, replaced, unavailable, member_already_in_tree,
-- association_conflict. Existing graph/content rows are never modified.
CREATE OR REPLACE FUNCTION decide_connected_lives_placeholder(
  p_actor TEXT, p_session_hash TEXT, p_connection TEXT, p_placeholder TEXT, p_decision TEXT
) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  target family_placeholders%ROWTYPE;
  connection connected_lives%ROWTYPE;
  member_id TEXT;
  candidate_tree TEXT;
  prior TEXT;
  recorded TEXT;
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('keep_both', 'replaced') THEN RETURN 'unavailable'; END IF;
  SELECT legacy_tree_id INTO candidate_tree FROM family_placeholders WHERE id = p_placeholder;
  IF candidate_tree IS NULL THEN RETURN 'unavailable'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('legacy-tree-relationships'), hashtext(candidate_tree));

  PERFORM 1 FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = p_session_hash AND s.user_id = p_actor
      AND s.expires_at::timestamptz > clock_timestamp() AND u.account_status = 'active'
      AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id = u.id)
    FOR SHARE OF s, u;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  SELECT * INTO connection FROM connected_lives WHERE id = p_connection AND status = 'accepted'
    AND p_actor IN (owner_user_id, connected_user_id) FOR SHARE;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  member_id := CASE WHEN connection.owner_user_id = p_actor THEN connection.connected_user_id ELSE connection.owner_user_id END;
  PERFORM 1 FROM users u WHERE u.id = member_id AND u.id <> p_actor AND u.account_status = 'active'
    AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id = u.id) FOR SHARE;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  SELECT * INTO target FROM family_placeholders
    WHERE id = p_placeholder AND legacy_tree_id = candidate_tree
      AND NOT anonymized_tree_member AND claimed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  PERFORM 1 FROM legacy_tree_members m JOIN legacy_trees t ON t.id = m.tree_id
    WHERE m.tree_id = candidate_tree AND m.user_id = p_actor
      AND (target.created_by_user_id = p_actor OR (t.owner_user_id = p_actor AND m.role = 'owner'))
    FOR SHARE OF m, t;
  IF NOT FOUND THEN RETURN 'unavailable'; END IF;
  -- The locked placeholder fences new Honored Life foreign-key inserts; this
  -- row lock also fences concurrent changes to an existing life's visibility.
  PERFORM 1 FROM honored_lives h WHERE h.family_placeholder_id = target.id FOR SHARE;
  IF target.created_by_user_id IS DISTINCT FROM p_actor AND EXISTS (
    SELECT 1 FROM honored_lives h WHERE h.family_placeholder_id = target.id AND NOT h.show_on_tree
  ) THEN RETURN 'unavailable'; END IF;
  SELECT decision INTO prior FROM connected_lives_placeholder_decisions
    WHERE actor_user_id = p_actor AND connection_id = p_connection FOR UPDATE;
  IF prior IS NOT NULL THEN
    IF prior = 'keep_both' AND p_decision = 'keep_both' THEN RETURN 'kept_both'; END IF;
    RETURN 'unavailable';
  END IF;
  IF p_decision = 'replaced' THEN
    IF EXISTS (SELECT 1 FROM legacy_tree_members WHERE tree_id = candidate_tree AND user_id = member_id)
      OR EXISTS (SELECT 1 FROM legacy_trees WHERE id = candidate_tree AND owner_user_id = member_id)
      THEN RETURN 'member_already_in_tree'; END IF;
    IF EXISTS (SELECT 1 FROM connected_lives_placeholder_replacements r WHERE r.active AND
      (r.placeholder_id = target.id OR (r.attached AND r.tree_id = candidate_tree AND r.member_user_id = member_id)))
      THEN RETURN 'association_conflict'; END IF;
  END IF;

  -- The nested transaction rolls back the decision if any unique association
  -- constraint rejects a concurrent transition.
  BEGIN
    INSERT INTO connected_lives_placeholder_decisions(actor_user_id, connection_id, decision)
      VALUES (p_actor, p_connection, p_decision)
      ON CONFLICT (actor_user_id, connection_id) DO NOTHING RETURNING decision INTO recorded;
    IF recorded IS NULL THEN RETURN 'unavailable'; END IF;
    IF p_decision = 'replaced' THEN
      INSERT INTO connected_lives_placeholder_replacements(actor_user_id, connection_id, member_user_id, tree_id, placeholder_id)
        VALUES (p_actor, p_connection, member_id, candidate_tree, target.id);
    END IF;
  EXCEPTION WHEN unique_violation OR check_violation THEN
    RETURN 'association_conflict';
  END;
  RETURN CASE WHEN p_decision = 'keep_both' THEN 'kept_both' ELSE 'replaced' END;
END;
$$;

CREATE OR REPLACE FUNCTION replace_connected_lives_placeholder(
  p_actor TEXT, p_connection TEXT, p_placeholder TEXT
) RETURNS BOOLEAN LANGUAGE sql AS $$
  SELECT decide_connected_lives_placeholder(
    p_actor, current_setting('nsg.session_hash', true), p_connection, p_placeholder, 'replaced'
  ) = 'replaced'
$$;

-- Identity is exposed only to the authenticated acting manager, not all tree members.
CREATE OR REPLACE FUNCTION connected_lives_placeholder_associations(
  p_actor TEXT, p_session_hash TEXT, p_tree TEXT
) RETURNS TABLE(placeholder_id TEXT, member_user_id TEXT, connection_id TEXT, attached BOOLEAN)
LANGUAGE sql STABLE AS $$
  SELECT r.placeholder_id, r.member_user_id, r.connection_id, r.attached
  FROM connected_lives_placeholder_replacements r
  JOIN family_placeholders p ON p.id = r.placeholder_id
  LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
  JOIN legacy_tree_members m ON m.tree_id = r.tree_id AND m.user_id = r.actor_user_id
  JOIN users u ON u.id = m.user_id AND u.account_status = 'active'
  JOIN users represented ON represented.id = r.member_user_id AND represented.account_status = 'active'
  JOIN sessions s ON s.user_id = u.id AND s.token_hash = p_session_hash
  JOIN connected_lives c ON c.id = r.connection_id AND c.status = 'accepted'
    AND ((c.owner_user_id = r.actor_user_id AND c.connected_user_id = r.member_user_id)
      OR (c.connected_user_id = r.actor_user_id AND c.owner_user_id = r.member_user_id))
  WHERE r.active AND r.actor_user_id = p_actor AND r.tree_id = p_tree
    AND (h.id IS NULL OR h.show_on_tree OR p.created_by_user_id = p_actor)
    AND s.expires_at::timestamptz > clock_timestamp()
    AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id IN (p_actor, r.member_user_id))
$$;

-- Other tree members may suppress duplicate placeholder controls without
-- learning the connected account's identity or profile.
CREATE OR REPLACE FUNCTION connected_lives_represented_placeholders(
  p_actor TEXT, p_session_hash TEXT, p_tree TEXT
) RETURNS TABLE(placeholder_id TEXT) LANGUAGE sql STABLE AS $$
  SELECT r.placeholder_id FROM connected_lives_placeholder_replacements r
  JOIN family_placeholders p ON p.id = r.placeholder_id
  LEFT JOIN honored_lives h ON h.family_placeholder_id = p.id
  JOIN legacy_tree_members m ON m.tree_id = r.tree_id AND m.user_id = p_actor
  JOIN users u ON u.id = m.user_id AND u.account_status = 'active'
  JOIN users manager ON manager.id = r.actor_user_id AND manager.account_status = 'active'
  JOIN users represented ON represented.id = r.member_user_id AND represented.account_status = 'active'
  JOIN connected_lives c ON c.id = r.connection_id AND c.status = 'accepted'
    AND ((c.owner_user_id = r.actor_user_id AND c.connected_user_id = r.member_user_id)
      OR (c.connected_user_id = r.actor_user_id AND c.owner_user_id = r.member_user_id))
  JOIN sessions s ON s.user_id = u.id AND s.token_hash = p_session_hash
  WHERE r.active AND r.attached AND r.tree_id = p_tree AND s.expires_at::timestamptz > clock_timestamp()
    AND (h.id IS NULL OR h.show_on_tree OR p.created_by_user_id = p_actor)
    AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id IN (p_actor, r.actor_user_id, r.member_user_id))
$$;

-- Old Preview entry points cannot bypass explicit creator selection.
DO $$
BEGIN
  IF to_regprocedure('transfer_family_claim(uuid)') IS NOT NULL THEN
    EXECUTE 'CREATE OR REPLACE FUNCTION transfer_family_claim(p_request uuid) RETURNS boolean LANGUAGE sql AS ''SELECT false''';
  END IF;
  IF to_regprocedure('decide_family_claim(uuid,text,boolean)') IS NOT NULL THEN
    EXECUTE 'CREATE OR REPLACE FUNCTION decide_family_claim(p_request uuid,p_creator text,p_approve boolean) RETURNS boolean LANGUAGE sql AS ''SELECT false''';
  END IF;
  IF to_regclass('family_claim_contacts') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS cancel_changed_family_claim_contact ON family_claim_contacts';
    EXECUTE 'DROP TRIGGER IF EXISTS revoke_ineligible_family_claim_contact ON family_placeholders';
    EXECUTE 'DROP TRIGGER IF EXISTS revoke_ineligible_family_claim_contact ON future_moment_makers';
    EXECUTE 'DROP TRIGGER IF EXISTS revoke_ineligible_family_claim_contact ON honored_lives';
    EXECUTE 'DROP TRIGGER IF EXISTS revoke_claim_contacts_when_creator_leaves_tree ON legacy_tree_members';
    EXECUTE 'DROP TRIGGER IF EXISTS invalidate_family_claim_contact_creator ON family_placeholders';
    EXECUTE 'DROP TRIGGER IF EXISTS invalidate_family_claim_contact_creator ON future_moment_makers';
  END IF;
  IF to_regclass('pending_signup_invitations') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS pending_signup_invitation_link ON pending_signups';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema()
      AND table_name = 'pending_signups' AND column_name = 'selected_kind')
      OR to_regclass('pending_signup_invitations') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS archive_legacy_signup_claim ON pending_signups';
    EXECUTE 'CREATE TRIGGER archive_legacy_signup_claim BEFORE DELETE ON pending_signups FOR EACH ROW EXECUTE FUNCTION archive_legacy_signup_claim()';
  END IF;
  IF to_regprocedure('activate_pending_signup_claim(text,text,text)') IS NOT NULL THEN
    EXECUTE $sql$
      CREATE OR REPLACE FUNCTION activate_pending_signup_claim(p_token_hash TEXT, p_password_hash TEXT, p_tree_id TEXT)
      RETURNS TABLE(user_id TEXT, user_email TEXT, claim_id UUID, creator_email TEXT, claimant_name TEXT, claim_unavailable BOOLEAN)
      LANGUAGE plpgsql AS $body$
      DECLARE pending pending_signups%ROWTYPE; activated RECORD;
      BEGIN
        SELECT * INTO pending FROM pending_signups WHERE token_hash = p_token_hash
          AND password_hash = p_password_hash AND selection_hash IS NULL FOR UPDATE;
        IF NOT FOUND OR pending.details->>'existingAccount' = 'true' THEN RETURN; END IF;
        SELECT * INTO activated FROM activate_pending_signup(p_token_hash, p_password_hash, p_tree_id);
        IF NOT FOUND THEN RETURN; END IF;
        RETURN QUERY SELECT activated.user_id, activated.user_email, NULL::uuid, NULL::text, NULL::text,
          pending.selected_kind IS NOT NULL;
      END;
      $body$
    $sql$;
  END IF;
END;
$$;

INSERT INTO schema_migrations(version) VALUES ('097_connected_lives_placeholder_replacement')
ON CONFLICT (version) DO NOTHING;
COMMIT;
