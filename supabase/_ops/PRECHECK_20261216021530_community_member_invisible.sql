-- Read-only preflight. Run as postgres after VERIFY_20261207155104 and before 20261216021530_community_member_invisible.sql.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  expected record;
  stored text;
  member_rows bigint;
  switch_rows bigint;
  switch_off boolean;
BEGIN
  -- 1. Migration E is already applied: either function body is E's, or the member shape already has E's class.
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.create_member_event(uuid,text,text,jsonb)', 'a7869abe437bb9b2233f9c15333c5048'),
    ('private.community_events_member_guard()', 'f4fcfd7002295422bf9895f220dd540f')
  ) AS applied(signature, body_md5)
  LOOP
    SELECT pg_catalog.md5(routine.prosrc) INTO stored
      FROM pg_catalog.pg_proc AS routine
     WHERE routine.oid = pg_catalog.to_regprocedure(expected.signature);
    IF stored = expected.body_md5 THEN
      RAISE EXCEPTION 'community_member_invisible_precheck_already_applied';
    END IF;
  END LOOP;
  SELECT pg_catalog.pg_get_constraintdef(c.oid) INTO stored
    FROM pg_catalog.pg_constraint AS c
   WHERE c.conrelid = pg_catalog.to_regclass('public.community_events') AND c.conname = 'community_events_member_shape';
  IF pg_catalog.strpos(coalesce(stored, ''), $z$[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]$z$) > 0 THEN
    RAISE EXCEPTION 'community_member_invisible_precheck_already_applied';
  END IF;
  -- 2. What E replaces is still what VERIFY_20261122035253 pins (:29, :33, :162).
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.create_member_event(uuid,text,text,jsonb)', '9e58b01a3b5dff8a355f7323413b3dc2'),
    ('private.community_events_member_guard()', '7eb7680e59995c1dc8e9d754603ed790')
  ) AS known(signature, body_md5)
  LOOP
    SELECT pg_catalog.md5(routine.prosrc) INTO stored
      FROM pg_catalog.pg_proc AS routine
     WHERE routine.oid = pg_catalog.to_regprocedure(expected.signature);
    IF stored IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'community_member_invisible_precheck_drift:%', expected.signature;
    END IF;
  END LOOP;
  SELECT pg_catalog.regexp_replace(pg_catalog.pg_get_constraintdef(c.oid), '\s+', ' ', 'g') INTO stored
    FROM pg_catalog.pg_constraint AS c
   WHERE c.conrelid = pg_catalog.to_regclass('public.community_events') AND c.conname = 'community_events_member_shape'
     AND c.contype = 'c' AND c.convalidated;
  IF stored IS DISTINCT FROM $d$CHECK (((source_type <> 'member'::text) OR ((organizer_user_id IS NOT NULL) AND (source_key ~ '^[0-9a-f-]{36}$'::text) AND (page_url IS NULL) AND (register_url IS NULL) AND (registration_mode = 'discussion'::text) AND (title IS NULL) AND (title_en IS NULL) AND (occurrence_count = 1) AND (location IS NOT NULL) AND (location = btrim(regexp_replace(regexp_replace(location, '[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069]'::text, ''::text, 'g'::text), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+'::text, ' '::text, 'g'::text), ' '::text)) AND ((char_length(location) >= 1) AND (char_length(location) <= 80)) AND ((status_note IS NULL) OR (status_note = btrim(regexp_replace(status_note, '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+'::text, ' '::text, 'g'::text), ' '::text))))))$d$ THEN
    RAISE EXCEPTION 'community_member_invisible_precheck_drift:%', 'community_events_member_shape';
  END IF;
  -- 3. ADD CONSTRAINT checks the rows already there: each member place must already read as E normalizes it.
  SELECT pg_catalog.count(*) INTO member_rows
    FROM public.community_events AS event
   WHERE event.source_type = 'member'
     AND event.location IS DISTINCT FROM pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.regexp_replace(event.location, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g'), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ');
  IF member_rows <> 0 THEN
    RAISE EXCEPTION 'community_member_invisible_precheck_rows:%', member_rows;
  END IF;
  -- 4. The member switch is one row and off.
  SELECT pg_catalog.count(*), pg_catalog.bool_and(NOT switch.enabled) INTO switch_rows, switch_off
    FROM private.community_member_event_config AS switch;
  IF switch_rows <> 1 OR switch_off IS NOT TRUE THEN
    RAISE EXCEPTION 'community_member_invisible_precheck_switch_on';
  END IF;
END
$precheck$;
ROLLBACK;
