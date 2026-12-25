import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sources = [
  ["080_preview_admin_schema.sql", "7288c6e04f765b776b4669277d61241862eebd36c06036c43ced9988efb67dff"],
  ["052_personal_moment_relationship_binding.sql", "75256d545df12dffc417b3b9a1508baeee35fca173220a993539a81b559300f2"],
  ["055_remove_connected_life.sql", "6577aa4323fa60493d2e88c570ac7e48b07660ae3b5d89c805957e39a73e212c"],
  ["056_family_calendar_feed_activity.sql", "5afe7be84d43dc9eace6ee516c638b82609c66ee606daf9924585a054e114bf1"],
  ["066_inactivity_release.sql", "1789ad2c9d30e87c65764f05c2e63880f314664128458cd3b150179bcd2f1439"],
  ["067_inactivity_creation.sql", "8cf6ae6f5ef1d8ae7703f442d9d7f6793123ceed050ebc144145db4f697ef3e8"],
  ["068_account_deletion_recipient_retention.sql", "eccebd6242159651d72204d33ccb2bdeb577391ef7b4058ea8d1dc9e30c59bc5"],
  ["069_account_deletion_request.sql", "fde3ffacd87aa954fdfecaa0748e2088f50bd222b11a6d2d06510f408f4305ee"],
  ["070_account_deletion_cleanup.sql", "fedcaea22df4b34467a508df554874664368178b4f8b48d8edf97f3f9a17b3ab"],
  ["071_account_deletion_billing_fence.sql", "35f1e19cc4cc0cb512d2e8a582dc1251e1ce227025ec6b1265ac8cf4c0f1184f"],
  ["072_account_deletion_billing_jobs.sql", "bc5cd392c215436b90bfca4bf4c4745e762a160de90dcdcc0423b73ddc069f7d"],
  ["073_account_deletion_fencing.sql", "d5deea94397d82de59a6b98648ae836486c868be544743f69068aeea26542a0e"],
  ["074_account_deletion_finalization.sql", "374b1837df9a483b91b0dcd2c25b1a20dc559240f4302c498fdf86142f189dc9"],
  ["076_anonymous_signup_counts.sql", "1e7cfd7dec17ac0a5412f8865a93d703f5078ce12b94e00660077d7f61865459"],
];
const reconciliationSources = [
  ["082_verified_signup_forever.sql", "c1eb257cc3305058f1e947f64d05430b5121cfe66caf2622d8819483f059593c"],
  ["083_account_deletion_honored_guard.sql", "772b9400d00591e82daab005e16e2706d081f581f5492889d788252b4247761b"],
  ["084_legacy_personal_deliveries.sql", "edf989408f0d35fb619d637ec0ebdb3bcbe8a0d3797e255f4df8356dbcf3f418"],
  ["085_honored_life_explicit_grants.sql", "0616fb235dc6cde0efa6ee8ab9b39b04d5bcad1002c6de74d78fdc26d6a3e222"],
  ["086_family_tree_ownership_transfers.sql", "9ac18188d28f948ed5bd6b79cede832662e7f76eabca23f41fe3824cabaf31a2"],
  ["087_personal_moment_access_reconciliation.sql", "e80220a7c49c317a47740c7f91e7a25c08019595c30a1b9efdaa2df4a089992b"],
  ["088_time_capsule_validator_reconciliation.sql", "4e4a1d6b4999b32c79c3216b3a21431f938fd0d1ea6de7563a4f363368549eb7"],
];

