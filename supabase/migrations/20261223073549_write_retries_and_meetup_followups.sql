-- D-70, migration K: six follow-ups to posts, saved searches, offers, reports and meetups. A second post without
-- text is no longer refused as a repeat; a saved search matches by words and waits for the translation; an offer
-- sent again stays one offer, and offers no longer deadlock with a sale or an account deletion; an administrator
-- reads every report of a target; a meetup proposal long past its time cannot be accepted; a buyer who did not get
-- the listing is not reminded of the meetup. Six function bodies are replaced in place and one function is added:
-- no table, row or trigger changes, and no signature, attribute or grant of an existing function does.
-- VERIFY_20261223073549_write_retries_and_meetup_followups.sql checks the result.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Every body replaced below must be the one this migration was written against, the one staging and production
-- hold (D-70 item 0), with its owner and attributes. Migration J comes before K: the block boundary must have the
-- body J issued. No function may have the name of the one section 4 adds, and the columns the added lines read
-- must be there.
DO $precheck$
DECLARE
  expected record;
  routine record;
  listed text;
BEGIN
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.rl_posts_before_insert()', '9a9c58f8ae22fc7785f85cead870e834', 'search_path=public', 'pg_catalog.trigger'),
    (2, 'public.process_listing_notification_job(integer)', 'bee8499dcd3ffc8633865737cb26a3d3', 'search_path=pg_catalog|statement_timeout=5s|lock_timeout=2s', 'pg_catalog.jsonb'),
    (3, 'public.make_offer(uuid,numeric,uuid,text)', '1bbf7069e0ed4019eea3ee95019abb44', 'search_path=pg_catalog', 'public.offers'),
    (4, 'public.respond_to_offer(uuid,text,uuid,numeric,text)', 'b762965ef122f0458af8f5c51f378dd2', 'search_path=pg_catalog', 'public.offers'),
    (5, 'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)', '353c3c3191ed8b96aeb5e3daedfe52da', 'search_path=pg_catalog', 'public.meetups'),
    (6, 'public.seed_digest_reminders(integer,integer,integer)', '00fd09e3bee950f43b7d85aadb5efb44', 'search_path=pg_catalog', 'pg_catalog.jsonb')
    ) AS known(ord, signature, body_md5, settings, result_type) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5, pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef,
           p.provolatile::text AS volatility, coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
           (SELECT tn.nspname::text || '.' || t.typname::text FROM pg_catalog.pg_type AS t
              JOIN pg_catalog.pg_namespace AS tn ON tn.oid = t.typnamespace WHERE t.oid = p.prorettype) AS result_type
      INTO routine
      FROM pg_catalog.pg_proc AS p
     WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'write_retries_and_meetup_followups_drift:%:%', expected.signature, coalesce(routine.body_md5, 'missing');
    END IF;
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS NOT TRUE
       OR routine.volatility IS DISTINCT FROM 'v' OR routine.settings IS DISTINCT FROM expected.settings
       OR routine.result_type IS DISTINCT FROM expected.result_type THEN
      RAISE EXCEPTION 'write_retries_and_meetup_followups_settings:%:%|%|%|%|%', expected.signature, routine.owner, routine.prosecdef,
        routine.volatility, routine.settings, routine.result_type;
    END IF;
  END LOOP;
  SELECT pg_catalog.md5(p.prosrc) INTO listed
    FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure('public.enforce_chat_block_boundary()');
  IF listed IS DISTINCT FROM 'bf02004e65ba5a25a37fec7d0db4e6e1' THEN
    RAISE EXCEPTION 'write_retries_and_meetup_followups_missing_j:%', coalesce(listed, 'missing');
  END IF;
  -- A second function of the name, whatever its arguments, would leave the API unable to choose between the two.
  SELECT pg_catalog.string_agg(p.oid::pg_catalog.regprocedure::text, ',' ORDER BY p.oid::pg_catalog.regprocedure::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.pronamespace = pg_catalog.to_regnamespace('public') AND p.proname = 'admin_list_target_reports';
  IF listed IS NOT NULL THEN
    RAISE EXCEPTION 'write_retries_and_meetup_followups_function_exists:%', listed;
  END IF;
  -- The columns the added lines read, as schema.table.column:type.
  SELECT pg_catalog.string_agg(n.nspname || '.' || c.relname || '.' || a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod), ','
           ORDER BY (n.nspname || '.' || c.relname)::text COLLATE "C", a.attname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_attribute AS a
    JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
    JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
   WHERE a.attnum > 0 AND NOT a.attisdropped
     AND ((a.attrelid = pg_catalog.to_regclass('private.item_deals') AND a.attname IN ('conversation_id', 'item_id'))
       OR (a.attrelid = pg_catalog.to_regclass('public.items') AND a.attname IN ('description_i18n', 'title_i18n'))
       OR (a.attrelid = pg_catalog.to_regclass('public.offers') AND a.attname IN ('created_at', 'expires_at', 'note', 'parent_offer_id', 'price'))
       OR (a.attrelid = pg_catalog.to_regclass('translation_private.listing_jobs') AND a.attname IN ('item_id')));
  IF listed IS DISTINCT FROM 'private.item_deals.conversation_id:uuid,private.item_deals.item_id:uuid,public.items.description_i18n:jsonb,public.items.title_i18n:jsonb,public.offers.created_at:timestamp with time zone,public.offers.expires_at:timestamp with time zone,public.offers.note:text,public.offers.parent_offer_id:uuid,public.offers.price:numeric(10,2),translation_private.listing_jobs.item_id:uuid' THEN
    RAISE EXCEPTION 'write_retries_and_meetup_followups_columns:%', coalesce(listed, 'none');
  END IF;
END
$precheck$;

-- 1. A second post without text inside a minute is no longer refused as a repeat of the first.
-- A post that carries only photos or only linked listings stores one space as its text (the write boundary
-- accepts no other blank text), and that normalizes to the empty string, so any two such posts looked alike to
-- the 60-second duplicate check. The check is skipped when there is no text to compare. The hourly and daily
-- limits run before it and still count these posts. The linked listings cannot be compared instead: post_items
-- rows are written after the post, so this trigger never sees them; a resend of one submission is stopped by
-- the post id the client sends. Every other line is the body 044_rate_limit_window_buffer.sql issued.
-- d70:fn:rl_posts_before_insert:begin
CREATE OR REPLACE FUNCTION public.rl_posts_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  last_hour INT;
  last_day  INT;
  dupe      INT;
  norm      TEXT;
BEGIN
  IF NEW.is_official THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO last_hour
    FROM public.posts
    WHERE user_id = NEW.user_id AND created_at > NOW() - INTERVAL '1 hour 1 second';
  IF last_hour >= 10 THEN
    RAISE EXCEPTION 'rate_limit_posts_hour'
      USING HINT = 'You have posted too many times this hour. Slow down.';
  END IF;

  SELECT COUNT(*) INTO last_day
    FROM public.posts
    WHERE user_id = NEW.user_id AND created_at > NOW() - INTERVAL '24 hours 1 second';
  IF last_day >= 30 THEN
    RAISE EXCEPTION 'rate_limit_posts_day'
      USING HINT = 'You have posted too many times today. Try again tomorrow.';
  END IF;

  norm := LOWER(TRIM(regexp_replace(COALESCE(NEW.content, ''), '\s+', ' ', 'g')));
  -- Nothing to compare: a post without text is not a repeat of another post without text. The duplicate
  -- check below is the last thing this trigger does, so returning here skips that check and nothing else.
  IF norm = '' THEN
    RETURN NEW;
  END IF;
  SELECT COUNT(*) INTO dupe
    FROM public.posts
    WHERE user_id = NEW.user_id
      AND LOWER(TRIM(regexp_replace(COALESCE(content, ''), '\s+', ' ', 'g'))) = norm
      AND created_at > NOW() - INTERVAL '60 seconds';
  IF dupe > 0 THEN
    RAISE EXCEPTION 'duplicate_post'
      USING HINT = 'You just posted that. Please wait before reposting.';
  END IF;

  RETURN NEW;
END;
$$;
-- d70:fn:rl_posts_before_insert:end

-- 2. A saved search matches a listing when every word of its keyword appears in the listing, in any order.
-- The keyword used to have to appear as one unbroken string, so "ECON 101 textbook" missed "Textbook for ECON
-- 101". It is now split on whitespace and each word is looked for as plain characters in the title, the
-- description and every translation of either that exists when the job runs; a keyword without a word matches
-- nothing. Because the worker runs notifications before translations, a job at the searches stage waits while
-- its listing is still queued for translation, for at most ten minutes after the job was created. Listing type,
-- category, price, the 24-hour throttle, blocks, both cursors and the lock order are as they were. Every other
-- line is the body 20260905212134_durable_background_jobs.sql issued.
-- d70:fn:process_listing_notification_job:begin
CREATE OR REPLACE FUNCTION public.process_listing_notification_job(batch_size_in integer DEFAULT 100)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
SET statement_timeout = '5s' SET lock_timeout = '2s' AS $$
DECLARE
  job private.listing_notification_jobs%ROWTYPE;
  item public.items%ROWTYPE;
  recipient record;
  scanned integer := 0;
  inserted integer := 0;
  affected integer;
  haystack text;
BEGIN
  IF batch_size_in IS NULL OR batch_size_in < 1 OR batch_size_in > 200 THEN
    RAISE EXCEPTION 'invalid_batch_size';
  END IF;
  SELECT * INTO job FROM private.listing_notification_jobs
    WHERE completed_at IS NULL
      -- A job at the searches stage steps aside while its listing is still queued for translation, until the
      -- job is ten minutes old, so the jobs behind it go first; after that it is matched against the text
      -- there is. The followers stage never waits. A round that holds nothing but waiting jobs finds no row
      -- here and answers worked=false below, exactly as an empty queue does, so the worker stops asking.
      AND NOT (phase='searches' AND created_at>clock_timestamp()-interval '10 minutes' AND EXISTS (
        SELECT 1 FROM translation_private.listing_jobs translation
        WHERE translation.item_id=listing_notification_jobs.item_id))
    ORDER BY created_at, item_id LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN RETURN jsonb_build_object('worked',false,'scanned',0,'inserted',0); END IF;
  SELECT * INTO item FROM public.items WHERE id=job.item_id;
  IF NOT FOUND OR item.status <> 'active' OR EXISTS (
    SELECT 1 FROM moderation_private.current_profile_state(item.user_id) s WHERE s.shadow_banned
  ) THEN
    UPDATE private.listing_notification_jobs SET phase='complete',completed_at=clock_timestamp() WHERE item_id=job.item_id;
    RETURN jsonb_build_object('worked',true,'scanned',0,'inserted',0);
  END IF;
  IF job.phase='followers' THEN
    FOR recipient IN SELECT f.follower_id FROM public.follows f
      WHERE f.followee_id=item.user_id AND (job.follower_cursor IS NULL OR f.follower_id>job.follower_cursor)
      ORDER BY f.follower_id LIMIT batch_size_in
    LOOP
      scanned := scanned+1;
      job.follower_cursor := recipient.follower_id;
      INSERT INTO public.notifications(user_id,type,title,body,item_id)
        SELECT recipient.follower_id,'system',item.title,'new_listing_from_followee',item.id
        WHERE recipient.follower_id<>item.user_id AND EXISTS (
          SELECT 1 FROM public.follows f WHERE f.followee_id=item.user_id
            AND f.follower_id=recipient.follower_id AND f.created_at<=job.created_at
        ) AND NOT EXISTS (SELECT 1 FROM public.blocks b
          WHERE (b.blocker_id=recipient.follower_id AND b.blocked_id=item.user_id)
             OR (b.blocker_id=item.user_id AND b.blocked_id=recipient.follower_id));
      GET DIAGNOSTICS affected = ROW_COUNT;
      inserted := inserted+affected;
    END LOOP;
    UPDATE private.listing_notification_jobs SET follower_cursor=job.follower_cursor,
      phase=CASE WHEN scanned<batch_size_in THEN 'searches' ELSE 'followers' END WHERE item_id=job.item_id;
  ELSE
    -- What a keyword is looked for in: title and description as written, and every translation of either
    -- that exists at this moment.
    haystack := lower(coalesce(item.title,'') || ' ' || coalesce(item.description,'') || coalesce((
      SELECT string_agg(' ' || translated.value,'')
      FROM (SELECT value FROM jsonb_each_text(item.title_i18n)
        UNION ALL SELECT value FROM jsonb_each_text(item.description_i18n)) translated),''));
    -- One job per transaction; search locks always ascend by ID. SKIP LOCKED
    -- here would silently discard matches behind another publisher's lock.
    FOR recipient IN SELECT ss.* FROM public.saved_searches ss
      WHERE job.search_cursor IS NULL OR ss.id>job.search_cursor
      ORDER BY ss.id LIMIT batch_size_in FOR UPDATE OF ss
    LOOP
      scanned := scanned+1;
      job.search_cursor := recipient.id;
      IF recipient.created_at<=job.created_at AND recipient.user_id<>item.user_id
        AND (recipient.last_notified_at IS NULL OR recipient.last_notified_at<statement_timestamp()-interval '24 hours')
        -- Every word of the keyword, in any order and as plain characters; a keyword without a word
        -- matches nothing.
        AND (SELECT coalesce(bool_and(strpos(haystack,word)>0),false)
          FROM regexp_split_to_table(lower(recipient.keyword),'\s+') word WHERE word<>'')
        AND (recipient.category IS NULL OR recipient.category=item.category)
        AND (recipient.price_min IS NULL OR item.price>=recipient.price_min)
        AND (recipient.price_max IS NULL OR item.price<=recipient.price_max)
        AND (recipient.listing_type='both' OR recipient.listing_type=item.listing_type)
        AND NOT EXISTS (SELECT 1 FROM public.blocks b
          WHERE (b.blocker_id=recipient.user_id AND b.blocked_id=item.user_id)
             OR (b.blocker_id=item.user_id AND b.blocked_id=recipient.user_id)) THEN
        UPDATE public.saved_searches SET last_notified_at=statement_timestamp() WHERE id=recipient.id;
        INSERT INTO public.notifications(user_id,type,title,body,item_id)
          VALUES(recipient.user_id,'system',item.title,'saved_search_match',item.id)
          ON CONFLICT (user_id,item_id) WHERE type='system' AND body='saved_search_match' AND item_id IS NOT NULL DO NOTHING;
        GET DIAGNOSTICS affected = ROW_COUNT;
        inserted := inserted+affected;
      END IF;
    END LOOP;
    UPDATE private.listing_notification_jobs SET search_cursor=job.search_cursor,
      phase=CASE WHEN scanned<batch_size_in THEN 'complete' ELSE 'searches' END,
      completed_at=CASE WHEN scanned<batch_size_in THEN clock_timestamp() ELSE NULL END WHERE item_id=job.item_id;
  END IF;
  RETURN jsonb_build_object('worked',true,'scanned',scanned,'inserted',inserted);
END $$;
-- d70:fn:process_listing_notification_job:end

-- 3. An offer or a counter-offer sent again after its answer was lost no longer becomes a second one.
-- When the response to make_offer was lost the page asked to try again, and the second call wrote another offer
-- and another notice; a counter-offer sent again was refused as already handled although it had gone out.
-- make_offer now answers with the pending offer the caller made in the same conversation within the last ten
-- minutes at the same rounded price and with the same note, and writes nothing; after ten minutes the same offer
-- is meant and is made. respond_to_offer answers with the result of the caller's own earlier accept, decline or
-- counter-offer instead of refusing it. Both functions now take their locks in one order: the advisory lock only
-- make_offer uses, the profile rows of both members, the listing, then the offer. An offer therefore waits for a
-- sale, a removal of the listing or an account deletion already in progress instead of deadlocking with it, and
-- is then refused; when the offer comes first the sale waits for it and cancels it. Every other line of both
-- bodies is the one 20261114015420_restricted_account_writes.sql issued.
-- d70:fn:make_offer:begin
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
-- d70:fn:make_offer:end

-- d70:fn:respond_to_offer:begin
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
-- d70:fn:respond_to_offer:end

-- 4. An administrator can read every report of one target, not only the newest one.
-- The report queue and the report detail show the reason and the note of the newest report of a target, while
-- resolving or dismissing acts on all of them. This function lists the reports of one target, newest first: id,
-- the nickname of the reporter, reason, note, status and time, at most 100 rows, each carrying the total so that a
-- longer list can say so. It returns no email address. It runs as its owner on a fixed search_path and only
-- service_role may execute it: the admin API calls it after its own token check. The function is new; the
-- precondition above made sure no function of this name exists.
-- d70:fn:admin_list_target_reports:begin
CREATE FUNCTION public.admin_list_target_reports(
  target_type_in text,
  target_id_in uuid,
  limit_in integer DEFAULT 100
)
RETURNS TABLE (
  id                uuid,
  reporter_nickname text,
  reason            text,
  note              text,
  status            text,
  created_at        timestamptz,
  total_count       bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT
    report.id,
    reporter.nickname,
    report.reason,
    report.note,
    report.status,
    report.created_at,
    pg_catalog.count(*) OVER ()
  FROM public.reports AS report
  INNER JOIN public.profiles AS reporter
    ON reporter.id = report.reporter_id
  WHERE report.target_type = target_type_in
    AND report.target_id = target_id_in
  ORDER BY report.created_at DESC, report.id DESC
  LIMIT GREATEST(1, LEAST(COALESCE(limit_in, 100), 100))
$function$;
-- d70:fn:admin_list_target_reports:end

REVOKE ALL ON FUNCTION public.admin_list_target_reports(text, uuid, integer)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_list_target_reports(text, uuid, integer)
  TO service_role;

-- 5. A meetup proposal whose time is long past can no longer be accepted.
-- A proposal can be answered for 24 hours whatever time it names, so one made in the morning for the same
-- morning could still be confirmed that evening, and both sides were told a meetup was set for a time already
-- gone. Accepting is refused with meetup_time_passed once the time is more than two hours past, the grace this
-- function already gives a rescheduled time. Declining and rescheduling are unchanged, and the proposal is not
-- marked expired. Every other line is the body 20261114015420_restricted_account_writes.sql issued.
-- d70:fn:respond_to_meetup:begin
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
-- d70:fn:respond_to_meetup:end

-- 6. A buyer whose meetup was for a listing since sold to someone else is no longer reminded of it.
-- When two buyers had a confirmed meetup for one listing and the seller recorded the sale to one of them, the
-- other buyer and the seller were still reminded of the meetup that would not happen. A meetup is left out when
-- the sale of its listing is recorded in another conversation. The buyer of record is reminded as before, and
-- so is every meetup of a listing sold without a recorded buyer, which leaves no row to tell by. No
-- conversation or meetup is changed. Every other line is the body
-- 20260718260000_atomic_digest_reminder_seeding.sql issued.
-- d70:fn:seed_digest_reminders:begin
CREATE OR REPLACE FUNCTION public.seed_digest_reminders(
  meetup_limit_in integer DEFAULT 200,
  message_limit_in integer DEFAULT 500,
  unread_hours_in integer DEFAULT 12
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  now_value timestamptz := pg_catalog.clock_timestamp();
  meetup_ids uuid[] := ARRAY[]::uuid[];
  message_ids uuid[] := ARRAY[]::uuid[];
  meetup_sources integer := 0;
  meetup_notifications integer := 0;
  unread_sources integer := 0;
  unread_notifications integer := 0;
BEGIN
  IF meetup_limit_in IS NULL
     OR meetup_limit_in < 1
     OR meetup_limit_in > 1000
     OR message_limit_in IS NULL
     OR message_limit_in < 1
     OR message_limit_in > 2000
     OR unread_hours_in IS NULL
     OR unread_hours_in < 1
     OR unread_hours_in > 168 THEN
    RAISE EXCEPTION 'invalid_reminder_seed_bounds' USING ERRCODE = '22023';
  END IF;

  -- Locks survive the aggregate's subquery until this function transaction
  -- commits. Concurrent cron retries SKIP the owned rows instead of duplicating
  -- them, while later rows can still make progress.
  SELECT COALESCE(pg_catalog.array_agg(candidate.id), ARRAY[]::uuid[])
    INTO meetup_ids
  FROM (
    SELECT meetup.id
    FROM public.meetups AS meetup
    WHERE meetup.status = 'accepted'
      AND meetup.reminded_at IS NULL
      AND meetup.meet_at >= now_value
      AND meetup.meet_at <= now_value + interval '24 hours'
    ORDER BY meetup.meet_at, meetup.id
    FOR UPDATE OF meetup SKIP LOCKED
    LIMIT meetup_limit_in
  ) AS candidate;

  meetup_sources := pg_catalog.cardinality(meetup_ids);
  IF meetup_sources > 0 THEN
    WITH eligible_meetup AS (
      SELECT meetup.*
      FROM public.meetups AS meetup
      JOIN public.conversations AS conversation
        ON conversation.id = meetup.conversation_id
       AND (
         (
           conversation.buyer_id = meetup.from_user
           AND conversation.seller_id = meetup.to_user
         ) OR (
           conversation.seller_id = meetup.from_user
           AND conversation.buyer_id = meetup.to_user
         )
       )
      WHERE meetup.id = ANY (meetup_ids)
        AND meetup.from_user <> meetup.to_user
        AND NOT EXISTS (
          SELECT 1
          FROM public.blocks AS block_relation
          WHERE (
            block_relation.blocker_id = meetup.from_user
            AND block_relation.blocked_id = meetup.to_user
          ) OR (
            block_relation.blocker_id = meetup.to_user
            AND block_relation.blocked_id = meetup.from_user
          )
        )
        -- The listing was sold through an offer in another conversation, so this is not the buyer collecting
        -- it. A sale recorded in a conversation that no longer exists is another conversation too: the
        -- meetups of a deleted conversation go with it. The meetup is still stamped below, like every
        -- evaluated one, so it holds no place in the next scan.
        AND NOT EXISTS (
          SELECT 1
          FROM private.item_deals AS deal
          WHERE deal.item_id = meetup.item_id
            AND deal.conversation_id IS DISTINCT FROM meetup.conversation_id
        )
    ), reminder_row AS (
      SELECT
        meetup.id AS meetup_id,
        meetup.item_id,
        meetup.conversation_id,
        meetup.spot,
        meetup.meet_at,
        recipient.user_id
      FROM eligible_meetup AS meetup
      CROSS JOIN LATERAL (
        VALUES (meetup.from_user), (meetup.to_user)
      ) AS recipient(user_id)
    )
    INSERT INTO public.notifications (
      user_id,
      type,
      title,
      body,
      item_id,
      conversation_id,
      source_event_key
    )
    SELECT
      reminder.user_id,
      'meetup',
      '见面提醒 · Meetup reminder',
      meetup.spot || ' · ' || pg_catalog.to_char(
        meetup.meet_at AT TIME ZONE 'America/Chicago',
        'FMMM/FMDD HH24:MI'
      ) || ' CT',
      reminder.item_id,
      reminder.conversation_id,
      pg_catalog.format(
        'meetup-reminder:%s:%s',
        reminder.meetup_id::text,
        reminder.user_id::text
      )
    FROM reminder_row AS reminder
    JOIN eligible_meetup AS meetup ON meetup.id = reminder.meetup_id
    ON CONFLICT (source_event_key) WHERE source_event_key IS NOT NULL
      DO NOTHING;
    GET DIAGNOSTICS meetup_notifications = ROW_COUNT;

    UPDATE public.meetups AS meetup
    SET reminded_at = now_value
    WHERE meetup.id = ANY (meetup_ids)
      AND meetup.reminded_at IS NULL;
  END IF;

  SELECT COALESCE(pg_catalog.array_agg(candidate.id), ARRAY[]::uuid[])
    INTO message_ids
  FROM (
    SELECT message.id
    FROM public.messages AS message
    WHERE message.is_read IS FALSE
      AND message.reminded_at IS NULL
      AND message.created_at <= now_value - pg_catalog.make_interval(
        hours => unread_hours_in
      )
    ORDER BY message.created_at, message.id
    FOR UPDATE OF message SKIP LOCKED
    LIMIT message_limit_in
  ) AS candidate;

  unread_sources := pg_catalog.cardinality(message_ids);
  IF unread_sources > 0 THEN
    WITH resolved_message AS (
      SELECT
        message.id,
        message.conversation_id,
        conversation.buyer_id,
        conversation.seller_id,
        conversation.is_muted_buyer,
        conversation.is_muted_seller,
        CASE
          WHEN message.sender_id = conversation.buyer_id
            THEN conversation.seller_id
          WHEN message.sender_id = conversation.seller_id
            THEN conversation.buyer_id
          ELSE NULL
        END AS recipient_id
      FROM public.messages AS message
      JOIN public.conversations AS conversation
        ON conversation.id = message.conversation_id
      WHERE message.id = ANY (message_ids)
    ), eligible_message AS (
      SELECT resolved.*
      FROM resolved_message AS resolved
      WHERE resolved.recipient_id IS NOT NULL
        AND CASE
          WHEN resolved.recipient_id = resolved.buyer_id
            THEN resolved.is_muted_buyer IS NOT TRUE
          ELSE resolved.is_muted_seller IS NOT TRUE
        END
        AND NOT EXISTS (
          SELECT 1
          FROM public.blocks AS block_relation
          WHERE (
            block_relation.blocker_id = resolved.buyer_id
            AND block_relation.blocked_id = resolved.seller_id
          ) OR (
            block_relation.blocker_id = resolved.seller_id
            AND block_relation.blocked_id = resolved.buyer_id
          )
        )
    ), reminder_group AS (
      SELECT
        eligible.recipient_id,
        eligible.conversation_id,
        pg_catalog.count(*)::integer AS message_count,
        pg_catalog.md5(pg_catalog.string_agg(
          eligible.id::text,
          ',' ORDER BY eligible.id::text
        )) AS message_set_hash
      FROM eligible_message AS eligible
      GROUP BY eligible.recipient_id, eligible.conversation_id
    )
    INSERT INTO public.notifications (
      user_id,
      type,
      title,
      body,
      conversation_id,
      source_event_key
    )
    SELECT
      reminder.recipient_id,
      'unread_message',
      '未读消息 · Unread messages',
      '你有 ' || reminder.message_count::text || ' 条未读消息 · ' ||
        reminder.message_count::text || ' unread message' ||
        CASE WHEN reminder.message_count = 1 THEN '' ELSE 's' END,
      reminder.conversation_id,
      pg_catalog.format(
        'unread-reminder:%s:%s:%s',
        reminder.recipient_id::text,
        reminder.conversation_id::text,
        reminder.message_set_hash
      )
    FROM reminder_group AS reminder
    ON CONFLICT (source_event_key) WHERE source_event_key IS NOT NULL
      DO NOTHING;
    GET DIAGNOSTICS unread_notifications = ROW_COUNT;

    -- Stamp every evaluated source, including muted/blocked/corrupt-recipient
    -- rows. That is both the explicit no-stale-contact policy and the bounded
    -- scan's starvation fix. An insert/trigger error above rolls this back.
    UPDATE public.messages AS message
    SET reminded_at = now_value
    WHERE message.id = ANY (message_ids)
      AND message.reminded_at IS NULL;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'meetup_sources_scanned', meetup_sources,
    'meetup_reminders', meetup_notifications / 2,
    'meetup_notifications', meetup_notifications,
    'unread_messages_scanned', unread_sources,
    'unread_reminders', unread_notifications
  );
END
$function$;
-- d70:fn:seed_digest_reminders:end

COMMIT;
