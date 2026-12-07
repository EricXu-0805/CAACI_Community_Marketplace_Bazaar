-- P4.7 step 4: a moderator imports a campus event once from a pasted link and refreshes it by hand; the
-- scheduled claim is dropped. Apply in the same supervised run as 20261127175345, after it. Replaces, adds and
-- drops campus functions only: no table column, constraint, index, trigger, policy or grant change, and no change
-- to admin_* objects or the three admin vocabularies (VERIFY_20261122035253, the member switch's premise, pins them).
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $guard$
DECLARE
  expected record;
  stored text;
  campus_rows bigint;
BEGIN
  IF pg_catalog.to_regprocedure('public.import_campus_event(text,text,jsonb,uuid)') IS NOT NULL
     OR pg_catalog.to_regprocedure('public.begin_campus_event_refresh(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'community_campus_manual_precondition:already_applied';
  END IF;
  FOR expected IN
    SELECT * FROM (VALUES
      ('public.claim_campus_event_checks(integer)', 'fcbfeb9588d7afb7bb322e69d9d70077'),
      ('public.apply_campus_event_check(uuid,text,jsonb)', '2364941fca7d19f0b17caad53d238671'),
      ('public.community_campus_event_checked_at(uuid)', '35dfcb4e82b8b5bb0ebb44f27f6f6bb7'),
      ('private.community_events_schedule_change()', 'e4a2e33f688e3f6d4e192a3426b0ea36'),
      ('private.community_events_member_guard()', '7eb7680e59995c1dc8e9d754603ed790'),
      ('private.community_events_moderate_text()', 'c3da68f508cbcee6724a6926892300ed'),
      ('public.update_updated_at()', 'da5ac28a58c8b4bb30209bf0d3d7082c'),
      ('private.assert_moderated_text(text,text)', 'bae3b8646a2fb7121a92f0ba17a90c1d'),
      ('public.admin_execute_community_events(text,uuid,text,text,jsonb)', 'f3095aaa03fcc202ae3b5e99e1eede08')
    ) AS known(signature, body_md5)
  LOOP
    SELECT pg_catalog.md5(routine.prosrc) INTO stored
      FROM pg_catalog.pg_proc AS routine
     WHERE routine.oid = pg_catalog.to_regprocedure(expected.signature);
    IF stored IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'community_campus_manual_precondition:function:%:%', expected.signature, coalesce(stored, 'missing');
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
      ('public.community_events', 'community_events_campus_shape', $d$CHECK (((source_type <> 'campus'::text) OR ((source_key ~ '^[0-9]{1,6}/[0-9]{1,12}$'::text) AND (page_url = ('https://calendars.illinois.edu/detail/'::text || source_key)) AND (register_url IS NULL) AND (registration_mode = 'calendar_page'::text) AND (organizer_name IS NOT NULL) AND (COALESCE(title_en, ''::text) <> ''::text) AND (partner_id IS NULL) AND (organizer_user_id IS NULL))))$d$),
      ('public.community_events', 'community_events_unavailable_check', $d$CHECK (((availability <> 'unavailable'::text) OR (missing_checks >= 2)))$d$)
    ) AS known(relation, constraint_name, definition)
  LOOP
    SELECT pg_catalog.regexp_replace(pg_catalog.pg_get_constraintdef(c.oid), '\s+', ' ', 'g') INTO stored
      FROM pg_catalog.pg_constraint AS c
     WHERE c.conrelid = pg_catalog.to_regclass(expected.relation) AND c.conname = expected.constraint_name;
    IF stored IS DISTINCT FROM expected.definition THEN
      RAISE EXCEPTION 'community_campus_manual_precondition:constraint:%', expected.constraint_name;
    END IF;
  END LOOP;
  -- D changes what missing_checks means for a campus row, so no campus row may exist yet.
  SELECT pg_catalog.count(*) INTO campus_rows FROM public.community_events WHERE source_type = 'campus';
  IF campus_rows <> 0 THEN
    RAISE EXCEPTION 'community_campus_manual_precondition:campus_rows:%', campus_rows;
  END IF;
END
$guard$;

-- No scheduled check: calendars.illinois.edu is requested only when a moderator acts.
DROP FUNCTION public.claim_campus_event_checks(integer);

-- d62:fn:import_campus_event:begin
CREATE OR REPLACE FUNCTION public.import_campus_event(source_key_in text, organizer_name_in text, row_in jsonb, actor_in uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  existing uuid;
  created_id uuid;
  new_starts timestamptz;
  new_ends timestamptz;
  new_all_day boolean;
  new_count integer;
  new_updated timestamptz;
BEGIN
  IF source_key_in IS NULL OR source_key_in !~ '^[0-9]{1,6}/[0-9]{1,12}$' OR actor_in IS NULL
     OR row_in IS NULL OR pg_catalog.jsonb_typeof(row_in) <> 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_import_invalid';
  END IF;
  IF ARRAY(SELECT pg_catalog.jsonb_object_keys(row_in) ORDER BY 1)
       IS DISTINCT FROM ARRAY['all_day', 'content_hash', 'ends_at', 'location', 'occurrence_count',
                              'review_flag', 'source_updated_at', 'starts_at', 'title_en']
     OR coalesce(row_in ->> 'review_flag', 'title_says_cancelled') <> 'title_says_cancelled'
     OR row_in ->> 'starts_at' IS NULL OR row_in ->> 'all_day' IS NULL
     OR row_in ->> 'occurrence_count' IS NULL OR row_in ->> 'title_en' IS NULL
     OR pg_catalog.btrim(row_in ->> 'title_en') = '' OR pg_catalog.char_length(row_in ->> 'title_en') > 160 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_import_invalid';
  END IF;

  -- Look first: the BEFORE INSERT moderation trigger runs before ON CONFLICT is decided,
  -- so importing a known key again must not reach the INSERT.
  SELECT event.id INTO existing FROM public.community_events AS event
   WHERE event.source_type = 'campus' AND event.source_key = source_key_in;
  IF existing IS NOT NULL THEN
    RETURN pg_catalog.jsonb_build_object('event_id', existing, 'created', false);
  END IF;

  BEGIN
    new_starts := (row_in ->> 'starts_at')::timestamptz;
    new_ends := (row_in ->> 'ends_at')::timestamptz;
    new_all_day := (row_in ->> 'all_day')::boolean;
    new_count := (row_in ->> 'occurrence_count')::integer;
    new_updated := (row_in ->> 'source_updated_at')::timestamptz;
  EXCEPTION WHEN SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '22P02' OR SQLSTATE '22003' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_import_invalid';
  END;
  IF NOT pg_catalog.isfinite(new_starts) OR (new_ends IS NOT NULL AND NOT pg_catalog.isfinite(new_ends)) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_import_invalid';
  END IF;
  -- Anything the frozen NOT NULL and CHECK constraints would refuse is refused here with a stable code.
  IF (new_all_day AND ((new_starts AT TIME ZONE 'America/Chicago')::time <> '00:00'
        OR (new_ends IS NOT NULL AND (new_ends AT TIME ZONE 'America/Chicago')::time <> '00:00')))
     OR (new_ends IS NOT NULL AND new_ends < new_starts)
     OR (new_all_day AND (new_ends IS NULL OR new_ends <= new_starts))
     OR new_count < 1 OR new_count > 400
     OR pg_catalog.char_length(row_in ->> 'location') > 160 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_import_invalid';
  END IF;
  IF coalesce(new_ends, new_starts) < pg_catalog.now() THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_import_ended';
  END IF;
  PERFORM private.assert_moderated_text(row_in ->> 'title_en', 'event_title');

  INSERT INTO public.community_events (
    source_type, source_key, organizer_name, title_en, starts_at, ends_at, all_day, occurrence_count,
    location, page_url, registration_mode, review_flag, content_hash, source_updated_at,
    first_seen_at, last_seen_at, last_checked_at, created_by)
  VALUES (
    'campus', source_key_in, organizer_name_in, row_in ->> 'title_en', new_starts, new_ends, new_all_day, new_count,
    row_in ->> 'location', 'https://calendars.illinois.edu/detail/' || source_key_in, 'calendar_page',
    row_in ->> 'review_flag', row_in ->> 'content_hash', new_updated,
    pg_catalog.now(), pg_catalog.now(), pg_catalog.now(), actor_in)
  ON CONFLICT (source_type, source_key) DO NOTHING
  RETURNING id INTO created_id;
  IF created_id IS NULL THEN
    -- Another import of the same key won the race; report the row it made.
    SELECT event.id INTO existing FROM public.community_events AS event
     WHERE event.source_type = 'campus' AND event.source_key = source_key_in;
    RETURN pg_catalog.jsonb_build_object('event_id', existing, 'created', false);
  END IF;
  RETURN pg_catalog.jsonb_build_object('event_id', created_id, 'created', true);
END;
$function$;
ALTER FUNCTION public.import_campus_event(text, text, jsonb, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.import_campus_event(text, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_campus_event(text, text, jsonb, uuid) TO service_role;
-- d62:fn:import_campus_event:end

-- d62:fn:begin_campus_event_refresh:begin
CREATE OR REPLACE FUNCTION public.begin_campus_event_refresh(event_id_in uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  target public.community_events%ROWTYPE;
BEGIN
  SELECT * INTO target FROM public.community_events
   WHERE id = event_id_in AND source_type = 'campus'
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_refresh_event_invalid';
  END IF;
  IF coalesce(target.ends_at, target.starts_at) < pg_catalog.now() THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'campus_refresh_ended';
  END IF;
  -- One request per row per minute; a hidden row may still be checked against its page.
  IF target.last_checked_at > pg_catalog.now() - interval '1 minute' THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'campus_refresh_too_soon';
  END IF;
  UPDATE public.community_events SET last_checked_at = pg_catalog.now() WHERE id = event_id_in;
  RETURN target.source_key;
END;
$function$;
ALTER FUNCTION public.begin_campus_event_refresh(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.begin_campus_event_refresh(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.begin_campus_event_refresh(uuid) TO service_role;
-- d62:fn:begin_campus_event_refresh:end

-- d62:fn:apply_campus_event_check:begin
CREATE OR REPLACE FUNCTION public.apply_campus_event_check(event_id_in uuid, outcome_in text, row_in jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  before_row public.community_events%ROWTYPE;
  after_row public.community_events%ROWTYPE;
  new_starts timestamptz;
  new_ends timestamptz;
  kept boolean;
  rolled boolean := false;
  rejected boolean := false;
BEGIN
  IF outcome_in IS NULL OR outcome_in NOT IN ('ok', 'not_found', 'error')
     OR (outcome_in = 'ok') <> coalesce(pg_catalog.jsonb_typeof(row_in) = 'object', false)
     OR (outcome_in = 'ok' AND (
          ARRAY(SELECT pg_catalog.jsonb_object_keys(row_in) ORDER BY 1)
            IS DISTINCT FROM ARRAY['all_day', 'content_hash', 'ends_at', 'location', 'occurrence_count',
                                   'review_flag', 'source_updated_at', 'starts_at', 'title_en']
          OR coalesce(row_in ->> 'review_flag', 'title_says_cancelled') <> 'title_says_cancelled')) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_check_invalid';
  END IF;
  SELECT * INTO before_row FROM public.community_events
   WHERE id = event_id_in AND source_type = 'campus'
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_check_event_invalid';
  END IF;

  IF outcome_in = 'error' THEN
    UPDATE public.community_events SET last_checked_at = pg_catalog.now() WHERE id = event_id_in;
  ELSIF outcome_in = 'not_found' THEN
    -- D-62: a 404 cannot tell a withdrawn event from a wrong link (2026-11-28). Record it; a moderator decides.
    UPDATE public.community_events
       SET last_checked_at = pg_catalog.now(),
           missing_since = coalesce(missing_since, pg_catalog.now()),
           missing_checks = GREATEST(missing_checks, 1)
     WHERE id = event_id_in;
  ELSE
    BEGIN
      new_starts := (row_in ->> 'starts_at')::timestamptz;
      new_ends := (row_in ->> 'ends_at')::timestamptz;
      IF (row_in ->> 'all_day')::boolean AND ((new_starts AT TIME ZONE 'America/Chicago')::time <> '00:00'
          OR (new_ends IS NOT NULL AND (new_ends AT TIME ZONE 'America/Chicago')::time <> '00:00')) THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'campus_check_invalid';
      END IF;
      IF row_in ->> 'title_en' IS DISTINCT FROM before_row.title_en THEN
        PERFORM private.assert_moderated_text(row_in ->> 'title_en', 'event_title');
      END IF;
      -- A series that has ended as a whole falls back to its first session; keep the start.
      kept := before_row.occurrence_count > 1 AND before_row.starts_at <= pg_catalog.now() AND new_starts < before_row.starts_at AND before_row.starts_at <= new_ends AND new_ends < pg_catalog.now();
      IF kept THEN new_starts := before_row.starts_at; END IF;
      -- A series whose first session ended moves on to the next one; that is
      -- not a schedule change, so the trigger's notes are cleared below.
      rolled := before_row.occurrence_count > 1
        AND (row_in ->> 'occurrence_count')::integer = before_row.occurrence_count
        AND new_ends IS NOT DISTINCT FROM before_row.ends_at
        AND new_starts > before_row.starts_at
        AND before_row.starts_at <= pg_catalog.now();
      UPDATE public.community_events AS event
         SET title_en = row_in ->> 'title_en',
             starts_at = new_starts,
             ends_at = new_ends,
             all_day = (row_in ->> 'all_day')::boolean,
             occurrence_count = (row_in ->> 'occurrence_count')::integer,
             location = row_in ->> 'location',
             source_updated_at = (row_in ->> 'source_updated_at')::timestamptz,
             content_hash = row_in ->> 'content_hash',
             review_flag = CASE
               WHEN row_in ->> 'review_flag' = 'title_says_cancelled' THEN 'title_says_cancelled'
               WHEN NOT rolled AND new_starts IS DISTINCT FROM event.starts_at
                AND new_starts <= pg_catalog.now() + interval '48 hours'
               THEN 'source_time_changed_near_start'
               ELSE event.review_flag END,
             last_seen_at = pg_catalog.now(), last_checked_at = pg_catalog.now(),
             missing_checks = 0, missing_since = NULL,
             availability = CASE WHEN event.availability = 'hidden' THEN 'hidden' ELSE 'visible' END
       WHERE event.id = event_id_in;
      IF rolled THEN
        -- community_events_schedule_change runs BEFORE UPDATE and records a move
        -- within the statement above; a rolled series has not moved.
        UPDATE public.community_events
           SET previous_starts_at = NULL, schedule_changed_at = NULL
         WHERE id = event_id_in;
      END IF;
    EXCEPTION WHEN SQLSTATE '23514' OR SQLSTATE '23502' OR SQLSTATE '23505'
                OR SQLSTATE '22001' OR SQLSTATE '22023'
                OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '22P02' OR SQLSTATE '22003' THEN
      rejected := true;
      -- last_seen_at is when the shown details last matched the source; a refused update leaves it.
      UPDATE public.community_events
         SET last_checked_at = pg_catalog.now(),
             missing_checks = CASE WHEN availability = 'unavailable' THEN missing_checks ELSE 0 END,
             missing_since = CASE WHEN availability = 'unavailable' THEN missing_since END
       WHERE id = event_id_in;
    END;
  END IF;
  SELECT * INTO after_row FROM public.community_events WHERE id = event_id_in;
  RETURN pg_catalog.jsonb_build_object(
    'availability', after_row.availability, 'missing_checks', after_row.missing_checks, 'rejected', rejected);
END;
$function$;
ALTER FUNCTION public.apply_campus_event_check(uuid, text, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.apply_campus_event_check(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_campus_event_check(uuid, text, jsonb) TO service_role;
-- d62:fn:apply_campus_event_check:end

COMMIT;