const preflight = `
DO $$
BEGIN
  IF current_setting('nsg.preview_schema_repair', TRUE) IS DISTINCT FROM 'on'
    OR current_setting('neon.project_id', TRUE) IS DISTINCT FROM 'shy-brook-35803031'
    OR current_setting('neon.branch_id', TRUE) IS DISTINCT FROM 'br-dry-term-be0pijp7'
    OR current_database() <> 'neondb' THEN
    RAISE EXCEPTION 'Preview repair requires opt-in and the approved Neon database';
  END IF;
END;
$$;

SET LOCAL lock_timeout = '5s';
LOCK TABLE users, sessions, moments, moment_audio, moment_videos,
  personal_moment_recipients, cannot_open_until_settings,
  family_relationship_milestones, connected_lives, account_email_change_requests,
  notifications, schema_migrations IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
  item TEXT;
  actual_hash TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '078_signup_email_verification') THEN
    RAISE EXCEPTION 'Expected signup verification migration is missing';
  END IF;
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE left(version, 4) = '079_'
    OR version = ANY(ARRAY[
    '052_personal_moment_relationship_binding', '055_remove_connected_life',
    '056_family_calendar_feed_activity',
    '066_inactivity_release', '067_inactivity_creation',
    '068_account_deletion_recipient_retention', '069_account_deletion_request',
    '070_account_deletion_cleanup', '071_account_deletion_billing_fence',
    '072_account_deletion_billing_jobs', '073_account_deletion_fencing',
    '074_account_deletion_finalization', '076_anonymous_signup_counts',
    '080_preview_admin_schema', '081_preview_schema_reconciliation'
  ])) THEN
    RAISE EXCEPTION 'Preview migration state changed; do not replay this repair';
  END IF;
  FOREACH item IN ARRAY ARRAY[
    'account_checkout_operations', 'account_deletion_accounting_records',
    'account_deletion_audit', 'account_deletion_media_jobs',
    'account_deletion_moment_classifications', 'account_deletion_requests',
    'account_deletion_upload_tombstones', 'account_email_change_attempts',
    'account_signup_daily', 'account_signup_tracking',
    'admin_account_actions', 'admin_account_restrictions', 'admin_account_warnings',
    'cannot_open_until_inactivity', 'cannot_open_until_inactivity_notices',
    'membership_allowances', 'membership_history', 'retained_moment_deliveries'
  ] LOOP
    IF to_regclass('public.' || item) IS NOT NULL THEN
      RAISE EXCEPTION 'Unexpected existing table: %', item;
    END IF;
  END LOOP;
  FOREACH item IN ARRAY ARRAY[
    'public.account_deletion_owns_moment(text,text)', 'public.assert_account_checkout(text,uuid)',
    'public.begin_account_checkout(text)', 'public.check_retained_moment_delivery()',
    'public.configure_time_capsule_inactivity(text,text,integer)', 'public.count_anonymous_signup()',
    'public.enable_created_time_capsule_inactivity(text,text,integer)',
    'public.finalize_account_deletion(uuid)', 'public.finish_account_checkout(text,uuid)',
    'public.notify_inactivity_recipient()', 'public.pause_inactivity_for_account()',
    'public.pause_inactivity_for_archive()', 'public.prepare_account_deletion_cleanup(uuid)',
    'public.preserve_account_deletion_deliveries(uuid)', 'public.prevent_deletion_pending_session()',
    'public.prevent_pending_deletion_content_write()', 'public.prevent_pending_deletion_user_update()',
    'public.protect_account_deletion_request_identity()', 'public.protect_retained_moment_delivery()',
    'public.record_inactivity_login(text)', 'public.release_inactive_time_capsules(text)',
    'public.remove_connected_life(text,text)', 'public.request_account_deletion(text,text,text)'
  ] LOOP
    IF to_regprocedure(item) IS NOT NULL THEN
      RAISE EXCEPTION 'Unexpected existing function: %', item;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND NOT t.tgisinternal AND t.tgname = ANY(ARRAY[
        'cannot_open_until_inactivity_recipient_notice', 'users_pause_inactivity',
        'moments_pause_inactivity', 'count_anonymous_signup'
      ])) THEN
    RAISE EXCEPTION 'Unexpected existing Preview trigger';
  END IF;
  IF to_regclass('public.pending_signups') IS NULL
    OR to_regclass('public.signup_verification_limits') IS NULL
    OR to_regclass('public.account_email_change_requests') IS NULL
    OR NOT EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'email_verified_at')
    OR EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'personal_moment_recipients'
        AND column_name IN ('relationship_id', 'preserved_after_connection_removal')) THEN
    RAISE EXCEPTION 'Preview signup or recipient schema changed';
  END IF;
  IF (SELECT count(*) FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'account_email_change_requests'
        AND is_nullable = 'NO' AND (column_name, data_type) IN (
          ('user_id', 'text'), ('old_email', 'text'), ('password_hash', 'text'),
          ('new_email', 'text'), ('token_hash', 'text'), ('expires_at', 'timestamp with time zone')
        )) <> 6
    OR NOT EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public.account_email_change_requests'::regclass
        AND conname = 'account_email_change_requests_token_hash_key' AND contype = 'u')
    OR NOT EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public.account_email_change_requests'::regclass
        AND conname = 'account_email_change_requests_user_id_fkey'
        AND confrelid = 'public.users'::regclass AND confdeltype = 'c') THEN
    RAISE EXCEPTION 'Preview email-change schema changed';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public.moments'::regclass AND conname = 'moments_user_id_fkey'
        AND confrelid = 'public.users'::regclass AND confdeltype = 'c')
    OR NOT EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid = 'public.family_relationship_milestones'::regclass
        AND conname = 'family_relationship_milestones_connection_id_fkey'
        AND confrelid = 'public.connected_lives'::regclass AND confdeltype = 'c') THEN
    RAISE EXCEPTION 'Preview ownership or relationship constraints changed';
  END IF;
  IF (SELECT md5(pg_get_constraintdef(oid)) FROM pg_constraint
      WHERE conrelid = 'public.notifications'::regclass
        AND conname = 'notifications_type_check' AND contype = 'c')
      IS DISTINCT FROM '0a9555203663a977e78d67c6bf71e8c7' THEN
    RAISE EXCEPTION 'Preview notification constraint changed';
  END IF;
  FOR item, actual_hash IN
    SELECT signature, expected_hash FROM (VALUES
      ('public.confirm_account_email_change(text,text)', 'd853bff216a774da45f7b658e8cf64ff'),
      ('public.deliver_personal_moment(text,text,text,text)', 'e5ab919decf17dc1bf55373f12a86b05'),
      ('public.personal_moment_recipient_has_access(text,text)', 'ef2f01500d47893d64c8c658dbe87611'),
      ('public.invalidate_cannot_open_until_assignments()', 'b691a727456576d400ca1a770355e497')
    ) AS expected(signature, expected_hash)
  LOOP
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = to_regprocedure(item)) IS DISTINCT FROM actual_hash THEN
      RAISE EXCEPTION 'Preview function changed: %', item;
    END IF;
  END LOOP;
END;
$$;
`;

