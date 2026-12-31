-- D-73, migration Q: a saved search also reads the route of a ride, and the words for a ride find every ride; and
-- the English text of a topic may be as long as that of a reply.
-- Two function bodies are replaced in place. public.process_listing_notification_job(integer), last written by
-- 20261223073549_write_retries_and_meetup_followups.sql: the text a keyword is looked for in also holds the origin
-- and the destination of a ride, and on a ride a word that names a ride counts as found. Limits, blocks, cursors,
-- locks and the wait for a translation are as they were. private.enforce_public_write_payload_boundary(), last
-- written by 20261223172052_write_limits_and_moderation.sql: the translations of a topic have the limits of the
-- translation of a reply. No table, row, trigger, grant, signature or attribute changes.
-- VERIFY_20261229171725_saved_search_ride_route.sql checks the result.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- The listing worker replaced below must be the one migration K issued, the one staging and production hold; the
-- body this migration issues means it was applied before. Migrations N and O come first, the write boundary is the
-- one N issued, and the details column the added lines read is jsonb.
DO $precheck$
DECLARE
  listed text;
BEGIN
  SELECT pg_catalog.md5(p.prosrc) INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.oid = pg_catalog.to_regprocedure('public.process_listing_notification_job(integer)');
  IF listed = 'bb876fd95b7a0a0384ab18202a15e787' THEN
    RAISE EXCEPTION 'saved_search_ride_route_already_applied';
  END IF;
  IF listed IS DISTINCT FROM '7e862ef80da2ac688dc2034bcf92e969' THEN
    RAISE EXCEPTION 'saved_search_ride_route_drift:%', coalesce(listed, 'missing');
  END IF;
  IF (SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc
       WHERE oid = pg_catalog.to_regprocedure('public.requeue_notification_email_delivery(uuid,text)'))
       IS DISTINCT FROM '4d9af2f97f72f6bfa8b93e4710842f53' THEN
    RAISE EXCEPTION 'saved_search_ride_route_missing_n';
  END IF;
  IF (SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc
       WHERE oid = pg_catalog.to_regprocedure('public.set_my_email_reminders(boolean)'))
       IS DISTINCT FROM 'd9121bfca2009cfa8f308ec5d725e926' THEN
    RAISE EXCEPTION 'saved_search_ride_route_missing_o';
  END IF;
  SELECT pg_catalog.md5(p.prosrc) INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.oid = pg_catalog.to_regprocedure('private.enforce_public_write_payload_boundary()');
  IF listed IS DISTINCT FROM '4dcb398473a5b2a2afa69433b9e53f38' THEN
    RAISE EXCEPTION 'saved_search_ride_route_drift:private.enforce_public_write_payload_boundary():%', coalesce(listed, 'missing');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
     WHERE attrelid = pg_catalog.to_regclass('public.items')
       AND attname = 'listing_details' AND NOT attisdropped
       AND atttypid = pg_catalog.to_regtype('pg_catalog.jsonb')
  ) THEN
    RAISE EXCEPTION 'saved_search_ride_route_column';
  END IF;
END
$precheck$;

-- A ride is found by where it starts and where it goes, and by the words people use for a ride. The route is added
-- to the searched text after the translations, as written: a route is not translated, so ORD finds a ride to an
-- airport written in Chinese, and Chicago does not find one written only in Chinese. The six words for a ride count
-- only whole and only on a listing of the rideshare category, so a part of one, or a word that is part of another
-- word, finds no ride. Every other line is the body 20261223073549_write_retries_and_meetup_followups.sql issued.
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
    -- What a keyword is looked for in: title and description as written, every translation of either that
    -- exists at this moment, and the origin and destination of a ride. Each part has its own coalesce, so a
    -- listing without details is still searched by its title and description.
    haystack := lower(coalesce(item.title,'') || ' ' || coalesce(item.description,'') || coalesce((
      SELECT string_agg(' ' || translated.value,'')
      FROM (SELECT value FROM jsonb_each_text(item.title_i18n)
        UNION ALL SELECT value FROM jsonb_each_text(item.description_i18n)) translated),'')
      || ' ' || coalesce(item.listing_details->>'origin','') || ' ' || coalesce(item.listing_details->>'destination',''));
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
        -- matches nothing. On a ride, a word that names a ride also counts as found, but only whole.
        AND (SELECT coalesce(bool_and(strpos(haystack,word)>0
          OR (item.category='rideshare' AND word IN (E'\u62FC\u8F66',E'\u987A\u98CE\u8F66','ride','rides','rideshare','carpool'))),false)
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

-- The translations of a topic have the limits of the translation of a reply: 8000 characters and 32000 bytes each,
-- as public.finish_public_content_translation hands them in. What a member writes stays at 2000 characters, because
-- a member's new topic carries its own text only. Every other line is the body
-- 20261223172052_write_limits_and_moderation.sql issued.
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
        NEW.content_i18n, 'post_content_i18n', 8000, 32000, 65536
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

COMMIT;
