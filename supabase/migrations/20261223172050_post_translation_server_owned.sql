-- D-71, migration L: the translations of a post are written by the server. A member publishes a post with its own
-- text only, and from then on the translation job alone writes posts.content_i18n. One column privilege is taken
-- back from members and one trigger with its own function is added: no table, row or index changes, and no existing
-- function, trigger, policy or other privilege does.
-- VERIFY_20261223172050_post_translation_server_owned.sql checks the result.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Migration K comes before L: the post limits must have the body K issued. Neither the function nor the trigger
-- added below may be there yet. The functions a new post passes on its way in and the job that writes the
-- translations must be the ones this migration was written against, with the triggers of posts and the column
-- privileges of the API roles as they stand after K, and the two columns the new function reads must be there.
DO $precheck$
DECLARE
  expected record;
  routine record;
  listed text;
BEGIN
  SELECT pg_catalog.string_agg(p.oid::pg_catalog.regprocedure::text, ',' ORDER BY p.oid::pg_catalog.regprocedure::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.pronamespace = pg_catalog.to_regnamespace('private') AND p.proname = 'enforce_post_translation_server_owned';
  IF listed IS NOT NULL THEN
    RAISE EXCEPTION 'post_translation_server_owned_function_exists:%', listed;
  END IF;
  SELECT pg_catalog.md5(p.prosrc) INTO listed
    FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure('public.rl_posts_before_insert()');
  IF listed IS DISTINCT FROM '7aecc81b9911dc0309bbae2545afe3c8' THEN
    RAISE EXCEPTION 'post_translation_server_owned_missing_k:%', coalesce(listed, 'missing');
  END IF;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.enforce_public_write_payload_boundary()', '69c9510d4a9a8d0d4ec7f90d549b9e7a', true, 'search_path=pg_catalog', 'pg_catalog.trigger'),
    (2, 'public.trg_enforce_actor()', '9f2166257b987ce4147e11eb4f441dbf', true, 'search_path=pg_catalog', 'pg_catalog.trigger'),
    (3, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'f4a6618df1ec3103f289b73d087ef5a4', true, 'search_path=pg_catalog', 'pg_catalog.void'),
    (4, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', '9e0ac3855972dc1e4272552b831bee51', false, 'search_path=""', 'pg_catalog.bool')
    ) AS known(ord, signature, body_md5, definer, settings, result_type) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5, pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
           (SELECT tn.nspname::text || '.' || t.typname::text FROM pg_catalog.pg_type AS t
              JOIN pg_catalog.pg_namespace AS tn ON tn.oid = t.typnamespace WHERE t.oid = p.prorettype) AS result_type
      INTO routine
      FROM pg_catalog.pg_proc AS p
     WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'post_translation_server_owned_drift:%:%', expected.signature, coalesce(routine.body_md5, 'missing');
    END IF;
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.settings IS DISTINCT FROM expected.settings OR routine.result_type IS DISTINCT FROM expected.result_type THEN
      RAISE EXCEPTION 'post_translation_server_owned_settings:%:%|%|%|%', expected.signature, routine.owner, routine.prosecdef,
        routine.settings, routine.result_type;
    END IF;
  END LOOP;
  -- The remaining bodies pinned by PRECHECK and carried forward by VERIFY.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fc9a21ef09f6d6bbaa292d72a79a3ddd'),
    (2, 'public.make_offer(uuid,numeric,uuid,text)', 'c8aac4363588760326680d528cb6fc33'),
    (3, 'public.respond_to_offer(uuid,text,uuid,numeric,text)', '09ba7920ed5fa6d9900e7e0c8b66f2ce'),
    (4, 'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)', 'e57f36342fa8fdb810c5b9ec6c3b9b09')
    ) AS known(ord, signature, body_md5) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) INTO listed
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF listed IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'post_translation_server_owned_drift:%:%', expected.signature, coalesce(listed, 'missing');
    END IF;
  END LOOP;
  -- Every trigger on posts, by name and kind. The one added below sorts right after enforce_actor_posts.
  SELECT pg_catalog.string_agg(t.tgname::text || ':' || t.tgtype::text, ',' ORDER BY t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
   WHERE t.tgrelid = pg_catalog.to_regclass('public.posts') AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'aa_restricted_account_write:19,authoritative_public_write_boundary:23,community_events_follow_topic:17,enforce_actor_posts:7,enqueue_moderation_media_cleanup:21,guard_moderation_status:19,invalidate_post_english:19,moderate_posts:23,queue_public_post_english:29,serialize_public_write_actor:7,set_posts_updated_at:19,trg_rl_posts_before_insert:7,validate_post_topic:23' THEN
    RAISE EXCEPTION 'post_translation_server_owned_triggers:%', coalesce(listed, 'none');
  END IF;
  -- What the API roles may write on posts, column by column: members hold the one UPDATE privilege taken back
  -- below through a grant to authenticated itself, and the job that writes the translations, which runs as
  -- service_role, holds its own.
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
      RAISE EXCEPTION 'post_translation_server_owned_privileges:%:%:%', expected.role_name, expected.privilege, listed;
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
    RAISE EXCEPTION 'post_translation_server_owned_privileges:grant:%', coalesce(listed, 'none');
  END IF;
  -- The columns the new function reads, as table.column:type.
  SELECT pg_catalog.string_agg(c.relname || '.' || a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod), ','
           ORDER BY a.attname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_attribute AS a
    JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
   WHERE a.attnum > 0 AND NOT a.attisdropped
     AND a.attrelid = pg_catalog.to_regclass('public.posts') AND a.attname IN ('content', 'content_i18n');
  IF listed IS DISTINCT FROM 'posts.content:text,posts.content_i18n:jsonb' THEN
    RAISE EXCEPTION 'post_translation_server_owned_columns:%', coalesce(listed, 'none');
  END IF;
END
$precheck$;

-- 1. posts.content_i18n is the server's to write: members keep no UPDATE privilege on it. Reading it, and sending
-- it with a new post, stay as they are.
REVOKE UPDATE (content_i18n) ON TABLE public.posts FROM authenticated;

-- 2. A member's new post carries its own text only: content_i18n is absent, or it holds exactly that text under
-- each language it names. The translations are written afterwards by the server. The shape of the map, its
-- languages and its limits stay with the write boundary, which runs first and is not changed here. A row written
-- without an end-user claim comes from the server itself and is not judged.
-- d71:fn:enforce_post_translation_server_owned:begin
CREATE FUNCTION private.enforce_post_translation_server_owned()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  -- The caller decides, never the owner of the row.
  IF auth.uid() IS NULL OR NEW.content_i18n IS NULL THEN
    RETURN NEW;
  END IF;
  IF pg_catalog.jsonb_typeof(NEW.content_i18n) = 'object' THEN
    PERFORM 1
       FROM pg_catalog.jsonb_each(NEW.content_i18n) AS entry
      WHERE pg_catalog.jsonb_typeof(entry.value) IS DISTINCT FROM 'string'
         OR (entry.value #>> '{}') IS DISTINCT FROM NEW.content;
    IF NOT FOUND THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'public_write_boundary:post_content_i18n_original_only'
    USING ERRCODE = '22023';
END
$function$;
-- d71:fn:enforce_post_translation_server_owned:end

REVOKE ALL ON FUNCTION private.enforce_post_translation_server_owned()
  FROM PUBLIC, anon, authenticated, service_role;

-- PostgreSQL runs the BEFORE INSERT triggers of a table in name order. This name sorts after
-- aa_restricted_account_write and right after enforce_actor_posts, so an account under a restriction is told about
-- the restriction first, and before the moderation, serialization and limit triggers.
CREATE TRIGGER enforce_post_translation_server_owned
  BEFORE INSERT ON public.posts
  FOR EACH ROW EXECUTE FUNCTION private.enforce_post_translation_server_owned();

COMMIT;
