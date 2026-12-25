BEGIN;

LOCK TABLE public.moments, public.cannot_open_until_settings,
  public.cannot_open_until_claims, public.retained_moment_deliveries
  IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.schema_migrations WHERE version = '068_account_deletion_recipient_retention') THEN
    RAISE EXCEPTION 'Retained delivery safeguards from 068 are required first';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_language l ON l.oid = p.prolang
    WHERE p.oid = pg_catalog.to_regprocedure('public.validate_cannot_open_until_assignment()')
      AND pg_catalog.md5(pg_catalog.replace(p.prosrc, chr(13) || chr(10), chr(10))) IN (
        'bc038654ae6ee96545a99d746940c773', '286495df303cc7cc9bdd541a507f3430'
      )
      AND l.lanname = 'plpgsql' AND p.prokind = 'f' AND p.prorettype = 'trigger'::regtype
      AND p.proargnames IS NULL AND p.pronargdefaults = 0
      AND NOT p.proisstrict AND NOT p.proretset AND p.procost = 100 AND p.prorows = 0 AND p.prosupport = 0
      AND p.provolatile = 'v' AND NOT p.prosecdef AND p.proparallel = 'u'
      AND NOT p.proleakproof AND p.proconfig IS NULL AND p.proacl IS NULL
  ) THEN
    RAISE EXCEPTION 'Cannot Open Until validator does not match a reviewed baseline';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger t
    WHERE t.tgrelid = 'public.cannot_open_until_settings'::regclass
      AND t.tgname = 'cannot_open_until_validate_assignment'
      AND t.tgfoid = pg_catalog.to_regprocedure('public.validate_cannot_open_until_assignment()')
      AND NOT t.tgisinternal AND t.tgenabled = 'O' AND t.tgtype = 23
      AND t.tgnargs = 0 AND t.tgattr::text = '' AND t.tgqual IS NULL AND t.tgconstraint = 0
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger t
    WHERE t.tgrelid = 'public.cannot_open_until_settings'::regclass
      AND t.tgname = 'cannot_open_until_recipient_at_commit'
      AND t.tgfoid = pg_catalog.to_regprocedure('public.check_time_capsule_recipient_at_commit()')
      AND NOT t.tgisinternal AND t.tgenabled = 'O' AND t.tgtype = 17
      AND t.tgnargs = 0 AND t.tgattr::text = '' AND t.tgqual IS NULL
      AND t.tgconstraint <> 0 AND t.tgdeferrable AND t.tginitdeferred
  ) THEN
    RAISE EXCEPTION 'Cannot Open Until assignment triggers do not match the reviewed baseline';
  END IF;

  IF EXISTS (
    SELECT 1 FROM (VALUES
      ('public.check_time_capsule_recipient_at_commit()', '52f048385c0836fb0a1a81dbbd5eaa1b'),
      ('public.check_retained_moment_delivery()', '19d7a03f304b25d7ca3402376917ac96'),
      ('public.protect_retained_moment_delivery()', '8fb92b0dab1d073c721a7a3e89ba52c0')
    ) AS expected(signature, source_hash)
    WHERE NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_language l ON l.oid = p.prolang
      WHERE p.oid = pg_catalog.to_regprocedure(expected.signature)
        AND pg_catalog.md5(pg_catalog.replace(p.prosrc, chr(13) || chr(10), chr(10))) = expected.source_hash
        AND l.lanname = 'plpgsql' AND p.prokind = 'f' AND p.prorettype = 'trigger'::regtype
        AND p.provolatile = 'v' AND NOT p.prosecdef AND p.proconfig IS NULL
    )
  ) OR EXISTS (
    SELECT 1 FROM (VALUES
      ('public.moments', 'moments_retained_delivery_check', 'public.check_retained_moment_delivery()', 21, TRUE),
      ('public.retained_moment_deliveries', 'retained_delivery_moment_check', 'public.check_retained_moment_delivery()', 29, TRUE),
      ('public.retained_moment_deliveries', 'retained_moment_delivery_immutable', 'public.protect_retained_moment_delivery()', 19, FALSE)
    ) AS expected(relation_name, trigger_name, signature, trigger_type, deferred)
    WHERE NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_trigger t
      WHERE t.tgrelid = pg_catalog.to_regclass(expected.relation_name)
        AND t.tgname = expected.trigger_name AND t.tgfoid = pg_catalog.to_regprocedure(expected.signature)
        AND NOT t.tgisinternal AND t.tgenabled = 'O' AND t.tgtype = expected.trigger_type
        AND t.tgnargs = 0 AND t.tgattr::text = '' AND t.tgqual IS NULL
        AND (t.tgconstraint <> 0) = expected.deferred
        AND t.tgdeferrable = expected.deferred AND t.tginitdeferred = expected.deferred
    )
  ) THEN
    RAISE EXCEPTION 'Capsule commit or retained delivery safeguards do not match the reviewed baseline';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.cannot_open_until_settings s
    JOIN public.moments m ON m.id = s.moment_id
    WHERE s.recipient_kind IS NULL AND s.recipient_user_id IS NOT NULL
      AND (m.kind <> 'cannot-open-until' OR m.user_id IS NULL OR m.user_id = s.recipient_user_id
        OR s.intended_user_id IS NOT NULL OR s.future_recipient_id IS NOT NULL
        OR s.placeholder_recipient_id IS NOT NULL
        OR (s.status = 'active' AND (s.manual_released_at IS NOT NULL OR s.unlock_at <= clock_timestamp())))
  ) THEN
    RAISE EXCEPTION 'Released or ambiguous legacy capsule assignments require review';
  END IF;
