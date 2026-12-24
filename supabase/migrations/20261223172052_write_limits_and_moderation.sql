-- D-71, migration N: offers have limits; offer and meetup text share the keyword checks; listing translations
-- update their fields; refused email deliveries return to the digest pool; reports retain translations; and staff
-- nicknames share one reservation list. Nine existing bodies are replaced and two functions are added.
-- VERIFY_20261223172052_write_limits_and_moderation.sql checks the result.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $precheck$
DECLARE
  expected record;
  routine record;
  listed text;
BEGIN
  IF pg_catalog.to_regprocedure('public.requeue_notification_email_delivery(uuid,text)') IS NOT NULL
     OR pg_catalog.to_regprocedure('private.is_reserved_nickname(text)') IS NOT NULL THEN
    RAISE EXCEPTION 'write_limits_and_moderation_already_applied';
  END IF;
  -- L precedes N: its function and enabled trigger are present, and its column privilege is in force.
  SELECT pg_catalog.md5(p.prosrc) INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.oid = pg_catalog.to_regprocedure('private.enforce_post_translation_server_owned()');
  IF listed IS DISTINCT FROM '580c8799b8d8403500a85cd473d58779'
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_trigger AS t
        WHERE t.tgrelid = pg_catalog.to_regclass('public.posts')
          AND t.tgname = 'enforce_post_translation_server_owned' AND NOT t.tgisinternal
          AND t.tgfoid = pg_catalog.to_regprocedure('private.enforce_post_translation_server_owned()')
          AND t.tgtype = 7 AND t.tgenabled = 'O' AND t.tgqual IS NULL
          AND pg_catalog.cardinality(t.tgattr::smallint[]) = 0)
     OR pg_catalog.has_column_privilege('authenticated', 'public.posts', 'content_i18n', 'UPDATE')
     OR pg_catalog.has_column_privilege('anon', 'public.posts', 'content_i18n', 'UPDATE')
     OR NOT pg_catalog.has_column_privilege('service_role', 'public.posts', 'content_i18n', 'UPDATE') THEN
    RAISE EXCEPTION 'write_limits_and_moderation_missing_l';
  END IF;
  -- The nine replaced bodies and the unchanged delivery release are those recorded in D-71 item 0.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.make_offer(uuid,numeric,uuid,text)', 'c8aac4363588760326680d528cb6fc33', true, 'public.offers'),
    (2, 'public.respond_to_offer(uuid,text,uuid,numeric,text)', '09ba7920ed5fa6d9900e7e0c8b66f2ce', true, 'public.offers'),
    (3, 'public.propose_meetup(uuid,text,timestamptz,uuid,text)', 'f12395a1a79372db206037846e552d84', true, 'public.meetups'),
    (4, 'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)', 'e57f36342fa8fdb810c5b9ec6c3b9b09', true, 'public.meetups'),
    (5, 'public.reschedule_accepted_meetup(uuid,text,timestamptz,uuid,text)', '9dc04ae646fe8daeb64fc82c5100f550', true, 'public.meetups'),
    (6, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fc9a21ef09f6d6bbaa292d72a79a3ddd', false, 'pg_catalog.bool'),
    (7, 'public.capture_report_target_snapshot()', '299b759951355b171870963af375c3f8', false, 'pg_catalog.trigger'),
    (8, 'private.enforce_public_write_payload_boundary()', '69c9510d4a9a8d0d4ec7f90d549b9e7a', true, 'pg_catalog.trigger'),
    (9, 'public.handle_new_user()', '682952153ab8cf2f8bc4a3b72da23177', true, 'pg_catalog.trigger'),
    (10, 'public.release_notification_email_delivery(uuid,text)', 'bd4699084b7f287436eeae97e9e29a7e', true, 'pg_catalog.int4')
    ) AS known(ord, signature, body_md5, definer, result_type) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5, pg_catalog.pg_get_userbyid(p.proowner)::text AS owner,
           p.prosecdef, p.provolatile::text AS volatility,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
           (SELECT l.lanname::text FROM pg_catalog.pg_language AS l WHERE l.oid = p.prolang) AS language,
           (SELECT tn.nspname::text || '.' || t.typname::text FROM pg_catalog.pg_type AS t
              JOIN pg_catalog.pg_namespace AS tn ON tn.oid = t.typnamespace WHERE t.oid = p.prorettype) AS result_type
      INTO routine FROM pg_catalog.pg_proc AS p
     WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'write_limits_and_moderation_drift:%:%', expected.signature, coalesce(routine.body_md5, 'missing');
    END IF;
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM 'v' OR routine.settings IS DISTINCT FROM 'search_path=pg_catalog'
       OR routine.language IS DISTINCT FROM 'plpgsql' OR routine.result_type IS DISTINCT FROM expected.result_type THEN
      RAISE EXCEPTION 'write_limits_and_moderation_settings:%', expected.signature;
    END IF;
  END LOOP;
  -- Each added function has one name and one signature.
  SELECT pg_catalog.string_agg(p.oid::pg_catalog.regprocedure::text, ','
           ORDER BY p.oid::pg_catalog.regprocedure::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE (p.pronamespace = pg_catalog.to_regnamespace('public') AND p.proname = 'requeue_notification_email_delivery')
      OR (p.pronamespace = pg_catalog.to_regnamespace('private') AND p.proname = 'is_reserved_nickname');
  IF listed IS NOT NULL THEN
    RAISE EXCEPTION 'write_limits_and_moderation_function_exists:%', listed;
  END IF;
END
$precheck$;

-- 1. Offers have conversation and hourly limits, and their notes use the shared keyword checks.
CREATE OR REPLACE FUNCTION public.make_offer(
  p_conversation_id uuid,
  p_price numeric,
  expected_user_id_in uuid,
  p_note text DEFAULT NULL
) RETURNS public.offers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_conv public.conversations;
  v_to uuid;
  v_offer public.offers;
  v_item_status public.item_status;
  v_negotiable boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;
  -- D-49: an account under an active posting restriction is refused here,
  -- before anything is read, locked or written.
  PERFORM moderation_private.assert_posting_allowed(v_uid);

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'make-offer:' || p_conversation_id::text || ':' || v_uid::text,
      0
    )
  );

  SELECT * INTO v_conv
  FROM public.conversations
  WHERE id = p_conversation_id;

  IF v_conv.id IS NULL
     OR NOT private.current_user_can_access_conversation(p_conversation_id) THEN
    RAISE EXCEPTION 'conversation_unavailable' USING ERRCODE = '42501';
  END IF;

  PERFORM 1
  FROM public.profiles AS participant
  WHERE participant.id IN (v_conv.buyer_id, v_conv.seller_id)
  ORDER BY participant.id
  FOR KEY SHARE;

  SELECT item.status, item.negotiable
    INTO v_item_status, v_negotiable
  FROM public.items AS item
  WHERE item.id = v_conv.item_id
  FOR SHARE;

  IF v_item_status IS NULL
     OR v_item_status IN ('sold'::public.item_status, 'deleted'::public.item_status)
     OR v_negotiable IS NOT TRUE THEN
    RAISE EXCEPTION 'item_unavailable_for_offer' USING ERRCODE = '55000';
  END IF;

  -- Structured offers must be strictly positive even though the storage
  -- constraint is intentionally broader for historical rows.
  IF p_price IS NULL OR p_price <= 0 OR p_price > 1000000 THEN
    RAISE EXCEPTION 'invalid price' USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.btrim(COALESCE(p_note, '')) <> '' THEN
    PERFORM private.assert_moderated_text(p_note, 'offer_note');
  END IF;

  SELECT * INTO v_offer
  FROM public.offers AS existing_offer
  WHERE existing_offer.conversation_id = p_conversation_id
    AND existing_offer.from_user = v_uid
    AND existing_offer.status = 'pending'
    AND existing_offer.expires_at > pg_catalog.now()
    AND existing_offer.created_at >= pg_catalog.now() - interval '10 minutes'
    AND existing_offer.price = pg_catalog.round(p_price, 2)
    AND existing_offer.note IS NOT DISTINCT FROM NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '')
  ORDER BY existing_offer.created_at DESC, existing_offer.id DESC
  LIMIT 1;

  IF v_offer.id IS NOT NULL THEN
    RETURN v_offer;
  END IF;

  IF (
    SELECT pg_catalog.count(*)
    FROM public.offers AS pending_offer
    WHERE pending_offer.conversation_id = p_conversation_id
      AND pending_offer.from_user = v_uid
      AND pending_offer.status = 'pending'
      AND pending_offer.expires_at > pg_catalog.now()
  ) >= 3 THEN
    RAISE EXCEPTION 'offer_pending_limit' USING ERRCODE = '55000';
  END IF;

  IF (
    SELECT pg_catalog.count(*)
    FROM public.offers AS recent_offer
    WHERE recent_offer.from_user = v_uid
      AND recent_offer.parent_offer_id IS NULL
      AND recent_offer.created_at >= pg_catalog.now() - interval '1 hour'
  ) >= 30 THEN
    RAISE EXCEPTION 'rate_limit_offers_hour' USING ERRCODE = '55000';
  END IF;

  v_to := CASE
    WHEN v_uid = v_conv.buyer_id THEN v_conv.seller_id
    ELSE v_conv.buyer_id
  END;

  INSERT INTO public.offers (
    conversation_id, item_id, from_user, to_user, price, note
  ) VALUES (
    p_conversation_id,
    v_conv.item_id,
    v_uid,
    v_to,
    pg_catalog.round(p_price, 2),
    NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '')
  )
  RETURNING * INTO v_offer;

  UPDATE public.conversations
  SET last_message_at = pg_catalog.now()
  WHERE id = p_conversation_id;

  INSERT INTO public.notifications (
    user_id, type, title, body, item_id, conversation_id
  )
  VALUES (
    v_to,
    'offer',
    '新报价 · New offer',
    '$' || pg_catalog.trim_scale(pg_catalog.round(p_price, 2))::text,
    v_conv.item_id,
    p_conversation_id
  );

  RETURN v_offer;
END
$function$;

