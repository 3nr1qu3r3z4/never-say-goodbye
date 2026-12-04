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
