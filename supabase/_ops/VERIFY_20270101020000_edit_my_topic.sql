-- Read-only verification for 20270101020000_edit_my_topic.sql. Run as postgres.
-- The column and the function it adds, then every check of VERIFY_20261229171725_saved_search_ride_route.sql, with
-- edited_at among the columns of posts that visitors and members read. The member switch notice is retained.
-- A later migration changing a checked object gets a new VERIFY file; do not change this one.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
-- Catalog text below (constraints, policies) is printed relative to this path.
SET LOCAL search_path = pg_catalog, public;
-- The column and the function of an author's edit.
DO $verify$
DECLARE
  routine record;
  grants text;
  signatures integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
     WHERE attrelid = pg_catalog.to_regclass('public.posts')
       AND attname = 'edited_at' AND NOT attisdropped
       AND atttypid = pg_catalog.to_regtype('pg_catalog.timestamptz')
       AND NOT attnotnull AND NOT atthasdef
  ) THEN
    RAISE EXCEPTION 'edit_my_topic_column';
  END IF;
  SELECT pg_catalog.md5(p.prosrc) AS body_md5, p.prosecdef, p.provolatile,
         pg_catalog.pg_get_userbyid(p.proowner)::text AS owner,
         p.proconfig, p.proacl, p.proargnames, p.proargtypes, p.proargmodes,
         p.pronargdefaults, p.prorettype,
         p.prokind, p.proretset, p.proisstrict, p.proleakproof, p.proparallel,
         l.lanname::text AS language
    INTO routine FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_language AS l ON l.oid = p.prolang
   WHERE p.oid = pg_catalog.to_regprocedure('public.edit_my_topic(uuid,text,text,text,timestamptz,uuid)');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'edit_my_topic_function_missing';
  END IF;
  IF routine.body_md5 IS DISTINCT FROM '13241a28bfd0cb083b05e7f9bcdcc612' THEN
    RAISE EXCEPTION 'edit_my_topic_function_body:%', routine.body_md5;
  END IF;
  IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM true
     OR routine.provolatile <> 'v' OR routine.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog']::text[]
     OR routine.language IS DISTINCT FROM 'plpgsql' OR routine.prorettype <> pg_catalog.to_regtype('pg_catalog.jsonb')
     OR routine.proargnames IS DISTINCT FROM ARRAY['post_id_in', 'content_in', 'category_in', 'source_lang_in', 'edited_at_in', 'expected_user_id_in']::text[]
     OR routine.proargtypes::text IS DISTINCT FROM '2950 25 25 25 1184 2950' OR routine.proargmodes IS NOT NULL
     OR routine.pronargdefaults <> 0 OR routine.prokind <> 'f' OR routine.proretset OR routine.proisstrict
     OR routine.proleakproof OR routine.proparallel <> 'u' THEN
    RAISE EXCEPTION 'edit_my_topic_function_attributes';
  END IF;
  SELECT pg_catalog.string_agg(
    CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(a.grantee)::text END,
    ',' ORDER BY CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(a.grantee)::text END COLLATE "C")
    INTO grants FROM pg_catalog.aclexplode(routine.proacl) AS a
   WHERE a.privilege_type = 'EXECUTE';
  IF routine.proacl IS NULL OR grants IS DISTINCT FROM 'authenticated,postgres'
     OR EXISTS (SELECT 1 FROM pg_catalog.aclexplode(routine.proacl) AS a
                 WHERE pg_catalog.pg_get_userbyid(a.grantee) = 'authenticated' AND a.is_grantable) THEN
    RAISE EXCEPTION 'edit_my_topic_function_grants:%', grants;
  END IF;
  SELECT pg_catalog.count(*) INTO signatures FROM pg_catalog.pg_proc
   WHERE pronamespace = pg_catalog.to_regnamespace('public') AND proname = 'edit_my_topic';
  IF signatures <> 1 THEN
    RAISE EXCEPTION 'edit_my_topic_function_count:%', signatures;
  END IF;
END
$verify$;
-- N. The issued bodies and the unchanged delivery release, with their declarations and API grants.
DO $verify$
DECLARE
  expected record;
  routine record;
  listed text;
BEGIN
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.make_offer(uuid,numeric,uuid,text)', '862d3e864331357710ae9b9aa16c4def', true, 'v', 'public.offers', 'authenticated',
      ARRAY['p_conversation_id', 'p_price', 'expected_user_id_in', 'p_note']::text[], 1),
    (2, 'public.respond_to_offer(uuid,text,uuid,numeric,text)', '3586a1e4cece3a3fd00e793d25a0b7e1', true, 'v', 'public.offers', 'authenticated',
      ARRAY['p_offer_id', 'p_action', 'expected_user_id_in', 'p_counter_price', 'p_counter_note']::text[], 2),
    (3, 'public.propose_meetup(uuid,text,timestamptz,uuid,text)', '1a2f90781c94dc41214f3287546ce453', true, 'v', 'public.meetups', 'authenticated',
      ARRAY['p_conversation_id', 'p_spot', 'p_meet_at', 'expected_user_id_in', 'p_note']::text[], 1),
    (4, 'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)', '7eea381bc74d1820851b29882e603071', true, 'v', 'public.meetups', 'authenticated',
      ARRAY['p_meetup_id', 'p_action', 'expected_user_id_in', 'p_new_spot', 'p_new_meet_at', 'p_new_note']::text[], 3),
    (5, 'public.reschedule_accepted_meetup(uuid,text,timestamptz,uuid,text)', '63cd557b54dcd56ebc01a5f0f4bf6abc', true, 'v', 'public.meetups', 'authenticated',
      ARRAY['p_meetup_id', 'p_new_spot', 'p_new_meet_at', 'expected_user_id_in', 'p_new_note']::text[], 1),
    (6, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fda6d11208e98d2486cbf034bde43fd0', false, 'v', 'pg_catalog.bool', 'service_role',
      ARRAY['id_in', 'revision_in', 'lease_in', 'source_title_in', 'source_description_in', 'title_in', 'description_in', 'failure_in']::text[], 3),
    (7, 'public.requeue_notification_email_delivery(uuid,text)', '4d9af2f97f72f6bfa8b93e4710842f53', true, 'v', 'pg_catalog.int4', 'service_role',
      ARRAY['claim_token_in', 'delivery_key_in']::text[], 0),
    (8, 'public.capture_report_target_snapshot()', '326ffdb429d6c4ea857823f42972a986', false, 'v', 'pg_catalog.trigger', '',
      ARRAY[]::text[], 0),
    (9, 'private.is_reserved_nickname(text)', '84442918ef0f2f4dd71e9f1920669cfc', false, 'i', 'pg_catalog.bool', '',
      ARRAY['raw']::text[], 0),
    (10, 'private.enforce_public_write_payload_boundary()', '71a374b62c22e38b47394f8db7f4c86f', true, 'v', 'pg_catalog.trigger', 'internal',
      ARRAY[]::text[], 0),
    (11, 'public.handle_new_user()', '19bf6be7f8a54bacf8425b2becb5902d', true, 'v', 'pg_catalog.trigger', '',
      ARRAY[]::text[], 0),
    (12, 'public.release_notification_email_delivery(uuid,text)', 'bd4699084b7f287436eeae97e9e29a7e', true, 'v', 'pg_catalog.int4', 'service_role',
      ARRAY['claim_token_in', 'delivery_key_in']::text[], 0)
    ) AS known(ord, signature, body_md5, definer, volatility, result_type, api_roles, argument_names, argument_defaults)
    ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5, p.prosecdef, p.provolatile::text AS volatility,
           pg_catalog.pg_get_userbyid(p.proowner)::text AS owner,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings, p.proacl,
           coalesce(p.proargnames, ARRAY[]::text[]) AS argument_names, p.pronargdefaults AS argument_defaults,
           p.prokind, p.proretset, p.proisstrict, p.proleakproof, p.proparallel,
           (SELECT l.lanname::text FROM pg_catalog.pg_language AS l WHERE l.oid = p.prolang) AS language,
           (SELECT tn.nspname::text || '.' || t.typname::text FROM pg_catalog.pg_type AS t
              JOIN pg_catalog.pg_namespace AS tn ON tn.oid = t.typnamespace WHERE t.oid = p.prorettype) AS result_type
      INTO routine FROM pg_catalog.pg_proc AS p
     WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'write_limits_and_moderation_function_missing:%', expected.signature;
    END IF;
    IF routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'write_limits_and_moderation_function_body:%:%', expected.signature, routine.body_md5;
    END IF;
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM expected.volatility OR routine.settings IS DISTINCT FROM 'search_path=pg_catalog'
       OR routine.language IS DISTINCT FROM 'plpgsql' OR routine.result_type IS DISTINCT FROM expected.result_type
       OR routine.argument_names IS DISTINCT FROM expected.argument_names
       OR routine.argument_defaults IS DISTINCT FROM expected.argument_defaults
       OR routine.prokind <> 'f' OR routine.proretset OR routine.proisstrict OR routine.proleakproof OR routine.proparallel <> 'u' THEN
      RAISE EXCEPTION 'write_limits_and_moderation_function_attributes:%', expected.signature;
    END IF;
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C")
      FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee
              FROM pg_catalog.aclexplode(routine.proacl) AS acl
             WHERE acl.privilege_type = 'EXECUTE'
               AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF routine.proacl IS NULL
       OR (expected.api_roles = 'internal' AND listed NOT IN ('', 'service_role'))
       OR (expected.api_roles <> 'internal' AND listed IS DISTINCT FROM expected.api_roles) THEN
      RAISE EXCEPTION 'write_limits_and_moderation_function_grants:%:%', expected.signature, listed;
    END IF;
  END LOOP;
  FOR expected IN SELECT * FROM (VALUES
    ('public', 'requeue_notification_email_delivery'), ('private', 'is_reserved_nickname')
    ) AS added(schema_name, function_name)
  LOOP
    SELECT pg_catalog.count(*)::text INTO listed FROM pg_catalog.pg_proc AS p
     WHERE p.pronamespace = pg_catalog.to_regnamespace(expected.schema_name) AND p.proname = expected.function_name;
    IF listed IS DISTINCT FROM '1' THEN
      RAISE EXCEPTION 'write_limits_and_moderation_function_count:%.%:%', expected.schema_name, expected.function_name, listed;
    END IF;
  END LOOP;
  IF private.is_reserved_nickname('admin') IS DISTINCT FROM true
     OR private.is_reserved_nickname('CornfieldKid') IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'write_limits_and_moderation_nickname_behavior';
  END IF;
END;
$verify$;

-- The checks of VERIFY_20261223172050_post_translation_server_owned.sql.
DO $verify$
DECLARE
  routine record;
  listed text;