-- 2. Counter-offer notes and meetup places and notes use the shared keyword checks.
CREATE OR REPLACE FUNCTION public.respond_to_offer(
  p_offer_id uuid,
  p_action text,
  expected_user_id_in uuid,
  p_counter_price numeric DEFAULT NULL,
  p_counter_note text DEFAULT NULL
) RETURNS public.offers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_offer public.offers;
  v_new public.offers;
  v_item_status public.item_status;
  v_negotiable boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;
  -- D-49: an account under an active posting restriction is refused here,
  -- before anything is read, locked or written.
  PERFORM moderation_private.assert_posting_allowed(v_uid);

  SELECT * INTO v_offer
  FROM public.offers
  WHERE id = p_offer_id AND to_user = v_uid;

  IF v_offer.id IS NOT NULL THEN
    PERFORM 1
    FROM public.profiles AS participant
    WHERE participant.id IN (v_offer.from_user, v_offer.to_user)
    ORDER BY participant.id
    FOR KEY SHARE;

    PERFORM 1
    FROM public.items AS item
    WHERE item.id = v_offer.item_id
    FOR SHARE;
  END IF;

  SELECT * INTO v_offer
  FROM public.offers
  WHERE id = p_offer_id
  FOR UPDATE;

  IF v_offer.id IS NULL
     OR v_uid <> v_offer.to_user
     OR NOT private.current_user_can_access_conversation(v_offer.conversation_id) THEN
    RAISE EXCEPTION 'offer_unavailable' USING ERRCODE = '42501';
  END IF;

  SELECT item.status, item.negotiable
    INTO v_item_status, v_negotiable
  FROM public.items AS item
  WHERE item.id = v_offer.item_id;

  IF v_item_status IS NULL
     OR v_item_status IN ('sold'::public.item_status, 'deleted'::public.item_status)
     OR v_negotiable IS NOT TRUE THEN
    RAISE EXCEPTION 'item_unavailable_for_offer' USING ERRCODE = '55000';
  END IF;

  IF v_offer.status <> 'pending' THEN
    IF (p_action = 'accept' AND v_offer.status = 'accepted')
       OR (p_action = 'decline' AND v_offer.status = 'declined') THEN
      RETURN v_offer;
    END IF;
    IF p_action = 'counter' AND v_offer.status = 'countered' THEN
      SELECT * INTO v_new
      FROM public.offers AS counter_offer
      WHERE counter_offer.parent_offer_id = v_offer.id
        AND counter_offer.from_user = v_uid
        AND counter_offer.price = pg_catalog.round(p_counter_price, 2)
        AND counter_offer.note IS NOT DISTINCT FROM NULLIF(pg_catalog.btrim(COALESCE(p_counter_note, '')), '')
      ORDER BY counter_offer.created_at DESC, counter_offer.id DESC
      LIMIT 1;
      IF v_new.id IS NOT NULL THEN
        RETURN v_new;
      END IF;
    END IF;
    RAISE EXCEPTION 'offer is no longer pending' USING ERRCODE = '55000';
  END IF;

  IF v_offer.expires_at <= pg_catalog.now() THEN
    UPDATE public.offers
    SET status = 'expired', updated_at = pg_catalog.now()
    WHERE id = p_offer_id
    RETURNING * INTO v_offer;

    -- Do not RAISE after the UPDATE: an exception would roll the state change
    -- back and leave this already-expired row permanently marked pending. The
    -- RPC already returns public.offers, so returning the expired row preserves
    -- the client contract and lets the caller refetch/render the terminal state.
    RETURN v_offer;
  END IF;

  IF p_action = 'accept' THEN
    UPDATE public.offers
    SET status = 'accepted', updated_at = pg_catalog.now()
    WHERE id = p_offer_id
    RETURNING * INTO v_offer;

    INSERT INTO public.notifications (
      user_id, type, title, body, item_id, conversation_id
    )
    VALUES (
      v_offer.from_user,
      'offer',
      '报价被接受 · Offer accepted',
      '$' || pg_catalog.trim_scale(v_offer.price)::text,
      v_offer.item_id,
      v_offer.conversation_id
    );

    UPDATE public.conversations
    SET last_message_at = pg_catalog.now()
    WHERE id = v_offer.conversation_id;
    RETURN v_offer;

  ELSIF p_action = 'decline' THEN
    UPDATE public.offers
    SET status = 'declined', updated_at = pg_catalog.now()
    WHERE id = p_offer_id
    RETURNING * INTO v_offer;

    INSERT INTO public.notifications (
      user_id, type, title, body, item_id, conversation_id
    )
    VALUES (
      v_offer.from_user,
      'offer',
      '报价被拒绝 · Offer declined',
      '$' || pg_catalog.trim_scale(v_offer.price)::text,
      v_offer.item_id,
      v_offer.conversation_id
    );
    RETURN v_offer;

  ELSIF p_action = 'counter' THEN
    IF p_counter_price IS NULL OR p_counter_price <= 0 OR p_counter_price > 1000000 THEN
      RAISE EXCEPTION 'invalid counter price' USING ERRCODE = '22023';
    END IF;

    IF pg_catalog.btrim(COALESCE(p_counter_note, '')) <> '' THEN
      PERFORM private.assert_moderated_text(p_counter_note, 'offer_note');
    END IF;

    UPDATE public.offers
    SET status = 'countered', updated_at = pg_catalog.now()
    WHERE id = p_offer_id;

    INSERT INTO public.offers (
      conversation_id, item_id, from_user, to_user, price, note, parent_offer_id
    ) VALUES (
      v_offer.conversation_id,
      v_offer.item_id,
      v_uid,
      v_offer.from_user,
      pg_catalog.round(p_counter_price, 2),
      NULLIF(pg_catalog.btrim(COALESCE(p_counter_note, '')), ''),
      v_offer.id
    )
    RETURNING * INTO v_new;

    UPDATE public.conversations
    SET last_message_at = pg_catalog.now()
    WHERE id = v_offer.conversation_id;

    INSERT INTO public.notifications (
      user_id, type, title, body, item_id, conversation_id
    )
    VALUES (
      v_offer.from_user,
      'offer',
      '收到还价 · Counter-offer',
      '$' || pg_catalog.trim_scale(pg_catalog.round(p_counter_price, 2))::text,
      v_offer.item_id,
      v_offer.conversation_id
    );
    RETURN v_new;

  ELSE
    RAISE EXCEPTION 'unknown action' USING ERRCODE = '22023';
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION public.propose_meetup(
  p_conversation_id uuid,
  p_spot text,
  p_meet_at timestamptz,
  expected_user_id_in uuid,
  p_note text DEFAULT NULL
) RETURNS public.meetups
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_conv public.conversations;
  v_to uuid;
  v_spot text;
  v_meetup public.meetups;
  v_item_status public.item_status;
  v_notification_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;
  -- D-49: an account under an active posting restriction is refused here,
  -- before anything is read, locked or written.
  PERFORM moderation_private.assert_posting_allowed(v_uid);

  SELECT * INTO v_conv
  FROM public.conversations
  WHERE id = p_conversation_id;

  IF v_conv.id IS NULL
     OR NOT private.current_user_can_access_conversation(p_conversation_id) THEN
    RAISE EXCEPTION 'conversation_unavailable' USING ERRCODE = '42501';
  END IF;

  SELECT item.status INTO v_item_status
  FROM public.items AS item
  WHERE item.id = v_conv.item_id;

  IF v_item_status IS NULL
     OR v_item_status IN ('sold'::public.item_status, 'deleted'::public.item_status) THEN
    RAISE EXCEPTION 'item_unavailable_for_meetup' USING ERRCODE = '55000';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_conversation_id::text)::bigint
  );

  IF EXISTS (
    SELECT 1 FROM public.meetups
    WHERE conversation_id = p_conversation_id
      AND status = 'pending'
      AND expires_at > pg_catalog.now()
  ) THEN
    RAISE EXCEPTION 'a meetup proposal is already pending' USING ERRCODE = '55000';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.meetups
    WHERE conversation_id = p_conversation_id
      AND status = 'accepted'
      AND meet_at > pg_catalog.now()
  ) THEN
    RAISE EXCEPTION 'a meetup is already confirmed; reschedule it instead'
      USING ERRCODE = '55000';
  END IF;

  v_spot := pg_catalog.btrim(COALESCE(p_spot, ''));
  IF pg_catalog.char_length(v_spot) = 0 OR pg_catalog.char_length(v_spot) > 120 THEN
    RAISE EXCEPTION 'invalid spot' USING ERRCODE = '22023';
  END IF;
  IF p_meet_at IS NULL
     OR p_meet_at < pg_catalog.now() - interval '2 hours'
     OR p_meet_at > pg_catalog.now() + interval '90 days' THEN
    RAISE EXCEPTION 'invalid meet time' USING ERRCODE = '22023';
  END IF;

  PERFORM private.assert_moderated_text(v_spot, 'meetup_spot');
  IF pg_catalog.btrim(COALESCE(p_note, '')) <> '' THEN
    PERFORM private.assert_moderated_text(p_note, 'meetup_note');
  END IF;

  v_to := CASE
    WHEN v_uid = v_conv.buyer_id THEN v_conv.seller_id
    ELSE v_conv.buyer_id
  END;

  INSERT INTO public.meetups (
    conversation_id, item_id, from_user, to_user, spot, meet_at, note
  ) VALUES (
    p_conversation_id,
    v_conv.item_id,
    v_uid,
    v_to,
    v_spot,
    p_meet_at,
    NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), '')
  )
  RETURNING * INTO v_meetup;

  UPDATE public.conversations
  SET last_message_at = pg_catalog.now()
  WHERE id = p_conversation_id;

  v_notification_id := private.enqueue_meetup_event_notification(
    v_meetup.id,
    'pending',
    v_to,
    '见面提议 · Meetup proposed',
    v_spot,
    v_conv.item_id,
    p_conversation_id
  );
  IF v_notification_id IS NULL THEN
    RAISE EXCEPTION 'meetup_notification_not_created' USING ERRCODE = '23514';
  END IF;
  RETURN v_meetup;
END
$function$;