END;
$$;

-- This is the 033 legacy-current mapping, limited to unreleased, unambiguous rows.
UPDATE public.cannot_open_until_settings s
SET recipient_kind = 'current', intended_user_id = s.recipient_user_id
FROM public.moments m
WHERE m.id = s.moment_id AND s.recipient_kind IS NULL AND s.recipient_user_id IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.cannot_open_until_settings s
    JOIN public.moments m ON m.id = s.moment_id
    LEFT JOIN public.retained_moment_deliveries d ON d.moment_id = m.id
    WHERE m.kind <> 'cannot-open-until'
      OR (m.user_id IS NOT NULL AND d.moment_id IS NOT NULL)
      OR (m.user_id IS NULL AND (d.moment_id IS NULL
        OR (s.recipient_user_id IS NOT NULL AND s.recipient_user_id <> d.recipient_user_id)))
      OR (s.recipient_kind IS NOT NULL AND s.recipient_kind NOT IN ('current', 'future', 'placeholder'))
      OR (s.intended_user_id IS NOT NULL AND s.recipient_kind IS DISTINCT FROM 'current')
      OR (s.future_recipient_id IS NOT NULL AND s.recipient_kind IS DISTINCT FROM 'future')
      OR (s.placeholder_recipient_id IS NOT NULL AND s.recipient_kind IS DISTINCT FROM 'placeholder')
      OR (m.user_id IS NOT NULL AND (s.intended_user_id = m.user_id OR s.recipient_user_id = m.user_id))
      OR ((s.recipient_kind = 'current' AND s.intended_user_id IS NULL
          OR s.recipient_kind = 'future' AND s.future_recipient_id IS NULL
          OR s.recipient_kind = 'placeholder' AND s.placeholder_recipient_id IS NULL)
        AND (s.recipient_user_id IS NOT NULL OR s.connection_id IS NOT NULL))
      OR (s.recipient_user_id IS NOT NULL AND (
        (s.recipient_kind = 'current' AND s.recipient_user_id = s.intended_user_id)
        OR (s.recipient_kind IN ('future', 'placeholder') AND EXISTS (
          SELECT 1 FROM public.cannot_open_until_claims c
          WHERE c.moment_id = s.moment_id AND c.recipient_kind = s.recipient_kind
            AND c.recipient_id = COALESCE(s.future_recipient_id, s.placeholder_recipient_id)
            AND c.claimant_user_id = s.recipient_user_id AND c.status = 'approved'
        ))
      ) IS NOT TRUE)
  ) THEN
    RAISE EXCEPTION 'Incompatible capsule assignments or retained deliveries require review';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_cannot_open_until_assignment()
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

INSERT INTO public.schema_migrations (version) VALUES ('088_time_capsule_validator_reconciliation')
ON CONFLICT (version) DO NOTHING;
COMMIT;
