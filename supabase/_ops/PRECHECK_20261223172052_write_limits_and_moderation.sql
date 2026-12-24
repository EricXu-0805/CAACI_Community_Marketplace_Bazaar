-- Read-only preflight. Run as postgres after VERIFY_20261223172050_post_translation_server_owned.sql and before N.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  expected record;
  routine record;
  listed text;
BEGIN
  IF pg_catalog.to_regprocedure('public.requeue_notification_email_delivery(uuid,text)') IS NOT NULL
     OR pg_catalog.to_regprocedure('private.is_reserved_nickname(text)') IS NOT NULL THEN
    RAISE EXCEPTION 'write_limits_and_moderation_precheck_already_applied';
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
    RAISE EXCEPTION 'write_limits_and_moderation_precheck_missing_l';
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
      RAISE EXCEPTION 'write_limits_and_moderation_precheck_drift:%:%', expected.signature, coalesce(routine.body_md5, 'missing');
    END IF;
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM 'v' OR routine.settings IS DISTINCT FROM 'search_path=pg_catalog'
       OR routine.language IS DISTINCT FROM 'plpgsql' OR routine.result_type IS DISTINCT FROM expected.result_type THEN
      RAISE EXCEPTION 'write_limits_and_moderation_precheck_settings:%', expected.signature;
    END IF;
  END LOOP;
  -- Each added function has one name and one signature.
  SELECT pg_catalog.string_agg(p.oid::pg_catalog.regprocedure::text, ','
           ORDER BY p.oid::pg_catalog.regprocedure::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE (p.pronamespace = pg_catalog.to_regnamespace('public') AND p.proname = 'requeue_notification_email_delivery')
      OR (p.pronamespace = pg_catalog.to_regnamespace('private') AND p.proname = 'is_reserved_nickname');
  IF listed IS NOT NULL THEN
    RAISE EXCEPTION 'write_limits_and_moderation_precheck_function_exists:%', listed;
  END IF;
END
$precheck$;
ROLLBACK;