CREATE OR REPLACE FUNCTION public.respond_to_meetup(
  p_meetup_id uuid,
  p_action text,
  expected_user_id_in uuid,
  p_new_spot text DEFAULT NULL,
  p_new_meet_at timestamptz DEFAULT NULL,
  p_new_note text DEFAULT NULL
) RETURNS public.meetups
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_meetup public.meetups;
  v_new public.meetups;
  v_spot text;
  v_item_status public.item_status;
  v_notification_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;
  -- D-49: an account under an active posting restriction is refused here,
  -- before anything is read, locked or written.
  PERFORM moderation_private.assert_posting_allowed(v_uid);

  SELECT * INTO v_meetup
  FROM public.meetups
  WHERE id = p_meetup_id
  FOR UPDATE;

  IF v_meetup.id IS NULL
     OR v_uid <> v_meetup.to_user
     OR NOT private.current_user_can_access_conversation(v_meetup.conversation_id) THEN
    RAISE EXCEPTION 'meetup_unavailable' USING ERRCODE = '42501';
  END IF;

  SELECT item.status INTO v_item_status
  FROM public.items AS item
  WHERE item.id = v_meetup.item_id;

  IF v_item_status IS NULL
     OR v_item_status IN ('sold'::public.item_status, 'deleted'::public.item_status) THEN
    RAISE EXCEPTION 'item_unavailable_for_meetup' USING ERRCODE = '55000';
  END IF;

  IF v_meetup.status <> 'pending' THEN
    RAISE EXCEPTION 'meetup is no longer pending' USING ERRCODE = '55000';
  END IF;
  IF v_meetup.expires_at <= pg_catalog.now() THEN
    UPDATE public.meetups
    SET status = 'expired', updated_at = pg_catalog.now()
    WHERE id = p_meetup_id
    RETURNING * INTO v_meetup;
    RETURN v_meetup;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(v_meetup.conversation_id::text)::bigint
  );

  IF p_action = 'accept' THEN
    -- Confirming would only announce a meetup that cannot happen. The row is left as it is, still pending,
    -- so it can be declined or rescheduled.
    IF v_meetup.meet_at < pg_catalog.now() - interval '2 hours' THEN
      RAISE EXCEPTION 'meetup_time_passed' USING ERRCODE = '55000';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.meetups
      WHERE conversation_id = v_meetup.conversation_id
        AND status = 'accepted'
        AND meet_at > pg_catalog.now()
        AND id <> p_meetup_id
    ) THEN
      RAISE EXCEPTION 'another meetup is already confirmed' USING ERRCODE = '55000';
    END IF;

    UPDATE public.meetups
    SET status = 'accepted', updated_at = pg_catalog.now()
    WHERE id = p_meetup_id
    RETURNING * INTO v_meetup;

    v_notification_id := private.enqueue_meetup_event_notification(
      v_meetup.id,
      'accepted',
      v_meetup.from_user,
      '约定已确认 · Meetup confirmed',
      v_meetup.spot,
      v_meetup.item_id,
      v_meetup.conversation_id
    );
    IF v_notification_id IS NULL THEN
      RAISE EXCEPTION 'meetup_notification_not_created' USING ERRCODE = '23514';
    END IF;
    UPDATE public.conversations
    SET last_message_at = pg_catalog.now()
    WHERE id = v_meetup.conversation_id;
    RETURN v_meetup;

  ELSIF p_action = 'decline' THEN
    UPDATE public.meetups
    SET status = 'declined', updated_at = pg_catalog.now()
    WHERE id = p_meetup_id
    RETURNING * INTO v_meetup;

    v_notification_id := private.enqueue_meetup_event_notification(
      v_meetup.id,
      'declined',
      v_meetup.from_user,
      '约定被婉拒 · Meetup declined',
      v_meetup.spot,
      v_meetup.item_id,
      v_meetup.conversation_id
    );
    IF v_notification_id IS NULL THEN
      RAISE EXCEPTION 'meetup_notification_not_created' USING ERRCODE = '23514';
    END IF;
    RETURN v_meetup;

  ELSIF p_action = 'reschedule' THEN
    v_spot := pg_catalog.btrim(COALESCE(p_new_spot, ''));
    IF pg_catalog.char_length(v_spot) = 0 OR pg_catalog.char_length(v_spot) > 120 THEN
      RAISE EXCEPTION 'invalid spot' USING ERRCODE = '22023';
    END IF;
    IF p_new_meet_at IS NULL
       OR p_new_meet_at < pg_catalog.now() - interval '2 hours'
       OR p_new_meet_at > pg_catalog.now() + interval '90 days' THEN
      RAISE EXCEPTION 'invalid meet time' USING ERRCODE = '22023';
    END IF;

    PERFORM private.assert_moderated_text(v_spot, 'meetup_spot');
    IF pg_catalog.btrim(COALESCE(p_new_note, '')) <> '' THEN
      PERFORM private.assert_moderated_text(p_new_note, 'meetup_note');
    END IF;

    UPDATE public.meetups
    SET status = 'rescheduled', updated_at = pg_catalog.now()
    WHERE id = p_meetup_id;

    INSERT INTO public.meetups (
      conversation_id, item_id, from_user, to_user, spot, meet_at, note, parent_meetup_id
    ) VALUES (
      v_meetup.conversation_id,
      v_meetup.item_id,
      v_uid,
      v_meetup.from_user,
      v_spot,
      p_new_meet_at,
      NULLIF(pg_catalog.btrim(COALESCE(p_new_note, '')), ''),
      v_meetup.id
    )
    RETURNING * INTO v_new;

    UPDATE public.conversations
    SET last_message_at = pg_catalog.now()
    WHERE id = v_meetup.conversation_id;

    v_notification_id := private.enqueue_meetup_event_notification(
      v_new.id,
      'pending',
      v_meetup.from_user,
      '新的见面提议 · Meetup updated',
      v_spot,
      v_meetup.item_id,
      v_meetup.conversation_id
    );
    IF v_notification_id IS NULL THEN
      RAISE EXCEPTION 'meetup_notification_not_created' USING ERRCODE = '23514';
    END IF;
    RETURN v_new;

  ELSE
    RAISE EXCEPTION 'unknown action' USING ERRCODE = '22023';
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION public.reschedule_accepted_meetup(
  p_meetup_id uuid,
  p_new_spot text,
  p_new_meet_at timestamptz,
  expected_user_id_in uuid,
  p_new_note text DEFAULT NULL
) RETURNS public.meetups
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_meetup public.meetups;
  v_new public.meetups;
  v_spot text;
  v_other uuid;
  v_item_status public.item_status;
  v_notification_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;
  -- D-49: an account under an active posting restriction is refused here,
  -- before anything is read, locked or written.
  PERFORM moderation_private.assert_posting_allowed(v_uid);

  SELECT * INTO v_meetup
  FROM public.meetups
  WHERE id = p_meetup_id
  FOR UPDATE;

  IF v_meetup.id IS NULL
     OR v_uid NOT IN (v_meetup.from_user, v_meetup.to_user)
     OR NOT private.current_user_can_access_conversation(v_meetup.conversation_id) THEN
    RAISE EXCEPTION 'meetup_unavailable' USING ERRCODE = '42501';
  END IF;

  SELECT item.status INTO v_item_status
  FROM public.items AS item
  WHERE item.id = v_meetup.item_id;

  IF v_item_status IS NULL
     OR v_item_status IN ('sold'::public.item_status, 'deleted'::public.item_status) THEN
    RAISE EXCEPTION 'item_unavailable_for_meetup' USING ERRCODE = '55000';
  END IF;

  IF v_meetup.status <> 'accepted' THEN
    RAISE EXCEPTION 'only an accepted meetup can be rescheduled' USING ERRCODE = '55000';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(v_meetup.conversation_id::text)::bigint
  );

  IF EXISTS (
    SELECT 1 FROM public.meetups
    WHERE conversation_id = v_meetup.conversation_id
      AND status = 'pending'
      AND expires_at > pg_catalog.now()
  ) THEN
    RAISE EXCEPTION 'a meetup proposal is already pending' USING ERRCODE = '55000';
  END IF;

  v_spot := pg_catalog.btrim(COALESCE(p_new_spot, ''));
  IF pg_catalog.char_length(v_spot) = 0 OR pg_catalog.char_length(v_spot) > 120 THEN
    RAISE EXCEPTION 'invalid spot' USING ERRCODE = '22023';
  END IF;
  IF p_new_meet_at IS NULL
     OR p_new_meet_at < pg_catalog.now() - interval '2 hours'
     OR p_new_meet_at > pg_catalog.now() + interval '90 days' THEN
    RAISE EXCEPTION 'invalid meet time' USING ERRCODE = '22023';
  END IF;

  PERFORM private.assert_moderated_text(v_spot, 'meetup_spot');
  IF pg_catalog.btrim(COALESCE(p_new_note, '')) <> '' THEN
    PERFORM private.assert_moderated_text(p_new_note, 'meetup_note');
  END IF;

  v_other := CASE
    WHEN v_uid = v_meetup.from_user THEN v_meetup.to_user
    ELSE v_meetup.from_user
  END;

  UPDATE public.meetups
  SET status = 'rescheduled', updated_at = pg_catalog.now()
  WHERE id = p_meetup_id;

  INSERT INTO public.meetups (
    conversation_id, item_id, from_user, to_user, spot, meet_at, note, parent_meetup_id
  ) VALUES (
    v_meetup.conversation_id,
    v_meetup.item_id,
    v_uid,
    v_other,
    v_spot,
    p_new_meet_at,
    NULLIF(pg_catalog.btrim(COALESCE(p_new_note, '')), ''),
    v_meetup.id
  )
  RETURNING * INTO v_new;

  UPDATE public.conversations
  SET last_message_at = pg_catalog.now()
  WHERE id = v_meetup.conversation_id;

  v_notification_id := private.enqueue_meetup_event_notification(
    v_new.id,
    'pending',
    v_other,
    '改约请求 · Meetup change requested',
    v_spot,
    v_meetup.item_id,
    v_meetup.conversation_id
  );
  IF v_notification_id IS NULL THEN
    RAISE EXCEPTION 'meetup_notification_not_created' USING ERRCODE = '23514';
  END IF;
  RETURN v_new;
END
$function$;

