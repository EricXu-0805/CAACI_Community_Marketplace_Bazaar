-- Read-only preflight. Run as postgres after VERIFY_20261127175345 and before the campus manual migration.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  expected record;
  stored text;
  relation text;
  campus_rows bigint;
BEGIN
  IF pg_catalog.to_regprocedure('public.import_campus_event(text,text,jsonb,uuid)') IS NOT NULL
     OR pg_catalog.to_regprocedure('public.begin_campus_event_refresh(uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'community_campus_manual_precheck_already_applied';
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
      RAISE EXCEPTION 'community_campus_manual_precheck_function:%:%', expected.signature, coalesce(stored, 'missing');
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
      RAISE EXCEPTION 'community_campus_manual_precheck_constraint:%', expected.constraint_name;
    END IF;
  END LOOP;
  SELECT pg_catalog.count(*) INTO campus_rows FROM public.community_events WHERE source_type = 'campus';
  IF campus_rows <> 0 THEN
    RAISE EXCEPTION 'community_campus_manual_precheck_campus_rows:%', campus_rows;
  END IF;
  FOREACH relation IN ARRAY ARRAY['public.community_events', 'public.community_event_sync_state'] LOOP
    IF pg_catalog.to_regclass(relation) IS NULL
       OR pg_catalog.has_any_column_privilege('service_role', relation, 'INSERT')
       OR pg_catalog.has_any_column_privilege('service_role', relation, 'UPDATE') THEN
      RAISE EXCEPTION 'community_campus_manual_precheck_table_grants:%', relation;
    END IF;
  END LOOP;
END
$precheck$;
ROLLBACK;
