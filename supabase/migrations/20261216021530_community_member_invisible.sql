-- D-63, migration E: member events drop every default-ignorable code point. It changes only the member events'
-- invisible class, from 21 code points to Unicode 18.0.0 DerivedCoreProperties.txt Default_Ignorable_Code_Point
-- minus U+FEFF (4173; U+FEFF stays whitespace), in one constraint and two functions. No change to admin_* objects or
-- the three admin vocabularies; VERIFY_20261216021530_community_member_invisible.sql replaces VERIFY_20261122035253.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- d63:constraint:community_events_member_shape:begin
ALTER TABLE public.community_events DROP CONSTRAINT community_events_member_shape;
ALTER TABLE public.community_events
  ADD CONSTRAINT community_events_member_shape CHECK (source_type <> 'member' OR (
    organizer_user_id IS NOT NULL AND source_key ~ '^[0-9a-f-]{36}$'
    AND page_url IS NULL AND register_url IS NULL
    AND registration_mode = 'discussion' AND title IS NULL AND title_en IS NULL
    AND occurrence_count = 1
    -- A normalized place, as create_member_event stores it.
    -- IS NOT NULL is spelled out: a CHECK holds for an unknown place.
    AND location IS NOT NULL AND location = pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.regexp_replace(location, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g'), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ')
    AND char_length(location) BETWEEN 1 AND 80
    AND (status_note IS NULL OR status_note = pg_catalog.btrim(pg_catalog.regexp_replace(status_note, '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' '))));
-- d63:constraint:community_events_member_shape:end

-- d63:fn:create_member_event:begin
CREATE OR REPLACE FUNCTION public.create_member_event(
  post_id_in uuid,
  title_in text,
  content_in text,
  event_in jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  caller uuid := (SELECT auth.uid());
  title_value text := pg_catalog.btrim(pg_catalog.regexp_replace(title_in, '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ');
  location_value text;
  starts_value timestamptz;
  ends_value timestamptz;
  event_id_value uuid;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'not_authenticated';
  END IF;
  IF post_id_in IS NULL OR pg_catalog.jsonb_typeof(event_in) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'member_event_invalid';
  END IF;
  IF pg_catalog.char_length(coalesce(title_value, '')) > 60 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'member_event_title_too_long';
  END IF;
  IF pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.regexp_replace(title_in, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g'), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ') = '' THEN
    title_value := '';
  END IF;
  location_value := pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.regexp_replace(event_in ->> 'location', '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g'), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ');
  IF location_value IS NULL OR pg_catalog.char_length(location_value) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'member_event_location_invalid';
  END IF;
  BEGIN
    starts_value := (event_in ->> 'starts_at')::timestamptz;
    ends_value := nullif(event_in ->> 'ends_at', '')::timestamptz;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION USING ERRCODE = '22008', MESSAGE = 'member_event_time_out_of_range';
  END;
  IF starts_value IS NULL OR NOT pg_catalog.isfinite(starts_value) THEN
    RAISE EXCEPTION USING ERRCODE = '22008', MESSAGE = 'member_event_time_out_of_range';
  END IF;
  IF ends_value IS NOT NULL THEN
    IF NOT pg_catalog.isfinite(ends_value) OR ends_value < starts_value THEN
      RAISE EXCEPTION USING ERRCODE = '22008', MESSAGE = 'member_event_time_out_of_range';
    END IF;
    IF ends_value - starts_value > interval '30 days' THEN
      RAISE EXCEPTION USING ERRCODE = '22008', MESSAGE = 'member_event_time_out_of_range';
    END IF;
  END IF;

  SELECT event.id INTO event_id_value
    FROM public.community_events AS event
   WHERE event.source_type = 'member'
     AND event.source_key = post_id_in::text
     AND event.organizer_user_id = caller;
  IF event_id_value IS NOT NULL THEN
    RETURN pg_catalog.jsonb_build_object('post_id', post_id_in, 'event_id', event_id_value);
  END IF;

  BEGIN
    INSERT INTO public.posts (id, user_id, content, title, category)
    VALUES (post_id_in, caller, content_in, title_value, 'events-social');

    INSERT INTO public.community_events (
      source_type, source_key, organizer_user_id, discussion_post_id,
      starts_at, ends_at, location, registration_mode
    ) VALUES (
      'member', post_id_in::text, caller, post_id_in,
      starts_value, ends_value, location_value, 'discussion'
    )
    RETURNING id INTO event_id_value;
  EXCEPTION WHEN unique_violation OR raise_exception THEN
    IF SQLSTATE = 'P0001' AND SQLERRM <> 'duplicate_post' THEN
      RAISE;
    END IF;
    SELECT event.id INTO event_id_value
      FROM public.community_events AS event
     WHERE event.source_type = 'member'
       AND event.source_key = post_id_in::text
       AND event.organizer_user_id = caller;
    IF event_id_value IS NULL THEN
      RAISE;
    END IF;
  END;

  RETURN pg_catalog.jsonb_build_object('post_id', post_id_in, 'event_id', event_id_value);
END;
$function$;
-- d63:fn:create_member_event:end

-- d63:fn:community_events_member_guard:begin
CREATE OR REPLACE FUNCTION private.community_events_member_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  link_pattern constant text :=
    '(https?://|www[.]|[a-z0-9-]+[.](com|net|org|edu|cn|io|me|ly|link)\y)';
  reserved_pattern constant text := '(官方|主办|official|hosted by)';
  topic_author uuid;
  topic_status text;
  topic_category text;
  topic_created_at timestamptz;
  topic_title text;
  topic_content text;
  topic_title_check text;
  topic_content_check text;
  place_check text;
  note_check text;
  open_events integer;
  -- What this write sets: an insert sets everything, an update what it changes.
  sets_place boolean := true;
  sets_note boolean := true;
  sets_times boolean := true;
BEGIN
  IF NEW.source_type <> 'member' THEN
    RETURN NEW;
  END IF;

  place_check := pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.regexp_replace(NEW.location, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g'), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ');
  note_check := pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.regexp_replace(NEW.status_note, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g'), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ');

  IF TG_OP = 'UPDATE' THEN
    sets_place := NEW.location IS DISTINCT FROM OLD.location;
    NEW.status_note := CASE WHEN note_check = '' THEN NULL ELSE nullif(pg_catalog.btrim(pg_catalog.regexp_replace(NEW.status_note, '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' '), '') END;
    sets_note := NEW.status_note IS DISTINCT FROM OLD.status_note;
    sets_times := NEW.starts_at IS DISTINCT FROM OLD.starts_at
      OR NEW.ends_at IS DISTINCT FROM OLD.ends_at;
    IF OLD.cancelled_at IS NOT NULL AND NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'member_event_cancel_final';
    END IF;
    -- A cancellation is dated by the server, whatever instant the client sent:
    -- the list reads "cancelled" and "over" from it.
    IF OLD.cancelled_at IS NULL AND NEW.cancelled_at IS NOT NULL THEN
      NEW.cancelled_at := pg_catalog.now();
    END IF;
    -- D-49: a note is text other people read. Cancelling without one stays open.
    IF sets_note AND NEW.status_note IS NOT NULL THEN
      PERFORM moderation_private.assert_posting_allowed(NEW.organizer_user_id);
    END IF;
  ELSE
    IF NOT coalesce((SELECT enabled FROM private.community_member_event_config WHERE singleton), false) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'member_events_closed';
    END IF;
    SELECT post.user_id, post.status, post.category, post.created_at, post.title, post.content
      INTO topic_author, topic_status, topic_category, topic_created_at, topic_title, topic_content
      FROM public.posts AS post
     WHERE post.id = NEW.discussion_post_id;
    IF NOT FOUND
       OR topic_author IS DISTINCT FROM (SELECT auth.uid())
       OR topic_author IS DISTINCT FROM NEW.organizer_user_id
       OR topic_status IS DISTINCT FROM 'active'
       OR topic_category IS DISTINCT FROM 'events-social'
       OR topic_created_at IS DISTINCT FROM pg_catalog.now()
       OR NEW.source_key IS DISTINCT FROM NEW.discussion_post_id::text THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'member_event_rpc_required';
    END IF;

    topic_title_check := pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.regexp_replace(topic_title, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g'), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ');
    topic_content_check := pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.regexp_replace(topic_content, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g'), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ');

    -- D-49: other people see a member's event. The topic's own trigger refuses
    -- a restricted account first; this holds the rule for the event itself.
    PERFORM moderation_private.assert_posting_allowed(NEW.organizer_user_id);

    IF NOT EXISTS (
      SELECT 1
        FROM public.profiles AS member
       WHERE member.id = NEW.organizer_user_id
         AND member.is_illini_verified
    ) THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'member_event_not_eligible';
    END IF;

    -- The length create_member_event allows a title.
    IF pg_catalog.char_length(topic_title) > 60 THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'member_event_title_too_long';
    END IF;

    IF NEW.starts_at <= pg_catalog.now()
       OR NEW.starts_at > pg_catalog.now() + interval '60 days' THEN
      RAISE EXCEPTION USING ERRCODE = '22008', MESSAGE = 'member_event_time_out_of_range';
    END IF;

    -- An event whose topic its author deleted is gone for good (the link is
    -- cleared and nothing can restore it), so it holds no place.
    SELECT pg_catalog.count(*) INTO open_events
      FROM public.community_events AS event
     WHERE event.source_type = 'member'
       AND event.organizer_user_id = NEW.organizer_user_id
       AND event.cancelled_at IS NULL
       AND event.discussion_post_id IS NOT NULL
       AND coalesce(event.ends_at, event.starts_at) >= pg_catalog.now();
    IF open_events >= 2 THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'member_event_active_limit';
    END IF;

    IF topic_title_check ~* reserved_pattern THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'member_event_reserved_wording';
    END IF;
    IF coalesce(topic_title_check, '') ~* link_pattern
       OR coalesce(topic_content_check, '') ~* link_pattern THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'member_event_link_not_allowed';
    END IF;
  END IF;

  -- An end is an instant, not before the start and within 30 days of it.
  IF sets_times AND NEW.ends_at IS NOT NULL THEN
    IF NOT pg_catalog.isfinite(NEW.starts_at) OR NOT pg_catalog.isfinite(NEW.ends_at)
       OR NEW.ends_at < NEW.starts_at THEN
      RAISE EXCEPTION USING ERRCODE = '22008', MESSAGE = 'member_event_time_out_of_range';
    END IF;
    IF NEW.ends_at - NEW.starts_at > interval '30 days' THEN
      RAISE EXCEPTION USING ERRCODE = '22008', MESSAGE = 'member_event_time_out_of_range';
    END IF;
  END IF;

  -- The place and the note are text other people read: no reserved wording
  -- and no link, as in the topic's title.
  IF (sets_place AND place_check ~* reserved_pattern)
     OR (sets_note AND note_check ~* reserved_pattern) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'member_event_reserved_wording';
  END IF;
  IF (sets_place AND place_check ~* link_pattern)
     OR (sets_note AND note_check ~* link_pattern) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'member_event_link_not_allowed';
  END IF;

  RETURN NEW;
END;
$function$;
-- d63:fn:community_events_member_guard:end

COMMIT;