-- 3. Each listing translation updates only the fields translated by that job.
CREATE OR REPLACE FUNCTION public.finish_listing_translation(
 id_in uuid,revision_in bigint,lease_in uuid,source_title_in text,source_description_in text,
 title_in text DEFAULT NULL,description_in text DEFAULT NULL,failure_in text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE j translation_private.listing_jobs; i public.items; new_title jsonb; new_description jsonb;
BEGIN
 -- Same item -> job lock order as the write trigger; edits cannot be overwritten
 -- by a translation of an earlier revision, even when a provider returns late.
 SELECT * INTO i FROM public.items WHERE id=id_in FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO j FROM translation_private.listing_jobs WHERE item_id=id_in FOR UPDATE;
 IF NOT FOUND OR j.revision<>revision_in OR j.lease IS DISTINCT FROM lease_in OR j.lease_until<now() THEN RETURN false; END IF;
 IF i.status<>'active' OR NOT moderation_private.profile_content_visible(i.user_id)
 OR i.title IS DISTINCT FROM source_title_in OR coalesce(i.description,'') IS DISTINCT FROM source_description_in THEN
   DELETE FROM translation_private.listing_jobs WHERE item_id=id_in; RETURN false;
 END IF;
 IF failure_in IS NOT NULL THEN
   IF failure_in NOT IN ('provider_unavailable','invalid_translation') THEN RAISE EXCEPTION 'invalid_translation_failure'; END IF;
   UPDATE translation_private.listing_jobs SET lease=NULL,lease_until=NULL,last_failure=failure_in,
    available_at=now()+make_interval(secs=>least(21600,60*power(3,j.attempts)::integer)) WHERE item_id=id_in;
   RETURN true;
 END IF;
 IF translation_private.needs_english(i.title,i.title_i18n) AND (
   coalesce(btrim(title_in),'')='' OR length(title_in)>200 OR octet_length(title_in)>800 OR title_in ~ '[㐀-鿿ぁ-ヿ가-힣]'
 ) THEN RAISE EXCEPTION 'invalid_english_title'; END IF;
 IF translation_private.needs_english(i.description,i.description_i18n) AND (
   coalesce(btrim(description_in),'')='' OR length(description_in)>3000 OR octet_length(description_in)>12000 OR description_in ~ '[㐀-鿿ぁ-ヿ가-힣]'
 ) THEN RAISE EXCEPTION 'invalid_english_description'; END IF;
 new_title:=i.title_i18n;
 new_description:=i.description_i18n;
 IF translation_private.needs_english(i.title,i.title_i18n) THEN new_title:=jsonb_set(coalesce(new_title,'{}'::jsonb),'{en}',to_jsonb(btrim(title_in))); END IF;
 IF translation_private.needs_english(i.description,i.description_i18n) THEN new_description:=jsonb_set(coalesce(new_description,'{}'::jsonb),'{en}',to_jsonb(btrim(description_in))); END IF;
 BEGIN
 UPDATE public.items SET title_i18n=new_title,description_i18n=new_description WHERE id=id_in;
 EXCEPTION WHEN SQLSTATE '22023' THEN
  IF SQLERRM LIKE 'public_write_boundary:%'
     OR SQLERRM LIKE 'moderation_block:%' THEN
   UPDATE translation_private.listing_jobs SET lease=NULL,lease_until=NULL,last_failure='invalid_translation',
    available_at=now()+make_interval(secs=>least(21600,60*power(3,j.attempts)::integer)) WHERE item_id=id_in;
   RETURN true;
  END IF;
  RAISE;
 END;
 -- Successful update's AFTER trigger also removes the now-complete job.
 DELETE FROM translation_private.listing_jobs WHERE item_id=id_in;
 RETURN true;
END $$;

-- 4. Explicitly refused notification email deliveries return to the digest pool.
CREATE FUNCTION public.requeue_notification_email_delivery(
  claim_token_in uuid,
  delivery_key_in text
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  changed_count integer := 0;
BEGIN
  IF claim_token_in IS NULL
     OR delivery_key_in IS NULL
     OR pg_catalog.char_length(delivery_key_in) > 96 THEN
    RETURN 0;
  END IF;

  UPDATE public.notifications AS notification
  SET
    email_delivery_kind = NULL,
    email_delivery_key = NULL,
    email_claim_token = NULL,
    email_claimed_at = NULL,
    email_claim_expires_at = NULL,
    email_provider_attempted_at = NULL
  WHERE notification.email_claim_token = claim_token_in
    AND notification.email_delivery_key = delivery_key_in
    AND notification.emailed_at IS NULL;
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  RETURN changed_count;
END
$function$;

ALTER FUNCTION public.requeue_notification_email_delivery(uuid, text)
  OWNER TO postgres;
REVOKE ALL ON FUNCTION public.requeue_notification_email_delivery(uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.requeue_notification_email_delivery(uuid, text)
  TO service_role;

-- 5. Item reports keep the translations present when the report was made.
CREATE OR REPLACE FUNCTION public.capture_report_target_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  caller_id uuid := auth.uid();
  reported_target record;
BEGIN
  -- Invoker rights deliberately keep RLS and column grants in force. Explicit
  -- predicates below mirror the product's current reportable states and make
  -- the contract reviewable even if an RLS policy is later broadened.
  IF caller_id IS NOT NULL AND caller_id <> NEW.reporter_id THEN
    RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
  END IF;

  IF NEW.target_type = 'message' THEN
    SELECT
      message.id,
      message.conversation_id,
      message.sender_id,
      message.content,
      message.message_type,
      message.created_at,
      conversation.buyer_id,
      conversation.seller_id,
      target_profile.nickname AS target_user_nickname
    INTO reported_target
    FROM public.messages AS message
    INNER JOIN public.conversations AS conversation
      ON conversation.id = message.conversation_id
    INNER JOIN public.profiles AS target_profile
      ON target_profile.id = message.sender_id
    WHERE message.id = NEW.target_id
      AND NEW.reporter_id IN (
        conversation.buyer_id,
        conversation.seller_id
      )
      AND NEW.reporter_id <> message.sender_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    -- Coordinate with the symmetric block migration. Rechecking blocks after
    -- the shared pair lock closes the report-vs-block race without revealing
    -- who blocked whom.
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(
        LEAST(
          reported_target.buyer_id::text,
          reported_target.seller_id::text
        ) || ':' || GREATEST(
          reported_target.buyer_id::text,
          reported_target.seller_id::text
        ),
        0
      )
    );

    IF (
      caller_id IS NOT NULL
      AND NOT private.current_user_can_access_pair(
        reported_target.buyer_id,
        reported_target.seller_id
      )
    ) OR (
      caller_id IS NULL
      AND EXISTS (
        SELECT 1
        FROM public.blocks AS block_relation
        WHERE (
          block_relation.blocker_id = reported_target.buyer_id
          AND block_relation.blocked_id = reported_target.seller_id
        ) OR (
          block_relation.blocker_id = reported_target.seller_id
          AND block_relation.blocked_id = reported_target.buyer_id
        )
      )
    ) THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'message',
      'target_id', reported_target.id,
      'target_user_id', reported_target.sender_id,
      'target_user_nickname', reported_target.target_user_nickname,
      'message_id', reported_target.id,
      'conversation_id', reported_target.conversation_id,
      'sender_id', reported_target.sender_id,
      'content', reported_target.content,
      'message_type', reported_target.message_type,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
  ELSIF NEW.target_type = 'item' THEN
    SELECT
      item.id,
      item.user_id,
      item.title,
      item.description,
      item.title_i18n,
      item.description_i18n,
      item.images,
      item.created_at,
      target_profile.nickname AS target_user_nickname
    INTO reported_target
    FROM public.items AS item
    INNER JOIN public.profiles AS target_profile
      ON target_profile.id = item.user_id
    WHERE item.id = NEW.target_id
      AND item.status <> 'deleted'::public.item_status
      AND item.user_id <> NEW.reporter_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'item',
      'target_id', reported_target.id,
      'target_user_id', reported_target.user_id,
      'target_user_nickname', reported_target.target_user_nickname,
      'title', reported_target.title,
      'description', reported_target.description,
      'images', reported_target.images,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
    IF reported_target.title_i18n IS NOT NULL AND reported_target.title_i18n <> '{}'::jsonb THEN
      NEW.target_snapshot := NEW.target_snapshot || pg_catalog.jsonb_build_object(
        'title_i18n', reported_target.title_i18n
      );
    END IF;
    IF reported_target.description_i18n IS NOT NULL AND reported_target.description_i18n <> '{}'::jsonb THEN
      NEW.target_snapshot := NEW.target_snapshot || pg_catalog.jsonb_build_object(
        'description_i18n', reported_target.description_i18n
      );
    END IF;
  ELSIF NEW.target_type = 'post' THEN
    SELECT
      post.id,
      post.user_id,
      post.title,
      post.category,
      post.content,
      post.images,
      post.created_at,
      target_profile.nickname AS target_user_nickname
    INTO reported_target
    FROM public.posts AS post
    INNER JOIN public.profiles AS target_profile
      ON target_profile.id = post.user_id
    WHERE post.id = NEW.target_id
      AND post.status = 'active'
      AND post.user_id <> NEW.reporter_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'post',
      'target_id', reported_target.id,
      'target_user_id', reported_target.user_id,
      'target_user_nickname', reported_target.target_user_nickname,
      'title', reported_target.title,
      'category', reported_target.category,
      'content', reported_target.content,
      'images', reported_target.images,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
  ELSIF NEW.target_type = 'comment' THEN
    SELECT
      comment.id,
      comment.post_id,
      comment.user_id,
      comment.content,
      comment.created_at,
      target_profile.nickname AS target_user_nickname
    INTO reported_target
    FROM public.post_comments AS comment
    INNER JOIN public.posts AS parent_post
      ON parent_post.id = comment.post_id
    INNER JOIN public.profiles AS target_profile
      ON target_profile.id = comment.user_id
    WHERE comment.id = NEW.target_id
      AND comment.status = 'active'
      AND parent_post.status = 'active'
      AND comment.user_id <> NEW.reporter_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'comment',
      'target_id', reported_target.id,
      'target_user_id', reported_target.user_id,
      'target_user_nickname', reported_target.target_user_nickname,
      'post_id', reported_target.post_id,
      'content', reported_target.content,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
  ELSIF NEW.target_type = 'user' THEN
    SELECT
      target_profile.id,
      target_profile.nickname,
      target_profile.avatar_url,
      target_profile.bio,
      target_profile.status_text,
      target_profile.status_emoji,
      target_profile.created_at
    INTO reported_target
    FROM public.profiles AS target_profile
    WHERE target_profile.id = NEW.target_id
      AND target_profile.id <> NEW.reporter_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'user',
      'target_id', reported_target.id,
      'target_user_id', reported_target.id,
      'target_user_nickname', reported_target.nickname,
      'avatar_url', reported_target.avatar_url,
      'bio', reported_target.bio,
      'status_text', reported_target.status_text,
      'status_emoji', reported_target.status_emoji,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
  ELSE
    RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END
$function$;

-- 6. Staff nicknames share one reservation list across profile and signup writes.
CREATE FUNCTION private.is_reserved_nickname(raw text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog
AS $function$
DECLARE
  contains_names constant text[] := ARRAY[
    E'\u7ad9\u52a1', E'\u7ad9\u52d9', E'\u5b98\u65b9', E'\u7ba1\u7406\u5458',
    E'\u7ba1\u7406\u54e1', E'\u5ba2\u670d', 'caaci', 'cornfieldteam',
    'cornfieldofficial', 'illinimarket'
  ];
  whole_names constant text[] := ARRAY[
    E'\u7389\u7c73\u5730', 'cornfield', 'admin', 'administrator',
    'moderator', 'official', 'support', 'staff'
  ];
  names text[] := ARRAY[raw] || contains_names || whole_names;
  key text;
  candidate text;
BEGIN
  -- Unicode 17.0 character classes match the client nickname rules.
  FOR position IN 1..cardinality(names) LOOP
    key := regexp_replace(
      normalize(public.content_moderation_normalize(names[position]), NFD),
      E'[\u0300-\u036f\u0483-\u0489\u0591-\u05bd\u05bf\u05c1-\u05c2\u05c4-\u05c5\u05c7\u0610-\u061a' ||
      E'\u064b-\u065f\u0670\u06d6-\u06dc\u06df-\u06e4\u06e7-\u06e8\u06ea-\u06ed\u0711\u0730-\u074a' ||
      E'\u07a6-\u07b0\u07eb-\u07f3\u07fd\u0816-\u0819\u081b-\u0823\u0825-\u0827\u0829-\u082d\u0859-\u085b' ||
      E'\u0897-\u089f\u08ca-\u08e1\u08e3-\u0903\u093a-\u093c\u093e-\u094f\u0951-\u0957\u0962-\u0963' ||
      E'\u0981-\u0983\u09bc\u09be-\u09c4\u09c7-\u09c8\u09cb-\u09cd\u09d7\u09e2-\u09e3\u09fe\u0a01-\u0a03' ||
      E'\u0a3c\u0a3e-\u0a42\u0a47-\u0a48\u0a4b-\u0a4d\u0a51\u0a70-\u0a71\u0a75\u0a81-\u0a83\u0abc' ||
      E'\u0abe-\u0ac5\u0ac7-\u0ac9\u0acb-\u0acd\u0ae2-\u0ae3\u0afa-\u0aff\u0b01-\u0b03\u0b3c\u0b3e-\u0b44' ||
      E'\u0b47-\u0b48\u0b4b-\u0b4d\u0b55-\u0b57\u0b62-\u0b63\u0b82\u0bbe-\u0bc2\u0bc6-\u0bc8\u0bca-\u0bcd' ||
      E'\u0bd7\u0c00-\u0c04\u0c3c\u0c3e-\u0c44\u0c46-\u0c48\u0c4a-\u0c4d\u0c55-\u0c56\u0c62-\u0c63' ||
      E'\u0c81-\u0c83\u0cbc\u0cbe-\u0cc4\u0cc6-\u0cc8\u0cca-\u0ccd\u0cd5-\u0cd6\u0ce2-\u0ce3\u0cf3' ||
      E'\u0d00-\u0d03\u0d3b-\u0d3c\u0d3e-\u0d44\u0d46-\u0d48\u0d4a-\u0d4d\u0d57\u0d62-\u0d63\u0d81-\u0d83' ||
      E'\u0dca\u0dcf-\u0dd4\u0dd6\u0dd8-\u0ddf\u0df2-\u0df3\u0e31\u0e34-\u0e3a\u0e47-\u0e4e\u0eb1' ||
      E'\u0eb4-\u0ebc\u0ec8-\u0ece\u0f18-\u0f19\u0f35\u0f37\u0f39\u0f3e-\u0f3f\u0f71-\u0f84\u0f86-\u0f87' ||
      E'\u0f8d-\u0f97\u0f99-\u0fbc\u0fc6\u102b-\u103e\u1056-\u1059\u105e-\u1060\u1062-\u1064\u1067-\u106d' ||
      E'\u1071-\u1074\u1082-\u108d\u108f\u109a-\u109d\u135d-\u135f\u1712-\u1715\u1732-\u1734\u1752-\u1753' ||
      E'\u1772-\u1773\u17b4-\u17d3\u17dd\u180b-\u180d\u180f\u1885-\u1886\u18a9\u1920-\u192b\u1930-\u193b' ||
      E'\u1a17-\u1a1b\u1a55-\u1a5e\u1a60-\u1a7c\u1a7f\u1ab0-\u1add\u1ae0-\u1aeb\u1b00-\u1b04\u1b34-\u1b44' ||
      E'\u1b6b-\u1b73\u1b80-\u1b82\u1ba1-\u1bad\u1be6-\u1bf3\u1c24-\u1c37\u1cd0-\u1cd2\u1cd4-\u1ce8\u1ced' ||
      E'\u1cf4\u1cf7-\u1cf9\u1dc0-\u1dff\u20d0-\u20f0\u2cef-\u2cf1\u2d7f\u2de0-\u2dff\u302a-\u302f' ||
      E'\u3099-\u309a\ua66f-\ua672\ua674-\ua67d\ua69e-\ua69f\ua6f0-\ua6f1\ua802\ua806\ua80b\ua823-\ua827' ||
      E'\ua82c\ua880-\ua881\ua8b4-\ua8c5\ua8e0-\ua8f1\ua8ff\ua926-\ua92d\ua947-\ua953\ua980-\ua983' ||
      E'\ua9b3-\ua9c0\ua9e5\uaa29-\uaa36\uaa43\uaa4c-\uaa4d\uaa7b-\uaa7d\uaab0\uaab2-\uaab4\uaab7-\uaab8' ||
      E'\uaabe-\uaabf\uaac1\uaaeb-\uaaef\uaaf5-\uaaf6\uabe3-\uabea\uabec-\uabed\ufb1e\ufe00-\ufe0f' ||
      E'\ufe20-\ufe2f\U000101fd\U000102e0\U00010376-\U0001037a\U00010a01-\U00010a03\U00010a05-\U00010a06' ||
      E'\U00010a0c-\U00010a0f\U00010a38-\U00010a3a\U00010a3f\U00010ae5-\U00010ae6\U00010d24-\U00010d27' ||
      E'\U00010d69-\U00010d6d\U00010eab-\U00010eac\U00010efa-\U00010eff\U00010f46-\U00010f50' ||
      E'\U00010f82-\U00010f85\U00011000-\U00011002\U00011038-\U00011046\U00011070\U00011073-\U00011074' ||
      E'\U0001107f-\U00011082\U000110b0-\U000110ba\U000110c2\U00011100-\U00011102\U00011127-\U00011134' ||
      E'\U00011145-\U00011146\U00011173\U00011180-\U00011182\U000111b3-\U000111c0\U000111c9-\U000111cc' ||
      E'\U000111ce-\U000111cf\U0001122c-\U00011237\U0001123e\U00011241\U000112df-\U000112ea' ||
      E'\U00011300-\U00011303\U0001133b-\U0001133c\U0001133e-\U00011344\U00011347-\U00011348' ||
      E'\U0001134b-\U0001134d\U00011357\U00011362-\U00011363\U00011366-\U0001136c\U00011370-\U00011374' ||
      E'\U000113b8-\U000113c0\U000113c2\U000113c5\U000113c7-\U000113ca\U000113cc-\U000113d0\U000113d2' ||
      E'\U000113e1-\U000113e2\U00011435-\U00011446\U0001145e\U000114b0-\U000114c3\U000115af-\U000115b5' ||
      E'\U000115b8-\U000115c0\U000115dc-\U000115dd\U00011630-\U00011640\U000116ab-\U000116b7' ||
      E'\U0001171d-\U0001172b\U0001182c-\U0001183a\U00011930-\U00011935\U00011937-\U00011938' ||
      E'\U0001193b-\U0001193e\U00011940\U00011942-\U00011943\U000119d1-\U000119d7\U000119da-\U000119e0' ||
      E'\U000119e4\U00011a01-\U00011a0a\U00011a33-\U00011a39\U00011a3b-\U00011a3e\U00011a47' ||
      E'\U00011a51-\U00011a5b\U00011a8a-\U00011a99\U00011b60-\U00011b67\U00011c2f-\U00011c36' ||
      E'\U00011c38-\U00011c3f\U00011c92-\U00011ca7\U00011ca9-\U00011cb6\U00011d31-\U00011d36\U00011d3a' ||
      E'\U00011d3c-\U00011d3d\U00011d3f-\U00011d45\U00011d47\U00011d8a-\U00011d8e\U00011d90-\U00011d91' ||
      E'\U00011d93-\U00011d97\U00011ef3-\U00011ef6\U00011f00-\U00011f01\U00011f03\U00011f34-\U00011f3a' ||
      E'\U00011f3e-\U00011f42\U00011f5a\U00013440\U00013447-\U00013455\U0001611e-\U0001612f' ||
      E'\U00016af0-\U00016af4\U00016b30-\U00016b36\U00016f4f\U00016f51-\U00016f87\U00016f8f-\U00016f92' ||
      E'\U00016fe4\U00016ff0-\U00016ff1\U0001bc9d-\U0001bc9e\U0001cf00-\U0001cf2d\U0001cf30-\U0001cf46' ||
      E'\U0001d165-\U0001d169\U0001d16d-\U0001d172\U0001d17b-\U0001d182\U0001d185-\U0001d18b' ||
      E'\U0001d1aa-\U0001d1ad\U0001d242-\U0001d244\U0001da00-\U0001da36\U0001da3b-\U0001da6c\U0001da75' ||
      E'\U0001da84\U0001da9b-\U0001da9f\U0001daa1-\U0001daaf\U0001e000-\U0001e006\U0001e008-\U0001e018' ||
      E'\U0001e01b-\U0001e021\U0001e023-\U0001e024\U0001e026-\U0001e02a\U0001e08f\U0001e130-\U0001e136' ||
      E'\U0001e2ae\U0001e2ec-\U0001e2ef\U0001e4ec-\U0001e4ef\U0001e5ee-\U0001e5ef\U0001e6e3\U0001e6e6' ||
      E'\U0001e6ee-\U0001e6ef\U0001e6f5\U0001e8d0-\U0001e8d6\U0001e944-\U0001e94a\U000e0100-\U000e01ef]', '', 'g'
    );
    key := regexp_replace(key COLLATE pg_catalog."pg_c_utf8",
      E'[^\u0030-\u0039\u0041-\u005a\u0061-\u007a\u00aa\u00b5\u00ba\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u02c1' ||
      E'\u02c6-\u02d1\u02e0-\u02e4\u02ec\u02ee\u0370-\u0374\u0376-\u0377\u037a-\u037d\u037f\u0386' ||
      E'\u0388-\u038a\u038c\u038e-\u03a1\u03a3-\u03f5\u03f7-\u0481\u048a-\u052f\u0531-\u0556\u0559' ||
      E'\u0560-\u0588\u05d0-\u05ea\u05ef-\u05f2\u0620-\u064a\u0660-\u0669\u066e-\u066f\u0671-\u06d3\u06d5' ||
      E'\u06e5-\u06e6\u06ee-\u06fc\u06ff\u0710\u0712-\u072f\u074d-\u07a5\u07b1\u07c0-\u07ea\u07f4-\u07f5' ||
      E'\u07fa\u0800-\u0815\u081a\u0824\u0828\u0840-\u0858\u0860-\u086a\u0870-\u0887\u0889-\u088f' ||
      E'\u08a0-\u08c9\u0904-\u0939\u093d\u0950\u0958-\u0961\u0966-\u096f\u0971-\u0980\u0985-\u098c' ||
      E'\u098f-\u0990\u0993-\u09a8\u09aa-\u09b0\u09b2\u09b6-\u09b9\u09bd\u09ce\u09dc-\u09dd\u09df-\u09e1' ||
      E'\u09e6-\u09f1\u09fc\u0a05-\u0a0a\u0a0f-\u0a10\u0a13-\u0a28\u0a2a-\u0a30\u0a32-\u0a33\u0a35-\u0a36' ||
      E'\u0a38-\u0a39\u0a59-\u0a5c\u0a5e\u0a66-\u0a6f\u0a72-\u0a74\u0a85-\u0a8d\u0a8f-\u0a91\u0a93-\u0aa8' ||
      E'\u0aaa-\u0ab0\u0ab2-\u0ab3\u0ab5-\u0ab9\u0abd\u0ad0\u0ae0-\u0ae1\u0ae6-\u0aef\u0af9\u0b05-\u0b0c' ||
      E'\u0b0f-\u0b10\u0b13-\u0b28\u0b2a-\u0b30\u0b32-\u0b33\u0b35-\u0b39\u0b3d\u0b5c-\u0b5d\u0b5f-\u0b61' ||
      E'\u0b66-\u0b6f\u0b71\u0b83\u0b85-\u0b8a\u0b8e-\u0b90\u0b92-\u0b95\u0b99-\u0b9a\u0b9c\u0b9e-\u0b9f' ||
      E'\u0ba3-\u0ba4\u0ba8-\u0baa\u0bae-\u0bb9\u0bd0\u0be6-\u0bef\u0c05-\u0c0c\u0c0e-\u0c10\u0c12-\u0c28' ||
      E'\u0c2a-\u0c39\u0c3d\u0c58-\u0c5a\u0c5c-\u0c5d\u0c60-\u0c61\u0c66-\u0c6f\u0c80\u0c85-\u0c8c' ||
      E'\u0c8e-\u0c90\u0c92-\u0ca8\u0caa-\u0cb3\u0cb5-\u0cb9\u0cbd\u0cdc-\u0cde\u0ce0-\u0ce1\u0ce6-\u0cef' ||
      E'\u0cf1-\u0cf2\u0d04-\u0d0c\u0d0e-\u0d10\u0d12-\u0d3a\u0d3d\u0d4e\u0d54-\u0d56\u0d5f-\u0d61' ||
      E'\u0d66-\u0d6f\u0d7a-\u0d7f\u0d85-\u0d96\u0d9a-\u0db1\u0db3-\u0dbb\u0dbd\u0dc0-\u0dc6\u0de6-\u0def' ||
      E'\u0e01-\u0e30\u0e32-\u0e33\u0e40-\u0e46\u0e50-\u0e59\u0e81-\u0e82\u0e84\u0e86-\u0e8a\u0e8c-\u0ea3' ||
      E'\u0ea5\u0ea7-\u0eb0\u0eb2-\u0eb3\u0ebd\u0ec0-\u0ec4\u0ec6\u0ed0-\u0ed9\u0edc-\u0edf\u0f00' ||
      E'\u0f20-\u0f29\u0f40-\u0f47\u0f49-\u0f6c\u0f88-\u0f8c\u1000-\u102a\u103f-\u1049\u1050-\u1055' ||
      E'\u105a-\u105d\u1061\u1065-\u1066\u106e-\u1070\u1075-\u1081\u108e\u1090-\u1099\u10a0-\u10c5\u10c7' ||
      E'\u10cd\u10d0-\u10fa\u10fc-\u1248\u124a-\u124d\u1250-\u1256\u1258\u125a-\u125d\u1260-\u1288' ||
      E'\u128a-\u128d\u1290-\u12b0\u12b2-\u12b5\u12b8-\u12be\u12c0\u12c2-\u12c5\u12c8-\u12d6\u12d8-\u1310' ||
      E'\u1312-\u1315\u1318-\u135a\u1380-\u138f\u13a0-\u13f5\u13f8-\u13fd\u1401-\u166c\u166f-\u167f' ||
      E'\u1681-\u169a\u16a0-\u16ea\u16f1-\u16f8\u1700-\u1711\u171f-\u1731\u1740-\u1751\u1760-\u176c' ||
      E'\u176e-\u1770\u1780-\u17b3\u17d7\u17dc\u17e0-\u17e9\u1810-\u1819\u1820-\u1878\u1880-\u1884' ||
      E'\u1887-\u18a8\u18aa\u18b0-\u18f5\u1900-\u191e\u1946-\u196d\u1970-\u1974\u1980-\u19ab\u19b0-\u19c9' ||
      E'\u19d0-\u19d9\u1a00-\u1a16\u1a20-\u1a54\u1a80-\u1a89\u1a90-\u1a99\u1aa7\u1b05-\u1b33\u1b45-\u1b4c' ||
      E'\u1b50-\u1b59\u1b83-\u1ba0\u1bae-\u1be5\u1c00-\u1c23\u1c40-\u1c49\u1c4d-\u1c7d\u1c80-\u1c8a' ||
      E'\u1c90-\u1cba\u1cbd-\u1cbf\u1ce9-\u1cec\u1cee-\u1cf3\u1cf5-\u1cf6\u1cfa\u1d00-\u1dbf\u1e00-\u1f15' ||
      E'\u1f18-\u1f1d\u1f20-\u1f45\u1f48-\u1f4d\u1f50-\u1f57\u1f59\u1f5b\u1f5d\u1f5f-\u1f7d\u1f80-\u1fb4' ||
      E'\u1fb6-\u1fbc\u1fbe\u1fc2-\u1fc4\u1fc6-\u1fcc\u1fd0-\u1fd3\u1fd6-\u1fdb\u1fe0-\u1fec\u1ff2-\u1ff4' ||
      E'\u1ff6-\u1ffc\u2071\u207f\u2090-\u209c\u2102\u2107\u210a-\u2113\u2115\u2119-\u211d\u2124\u2126\u2128' ||
      E'\u212a-\u212d\u212f-\u2139\u213c-\u213f\u2145-\u2149\u214e\u2183-\u2184\u2c00-\u2ce4\u2ceb-\u2cee' ||
      E'\u2cf2-\u2cf3\u2d00-\u2d25\u2d27\u2d2d\u2d30-\u2d67\u2d6f\u2d80-\u2d96\u2da0-\u2da6\u2da8-\u2dae' ||
      E'\u2db0-\u2db6\u2db8-\u2dbe\u2dc0-\u2dc6\u2dc8-\u2dce\u2dd0-\u2dd6\u2dd8-\u2dde\u2e2f\u2e80-\u2e99' ||
      E'\u2e9b-\u2ef3\u2f00-\u2fd5\u3005-\u3007\u3021-\u3029\u3031-\u3035\u3038-\u303c\u3041-\u3096' ||
      E'\u309d-\u309f\u30a1-\u30fa\u30fc-\u30ff\u3105-\u312f\u3131-\u318e\u31a0-\u31bf\u31f0-\u31ff' ||
      E'\u3400-\u4dbf\u4e00-\ua48c\ua4d0-\ua4fd\ua500-\ua60c\ua610-\ua62b\ua640-\ua66e\ua67f-\ua69d' ||
      E'\ua6a0-\ua6e5\ua717-\ua71f\ua722-\ua788\ua78b-\ua7dc\ua7f1-\ua801\ua803-\ua805\ua807-\ua80a' ||
      E'\ua80c-\ua822\ua840-\ua873\ua882-\ua8b3\ua8d0-\ua8d9\ua8f2-\ua8f7\ua8fb\ua8fd-\ua8fe\ua900-\ua925' ||
      E'\ua930-\ua946\ua960-\ua97c\ua984-\ua9b2\ua9cf-\ua9d9\ua9e0-\ua9e4\ua9e6-\ua9fe\uaa00-\uaa28' ||
      E'\uaa40-\uaa42\uaa44-\uaa4b\uaa50-\uaa59\uaa60-\uaa76\uaa7a\uaa7e-\uaaaf\uaab1\uaab5-\uaab6' ||
      E'\uaab9-\uaabd\uaac0\uaac2\uaadb-\uaadd\uaae0-\uaaea\uaaf2-\uaaf4\uab01-\uab06\uab09-\uab0e' ||
      E'\uab11-\uab16\uab20-\uab26\uab28-\uab2e\uab30-\uab5a\uab5c-\uab69\uab70-\uabe2\uabf0-\uabf9' ||
      E'\uac00-\ud7a3\ud7b0-\ud7c6\ud7cb-\ud7fb\uf900-\ufa6d\ufa70-\ufad9\ufb00-\ufb06\ufb13-\ufb17\ufb1d' ||
      E'\ufb1f-\ufb28\ufb2a-\ufb36\ufb38-\ufb3c\ufb3e\ufb40-\ufb41\ufb43-\ufb44\ufb46-\ufbb1\ufbd3-\ufd3d' ||
      E'\ufd50-\ufd8f\ufd92-\ufdc7\ufdf0-\ufdfb\ufe70-\ufe74\ufe76-\ufefc\uff10-\uff19\uff21-\uff3a' ||
      E'\uff41-\uff5a\uff66-\uffbe\uffc2-\uffc7\uffca-\uffcf\uffd2-\uffd7\uffda-\uffdc\U00010000-\U0001000b' ||
      E'\U0001000d-\U00010026\U00010028-\U0001003a\U0001003c-\U0001003d\U0001003f-\U0001004d' ||
      E'\U00010050-\U0001005d\U00010080-\U000100fa\U00010280-\U0001029c\U000102a0-\U000102d0' ||
      E'\U00010300-\U0001031f\U0001032d-\U00010340\U00010342-\U00010349\U00010350-\U00010375' ||
      E'\U00010380-\U0001039d\U000103a0-\U000103c3\U000103c8-\U000103cf\U00010400-\U0001049d' ||
      E'\U000104a0-\U000104a9\U000104b0-\U000104d3\U000104d8-\U000104fb\U00010500-\U00010527' ||
      E'\U00010530-\U00010563\U00010570-\U0001057a\U0001057c-\U0001058a\U0001058c-\U00010592' ||
      E'\U00010594-\U00010595\U00010597-\U000105a1\U000105a3-\U000105b1\U000105b3-\U000105b9' ||
      E'\U000105bb-\U000105bc\U000105c0-\U000105f3\U00010600-\U00010736\U00010740-\U00010755' ||
      E'\U00010760-\U00010767\U00010780-\U00010785\U00010787-\U000107b0\U000107b2-\U000107ba' ||
      E'\U00010800-\U00010805\U00010808\U0001080a-\U00010835\U00010837-\U00010838\U0001083c' ||
      E'\U0001083f-\U00010855\U00010860-\U00010876\U00010880-\U0001089e\U000108e0-\U000108f2' ||
      E'\U000108f4-\U000108f5\U00010900-\U00010915\U00010920-\U00010939\U00010940-\U00010959' ||
      E'\U00010980-\U000109b7\U000109be-\U000109bf\U00010a00\U00010a10-\U00010a13\U00010a15-\U00010a17' ||
      E'\U00010a19-\U00010a35\U00010a60-\U00010a7c\U00010a80-\U00010a9c\U00010ac0-\U00010ac7' ||
      E'\U00010ac9-\U00010ae4\U00010b00-\U00010b35\U00010b40-\U00010b55\U00010b60-\U00010b72' ||
      E'\U00010b80-\U00010b91\U00010c00-\U00010c48\U00010c80-\U00010cb2\U00010cc0-\U00010cf2' ||
      E'\U00010d00-\U00010d23\U00010d30-\U00010d39\U00010d40-\U00010d65\U00010d6f-\U00010d85' ||
      E'\U00010e80-\U00010ea9\U00010eb0-\U00010eb1\U00010ec2-\U00010ec7\U00010f00-\U00010f1c\U00010f27' ||
      E'\U00010f30-\U00010f45\U00010f70-\U00010f81\U00010fb0-\U00010fc4\U00010fe0-\U00010ff6' ||
      E'\U00011003-\U00011037\U00011066-\U0001106f\U00011071-\U00011072\U00011075\U00011083-\U000110af' ||
      E'\U000110d0-\U000110e8\U000110f0-\U000110f9\U00011103-\U00011126\U00011136-\U0001113f\U00011144' ||
      E'\U00011147\U00011150-\U00011172\U00011176\U00011183-\U000111b2\U000111c1-\U000111c4' ||
      E'\U000111d0-\U000111da\U000111dc\U00011200-\U00011211\U00011213-\U0001122b\U0001123f-\U00011240' ||
      E'\U00011280-\U00011286\U00011288\U0001128a-\U0001128d\U0001128f-\U0001129d\U0001129f-\U000112a8' ||
      E'\U000112b0-\U000112de\U000112f0-\U000112f9\U00011305-\U0001130c\U0001130f-\U00011310' ||
      E'\U00011313-\U00011328\U0001132a-\U00011330\U00011332-\U00011333\U00011335-\U00011339\U0001133d' ||
      E'\U00011350\U0001135d-\U00011361\U00011380-\U00011389\U0001138b\U0001138e\U00011390-\U000113b5' ||
      E'\U000113b7\U000113d1\U000113d3\U00011400-\U00011434\U00011447-\U0001144a\U00011450-\U00011459' ||
      E'\U0001145f-\U00011461\U00011480-\U000114af\U000114c4-\U000114c5\U000114c7\U000114d0-\U000114d9' ||
      E'\U00011580-\U000115ae\U000115d8-\U000115db\U00011600-\U0001162f\U00011644\U00011650-\U00011659' ||
      E'\U00011680-\U000116aa\U000116b8\U000116c0-\U000116c9\U000116d0-\U000116e3\U00011700-\U0001171a' ||
      E'\U00011730-\U00011739\U00011740-\U00011746\U00011800-\U0001182b\U000118a0-\U000118e9' ||
      E'\U000118ff-\U00011906\U00011909\U0001190c-\U00011913\U00011915-\U00011916\U00011918-\U0001192f' ||
      E'\U0001193f\U00011941\U00011950-\U00011959\U000119a0-\U000119a7\U000119aa-\U000119d0\U000119e1' ||
      E'\U000119e3\U00011a00\U00011a0b-\U00011a32\U00011a3a\U00011a50\U00011a5c-\U00011a89\U00011a9d' ||
      E'\U00011ab0-\U00011af8\U00011bc0-\U00011be0\U00011bf0-\U00011bf9\U00011c00-\U00011c08' ||
      E'\U00011c0a-\U00011c2e\U00011c40\U00011c50-\U00011c59\U00011c72-\U00011c8f\U00011d00-\U00011d06' ||
      E'\U00011d08-\U00011d09\U00011d0b-\U00011d30\U00011d46\U00011d50-\U00011d59\U00011d60-\U00011d65' ||
      E'\U00011d67-\U00011d68\U00011d6a-\U00011d89\U00011d98\U00011da0-\U00011da9\U00011db0-\U00011ddb' ||
      E'\U00011de0-\U00011de9\U00011ee0-\U00011ef2\U00011f02\U00011f04-\U00011f10\U00011f12-\U00011f33' ||
      E'\U00011f50-\U00011f59\U00011fb0\U00012000-\U00012399\U00012480-\U00012543\U00012f90-\U00012ff0' ||
      E'\U00013000-\U0001342f\U00013441-\U00013446\U00013460-\U000143fa\U00014400-\U00014646' ||
      E'\U00016100-\U0001611d\U00016130-\U00016139\U00016800-\U00016a38\U00016a40-\U00016a5e' ||
      E'\U00016a60-\U00016a69\U00016a70-\U00016abe\U00016ac0-\U00016ac9\U00016ad0-\U00016aed' ||
      E'\U00016b00-\U00016b2f\U00016b40-\U00016b43\U00016b50-\U00016b59\U00016b63-\U00016b77' ||
      E'\U00016b7d-\U00016b8f\U00016d40-\U00016d6c\U00016d70-\U00016d79\U00016e40-\U00016e7f' ||
      E'\U00016ea0-\U00016eb8\U00016ebb-\U00016ed3\U00016f00-\U00016f4a\U00016f50\U00016f93-\U00016f9f' ||
      E'\U00016fe0-\U00016fe3\U00016ff0-\U00016ff6\U00017000-\U00018cd5\U00018cff-\U00018d1e' ||
      E'\U00018d80-\U00018df2\U0001aff0-\U0001aff3\U0001aff5-\U0001affb\U0001affd-\U0001affe' ||
      E'\U0001b000-\U0001b122\U0001b132\U0001b150-\U0001b152\U0001b155\U0001b164-\U0001b167' ||
      E'\U0001b170-\U0001b2fb\U0001bc00-\U0001bc6a\U0001bc70-\U0001bc7c\U0001bc80-\U0001bc88' ||
      E'\U0001bc90-\U0001bc99\U0001ccf0-\U0001ccf9\U0001d400-\U0001d454\U0001d456-\U0001d49c' ||
      E'\U0001d49e-\U0001d49f\U0001d4a2\U0001d4a5-\U0001d4a6\U0001d4a9-\U0001d4ac\U0001d4ae-\U0001d4b9' ||
      E'\U0001d4bb\U0001d4bd-\U0001d4c3\U0001d4c5-\U0001d505\U0001d507-\U0001d50a\U0001d50d-\U0001d514' ||
      E'\U0001d516-\U0001d51c\U0001d51e-\U0001d539\U0001d53b-\U0001d53e\U0001d540-\U0001d544\U0001d546' ||
      E'\U0001d54a-\U0001d550\U0001d552-\U0001d6a5\U0001d6a8-\U0001d6c0\U0001d6c2-\U0001d6da' ||
      E'\U0001d6dc-\U0001d6fa\U0001d6fc-\U0001d714\U0001d716-\U0001d734\U0001d736-\U0001d74e' ||
      E'\U0001d750-\U0001d76e\U0001d770-\U0001d788\U0001d78a-\U0001d7a8\U0001d7aa-\U0001d7c2' ||
      E'\U0001d7c4-\U0001d7cb\U0001d7ce-\U0001d7ff\U0001df00-\U0001df1e\U0001df25-\U0001df2a' ||
      E'\U0001e030-\U0001e06d\U0001e100-\U0001e12c\U0001e137-\U0001e13d\U0001e140-\U0001e149\U0001e14e' ||
      E'\U0001e290-\U0001e2ad\U0001e2c0-\U0001e2eb\U0001e2f0-\U0001e2f9\U0001e4d0-\U0001e4eb' ||
      E'\U0001e4f0-\U0001e4f9\U0001e5d0-\U0001e5ed\U0001e5f0-\U0001e5fa\U0001e6c0-\U0001e6de' ||
      E'\U0001e6e0-\U0001e6e2\U0001e6e4-\U0001e6e5\U0001e6e7-\U0001e6ed\U0001e6f0-\U0001e6f4' ||
      E'\U0001e6fe-\U0001e6ff\U0001e7e0-\U0001e7e6\U0001e7e8-\U0001e7eb\U0001e7ed-\U0001e7ee' ||
      E'\U0001e7f0-\U0001e7fe\U0001e800-\U0001e8c4\U0001e900-\U0001e943\U0001e94b\U0001e950-\U0001e959' ||
      E'\U0001ee00-\U0001ee03\U0001ee05-\U0001ee1f\U0001ee21-\U0001ee22\U0001ee24\U0001ee27' ||
      E'\U0001ee29-\U0001ee32\U0001ee34-\U0001ee37\U0001ee39\U0001ee3b\U0001ee42\U0001ee47\U0001ee49' ||
      E'\U0001ee4b\U0001ee4d-\U0001ee4f\U0001ee51-\U0001ee52\U0001ee54\U0001ee57\U0001ee59\U0001ee5b' ||
      E'\U0001ee5d\U0001ee5f\U0001ee61-\U0001ee62\U0001ee64\U0001ee67-\U0001ee6a\U0001ee6c-\U0001ee72' ||
      E'\U0001ee74-\U0001ee77\U0001ee79-\U0001ee7c\U0001ee7e\U0001ee80-\U0001ee89\U0001ee8b-\U0001ee9b' ||
      E'\U0001eea1-\U0001eea3\U0001eea5-\U0001eea9\U0001eeab-\U0001eebb\U0001fbf0-\U0001fbf9' ||
      E'\U00020000-\U0002a6df\U0002a700-\U0002b81d\U0002b820-\U0002cead\U0002ceb0-\U0002ebe0' ||
      E'\U0002ebf0-\U0002ee5d\U0002f800-\U0002fa1d\U00030000-\U0003134a\U00031350-\U00033479]', '', 'g');
    IF key ~ E'[a-z\u00c0-\u02af\u1d00-\u1dbf\u1e00-\u1eff\u2c60-\u2c7f\ua720-\ua7ff\uab30-\uab6f]'
       AND key ~ E'[\u0370-\u03ff\u0400-\u052f]' THEN
      key := translate(key,
        E'\u0430\u0432\u0441\u0501\u0435\u04bb\u0456\u0458\u043a\u04cf\u043c\u043d\u043e\u0440\u0455\u0442\u0443\u0445' ||
        E'\u03b1\u03b2\u03f2\u03b5\u03b7\u03b9\u03f3\u03ba\u03bc\u03bd\u03bf\u03c1\u03c4\u03c5\u03c7\u03f5\u03c2\u03c3\u03b4',
        'abcdehijklmhopstyx' || 'abcenijkmvoptuxeccd');
    END IF;
    key := translate(key, '01l', 'oii');
    IF position = 1 THEN
      candidate := key;
    ELSIF (position <= 1 + cardinality(contains_names) AND strpos(candidate, key) > 0)
       OR (position > 1 + cardinality(contains_names) AND candidate = key) THEN
      RETURN true;
    END IF;
  END LOOP;
  RETURN false;
END
$function$;

REVOKE ALL ON FUNCTION private.is_reserved_nickname(text)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.enforce_public_write_payload_boundary()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  request_origin text := private.public_write_request_origin();
  exact_stickers constant text[] := ARRAY[
    '[sticker:smile]',
    '[sticker:laugh]',
    '[sticker:love]',
    '[sticker:thumbs-up]',
    '[sticker:thumbs-down]',
    '[sticker:clap]',
    '[sticker:pray]',
    '[sticker:cry]',
    '[sticker:surprise]',
    '[sticker:sparkle]',
    '[sticker:fire]',
    '[sticker:question]',
    '[sticker:obo]',
    '[sticker:verified-pickup]',
    '[sticker:study-group]'
  ];
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN
    IF TG_OP = 'INSERT' OR NEW.nickname IS DISTINCT FROM OLD.nickname THEN
      PERFORM private.assert_text_boundary(
        NEW.nickname, 'profile_nickname', 1, 40, 160, false
      );
      PERFORM private.assert_moderated_text(NEW.nickname, 'profile_nickname');
      IF coalesce(auth.jwt() ->> 'role', '') <> ''
         AND private.is_reserved_nickname(NEW.nickname) THEN
        RAISE EXCEPTION 'nickname_reserved' USING ERRCODE = '22023';
      END IF;
    END IF;
    IF TG_OP = 'INSERT' OR NEW.avatar_url IS DISTINCT FROM OLD.avatar_url THEN
      PERFORM private.assert_text_boundary(
        NEW.avatar_url, 'profile_avatar', 0, 500, 500, true
      );
      PERFORM private.assert_local_avatar(
        NEW.avatar_url, NEW.id, request_origin, false
      );
    END IF;
    IF TG_OP = 'INSERT' OR NEW.bio IS DISTINCT FROM OLD.bio THEN
      PERFORM private.assert_text_boundary(NEW.bio, 'profile_bio', 0, 200, 800, true);
      PERFORM private.assert_moderated_text(NEW.bio, 'profile_bio');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.location IS DISTINCT FROM OLD.location THEN
      PERFORM private.assert_text_boundary(
        NEW.location, 'profile_location', 0, 80, 320, true
      );
      PERFORM private.assert_moderated_text(NEW.location, 'profile_location');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.status_text IS DISTINCT FROM OLD.status_text THEN
      PERFORM private.assert_text_boundary(
        NEW.status_text, 'profile_status', 0, 60, 240, true
      );
      PERFORM private.assert_moderated_text(NEW.status_text, 'profile_status');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.status_emoji IS DISTINCT FROM OLD.status_emoji THEN
      PERFORM private.assert_text_boundary(
        NEW.status_emoji, 'profile_status_emoji', 0, 8, 64, true
      );
    END IF;

  ELSIF TG_TABLE_NAME = 'items' THEN
    IF TG_OP = 'INSERT' OR NEW.title IS DISTINCT FROM OLD.title THEN
      PERFORM private.assert_text_boundary(NEW.title, 'item_title', 1, 200, 800, false);
      PERFORM private.assert_public_content_visible(NEW.title, 'item_title');
      PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.title), 'item_title');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.description IS DISTINCT FROM OLD.description THEN
      PERFORM private.assert_text_boundary(
        NEW.description, 'item_description', 0, 2000, 8000, true
      );
      PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.description), 'item_description');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.location IS DISTINCT FROM OLD.location THEN
      PERFORM private.assert_text_boundary(NEW.location, 'item_location', 0, 80, 320, true);
      PERFORM private.assert_moderated_text(NEW.location, 'item_location');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.images IS DISTINCT FROM OLD.images THEN
      PERFORM private.assert_local_media_array(
        NEW.images, NEW.user_id, 9, request_origin, false, 'item_images'
      );
    END IF;
    IF TG_OP = 'INSERT'
       OR NEW.images IS DISTINCT FROM OLD.images
       OR NEW.image_dimensions IS DISTINCT FROM OLD.image_dimensions THEN
      PERFORM private.assert_image_dimensions(
        NEW.image_dimensions, pg_catalog.cardinality(NEW.images), 9,
        'item_image_dimensions'
      );
    END IF;
    IF TG_OP = 'INSERT' OR NEW.title_i18n IS DISTINCT FROM OLD.title_i18n THEN
      PERFORM private.assert_i18n_payload(
        NEW.title_i18n, 'item_title_i18n', 200, 800, 16384
      );
    END IF;
    IF TG_OP = 'INSERT'
       OR NEW.description_i18n IS DISTINCT FROM OLD.description_i18n THEN
      PERFORM private.assert_i18n_payload(
        NEW.description_i18n, 'item_description_i18n', 2000, 8000, 65536
      );
    END IF;

  ELSIF TG_TABLE_NAME = 'posts' THEN
    IF TG_OP = 'INSERT' OR NEW.content IS DISTINCT FROM OLD.content THEN
      -- The existing post-items flow uses exactly one ASCII space as its
      -- durable placeholder for image-only / attached-item-only posts.
      IF NEW.content IS DISTINCT FROM ' ' THEN
        PERFORM private.assert_text_boundary(NEW.content, 'post_content', 1, 2000, 8000, false);
        PERFORM private.assert_public_content_visible(NEW.content, 'post_content');
        PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.content), 'post_content');
      END IF;
    END IF;
    IF TG_OP = 'INSERT' OR NEW.images IS DISTINCT FROM OLD.images THEN
      PERFORM private.assert_local_media_array(
        NEW.images, NEW.user_id, 4, request_origin, false, 'post_images'
      );
    END IF;
    IF TG_OP = 'INSERT'
       OR NEW.images IS DISTINCT FROM OLD.images
       OR NEW.image_dimensions IS DISTINCT FROM OLD.image_dimensions THEN
      PERFORM private.assert_image_dimensions(
        NEW.image_dimensions, pg_catalog.cardinality(NEW.images), 4,
        'post_image_dimensions'
      );
    END IF;
    IF TG_OP = 'INSERT' OR NEW.content_i18n IS DISTINCT FROM OLD.content_i18n THEN
      PERFORM private.assert_i18n_payload(
        NEW.content_i18n, 'post_content_i18n', 2000, 8000, 65536
      );
    END IF;

  ELSIF TG_TABLE_NAME = 'messages' THEN
    IF TG_OP = 'INSERT'
       OR NEW.content IS DISTINCT FROM OLD.content
       OR NEW.message_type IS DISTINCT FROM OLD.message_type THEN
      PERFORM private.assert_text_boundary(
        NEW.content, 'message_content', 1, 2000, 8000, false
      );
      IF NEW.message_type <> 'text' THEN
        RAISE EXCEPTION 'chat_media_private_storage_required'
          USING ERRCODE = '22023';
      ELSIF NEW.content = ANY (exact_stickers) THEN
        NULL;
      ELSIF NEW.content ~ '^\[sticker:[a-z-]+\]$' THEN
        RAISE EXCEPTION 'public_write_boundary:invalid_sticker'
          USING ERRCODE = '22023';
      ELSE
        PERFORM private.assert_moderated_text(NEW.content, 'message_content');
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'post_comments' THEN
    IF TG_OP = 'INSERT' OR NEW.content IS DISTINCT FROM OLD.content THEN
      PERFORM private.assert_text_boundary(
        NEW.content, 'comment_content', 1, 1000, 4000, false
      );
      PERFORM private.assert_public_content_visible(NEW.content, 'comment_content');
      PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.content), 'comment_content');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.content_i18n IS DISTINCT FROM OLD.content_i18n THEN
      PERFORM private.assert_i18n_payload(NEW.content_i18n, 'comment_content_i18n', 8000, 32000, 65536);
    END IF;

  ELSIF TG_TABLE_NAME = 'reports' THEN
    IF TG_OP = 'INSERT' OR NEW.reason IS DISTINCT FROM OLD.reason THEN
      PERFORM private.assert_text_boundary(NEW.reason, 'report_reason', 1, 50, 200, false);
    END IF;
    IF TG_OP = 'INSERT' OR NEW.note IS DISTINCT FROM OLD.note THEN
      -- Report notes may quote the abuse being reported; size is authoritative,
      -- but content moderation must not erase evidence or prevent reporting.
      PERFORM private.assert_text_boundary(NEW.note, 'report_note', 0, 500, 2000, true);
    END IF;

  ELSIF TG_TABLE_NAME = 'ratings' THEN
    IF TG_OP = 'INSERT' OR NEW.comment IS DISTINCT FROM OLD.comment THEN
      PERFORM private.assert_text_boundary(
        NEW.comment, 'rating_comment', 0, 500, 2000, true
      );
      PERFORM private.assert_moderated_text(NEW.comment, 'rating_comment');
    END IF;
  END IF;

  RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  candidate_nickname text;
  safe_nickname text := 'Illini User';