function readSource(name, expectedHash) {
  const sourcePath = name === "080_preview_admin_schema.sql"
    ? path.join(root, "db", "preview-repairs", "preview-admin-schema.sql")
    : path.join(root, "db", "migrations", name);
  const contents = fs.readFileSync(sourcePath, "utf8").replace(/\r\n/g, "\n");
  if (createHash("sha256").update(contents).digest("hex") !== expectedHash) {
    throw new Error(`Migration source changed: ${name}`);
  }
  if (!contents.startsWith("BEGIN;\n") || !/\nCOMMIT;\s*$/.test(contents)) {
    throw new Error(`Unexpected transaction wrapper: ${name}`);
  }
  let body = contents.replace(/^BEGIN;\n/, "").replace(/\nCOMMIT;\s*$/, "");
  if (name === "066_inactivity_release.sql") {
    const start = "CREATE OR REPLACE FUNCTION confirm_account_email_change";
    const end = "CREATE OR REPLACE FUNCTION release_inactive_time_capsules";
    const first = body.indexOf(start);
    const last = body.indexOf(end);
    if (first < 0 || last <= first || body.indexOf(start, first + 1) !== -1) {
      throw new Error("Cannot safely preserve signup verification's email-change function");
    }
    body = body.slice(0, first) + body.slice(last);
  }
  return `-- ${name}\n${body}`;
}

export function buildPreviewSchemaRepair() {
  const bodies = sources.map(([name, hash]) => readSource(name, hash));
  return [
    "BEGIN;",
    preflight,
    ...bodies,
    "INSERT INTO schema_migrations (version) VALUES ('081_preview_schema_reconciliation');",
    "COMMIT;",
    "",
  ].join("\n");
}

export function buildPreviewReconciliationBundle() {
  const repair = buildPreviewSchemaRepair();
  if (!repair.endsWith("COMMIT;\n")) throw new Error("Unexpected Preview repair transaction wrapper");
  return [
    repair.slice(0, -"COMMIT;\n".length),
    `DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.schema_migrations
    WHERE left(version, 4) = ANY(ARRAY['082_', '083_', '084_', '085_', '086_', '087_', '088_'])
  ) THEN
    RAISE EXCEPTION 'Unexpected reconciliation migration marker; review the Preview state';
  END IF;
END;
$$;`,
    ...reconciliationSources.map(([name, hash]) => readSource(name, hash)),
    "COMMIT;",
    "",
  ].join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--complete")) {
    throw new Error("Usage: node scripts/build-preview-schema-repair.mjs [--complete]");
  }
  process.stdout.write(args.length ? buildPreviewReconciliationBundle() : buildPreviewSchemaRepair());
}