BEGIN
  -- L. What migration L issues. The function: one of that name, its stored body, owner, security, settings,
  --    volatility, language and result type, and no API role and not PUBLIC may execute it.
  SELECT pg_catalog.count(*)::text INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.pronamespace = pg_catalog.to_regnamespace('private') AND p.proname = 'enforce_post_translation_server_owned';
  SELECT pg_catalog.md5(p.prosrc) AS body_md5, p.prosecdef, p.provolatile::text AS volatility,
         pg_catalog.pg_get_userbyid(p.proowner)::text AS owner,
         coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings, p.proacl,
         (SELECT l.lanname::text FROM pg_catalog.pg_language AS l WHERE l.oid = p.prolang) AS language,
         (SELECT tn.nspname::text || '.' || t.typname::text FROM pg_catalog.pg_type AS t
            JOIN pg_catalog.pg_namespace AS tn ON tn.oid = t.typnamespace WHERE t.oid = p.prorettype) AS result_type
    INTO routine
    FROM pg_catalog.pg_proc AS p
   WHERE p.oid = pg_catalog.to_regprocedure('private.enforce_post_translation_server_owned()');
  IF NOT FOUND OR listed IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'post_translation_server_owned_function_missing:%:%', 'private.enforce_post_translation_server_owned()', listed;
  END IF;
  IF routine.body_md5 IS DISTINCT FROM '580c8799b8d8403500a85cd473d58779' THEN
    RAISE EXCEPTION 'post_translation_server_owned_function_body:%:%', 'private.enforce_post_translation_server_owned()', routine.body_md5;
  END IF;
  IF routine.prosecdef IS NOT TRUE OR routine.owner IS DISTINCT FROM 'postgres'
     OR routine.settings IS DISTINCT FROM 'search_path=pg_catalog' OR routine.volatility IS DISTINCT FROM 'v'
     OR routine.language IS DISTINCT FROM 'plpgsql' OR routine.result_type IS DISTINCT FROM 'pg_catalog.trigger' THEN
    RAISE EXCEPTION 'post_translation_server_owned_function_attributes:%:%:%:%:%:%:%', 'private.enforce_post_translation_server_owned()', routine.prosecdef, routine.owner,
      routine.settings, routine.volatility, routine.language, routine.result_type;
  END IF;
  listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
  IF routine.proacl IS NULL OR listed <> '' THEN
    RAISE EXCEPTION 'post_translation_server_owned_function_grants:%:%', 'private.enforce_post_translation_server_owned()', listed;
  END IF;

  -- The trigger: on new posts only, once for each row, before the row is written, enabled, with no column list and
  -- no condition, running that function.
  SELECT fn.pronamespace::pg_catalog.regnamespace::text || '.' || fn.proname::text || '|' || t.tgtype::text || '|' || t.tgenabled::text
           || '|' || (t.tgqual IS NULL)::text || '|' || pg_catalog.cardinality(t.tgattr::smallint[])::text INTO listed
    FROM pg_catalog.pg_trigger AS t
    JOIN pg_catalog.pg_proc AS fn ON fn.oid = t.tgfoid
   WHERE t.tgrelid = pg_catalog.to_regclass('public.posts') AND t.tgname = 'enforce_post_translation_server_owned' AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'private.enforce_post_translation_server_owned|7|O|true|0' THEN
    RAISE EXCEPTION 'post_translation_server_owned_trigger:%', coalesce(listed, 'missing');
  END IF;
  -- Its place: the triggers that run before a new post is written, in the order PostgreSQL runs them, by name, each
  -- with its function. The account check, which tells an account under a restriction about the restriction, runs
  -- before the new trigger.
  SELECT pg_catalog.string_agg(t.tgname::text || '=' || fn.pronamespace::pg_catalog.regnamespace::text || '.' || fn.proname::text, ','
           ORDER BY t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
    JOIN pg_catalog.pg_proc AS fn ON fn.oid = t.tgfoid
   WHERE t.tgrelid = pg_catalog.to_regclass('public.posts') AND NOT t.tgisinternal AND t.tgenabled::text = 'O'
     AND (t.tgtype::integer & 7) = 7;
  IF listed IS DISTINCT FROM 'authoritative_public_write_boundary=private.enforce_public_write_payload_boundary,enforce_actor_posts=public.trg_enforce_actor,enforce_post_translation_server_owned=private.enforce_post_translation_server_owned,moderate_posts=public.trg_moderate_posts,serialize_public_write_actor=private.serialize_public_write_actor,trg_rl_posts_before_insert=public.rl_posts_before_insert,validate_post_topic=private.validate_post_topic' THEN
    RAISE EXCEPTION 'post_translation_server_owned_insert_order:%', coalesce(listed, 'none');
  END IF;

  -- The privilege L takes back: neither a member nor a visitor may update any column of a post, through a grant of
  -- their own, through one to PUBLIC or through one on the table as a whole. The job that writes the translations
  -- runs as service_role and still may.
  SELECT coalesce(pg_catalog.string_agg(api.role_name || ':' || a.attname::text, ',' ORDER BY api.role_name COLLATE "C", a.attname::text COLLATE "C"), '') INTO listed
    FROM pg_catalog.unnest(ARRAY['anon', 'authenticated']) AS api(role_name)
    JOIN pg_catalog.pg_attribute AS a ON a.attrelid = pg_catalog.to_regclass('public.posts') AND a.attnum > 0 AND NOT a.attisdropped
   WHERE pg_catalog.has_column_privilege(api.role_name, a.attrelid, a.attnum, 'UPDATE');
  IF listed <> ''
     OR pg_catalog.has_table_privilege('anon', 'public.posts', 'UPDATE')
     OR pg_catalog.has_table_privilege('authenticated', 'public.posts', 'UPDATE')
     OR NOT pg_catalog.has_column_privilege('service_role', 'public.posts', 'content_i18n', 'UPDATE') THEN
    RAISE EXCEPTION 'post_translation_server_owned_update_privilege:%', listed;
  END IF;
END;
$verify$;
-- The checks of VERIFY_20261223073549_write_retries_and_meetup_followups.sql.
DO $verify$
DECLARE
  expected record;
  routine record;
  listed text;
BEGIN
  -- K. What migration K issues: the six bodies it replaces and the function it adds. Stored body, owner, security,
  --    settings, volatility, result type, and exactly the API roles that may execute each ('internal' means not
  --    PUBLIC, anon or authenticated). No client calls the added function, only the admin API does, so the check
  --    of the RPCs the client sources call never sees it: this file is what shows that it exists, runs as its
  --    owner on a fixed search_path and may be executed by service_role alone.
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.rl_posts_before_insert()', '7aecc81b9911dc0309bbae2545afe3c8', 'v', 'search_path=public', 'pg_catalog.trigger', 'internal'),
    ('public.process_listing_notification_job(integer)', 'bb876fd95b7a0a0384ab18202a15e787', 'v', 'search_path=pg_catalog|statement_timeout=5s|lock_timeout=2s', 'pg_catalog.jsonb', 'service_role'),
    ('public.make_offer(uuid,numeric,uuid,text)', '862d3e864331357710ae9b9aa16c4def', 'v', 'search_path=pg_catalog', 'public.offers', 'authenticated'),
    ('public.respond_to_offer(uuid,text,uuid,numeric,text)', '3586a1e4cece3a3fd00e793d25a0b7e1', 'v', 'search_path=pg_catalog', 'public.offers', 'authenticated'),
    ('public.admin_list_target_reports(text,uuid,integer)', 'f298ff7c4f34ca5bfd7290d047c2a97e', 's', 'search_path=pg_catalog', 'pg_catalog.record', 'service_role'),
    ('public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)', '7eea381bc74d1820851b29882e603071', 'v', 'search_path=pg_catalog', 'public.meetups', 'authenticated'),
    ('public.seed_digest_reminders(integer,integer,integer)', 'e73044f1b764c9940136edc33637a11a', 'v', 'search_path=pg_catalog', 'pg_catalog.jsonb', 'service_role')
    ) AS known(signature, body_md5, volatility, settings, result_type, api_roles)
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5, p.prosecdef, p.provolatile::text AS volatility,
           pg_catalog.pg_get_userbyid(p.proowner)::text AS owner,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings, p.proacl,
           (SELECT tn.nspname::text || '.' || t.typname::text FROM pg_catalog.pg_type AS t
              JOIN pg_catalog.pg_namespace AS tn ON tn.oid = t.typnamespace WHERE t.oid = p.prorettype) AS result_type
      INTO routine
      FROM pg_catalog.pg_proc AS p
     WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'write_retries_and_meetup_followups_function_missing:%', expected.signature;
    END IF;
    IF routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'write_retries_and_meetup_followups_function_body:%:%', expected.signature, routine.body_md5;
    END IF;
    IF routine.prosecdef IS NOT TRUE OR routine.owner IS DISTINCT FROM 'postgres'
       OR routine.settings IS DISTINCT FROM expected.settings
       OR routine.volatility IS DISTINCT FROM expected.volatility
       OR routine.result_type IS DISTINCT FROM expected.result_type THEN
      RAISE EXCEPTION 'write_retries_and_meetup_followups_function_attributes:%:%:%:%:%', expected.signature, routine.prosecdef, routine.volatility,
        routine.settings, routine.result_type;
    END IF;
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF routine.proacl IS NULL
       OR (expected.api_roles = 'internal' AND listed NOT IN ('', 'service_role'))
       OR (expected.api_roles <> 'internal' AND listed IS DISTINCT FROM expected.api_roles) THEN
      RAISE EXCEPTION 'write_retries_and_meetup_followups_function_grants:%:%', expected.signature, listed;
    END IF;
  END LOOP;
  -- The added function once more, as a caller meets it: one function of that name, written in SQL, with these
  -- arguments and this result; anon and authenticated cannot execute it and service_role can.
  SELECT pg_catalog.count(*)::text || '|' || coalesce(pg_catalog.min(l.lanname::text), '') || '|'
           || coalesce(pg_catalog.min(pg_catalog.pg_get_function_arguments(p.oid)), '') || '|'
           || coalesce(pg_catalog.min(pg_catalog.pg_get_function_result(p.oid)), '') INTO listed
    FROM pg_catalog.pg_proc AS p JOIN pg_catalog.pg_language AS l ON l.oid = p.prolang
   WHERE p.pronamespace = pg_catalog.to_regnamespace('public') AND p.proname = 'admin_list_target_reports';
  IF listed IS DISTINCT FROM '1|sql|target_type_in text, target_id_in uuid, limit_in integer DEFAULT 100|TABLE(id uuid, reporter_nickname text, reason text, note text, status text, created_at timestamp with time zone, total_count bigint)' THEN
    RAISE EXCEPTION 'write_retries_and_meetup_followups_report_list_shape:%', listed;
  END IF;
  IF pg_catalog.has_function_privilege('anon', 'public.admin_list_target_reports(text,uuid,integer)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('authenticated', 'public.admin_list_target_reports(text,uuid,integer)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role', 'public.admin_list_target_reports(text,uuid,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'write_retries_and_meetup_followups_report_list_grants';
  END IF;

  -- 1. The ten bodies this migration issues (the audit list of the moderation
  --    role among them, with two more kinds: D-55 3b), the previous
  --    dispatcher under its new name, the helpers and topic triggers left as
  --    they were, and
  --    the functions that report the administrator vocabulary to the deployed
  --    API, which must not have changed: stored body, owner, security,
  --    settings, volatility, and exactly the API roles that may execute them
  --    (none means owner only; 'internal' means not PUBLIC, anon or
  --    authenticated). This migration grants the member write channel; new
  --    events require the member event switch to be on.
  FOR expected IN
    SELECT * FROM (VALUES
    ('private.community_events_schedule_change()', 'e4a2e33f688e3f6d4e192a3426b0ea36', 'this migration', false, 'v', 'search_path=pg_catalog', ''),
    ('private.community_events_member_guard()', 'f4fcfd7002295422bf9895f220dd540f', 'this migration', true, 'v', 'search_path=pg_catalog', ''),
    ('private.community_events_moderate_text()', 'c3da68f508cbcee6724a6926892300ed', 'this migration', true, 'v', 'search_path=pg_catalog', ''),
    ('private.community_events_post_link()', '2831761c52a0d5280010f9cb6a9a406e', 'this migration', false, 'v', 'search_path=pg_catalog', ''),
    ('private.community_events_follow_topic()', '5f543fbda17b88b20d579d2d27023e99', 'this migration', true, 'v', 'search_path=pg_catalog', ''),
    ('public.create_member_event(uuid,text,text,jsonb)', 'a7869abe437bb9b2233f9c15333c5048', 'this migration', false, 'v', 'search_path=pg_catalog', 'authenticated'),
    ('public.community_member_events_open()', '8d82d9012631e5eee8b23e19af62a64a', 'this migration', true, 's', 'search_path=pg_catalog|statement_timeout=3s', 'anon,authenticated'),
    ('public.list_community_events(text,text,text,integer)', '51369430c8c82f1816a168ed8754f736', 'this migration', false, 's', 'search_path=pg_catalog|statement_timeout=3s', 'anon,authenticated'),
    ('public.admin_execute_community_events(text,uuid,text,text,jsonb)', 'f3095aaa03fcc202ae3b5e99e1eede08', 'this migration', true, 'v', 'search_path=pg_catalog', ''),
    ('public.admin_execute_mutation(text,uuid,text,text,jsonb)', '7fe35010e58dd31b96b0c9bc454cb2dc', 'this migration', true, 'v', 'search_path=pg_catalog', 'service_role'),
    ('public.admin_execute_mutation_pre_community_events(text,uuid,text,text,jsonb)', '64d6f1d37e03577d534ccc5e1d496499', 'renamed, body unchanged', true, 'v', 'search_path=pg_catalog', ''),
    ('public.admin_assert_mutation_capability(uuid,text)', '51c79ee5189f512333e2e8a3e4b47ba0', 'unchanged', true, 'v', 'search_path=pg_catalog', 'internal'),
    ('public.record_audit(text,uuid,uuid,jsonb)', '38cb635c4cf81051966bc563ebf6142d', 'unchanged', true, 'v', 'search_path=pg_catalog', 'service_role'),
    ('public.admin_moderation_reason_valid(text)', '3f75864d5dfc236033a8cd232238baf2', 'unchanged', false, 'i', 'search_path=pg_catalog', 'internal'),
    ('moderation_private.profile_content_visible(uuid)', 'a41223ba4e42754a12eec610e9ab03cf', 'unchanged', true, 's', 'search_path=pg_catalog', 'anon,authenticated,service_role'),
    ('moderation_private.assert_posting_allowed(uuid)', 'bce717345cade3cf4d4656b20d5ae2df', 'unchanged', true, 's', 'search_path=pg_catalog', 'internal'),
    ('public.update_updated_at()', 'da5ac28a58c8b4bb30209bf0d3d7082c', 'unchanged', false, 'v', 'search_path=public', 'PUBLIC,anon,authenticated,service_role'),
    ('private.assert_moderated_text(text,text)', 'bae3b8646a2fb7121a92f0ba17a90c1d', 'unchanged', true, 's', 'search_path=pg_catalog', 'internal'),
    ('public.trg_enforce_actor()', '9f2166257b987ce4147e11eb4f441dbf', 'unchanged', true, 'v', 'search_path=pg_catalog', 'internal'),
    ('public.rl_posts_before_insert()', '7aecc81b9911dc0309bbae2545afe3c8', 'migration K', true, 'v', 'search_path=public', 'internal'),
    ('public.admin_token_authorization(text)', 'fc2446534ec9ec9b89aa901f9fd81ea6', 'unchanged', true, 'v', 'search_path=pg_catalog', 'service_role'),
    ('public.admin_token_authorization_v2(text)', '37d5ed1fbb3fc8a098ba942442479110', 'unchanged', true, 'v', 'search_path=pg_catalog', 'service_role'),
    ('public.admin_list_moderation_audit_log(integer,integer,text)', '720fe81c9d72c7729ce2d184a8a8fd36', 'this migration', true, 's', 'search_path=pg_catalog', 'service_role'),
    ('public.admin_execute_community_governance(text,uuid,text,text,jsonb)', 'fedabd431c829a5b2303e4a46961a855', 'unchanged', true, 'v', 'search_path=pg_catalog', ''),
    ('public.admin_execute_mutation_pre_community_governance(text,uuid,text,text,jsonb)', 'a30b6224c23ab4ebdef61b54eb37af5a', 'unchanged', true, 'v', 'search_path=pg_catalog', '')
    ) AS known(signature, body_md5, note, definer, volatility, settings, api_roles)
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5, p.prosecdef, p.provolatile::text AS volatility,
           pg_catalog.pg_get_userbyid(p.proowner)::text AS owner,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings, p.proacl
      INTO routine
      FROM pg_catalog.pg_proc AS p
     WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'community_member_events_function_missing:%', expected.signature;
    END IF;
    IF routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'community_member_events_function_body:%:%:%', expected.signature, routine.body_md5, expected.note;
    END IF;
    IF routine.prosecdef IS DISTINCT FROM expected.definer OR routine.owner <> 'postgres'
       OR routine.settings IS DISTINCT FROM expected.settings
       OR routine.volatility IS DISTINCT FROM expected.volatility THEN
      RAISE EXCEPTION 'community_member_events_function_attributes:%:%:%:%', expected.signature, routine.prosecdef, routine.volatility, routine.settings;
    END IF;
    SELECT coalesce(pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C"), '')
      INTO listed
      FROM (
        SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC'
                    ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee
          FROM pg_catalog.aclexplode(routine.proacl) AS acl
         WHERE acl.privilege_type = 'EXECUTE'
           AND (acl.grantee = 0
             OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))
      ) AS api;
    IF routine.proacl IS NULL
       OR (expected.api_roles = 'internal' AND listed NOT IN ('', 'service_role'))
       OR (expected.api_roles <> 'internal' AND listed IS DISTINCT FROM expected.api_roles) THEN
      RAISE EXCEPTION 'community_member_events_function_grants:%:%', expected.signature, listed;
    END IF;
  END LOOP;

  -- 2. The three tables: columns, every validated constraint, row security,
  --    every policy, and exactly the column privileges. Constraint and policy
  --    text is compared as PostgreSQL prints it, with runs of white space
  --    folded to one space.
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.community_event_partners', $d$id:uuid:true:gen_random_uuid(),slug:text:true:,name_zh:text:true:,name_en:text:true:,status:text:true:'active'::text,consent_ref:text:true:,consent_recorded_on:date:true:,contact_role:text:true:,allowed_link_hosts:text[]:true:'{}'::text[],revoked_at:timestamp with time zone:false:,created_at:timestamp with time zone:true:now(),updated_at:timestamp with time zone:true:now()$d$),
    ('public.community_events', $d$id:uuid:true:gen_random_uuid(),source_type:text:true:,source_key:text:true:,region:text:true:'cu'::text,organizer_name:text:false:,partner_id:uuid:false:,consent_ref:text:false:,title:text:false:,title_en:text:false:,summary:text:false:,summary_en:text:false:,starts_at:timestamp with time zone:true:,ends_at:timestamp with time zone:false:,all_day:boolean:true:false,occurrence_count:integer:true:1,time_zone:text:true:'America/Chicago'::text,location:text:false:,page_url:text:false:,register_url:text:false:,registration_mode:text:true:,takes_registrations:boolean:false:,registration_open:boolean:false:,organizer_user_id:uuid:false:,discussion_post_id:uuid:false:,availability:text:true:'visible'::text,hidden_reason:text:false:,cancelled_at:timestamp with time zone:false:,status_note:text:false:,previous_starts_at:timestamp with time zone:false:,schedule_changed_at:timestamp with time zone:false:,revision:integer:true:1,review_flag:text:false:,duplicate_of:uuid:false:,content_hash:text:false:,source_updated_at:timestamp with time zone:false:,last_checked_at:timestamp with time zone:false:,first_seen_at:timestamp with time zone:false:,last_seen_at:timestamp with time zone:false:,missing_since:timestamp with time zone:false:,missing_checks:smallint:true:0,created_by:uuid:false:,created_at:timestamp with time zone:true:now(),updated_at:timestamp with time zone:true:now()$d$),
    ('public.community_event_sync_state', $d$source:text:true:,last_attempt_at:timestamp with time zone:false:,last_success_at:timestamp with time zone:false:,last_outcome:text:false:,last_error_code:text:false:$d$)
    ) AS known(relation, columns)
  LOOP
    IF pg_catalog.to_regclass(expected.relation) IS NULL THEN
      RAISE EXCEPTION 'community_member_events_table_missing:%', expected.relation;
    END IF;
    SELECT pg_catalog.string_agg(a.attname::text || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text
             || ':' || coalesce(pg_catalog.pg_get_expr(d.adbin, d.adrelid), ''), ',' ORDER BY a.attnum) INTO listed
      FROM pg_catalog.pg_attribute AS a
      LEFT JOIN pg_catalog.pg_attrdef AS d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
     WHERE a.attrelid = pg_catalog.to_regclass(expected.relation) AND a.attnum > 0 AND NOT a.attisdropped;
    IF listed IS DISTINCT FROM expected.columns THEN
      RAISE EXCEPTION 'community_member_events_table_columns:%:%', expected.relation, listed;
    END IF;
    IF NOT (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = pg_catalog.to_regclass(expected.relation)) THEN
      RAISE EXCEPTION 'community_member_events_row_security_off:%', expected.relation;
    END IF;
    -- The tables belong to postgres, like the functions.
    IF (SELECT pg_catalog.pg_get_userbyid(c.relowner)::text FROM pg_catalog.pg_class AS c
         WHERE c.oid = pg_catalog.to_regclass(expected.relation)) IS DISTINCT FROM 'postgres' THEN
      RAISE EXCEPTION 'community_member_events_table_owner:%', expected.relation;
    END IF;
    -- No API role holds a table-level privilege other than reading, and
    -- PUBLIC holds none: nobody inserts, updates, deletes, truncates,
    -- references or adds a trigger, and the service role only reads. (The
    -- column lists further down say the same of every single column.)
    IF EXISTS (
         SELECT 1
           FROM pg_catalog.unnest(ARRAY['anon', 'authenticated', 'service_role']) AS api(role_name),
                pg_catalog.unnest(ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) AS denied(privilege)
          WHERE pg_catalog.has_table_privilege(api.role_name, expected.relation, denied.privilege))
       OR EXISTS (
         SELECT 1
           FROM pg_catalog.pg_class AS c, pg_catalog.aclexplode(c.relacl) AS entry
          WHERE c.oid = pg_catalog.to_regclass(expected.relation) AND entry.grantee = 0)
       OR NOT pg_catalog.has_table_privilege('service_role', expected.relation, 'SELECT') THEN
      RAISE EXCEPTION 'community_member_events_table_level_privileges:%', expected.relation;
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.community_event_partners', 'community_event_partners_allowed_link_hosts_check', 'c', $d$CHECK ((cardinality(allowed_link_hosts) <= 5))$d$),
    ('public.community_event_partners', 'community_event_partners_check', 'c', $d$CHECK (((status = 'revoked'::text) = (revoked_at IS NOT NULL)))$d$),
    ('public.community_event_partners', 'community_event_partners_consent_ref_check', 'c', $d$CHECK ((consent_ref ~ '^[A-Za-z0-9-]{3,40}$'::text))$d$),
    ('public.community_event_partners', 'community_event_partners_contact_role_check', 'c', $d$CHECK (((char_length(contact_role) >= 2) AND (char_length(contact_role) <= 60)))$d$),
    ('public.community_event_partners', 'community_event_partners_name_en_check', 'c', $d$CHECK (((char_length(name_en) >= 1) AND (char_length(name_en) <= 80)))$d$),
    ('public.community_event_partners', 'community_event_partners_name_zh_check', 'c', $d$CHECK (((char_length(name_zh) >= 1) AND (char_length(name_zh) <= 40)))$d$),
    ('public.community_event_partners', 'community_event_partners_pkey', 'p', $d$PRIMARY KEY (id)$d$),
    ('public.community_event_partners', 'community_event_partners_slug_check', 'c', $d$CHECK ((slug ~ '^[a-z0-9-]{2,32}$'::text))$d$),
    ('public.community_event_partners', 'community_event_partners_slug_key', 'u', $d$UNIQUE (slug)$d$),
    ('public.community_event_partners', 'community_event_partners_status_check', 'c', $d$CHECK ((status = ANY (ARRAY['active'::text, 'paused'::text, 'revoked'::text])))$d$),
    ('public.community_events', 'community_events_all_day_end_check', 'c', $d$CHECK (((NOT all_day) OR ((ends_at IS NOT NULL) AND (ends_at > starts_at))))$d$),
    ('public.community_events', 'community_events_availability_check', 'c', $d$CHECK ((availability = ANY (ARRAY['visible'::text, 'unavailable'::text, 'hidden'::text])))$d$),
    ('public.community_events', 'community_events_caaci_shape', 'c', $d$CHECK (((source_type <> 'caaci'::text) OR ((source_key ~ '^[0-9a-f-]{36}$'::text) AND (page_url ~ '^https://caaciorg[.]com/events/#[A-Za-z0-9-]+$'::text) AND ((register_url IS NULL) OR (register_url ~ '^https://caaciorg[.]com/events/[a-z0-9-]+/register/$'::text)) AND (registration_mode = ANY (ARRAY['caaci_site'::text, 'info_only'::text])) AND (partner_id IS NULL) AND (organizer_user_id IS NULL))))$d$),
    ('public.community_events', 'community_events_campus_shape', 'c', $d$CHECK (((source_type <> 'campus'::text) OR ((source_key ~ '^[0-9]{1,6}/[0-9]{1,12}$'::text) AND (page_url = ('https://calendars.illinois.edu/detail/'::text || source_key)) AND (register_url IS NULL) AND (registration_mode = 'calendar_page'::text) AND (organizer_name IS NOT NULL) AND (COALESCE(title_en, ''::text) <> ''::text) AND (partner_id IS NULL) AND (organizer_user_id IS NULL))))$d$),
    ('public.community_events', 'community_events_cancel_member_check', 'c', $d$CHECK (((cancelled_at IS NULL) OR (source_type = 'member'::text)))$d$),
    ('public.community_events', 'community_events_created_by_fkey', 'f', $d$FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL$d$),
    ('public.community_events', 'community_events_discussion_post_id_fkey', 'f', $d$FOREIGN KEY (discussion_post_id) REFERENCES posts(id) ON DELETE SET NULL$d$),
    ('public.community_events', 'community_events_discussion_post_id_key', 'u', $d$UNIQUE (discussion_post_id)$d$),
    ('public.community_events', 'community_events_display_title_check', 'c', $d$CHECK (((source_type = 'member'::text) OR (COALESCE(title, ''::text) <> ''::text) OR (COALESCE(title_en, ''::text) <> ''::text)))$d$),
    ('public.community_events', 'community_events_duplicate_check', 'c', $d$CHECK (((duplicate_of IS NULL) OR (duplicate_of <> id)))$d$),
    ('public.community_events', 'community_events_duplicate_of_fkey', 'f', $d$FOREIGN KEY (duplicate_of) REFERENCES community_events(id) ON DELETE SET NULL$d$),
    ('public.community_events', 'community_events_hidden_pair_check', 'c', $d$CHECK (((availability = 'hidden'::text) = (hidden_reason IS NOT NULL)))$d$),
    ('public.community_events', 'community_events_hidden_reason_check', 'c', $d$CHECK ((hidden_reason = ANY (ARRAY['admin'::text, 'post_removed'::text])))$d$),
    ('public.community_events', 'community_events_location_check', 'c', $d$CHECK ((char_length(location) <= 160))$d$),
    ('public.community_events', 'community_events_member_shape', 'c', $d$CHECK (((source_type <> 'member'::text) OR ((organizer_user_id IS NOT NULL) AND (source_key ~ '^[0-9a-f-]{36}$'::text) AND (page_url IS NULL) AND (register_url IS NULL) AND (registration_mode = 'discussion'::text) AND (title IS NULL) AND (title_en IS NULL) AND (occurrence_count = 1) AND (location IS NOT NULL) AND (location = btrim(regexp_replace(regexp_replace(location, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]'::text, ''::text, 'g'::text), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+'::text, ' '::text, 'g'::text), ' '::text)) AND ((char_length(location) >= 1) AND (char_length(location) <= 80)) AND ((status_note IS NULL) OR (status_note = btrim(regexp_replace(status_note, '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+'::text, ' '::text, 'g'::text), ' '::text))))))$d$),
    ('public.community_events', 'community_events_occurrence_count_check', 'c', $d$CHECK (((occurrence_count >= 1) AND (occurrence_count <= 400)))$d$),
    ('public.community_events', 'community_events_organizer_name_check', 'c', $d$CHECK (((char_length(organizer_name) >= 2) AND (char_length(organizer_name) <= 80)))$d$),
    ('public.community_events', 'community_events_organizer_user_id_fkey', 'f', $d$FOREIGN KEY (organizer_user_id) REFERENCES profiles(id) ON DELETE CASCADE$d$),
    ('public.community_events', 'community_events_page_url_check', 'c', $d$CHECK ((char_length(page_url) <= 500))$d$),
    ('public.community_events', 'community_events_partner_id_fkey', 'f', $d$FOREIGN KEY (partner_id) REFERENCES community_event_partners(id)$d$),
    ('public.community_events', 'community_events_partner_shape', 'c', $d$CHECK (((source_type <> 'partner'::text) OR ((partner_id IS NOT NULL) AND (consent_ref IS NOT NULL) AND (consent_ref ~ '^[A-Za-z0-9-]{3,40}$'::text) AND (page_url ~ '^https://'::text) AND ((register_url IS NULL) OR (register_url ~ '^https://'::text)) AND (registration_mode = ANY (ARRAY['external_link'::text, 'info_only'::text])) AND ((registration_mode = 'external_link'::text) = (register_url IS NOT NULL)) AND (COALESCE(summary, ''::text) <> ''::text) AND (organizer_user_id IS NULL))))$d$),
    ('public.community_events', 'community_events_pkey', 'p', $d$PRIMARY KEY (id)$d$),
    ('public.community_events', 'community_events_region_check', 'c', $d$CHECK ((region = 'cu'::text))$d$),
    ('public.community_events', 'community_events_register_url_check', 'c', $d$CHECK ((char_length(register_url) <= 500))$d$),
    ('public.community_events', 'community_events_registration_mode_check', 'c', $d$CHECK ((registration_mode = ANY (ARRAY['caaci_site'::text, 'info_only'::text, 'external_link'::text, 'calendar_page'::text, 'discussion'::text])))$d$),
    ('public.community_events', 'community_events_review_flag_check', 'c', $d$CHECK ((review_flag = ANY (ARRAY['title_says_cancelled'::text, 'source_time_changed_near_start'::text])))$d$),
    ('public.community_events', 'community_events_source_key_check', 'c', $d$CHECK (((char_length(source_key) >= 1) AND (char_length(source_key) <= 600)))$d$),
    ('public.community_events', 'community_events_source_type_check', 'c', $d$CHECK ((source_type = ANY (ARRAY['caaci'::text, 'partner'::text, 'campus'::text, 'member'::text])))$d$),
    ('public.community_events', 'community_events_source_unique', 'u', $d$UNIQUE (source_type, source_key)$d$),
    ('public.community_events', 'community_events_status_note_check', 'c', $d$CHECK (((char_length(status_note) >= 1) AND (char_length(status_note) <= 80)))$d$),
    ('public.community_events', 'community_events_summary_check', 'c', $d$CHECK ((char_length(summary) <= 280))$d$),
    ('public.community_events', 'community_events_summary_en_check', 'c', $d$CHECK ((char_length(summary_en) <= 280))$d$),
    ('public.community_events', 'community_events_time_order_check', 'c', $d$CHECK ((isfinite(starts_at) AND ((ends_at IS NULL) OR (isfinite(ends_at) AND (ends_at >= starts_at)))))$d$),
    ('public.community_events', 'community_events_time_zone_check', 'c', $d$CHECK ((time_zone = 'America/Chicago'::text))$d$),
    ('public.community_events', 'community_events_title_check', 'c', $d$CHECK ((char_length(title) <= 160))$d$),
    ('public.community_events', 'community_events_title_en_check', 'c', $d$CHECK ((char_length(title_en) <= 160))$d$),
    ('public.community_events', 'community_events_unavailable_check', 'c', $d$CHECK (((availability <> 'unavailable'::text) OR (missing_checks >= 2)))$d$),
    ('public.community_event_sync_state', 'community_event_sync_state_last_error_code_check', 'c', $d$CHECK ((last_error_code ~ '^[a-z0-9_]{1,40}$'::text))$d$),
    ('public.community_event_sync_state', 'community_event_sync_state_last_outcome_check', 'c', $d$CHECK ((last_outcome = ANY (ARRAY['ok'::text, 'partial'::text, 'failed'::text])))$d$),
    ('public.community_event_sync_state', 'community_event_sync_state_pkey', 'p', $d$PRIMARY KEY (source)$d$),
    ('public.community_event_sync_state', 'community_event_sync_state_source_check', 'c', $d$CHECK ((source = ANY (ARRAY['caaci'::text, 'campus'::text])))$d$)
    ) AS known(relation, constraint_name, kind, definition)
  LOOP
    SELECT pg_catalog.regexp_replace(pg_catalog.pg_get_constraintdef(c.oid), '\s+', ' ', 'g') INTO listed
      FROM pg_catalog.pg_constraint AS c
     WHERE c.conrelid = pg_catalog.to_regclass(expected.relation) AND c.conname = expected.constraint_name
       AND c.contype::text = expected.kind AND c.convalidated;
    IF listed IS DISTINCT FROM expected.definition THEN
      RAISE EXCEPTION 'community_member_events_constraint:%:%:%', expected.relation, expected.constraint_name, coalesce(listed, 'missing');
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.community_event_partners', 10, 1),
    ('public.community_events', 37, 4),
    ('public.community_event_sync_state', 4, 1)
    ) AS known(relation, constraints, policies)
  LOOP
    IF (SELECT pg_catalog.count(*) FROM pg_catalog.pg_constraint WHERE conrelid = pg_catalog.to_regclass(expected.relation)) <> expected.constraints
       OR (SELECT pg_catalog.count(*) FROM pg_catalog.pg_policy WHERE polrelid = pg_catalog.to_regclass(expected.relation)) <> expected.policies THEN
      RAISE EXCEPTION 'community_member_events_unexpected_constraint_or_policy:%', expected.relation;
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.community_event_partners', 'Anyone can view active partners', 'r', 'anon,authenticated', $d$(status = 'active'::text)$d$, $d$-$d$),
    ('public.community_events', 'Anyone can view visible events', 'r', 'anon,authenticated', $d$((availability = 'visible'::text) AND (COALESCE(ends_at, starts_at) >= (now() - '180 days'::interval)) AND ((partner_id IS NULL) OR (EXISTS ( SELECT 1 FROM community_event_partners partner WHERE ((partner.id = community_events.partner_id) AND (partner.status = 'active'::text))))) AND ((source_type <> 'member'::text) OR moderation_private.profile_content_visible(organizer_user_id)))$d$, $d$-$d$),
    ('public.community_events', 'Members can create own events', 'a', 'authenticated', $d$-$d$, $d$((source_type = 'member'::text) AND (organizer_user_id = ( SELECT auth.uid() AS uid)))$d$),
    ('public.community_events', 'Organizers can cancel own events', 'w', 'authenticated', $d$((source_type = 'member'::text) AND (organizer_user_id = ( SELECT auth.uid() AS uid)))$d$, $d$((source_type = 'member'::text) AND (organizer_user_id = ( SELECT auth.uid() AS uid)))$d$),
    ('public.community_events', 'Organizers can view own events', 'r', 'authenticated', $d$(organizer_user_id = ( SELECT auth.uid() AS uid))$d$, $d$-$d$),
    ('public.community_event_sync_state', 'Anyone can view sync state', 'r', 'anon,authenticated', $d$true$d$, $d$-$d$)
    ) AS known(relation, policy_name, command, roles, using_text, check_text)
  LOOP
    SELECT p.polcmd::text || '|' || p.polpermissive::text || '|' || (
             SELECT pg_catalog.string_agg(pg_catalog.pg_get_userbyid(r.role_id)::text, ',' ORDER BY pg_catalog.pg_get_userbyid(r.role_id)::text COLLATE "C")
               FROM pg_catalog.unnest(p.polroles) AS r(role_id))
           || '|' || pg_catalog.regexp_replace(coalesce(pg_catalog.pg_get_expr(p.polqual, p.polrelid), '-'), '\s+', ' ', 'g')
           || '|' || pg_catalog.regexp_replace(coalesce(pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid), '-'), '\s+', ' ', 'g') INTO listed
      FROM pg_catalog.pg_policy AS p
     WHERE p.polrelid = pg_catalog.to_regclass(expected.relation) AND p.polname = expected.policy_name;
    IF listed IS DISTINCT FROM expected.command || '|true|' || expected.roles || '|' || expected.using_text || '|' || expected.check_text THEN
      RAISE EXCEPTION 'community_member_events_policy:%:%:%', expected.relation, expected.policy_name, coalesce(listed, 'missing');
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.community_event_partners', 'anon', 'SELECT', 'allowed_link_hosts,id,name_en,name_zh,slug,status'),
    ('public.community_event_partners', 'anon', 'INSERT', ''),
    ('public.community_event_partners', 'anon', 'UPDATE', ''),
    ('public.community_event_partners', 'authenticated', 'SELECT', 'allowed_link_hosts,id,name_en,name_zh,slug,status'),
    ('public.community_event_partners', 'authenticated', 'INSERT', ''),
    ('public.community_event_partners', 'authenticated', 'UPDATE', ''),
    ('public.community_event_partners', 'service_role', 'SELECT', 'allowed_link_hosts,consent_recorded_on,consent_ref,contact_role,created_at,id,name_en,name_zh,revoked_at,slug,status,updated_at'),
    ('public.community_event_partners', 'service_role', 'INSERT', ''),
    ('public.community_event_partners', 'service_role', 'UPDATE', ''),
    ('public.community_events', 'anon', 'SELECT', 'all_day,availability,cancelled_at,created_at,discussion_post_id,duplicate_of,ends_at,id,location,occurrence_count,organizer_name,organizer_user_id,page_url,partner_id,previous_starts_at,region,register_url,registration_mode,registration_open,revision,schedule_changed_at,source_key,source_type,starts_at,status_note,summary,summary_en,takes_registrations,time_zone,title,title_en,updated_at'),
    ('public.community_events', 'anon', 'INSERT', ''),
    ('public.community_events', 'anon', 'UPDATE', ''),
    ('public.community_events', 'authenticated', 'SELECT', 'all_day,availability,cancelled_at,created_at,discussion_post_id,duplicate_of,ends_at,id,location,occurrence_count,organizer_name,organizer_user_id,page_url,partner_id,previous_starts_at,region,register_url,registration_mode,registration_open,revision,schedule_changed_at,source_key,source_type,starts_at,status_note,summary,summary_en,takes_registrations,time_zone,title,title_en,updated_at'),
    ('public.community_events', 'authenticated', 'INSERT', 'discussion_post_id,ends_at,location,organizer_user_id,registration_mode,source_key,source_type,starts_at'),
    ('public.community_events', 'authenticated', 'UPDATE', 'cancelled_at,status_note'),
    ('public.community_events', 'service_role', 'SELECT', 'all_day,availability,cancelled_at,consent_ref,content_hash,created_at,created_by,discussion_post_id,duplicate_of,ends_at,first_seen_at,hidden_reason,id,last_checked_at,last_seen_at,location,missing_checks,missing_since,occurrence_count,organizer_name,organizer_user_id,page_url,partner_id,previous_starts_at,region,register_url,registration_mode,registration_open,review_flag,revision,schedule_changed_at,source_key,source_type,source_updated_at,starts_at,status_note,summary,summary_en,takes_registrations,time_zone,title,title_en,updated_at'),
    ('public.community_events', 'service_role', 'INSERT', ''),
    ('public.community_events', 'service_role', 'UPDATE', ''),
    ('public.community_event_sync_state', 'anon', 'SELECT', 'last_attempt_at,last_error_code,last_outcome,last_success_at,source'),
    ('public.community_event_sync_state', 'anon', 'INSERT', ''),
    ('public.community_event_sync_state', 'anon', 'UPDATE', ''),
    ('public.community_event_sync_state', 'authenticated', 'SELECT', 'last_attempt_at,last_error_code,last_outcome,last_success_at,source'),
    ('public.community_event_sync_state', 'authenticated', 'INSERT', ''),
    ('public.community_event_sync_state', 'authenticated', 'UPDATE', ''),
    ('public.community_event_sync_state', 'service_role', 'SELECT', 'last_attempt_at,last_error_code,last_outcome,last_success_at,source'),
    ('public.community_event_sync_state', 'service_role', 'INSERT', ''),
    ('public.community_event_sync_state', 'service_role', 'UPDATE', '')
    ) AS target(relation, role_name, privilege, columns)
  LOOP
    SELECT coalesce(pg_catalog.string_agg(a.attname::text, ',' ORDER BY a.attname::text COLLATE "C"), '') INTO listed
      FROM pg_catalog.pg_attribute AS a
     WHERE a.attrelid = pg_catalog.to_regclass(expected.relation)
       AND a.attnum > 0 AND NOT a.attisdropped
       AND pg_catalog.has_column_privilege(expected.role_name, a.attrelid, a.attnum, expected.privilege);
    IF listed IS DISTINCT FROM expected.columns THEN
      RAISE EXCEPTION 'community_member_events_column_privileges:%:%:%:%', expected.relation, expected.role_name, expected.privilege, listed;
    END IF;
  END LOOP;

  -- 2a. The member channel is granted only to authenticated, and creation
  --     is controlled by the private switch. Visitors cannot write events.
  IF NOT pg_catalog.has_function_privilege('authenticated', 'public.create_member_event(uuid,text,text,jsonb)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('anon', 'public.create_member_event(uuid,text,text,jsonb)', 'EXECUTE')
     OR pg_catalog.has_function_privilege('service_role', 'public.create_member_event(uuid,text,text,jsonb)', 'EXECUTE')
     OR pg_catalog.has_any_column_privilege('anon', 'public.community_events', 'INSERT')
     OR pg_catalog.has_any_column_privilege('anon', 'public.community_events', 'UPDATE') THEN
    RAISE EXCEPTION 'community_member_events_member_channel_grants';
  END IF;

  -- 2b. None of the three tables is published: no change of an event, a
  --     partner or the sync state is pushed to clients.
  SELECT pg_catalog.string_agg(published.pubname::text || ':' || published.tablename::text, ','
           ORDER BY published.pubname::text COLLATE "C", published.tablename::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_publication_tables AS published
   WHERE published.schemaname = 'public'
     AND published.tablename IN ('community_events', 'community_event_partners', 'community_event_sync_state');
  IF listed IS NOT NULL THEN
    RAISE EXCEPTION 'community_member_events_published:%', listed;
  END IF;

  -- 2c. One owner-only switch row; report its value without judging it.
  IF pg_catalog.to_regclass('private.community_member_event_config') IS NULL THEN
    RAISE EXCEPTION 'community_member_events_switch_table_missing';
  END IF;
  SELECT pg_catalog.string_agg(a.attname::text || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text
           || ':' || coalesce(pg_catalog.pg_get_expr(d.adbin, d.adrelid), ''), ',' ORDER BY a.attnum) INTO listed
    FROM pg_catalog.pg_attribute AS a
    LEFT JOIN pg_catalog.pg_attrdef AS d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
   WHERE a.attrelid = 'private.community_member_event_config'::pg_catalog.regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF listed IS DISTINCT FROM 'singleton:boolean:true:true,enabled:boolean:true:false' THEN
    RAISE EXCEPTION 'community_member_events_switch_table_columns:%', listed;
  END IF;
  SELECT pg_catalog.string_agg(c.contype::text || ':' || pg_catalog.pg_get_constraintdef(c.oid), ' | '
           ORDER BY c.contype::text COLLATE "C" DESC) INTO listed
    FROM pg_catalog.pg_constraint AS c
   WHERE c.conrelid = 'private.community_member_event_config'::pg_catalog.regclass AND c.convalidated;
  IF listed IS DISTINCT FROM 'p:PRIMARY KEY (singleton) | c:CHECK (singleton)' THEN
    RAISE EXCEPTION 'community_member_events_switch_table_keys:%', listed;
  END IF;
  SELECT c.relrowsecurity::text || ':' || pg_catalog.pg_get_userbyid(c.relowner)::text
           || ':' || (SELECT pg_catalog.count(*) FROM pg_catalog.pg_policy AS p WHERE p.polrelid = c.oid)::text
           || ':' || (SELECT pg_catalog.count(*) FROM pg_catalog.aclexplode(c.relacl) AS entry WHERE entry.grantee <> c.relowner)::text
           || ':' || (SELECT pg_catalog.count(*) FROM pg_catalog.pg_trigger AS t WHERE t.tgrelid = c.oid AND NOT t.tgisinternal)::text INTO listed
    FROM pg_catalog.pg_class AS c
   WHERE c.oid = 'private.community_member_event_config'::pg_catalog.regclass;
  IF listed IS DISTINCT FROM 'true:postgres:0:0:0' THEN
    RAISE EXCEPTION 'community_member_events_switch_table_closed:%', listed;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.unnest(ARRAY['anon', 'authenticated', 'service_role']) AS api(role_name),
      pg_catalog.unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS denied(privilege)
    WHERE pg_catalog.has_table_privilege(api.role_name, 'private.community_member_event_config', denied.privilege)
  ) THEN
    RAISE EXCEPTION 'community_member_events_switch_table_privilege';
  END IF;
  IF (SELECT pg_catalog.count(*)
        FROM pg_catalog.pg_attribute AS a
        JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
        CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) AS entry
       WHERE a.attrelid = 'private.community_member_event_config'::pg_catalog.regclass
         AND a.attnum > 0 AND NOT a.attisdropped AND entry.grantee <> c.relowner) <> 0 THEN
    RAISE EXCEPTION 'community_member_events_switch_table_column_acl';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.unnest(ARRAY['anon', 'authenticated', 'service_role']) AS api(role_name)
    WHERE pg_catalog.has_any_column_privilege(api.role_name, 'private.community_member_event_config', 'SELECT,INSERT,UPDATE,REFERENCES')
  ) THEN
    RAISE EXCEPTION 'community_member_events_switch_table_column_privilege';
  END IF;
  SELECT pg_catalog.count(*)::text || ':' || coalesce(pg_catalog.bool_and(switch.singleton)::text, 'none') INTO listed
    FROM private.community_member_event_config AS switch;
  IF listed IS DISTINCT FROM '1:true' THEN
    RAISE EXCEPTION 'community_member_events_switch_row:%', listed;
  END IF;
  RAISE NOTICE 'community_member_events_switch|enabled=%',
    (SELECT switch.enabled FROM private.community_member_event_config AS switch);

  -- 3. Indexes, by definition.
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.community_events_list_idx', $d$(region, starts_at, id) WHERE ((availability = 'visible'::text) AND (duplicate_of IS NULL))$d$),
    ('public.community_events_organizer_idx', $d$(organizer_user_id, starts_at) WHERE (source_type = 'member'::text)$d$),
    ('public.community_events_campus_check_idx', $d$(last_checked_at NULLS FIRST) WHERE ((source_type = 'campus'::text) AND (availability <> 'hidden'::text))$d$)
    ) AS target(index_name, definition)
  LOOP
    SELECT pg_catalog.pg_get_indexdef(i.indexrelid) INTO listed
      FROM pg_catalog.pg_index AS i
     WHERE i.indexrelid = pg_catalog.to_regclass(expected.index_name) AND i.indisvalid AND i.indisready;
    IF listed IS NULL OR pg_catalog.right(listed, pg_catalog.length(expected.definition)) <> expected.definition THEN
      RAISE EXCEPTION 'community_member_events_index:%:%', expected.index_name, coalesce(listed, 'missing');
    END IF;
  END LOOP;

  -- 4. Triggers: five on the events table, one on topics, all enabled; the
  --    three column triggers fire for their columns only. The keyword filter
  --    of the place and the note (D-54 2k) sorts after the member guard, so a
  --    restricted member is told about the restriction first.
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.community_events', 'community_events_touch', 'public.update_updated_at()', 19, ''),
    ('public.community_events', 'community_events_schedule_change', 'private.community_events_schedule_change()', 19, ''),
    ('public.community_events', 'community_events_member_guard', 'private.community_events_member_guard()', 23, ''),
    ('public.community_events', 'community_events_moderate_text', 'private.community_events_moderate_text()', 23, 'location,status_note'),
    ('public.community_events', 'community_events_post_link', 'private.community_events_post_link()', 19, 'discussion_post_id'),
    ('public.posts', 'community_events_follow_topic', 'private.community_events_follow_topic()', 17, 'status')
    ) AS target(relation, trigger_name, routine, kind, of_column)
  LOOP
    SELECT coalesce((SELECT pg_catalog.string_agg(a.attname::text, ',' ORDER BY a.attname::text COLLATE "C")
                       FROM pg_catalog.pg_attribute AS a
                      WHERE a.attrelid = t.tgrelid AND a.attnum = ANY (t.tgattr::smallint[])), '') INTO listed
      FROM pg_catalog.pg_trigger AS t
     WHERE t.tgrelid = pg_catalog.to_regclass(expected.relation)
       AND t.tgname = expected.trigger_name AND NOT t.tgisinternal
       AND t.tgfoid = pg_catalog.to_regprocedure(expected.routine)
       AND t.tgtype::integer = expected.kind AND t.tgenabled::text = 'O' AND t.tgqual IS NULL;
    IF listed IS DISTINCT FROM expected.of_column THEN
      RAISE EXCEPTION 'community_member_events_trigger:%:%', expected.trigger_name, coalesce(listed, 'missing');
    END IF;
  END LOOP;
  IF (SELECT pg_catalog.count(*) FROM pg_catalog.pg_trigger
       WHERE tgrelid = 'public.community_events'::pg_catalog.regclass AND NOT tgisinternal) <> 5
     OR EXISTS (SELECT 1 FROM pg_catalog.pg_trigger
                 WHERE tgrelid IN ('public.community_event_partners'::pg_catalog.regclass, 'public.community_event_sync_state'::pg_catalog.regclass)
                   AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'community_member_events_unexpected_trigger';
  END IF;
  -- D-49: the restricted-account guard is where 20261114015420 put it and
  -- nowhere else. The member guard calls the same assertion for the two
  -- writes other people see, and a cancellation without a note stays open.
  IF (SELECT pg_catalog.count(*) FROM pg_catalog.pg_trigger
       WHERE tgfoid = pg_catalog.to_regprocedure('private.enforce_restricted_account_write()')
         AND NOT tgisinternal) <> 10 THEN
    RAISE EXCEPTION 'community_member_events_restricted_account_guard_count';
  END IF;

  -- 5. Administrator vocabularies and capability rows after the migration.
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.admin_mutation_requests', 'admin_mutation_requests_action_check', 'apply_ban,create_event_discussion,decide_appeal,delete_banner,hide_event,issue_token,lift_suspension,resolve_target_reports,restore_content,revoke_admin_tokens,revoke_token,set_post_category,set_post_featured,set_post_locked,set_post_official,set_post_pinned,takedown_content,unhide_event,update_report_status,upsert_banner'),
    ('public.admin_role_action_capabilities', 'admin_role_action_capabilities_action_check', 'apply_ban,create_event_discussion,decide_appeal,delete_banner,hide_event,issue_token,lift_suspension,resolve_target_reports,restore_content,revoke_admin_tokens,revoke_token,set_post_category,set_post_featured,set_post_locked,set_post_official,set_post_pinned,takedown_content,unhide_event,update_report_status,upload_banner,upsert_banner'),
    ('public.admin_audit_log', 'admin_audit_log_event_kind_check', 'actor_blocked,admin_login,admin_unauthorized,appeal_decided,appeal_more_information_requested,ban_applied,banner_changed,content_restored,content_takedown,event_discussion_created,event_hidden,event_unhidden,post_category_changed,post_featured_changed,post_lock_changed,post_official_changed,post_pin_changed,report_status_changed,support_email_claimed,suspension_lifted,token_issued,token_revoked')
    ) AS known(relation, constraint_name, vocabulary)
  LOOP
    SELECT pg_catalog.string_agg(accepted.value, ',' ORDER BY accepted.value COLLATE "C") INTO listed
      FROM pg_catalog.pg_constraint AS definition
      CROSS JOIN LATERAL (
        SELECT (pg_catalog.regexp_matches(
          pg_catalog.pg_get_constraintdef(definition.oid), '''([a-z_]+)''::text', 'g'
        ))[1] AS value
      ) AS accepted
     WHERE definition.conrelid = pg_catalog.to_regclass(expected.relation)
       AND definition.conname = expected.constraint_name
       AND definition.contype = 'c' AND definition.convalidated;
    IF listed IS DISTINCT FROM expected.vocabulary THEN
      RAISE EXCEPTION 'community_member_events_vocabulary:%:%', expected.constraint_name, coalesce(listed, 'missing');
    END IF;
  END LOOP;
  SELECT pg_catalog.string_agg(capability.admin_role || ':' || capability.action, ','
           ORDER BY (capability.admin_role || ':' || capability.action) COLLATE "C") INTO listed
    FROM public.admin_role_action_capabilities AS capability;
  IF listed IS DISTINCT FROM 'operator:apply_ban,operator:decide_appeal,operator:hide_event,operator:lift_suspension,operator:resolve_target_reports,operator:restore_content,operator:set_post_category,operator:set_post_locked,operator:takedown_content,operator:unhide_event,operator:update_report_status,owner:apply_ban,owner:create_event_discussion,owner:decide_appeal,owner:delete_banner,owner:hide_event,owner:issue_token,owner:lift_suspension,owner:resolve_target_reports,owner:restore_content,owner:revoke_admin_tokens,owner:revoke_token,owner:set_post_category,owner:set_post_featured,owner:set_post_locked,owner:set_post_official,owner:set_post_pinned,owner:takedown_content,owner:unhide_event,owner:update_report_status,owner:upload_banner,owner:upsert_banner,security_admin:revoke_admin_tokens,security_admin:revoke_token' THEN
    RAISE EXCEPTION 'community_member_events_capability_rows:%', listed;
  END IF;

  -- 5a. Every trigger on topics, by name and kind: the set PRECHECK read,
  --     plus the one this migration adds (community_events_follow_topic).
  --     Migration L adds enforce_post_translation_server_owned.
  SELECT pg_catalog.string_agg(t.tgname::text || ':' || t.tgtype::text, ',' ORDER BY t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
   WHERE t.tgrelid = 'public.posts'::pg_catalog.regclass AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'aa_restricted_account_write:19,authoritative_public_write_boundary:23,community_events_follow_topic:17,enforce_actor_posts:7,enforce_post_translation_server_owned:7,enqueue_moderation_media_cleanup:21,guard_moderation_status:19,invalidate_post_english:19,moderate_posts:23,queue_public_post_english:29,serialize_public_write_actor:7,set_posts_updated_at:19,trg_rl_posts_before_insert:7,validate_post_topic:23' THEN
    RAISE EXCEPTION 'community_member_events_topic_triggers:%', coalesce(listed, 'none');
  END IF;

  -- 6. Topics: what clients may read and write there is what it was.
  --    After migration L a member updates no column of a topic.
  FOR expected IN
    SELECT * FROM (VALUES
    ('public.posts', 'anon', 'SELECT', 'answered_at,category,comment_count,content,content_i18n,created_at,edited_at,id,image_dimensions,images,is_featured,is_official,is_pinned,last_activity_at,like_count,locked_at,region,source_lang,status,title,updated_at,user_id'),
    ('public.posts', 'authenticated', 'SELECT', 'answered_at,category,comment_count,content,content_i18n,created_at,edited_at,id,image_dimensions,images,is_featured,is_official,is_pinned,last_activity_at,like_count,locked_at,region,source_lang,status,title,updated_at,user_id'),
    ('public.posts', 'anon', 'INSERT', ''),
    ('public.posts', 'authenticated', 'INSERT', 'category,content,content_i18n,id,image_dimensions,images,source_lang,title,user_id'),
    ('public.posts', 'anon', 'UPDATE', ''),
    ('public.posts', 'authenticated', 'UPDATE', '')
    ) AS target(relation, role_name, privilege, columns)
  LOOP
    SELECT coalesce(pg_catalog.string_agg(a.attname::text, ',' ORDER BY a.attname::text COLLATE "C"), '') INTO listed
      FROM pg_catalog.pg_attribute AS a
     WHERE a.attrelid = pg_catalog.to_regclass(expected.relation)
       AND a.attnum > 0 AND NOT a.attisdropped
       AND pg_catalog.has_column_privilege(expected.role_name, a.attrelid, a.attnum, expected.privilege);
    IF listed IS DISTINCT FROM expected.columns THEN
      RAISE EXCEPTION 'community_member_events_column_privileges:%:%:%:%', expected.relation, expected.role_name, expected.privilege, listed;
    END IF;
  END LOOP;
END;
$verify$;
-- The checks of VERIFY_20261216144317_community_public_content_invisible.sql.
SET LOCAL search_path = pg_catalog;
DO $verify$
DECLARE
  expected record;
  routine record;
  listed text;
  raised boolean;
BEGIN
  -- The seven functions F issues: stored body, then owner and attributes, then the API roles that may execute them.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.public_content_judgment(text)', '0c6d97722697f0d736bdb12bf9f597ed', false, 'i', 'search_path=pg_catalog', ''),
    (2, 'private.assert_public_content_visible(text,text)', '7c41edd50114c890c790aac126104162', false, 'i', 'search_path=pg_catalog', ''),
    (3, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'f4a6618df1ec3103f289b73d087ef5a4', true, 's', 'search_path=pg_catalog', 'internal'),
    (4, 'private.enforce_public_write_payload_boundary()', '71a374b62c22e38b47394f8db7f4c86f', true, 'v', 'search_path=pg_catalog', 'internal'),
    (5, 'private.validate_post_topic()', 'f818db45b6dc7136989852c116f47719', true, 'v', 'search_path=pg_catalog', 'internal'),
    (6, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', '9e0ac3855972dc1e4272552b831bee51', false, 'v', 'search_path=""', 'service_role'),
    (7, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fda6d11208e98d2486cbf034bde43fd0', false, 'v', 'search_path=pg_catalog', 'service_role')
    ) AS known(ord, signature, body_md5, definer, volatility, settings, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5 INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'community_public_content_invisible_function_body:%:%', expected.signature, coalesce(routine.body_md5, 'missing');
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.public_content_judgment(text)', '0c6d97722697f0d736bdb12bf9f597ed', false, 'i', 'search_path=pg_catalog', ''),
    (2, 'private.assert_public_content_visible(text,text)', '7c41edd50114c890c790aac126104162', false, 'i', 'search_path=pg_catalog', ''),
    (3, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'f4a6618df1ec3103f289b73d087ef5a4', true, 's', 'search_path=pg_catalog', 'internal'),
    (4, 'private.enforce_public_write_payload_boundary()', '71a374b62c22e38b47394f8db7f4c86f', true, 'v', 'search_path=pg_catalog', 'internal'),
    (5, 'private.validate_post_topic()', 'f818db45b6dc7136989852c116f47719', true, 'v', 'search_path=pg_catalog', 'internal'),
    (6, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', '9e0ac3855972dc1e4272552b831bee51', false, 'v', 'search_path=""', 'service_role'),
    (7, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fda6d11208e98d2486cbf034bde43fd0', false, 'v', 'search_path=pg_catalog', 'service_role')
    ) AS known(ord, signature, body_md5, definer, volatility, settings, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef, p.provolatile::text AS volatility,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM expected.volatility OR routine.settings IS DISTINCT FROM expected.settings THEN
      RAISE EXCEPTION 'community_public_content_invisible_function_settings:%:%|%|%|%', expected.signature,
        routine.owner, routine.prosecdef, routine.volatility, routine.settings;
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.public_content_judgment(text)', '0c6d97722697f0d736bdb12bf9f597ed', false, 'i', 'search_path=pg_catalog', ''),
    (2, 'private.assert_public_content_visible(text,text)', '7c41edd50114c890c790aac126104162', false, 'i', 'search_path=pg_catalog', ''),
    (3, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'f4a6618df1ec3103f289b73d087ef5a4', true, 's', 'search_path=pg_catalog', 'internal'),
    (4, 'private.enforce_public_write_payload_boundary()', '71a374b62c22e38b47394f8db7f4c86f', true, 'v', 'search_path=pg_catalog', 'internal'),
    (5, 'private.validate_post_topic()', 'f818db45b6dc7136989852c116f47719', true, 'v', 'search_path=pg_catalog', 'internal'),
    (6, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', '9e0ac3855972dc1e4272552b831bee51', false, 'v', 'search_path=""', 'service_role'),
    (7, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fda6d11208e98d2486cbf034bde43fd0', false, 'v', 'search_path=pg_catalog', 'service_role')
    ) AS known(ord, signature, body_md5, definer, volatility, settings, api_roles) ORDER BY ord
  LOOP
    SELECT p.proacl INTO routine FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF routine.proacl IS NULL
       OR (expected.api_roles = 'internal' AND listed NOT IN ('', 'service_role'))
       OR (expected.api_roles <> 'internal' AND listed IS DISTINCT FROM expected.api_roles) THEN
      RAISE EXCEPTION 'community_public_content_invisible_function_grants:%:%', expected.signature, listed;
    END IF;
  END LOOP;
  -- Every trigger on the three tables, by name and kind: F adds and drops none.
  -- Migration L adds enforce_post_translation_server_owned to posts.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.posts', 'aa_restricted_account_write:19,authoritative_public_write_boundary:23,community_events_follow_topic:17,enforce_actor_posts:7,enforce_post_translation_server_owned:7,enqueue_moderation_media_cleanup:21,guard_moderation_status:19,invalidate_post_english:19,moderate_posts:23,queue_public_post_english:29,serialize_public_write_actor:7,set_posts_updated_at:19,trg_rl_posts_before_insert:7,validate_post_topic:23'),
    (2, 'public.post_comments', 'aa_restricted_account_write:19,authoritative_public_write_boundary:23,enforce_actor_post_comments:7,enforce_locked_post_reply:7,enforce_reply_target:7,invalidate_comment_english:19,moderate_post_comments:23,queue_public_comment_english:29,serialize_public_write_actor:7,trg_notify_post_comment:5,trg_notify_topic_reply:5,trg_post_comments_count:13,trg_rl_post_comments_before_insert:7'),
    (3, 'public.items', 'aa_restricted_account_write:19,apply_street_location_check:23,authoritative_public_write_boundary:23,enforce_actor_items:7,enqueue_moderation_media_cleanup:21,guard_listing_details:23,guard_moderation_status:19,item_deal_attribution_guard:19,item_lifecycle_guard_delete:11,item_lifecycle_guard_update:19,moderate_items:23,on_item_price_drop:17,on_item_sold:17,queue_listing_english_insert:5,queue_listing_english_update:17,serialize_public_write_actor:7,set_items_updated_at:19,sync_listing_search_insert:5,sync_listing_search_update:17,trg_block_currency_exchange:23,trg_notify_deal_buyer_on_sold:17,trg_notify_followers_on_new_item:5,trg_notify_saved_search_matches:5,trg_rl_items_before_insert:7')
    ) AS wanted(ord, relation, triggers) ORDER BY ord
  LOOP
    SELECT pg_catalog.string_agg(t.tgname::text || ':' || t.tgtype::text, ',' ORDER BY t.tgname::text COLLATE "C") INTO listed
      FROM pg_catalog.pg_trigger AS t
     WHERE t.tgrelid = pg_catalog.to_regclass(expected.relation) AND NOT t.tgisinternal;
    IF listed IS DISTINCT FROM expected.triggers THEN
      RAISE EXCEPTION 'community_public_content_invisible_triggers:%:%', expected.relation, coalesce(listed, 'none');
    END IF;
  END LOOP;
  -- What the two new functions answer: a judgment copy loses U+200D; the ends of Z_E's sixteen ranges, U+FEFF
  -- and U+3164 with a space read as invisible; a full stop, a letter and the code points next to the ranges do not.
  IF private.public_content_judgment(E'a\u200Db') IS DISTINCT FROM 'ab' THEN
    RAISE EXCEPTION 'community_public_content_invisible_probe:%', 'judgment a U+200D b';
  END IF;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'U+200B', E'\u200B', true),
    (2, 'U+E0041', U&'\+0E0041', true),
    (3, 'U+FEFF', E'\uFEFF', true),
    (4, 'U+3164 and a space', E'\u3164 ', true),
    (5, 'full stop', '.', false),
    (6, 'U+180A', U&'\+00180A', false),
    (7, 'letter a', 'a', false),
    (8, 'U+AD', pg_catalog.chr(173), true),
    (9, 'U+34F', pg_catalog.chr(847), true),
    (10, 'U+61C', pg_catalog.chr(1564), true),
    (11, 'U+115F', pg_catalog.chr(4447), true),
    (12, 'U+1160', pg_catalog.chr(4448), true),
    (13, 'U+17B4', pg_catalog.chr(6068), true),
    (14, 'U+17B5', pg_catalog.chr(6069), true),
    (15, 'U+180B', pg_catalog.chr(6155), true),
    (16, 'U+180F', pg_catalog.chr(6159), true),
    (17, 'U+200B', pg_catalog.chr(8203), true),
    (18, 'U+200F', pg_catalog.chr(8207), true),
    (19, 'U+202A', pg_catalog.chr(8234), true),
    (20, 'U+202E', pg_catalog.chr(8238), true),
    (21, 'U+2060', pg_catalog.chr(8288), true),
    (22, 'U+206F', pg_catalog.chr(8303), true),
    (23, 'U+3164', pg_catalog.chr(12644), true),
    (24, 'U+FE00', pg_catalog.chr(65024), true),
    (25, 'U+FE0F', pg_catalog.chr(65039), true),
    (26, 'U+FFA0', pg_catalog.chr(65440), true),
    (27, 'U+FFF0', pg_catalog.chr(65520), true),
    (28, 'U+FFF8', pg_catalog.chr(65528), true),
    (29, 'U+1BCA0', pg_catalog.chr(113824), true),
    (30, 'U+1BCA3', pg_catalog.chr(113827), true),
    (31, 'U+1D173', pg_catalog.chr(119155), true),
    (32, 'U+1D17A', pg_catalog.chr(119162), true),
    (33, 'U+E0000', pg_catalog.chr(917504), true),
    (34, 'U+E0FFF', pg_catalog.chr(921599), true),
    (35, 'U+180A', pg_catalog.chr(6154), false),
    (36, 'U+2070', pg_catalog.chr(8304), false),
    (37, 'U+FE10', pg_catalog.chr(65040), false),
    (38, 'U+FFA1', pg_catalog.chr(65441), false),
    (39, 'U+FFF9', pg_catalog.chr(65529), false),
    (40, 'U+1BCA4', pg_catalog.chr(113828), false),
    (41, 'U+1D172', pg_catalog.chr(119154), false),
    (42, 'U+1D17B', pg_catalog.chr(119163), false),
    (43, 'U+E1000', pg_catalog.chr(921600), false)
    ) AS probe(ord, label, input, invisible) ORDER BY ord
  LOOP
    BEGIN
      PERFORM private.assert_public_content_visible(expected.input, 'probe');
      raised := false;
    EXCEPTION WHEN SQLSTATE '22023' THEN
      raised := SQLERRM = 'public_write_boundary:probe_invisible';
    END;
    IF raised IS DISTINCT FROM expected.invisible THEN
      RAISE EXCEPTION 'community_public_content_invisible_probe:%', expected.label;
    END IF;
  END LOOP;
END
$verify$;
-- The checks of VERIFY_20261112120000_community_post_topics.sql.
DO $verify$
DECLARE
  role_name text;
  object_name text;
  routine record;
  column_list text;
  view_columns text[];
BEGIN
  SELECT pg_catalog.string_agg(
           attribute.attname || ':' || attribute.attnotnull::text || ':'
             || coalesce(pg_catalog.pg_get_expr(def.adbin, def.adrelid), ''),
           ',' ORDER BY attribute.attname)
    INTO column_list
    FROM pg_catalog.pg_attribute AS attribute
    LEFT JOIN pg_catalog.pg_attrdef AS def
      ON def.adrelid = attribute.attrelid AND def.adnum = attribute.attnum
   WHERE attribute.attrelid = 'public.posts'::regclass AND NOT attribute.attisdropped
     AND attribute.attname IN ('title', 'category', 'region');
  IF column_list IS DISTINCT FROM 'category:false:,region:true:''cu''::text,title:false:' THEN
    RAISE EXCEPTION 'community_topics_column_shape_invalid:%', column_list;
  END IF;

  FOREACH object_name IN ARRAY ARRAY[
    'posts_topic_metadata_check', 'posts_topic_body_check', 'posts_region_check'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint
                    WHERE conrelid = 'public.posts'::regclass AND conname = object_name
                      AND contype = 'c' AND convalidated) THEN
      RAISE EXCEPTION 'community_topics_constraint_missing:%', object_name;
    END IF;
  END LOOP;
  FOREACH object_name IN ARRAY ARRAY['public.idx_posts_category_feed', 'public.idx_posts_title_trgm'] LOOP
    IF pg_catalog.to_regclass(object_name) IS NULL THEN
      RAISE EXCEPTION 'community_topics_index_missing:%', object_name;
    END IF;
  END LOOP;

  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH object_name IN ARRAY ARRAY['title', 'category', 'region'] LOOP
      IF NOT pg_catalog.has_column_privilege(role_name, 'public.posts', object_name, 'SELECT') THEN
        RAISE EXCEPTION 'community_topics_select_missing:%:%', role_name, object_name;
      END IF;
    END LOOP;
    IF pg_catalog.has_column_privilege(role_name, 'public.posts', 'region', 'INSERT')
       OR pg_catalog.has_column_privilege(role_name, 'public.posts', 'region', 'UPDATE') THEN
      RAISE EXCEPTION 'community_topics_region_writable:%', role_name;
    END IF;
  END LOOP;
  IF pg_catalog.has_any_column_privilege('anon', 'public.posts', 'INSERT,UPDATE') THEN
    RAISE EXCEPTION 'community_topics_anon_writable';
  END IF;
  SELECT pg_catalog.string_agg(attname::text, ',' ORDER BY attname) INTO column_list
    FROM pg_catalog.pg_attribute
   WHERE attrelid = 'public.posts'::regclass AND attnum > 0 AND NOT attisdropped
     AND pg_catalog.has_column_privilege('authenticated', 'public.posts', attname, 'INSERT');
  IF column_list IS DISTINCT FROM
     'category,content,content_i18n,id,image_dimensions,images,source_lang,title,user_id' THEN
    RAISE EXCEPTION 'community_topics_insert_acl_drift:%', column_list;
  END IF;
  SELECT pg_catalog.string_agg(attname::text, ',' ORDER BY attname) INTO column_list
    FROM pg_catalog.pg_attribute
   WHERE attrelid = 'public.posts'::regclass AND attnum > 0 AND NOT attisdropped
     AND pg_catalog.has_column_privilege('authenticated', 'public.posts', attname, 'UPDATE');
  -- After migration L a member updates no column of a topic.
  IF column_list IS NOT NULL THEN
    RAISE EXCEPTION 'community_topics_update_acl_drift:%', column_list;
  END IF;

  SELECT * INTO routine FROM pg_catalog.pg_proc
   WHERE oid = pg_catalog.to_regprocedure(
     'public.search_community_posts(text[],text,integer,integer,text,text)');
  IF NOT FOUND OR routine.prosecdef
     OR NOT ('statement_timeout=3s' = ANY (routine.proconfig))
     OR NOT pg_catalog.has_function_privilege('anon', routine.oid, 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('authenticated', routine.oid, 'EXECUTE')
     OR EXISTS (SELECT 1 FROM pg_catalog.aclexplode(routine.proacl) AS acl
                 WHERE acl.grantee = 0) THEN
    RAISE EXCEPTION 'community_topics_search_rpc_contract_invalid';
  END IF;

  FOREACH object_name IN ARRAY ARRAY[
    'public.capture_report_target_snapshot()', 'public.admin_get_report_detail(uuid)'] LOOP
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF pg_catalog.has_function_privilege(role_name, object_name, 'EXECUTE') THEN
        RAISE EXCEPTION 'community_topics_evidence_function_exposed:%:%', object_name, role_name;
      END IF;
    END LOOP;
  END LOOP;
  IF NOT pg_catalog.has_function_privilege('service_role', 'public.admin_get_report_detail(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'community_topics_report_detail_service_role_missing';
  END IF;

  SELECT pg_catalog.array_agg(attname::text ORDER BY attnum) INTO view_columns
    FROM pg_catalog.pg_attribute
   WHERE attrelid = 'public.posts_visible'::regclass AND attnum > 0 AND NOT attisdropped;
  IF view_columns IS DISTINCT FROM ARRAY[
      'id', 'user_id', 'content', 'images', 'is_official', 'is_pinned', 'like_count',
      'comment_count', 'status', 'created_at', 'updated_at',
      'source_lang', 'title', 'category', 'region'] THEN
    RAISE EXCEPTION 'community_topics_posts_visible_columns:%', pg_catalog.array_to_string(view_columns, ',');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class
                  WHERE oid = 'public.posts_visible'::regclass
                    AND reloptions @> ARRAY['security_invoker=true', 'security_barrier=true']) THEN
    RAISE EXCEPTION 'community_topics_posts_visible_options';
  END IF;
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF NOT pg_catalog.has_table_privilege(role_name, 'public.posts_visible', 'SELECT') THEN
      RAISE EXCEPTION 'community_topics_posts_visible_select_missing:%', role_name;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_class AS relation, pg_catalog.aclexplode(relation.relacl) AS acl
              WHERE relation.oid = 'public.posts_visible'::regclass AND acl.grantee = 0) THEN
    RAISE EXCEPTION 'community_topics_posts_visible_public_grant';
  END IF;
END;
$verify$;
ROLLBACK;