BEGIN
  candidate_nickname := pg_catalog.left(
    COALESCE(
      NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data ->> 'nickname'), ''),
      NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data ->> 'name'), ''),
      NULLIF(pg_catalog.btrim(pg_catalog.split_part(NEW.email, '@', 1)), ''),
      'Illini User'
    ),
    30
  );

  -- The profile moderation trigger remains authoritative. This preflight lets
  -- signup safely fall back instead of turning a rejected metadata nickname
  -- into a missing profile. Any moderation-infrastructure error also fails
  -- closed to the fallback value, without logging the user-supplied nickname.
  BEGIN
    IF public.content_moderation_check(candidate_nickname) IS NULL
       AND NOT private.is_reserved_nickname(candidate_nickname) THEN
      safe_nickname := candidate_nickname;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_new_user nickname preflight failed for %, using fallback (SQLSTATE %)',
      NEW.id, SQLSTATE;
  END;

  BEGIN
    INSERT INTO public.profiles (
      id,
      email,
      nickname,
      is_illini_verified,
      uid
    )
    VALUES (
      NEW.id,
      NEW.email,
      safe_nickname,
      pg_catalog.lower(COALESCE(NEW.email, '')) LIKE '%@illinois.edu',
      public.generate_uid()
    )
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    -- A constraint/moderation race in the preferred insert gets one minimal,
    -- deterministic retry. This block intentionally has no catch: a failure
    -- here aborts signup, preserving the auth<->profile invariant.
    RAISE WARNING 'handle_new_user preferred profile insert failed for %, retrying safe fallback (SQLSTATE %)',
      NEW.id, SQLSTATE;

    INSERT INTO public.profiles (
      id,
      email,
      nickname,
      is_illini_verified,
      uid
    )
    VALUES (
      NEW.id,
      NEW.email,
      'Illini User',
      pg_catalog.lower(COALESCE(NEW.email, '')) LIKE '%@illinois.edu',
      public.generate_uid()
    )
    ON CONFLICT (id) DO NOTHING;
  END;

  RETURN NEW;
END
$function$;

COMMIT;
