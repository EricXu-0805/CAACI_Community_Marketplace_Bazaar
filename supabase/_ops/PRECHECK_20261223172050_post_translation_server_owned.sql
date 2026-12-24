-- Read-only preflight. Run as postgres after VERIFY_20261223073549 and before 20261223172050_post_translation_server_owned.sql.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  expected record;
  routine record;
  stored text;
  listed text;
BEGIN
  -- 1. Migration L is already applied: the function it adds is there, or its trigger is.
  IF pg_catalog.to_regprocedure('private.enforce_post_translation_server_owned()') IS NOT NULL
     OR EXISTS (SELECT 1 FROM pg_catalog.pg_trigger AS t
                 WHERE t.tgrelid = pg_catalog.to_regclass('public.posts') AND t.tgname = 'enforce_post_translation_server_owned'
                   AND NOT t.tgisinternal) THEN
    RAISE EXCEPTION 'post_translation_server_owned_precheck_already_applied';
  END IF;
  -- 2. Migration K is applied: the post limits have the body K issued.
  SELECT pg_catalog.md5(p.prosrc) INTO stored
    FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure('public.rl_posts_before_insert()');
  IF stored IS DISTINCT FROM '7aecc81b9911dc0309bbae2545afe3c8' THEN
    RAISE EXCEPTION 'post_translation_server_owned_precheck_missing_k';
  END IF;
  -- 3. The bodies L relies on, the ones it was written against (1-4): the write boundary, the account check that
  --    runs before the new trigger, the check of a translation map and the job that writes the translations.
  --    The ten D-71 item 0 bodies are checked in rows 1 and 5-13 against the reviewed chain.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.enforce_public_write_payload_boundary()', '69c9510d4a9a8d0d4ec7f90d549b9e7a'),
    (2, 'public.trg_enforce_actor()', '9f2166257b987ce4147e11eb4f441dbf'),
    (3, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'f4a6618df1ec3103f289b73d087ef5a4'),
    (4, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', '9e0ac3855972dc1e4272552b831bee51'),
    (5, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fc9a21ef09f6d6bbaa292d72a79a3ddd'),
    (6, 'public.make_offer(uuid,numeric,uuid,text)', 'c8aac4363588760326680d528cb6fc33'),
    (7, 'public.respond_to_offer(uuid,text,uuid,numeric,text)', '09ba7920ed5fa6d9900e7e0c8b66f2ce'),
    (8, 'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)', 'e57f36342fa8fdb810c5b9ec6c3b9b09'),
    (9, 'public.propose_meetup(uuid,text,timestamptz,uuid,text)', 'f12395a1a79372db206037846e552d84'),
    (10, 'public.reschedule_accepted_meetup(uuid,text,timestamptz,uuid,text)', '9dc04ae646fe8daeb64fc82c5100f550'),
    (11, 'public.release_notification_email_delivery(uuid,text)', 'bd4699084b7f287436eeae97e9e29a7e'),
    (12, 'public.capture_report_target_snapshot()', '299b759951355b171870963af375c3f8'),
    (13, 'public.handle_new_user()', '682952153ab8cf2f8bc4a3b72da23177')
    ) AS known(ord, signature, body_md5) ORDER BY ord
  LOOP
    stored := NULL;
    SELECT pg_catalog.md5(p.prosrc) INTO stored
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF pg_catalog.to_regprocedure(expected.signature) IS NULL OR stored IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'post_translation_server_owned_precheck_drift:%', expected.signature;
    END IF;
  END LOOP;
  -- 4. Owner, security, settings and result type of the four L relies on.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.enforce_public_write_payload_boundary()', true, 'search_path=pg_catalog', 'pg_catalog.trigger'),
    (2, 'public.trg_enforce_actor()', true, 'search_path=pg_catalog', 'pg_catalog.trigger'),
    (3, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', true, 'search_path=pg_catalog', 'pg_catalog.void'),
    (4, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', false, 'search_path=""', 'pg_catalog.bool')
    ) AS known(ord, signature, definer, settings, result_type) ORDER BY ord
  LOOP
    SELECT pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
           (SELECT tn.nspname::text || '.' || t.typname::text FROM pg_catalog.pg_type AS t
              JOIN pg_catalog.pg_namespace AS tn ON tn.oid = t.typnamespace WHERE t.oid = p.prorettype) AS result_type
      INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.settings IS DISTINCT FROM expected.settings OR routine.result_type IS DISTINCT FROM expected.result_type THEN
      RAISE EXCEPTION 'post_translation_server_owned_precheck_drift:settings:%', expected.signature;
    END IF;
  END LOOP;
  -- 5. No function has the name of the one L adds, whatever its arguments.
  SELECT pg_catalog.string_agg(p.oid::pg_catalog.regprocedure::text, ',' ORDER BY p.oid::pg_catalog.regprocedure::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.pronamespace = pg_catalog.to_regnamespace('private') AND p.proname = 'enforce_post_translation_server_owned';
  IF listed IS NOT NULL THEN
    RAISE EXCEPTION 'post_translation_server_owned_precheck_drift:function exists:%', listed;
  END IF;
  -- 6. Every trigger on posts, by name and kind, as they stand after K. The one L adds sorts right after
  --    enforce_actor_posts.
  SELECT pg_catalog.string_agg(t.tgname::text || ':' || t.tgtype::text, ',' ORDER BY t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
   WHERE t.tgrelid = pg_catalog.to_regclass('public.posts') AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'aa_restricted_account_write:19,authoritative_public_write_boundary:23,community_events_follow_topic:17,enforce_actor_posts:7,enqueue_moderation_media_cleanup:21,guard_moderation_status:19,invalidate_post_english:19,moderate_posts:23,queue_public_post_english:29,serialize_public_write_actor:7,set_posts_updated_at:19,trg_rl_posts_before_insert:7,validate_post_topic:23' THEN
    RAISE EXCEPTION 'post_translation_server_owned_precheck_drift:triggers:%', coalesce(listed, 'none');
  END IF;
  -- 7. What the API roles may write on posts, column by column: members still hold the one UPDATE privilege L takes
  --    back, through a grant to authenticated itself, and the job that writes the translations, which runs as
  --    service_role, holds its own.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'anon', 'INSERT', ''),
    (2, 'anon', 'UPDATE', ''),
    (3, 'authenticated', 'INSERT', 'category,content,content_i18n,id,image_dimensions,images,source_lang,title,user_id'),
    (4, 'authenticated', 'UPDATE', 'content_i18n')
    ) AS known(ord, role_name, privilege, columns) ORDER BY ord
  LOOP
    SELECT coalesce(pg_catalog.string_agg(a.attname::text, ',' ORDER BY a.attname::text COLLATE "C"), '') INTO listed
      FROM pg_catalog.pg_attribute AS a
     WHERE a.attrelid = pg_catalog.to_regclass('public.posts') AND a.attnum > 0 AND NOT a.attisdropped
       AND pg_catalog.has_column_privilege(expected.role_name, a.attrelid, a.attnum, expected.privilege);
    IF listed IS DISTINCT FROM expected.columns THEN
      RAISE EXCEPTION 'post_translation_server_owned_precheck_drift:privileges:%:%:%', expected.role_name, expected.privilege, listed;
    END IF;
  END LOOP;
  SELECT pg_catalog.string_agg(a.attname::text || ':' || pg_catalog.pg_get_userbyid(acl.grantee)::text || ':' || acl.privilege_type, ','
           ORDER BY a.attname::text COLLATE "C", acl.privilege_type COLLATE "C") INTO listed
    FROM pg_catalog.pg_attribute AS a
    CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) AS acl
   WHERE a.attrelid = pg_catalog.to_regclass('public.posts') AND a.attnum > 0 AND NOT a.attisdropped
     AND acl.privilege_type = 'UPDATE' AND acl.grantee <> 0
     AND pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated');
  IF listed IS DISTINCT FROM 'content_i18n:authenticated:UPDATE'
     OR pg_catalog.has_table_privilege('authenticated', 'public.posts', 'UPDATE')
     OR NOT pg_catalog.has_column_privilege('service_role', 'public.posts', 'content_i18n', 'UPDATE') THEN
    RAISE EXCEPTION 'post_translation_server_owned_precheck_drift:privileges:grant:%', coalesce(listed, 'none');
  END IF;
  -- 8. The columns the new function reads, as table.column:type.
  SELECT pg_catalog.string_agg(c.relname || '.' || a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod), ','
           ORDER BY a.attname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_attribute AS a
    JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
   WHERE a.attnum > 0 AND NOT a.attisdropped
     AND a.attrelid = pg_catalog.to_regclass('public.posts') AND a.attname IN ('content', 'content_i18n');
  IF listed IS DISTINCT FROM 'posts.content:text,posts.content_i18n:jsonb' THEN
    RAISE EXCEPTION 'post_translation_server_owned_precheck_drift:columns:%', coalesce(listed, 'none');
  END IF;
END
$precheck$;
ROLLBACK;
