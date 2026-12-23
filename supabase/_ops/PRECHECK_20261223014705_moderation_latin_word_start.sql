-- Read-only preflight. Run as postgres before 20261223014705_moderation_latin_word_start.sql.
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
  -- 1. Migration I is already applied: the keyword table has its column.
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute AS a
     WHERE a.attrelid = pg_catalog.to_regclass('public.moderation_keywords')
       AND a.attname = 'latin_confirm_pattern' AND a.attnum > 0 AND NOT a.attisdropped
  ) THEN
    RAISE EXCEPTION 'moderation_latin_word_start_precheck_already_applied';
  END IF;
  -- 2. The body I replaces (1) and the two functions its new body calls (2, 3) are the reviewed ones.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.content_moderation_check(text)', '7aa807339ff5f62844bcc42f150c70a8', true, 's', 'search_path=public'),
    (2, 'public.content_moderation_normalize(text)', 'ea879499d40a662863e0783cce0f29e3', false, 'i', 'search_path=pg_catalog'),
    (3, 'public.content_moderation_fold_han(text)', '58dad19365a33664c56c98551ec1cf96', false, 'i', '')
    ) AS known(ord, signature, body_md5, definer, volatility, settings) ORDER BY ord
  LOOP
    stored := NULL;
    SELECT pg_catalog.md5(p.prosrc) INTO stored
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF pg_catalog.to_regprocedure(expected.signature) IS NULL OR stored IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'moderation_latin_word_start_precheck_drift:%', expected.signature;
    END IF;
  END LOOP;
  -- 3. Owner and attributes of the three; the keyword filter itself may be executed by no client role.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.content_moderation_check(text)', '7aa807339ff5f62844bcc42f150c70a8', true, 's', 'search_path=public'),
    (2, 'public.content_moderation_normalize(text)', 'ea879499d40a662863e0783cce0f29e3', false, 'i', 'search_path=pg_catalog'),
    (3, 'public.content_moderation_fold_han(text)', '58dad19365a33664c56c98551ec1cf96', false, 'i', '')
    ) AS known(ord, signature, body_md5, definer, volatility, settings) ORDER BY ord
  LOOP
    SELECT pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef, p.provolatile::text AS volatility,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
           pg_catalog.format_type(p.prorettype, NULL) AS result_type, p.proacl INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM expected.volatility
       OR routine.settings IS DISTINCT FROM expected.settings
       OR routine.result_type IS DISTINCT FROM 'text' THEN
      RAISE EXCEPTION 'moderation_latin_word_start_precheck_drift:settings:%', expected.signature;
    END IF;
    IF expected.ord = 1 THEN
      listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
      IF routine.proacl IS NULL OR listed NOT IN ('', 'service_role') THEN
        RAISE EXCEPTION 'moderation_latin_word_start_precheck_drift:grants:%', expected.signature;
      END IF;
    END IF;
  END LOOP;
  -- 4. Every column of the keyword table, in order, as name:type:generated. Its rows are not read: a keyword that
  --    has been switched off does not fail this preflight.
  SELECT pg_catalog.string_agg(a.attname::text || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attgenerated::text, ',' ORDER BY a.attnum) INTO listed
    FROM pg_catalog.pg_attribute AS a
   WHERE a.attrelid = pg_catalog.to_regclass('public.moderation_keywords') AND a.attnum > 0 AND NOT a.attisdropped;
  IF listed IS DISTINCT FROM 'id:bigint:,keyword:text:,category:text:,severity:smallint:,active:boolean:,created_at:timestamp with time zone:,match_word_boundary:boolean:s,match_pattern:text:s' THEN
    RAISE EXCEPTION 'moderation_latin_word_start_precheck_drift:columns:%', coalesce(listed, 'missing');
  END IF;
END
$precheck$;
ROLLBACK;
