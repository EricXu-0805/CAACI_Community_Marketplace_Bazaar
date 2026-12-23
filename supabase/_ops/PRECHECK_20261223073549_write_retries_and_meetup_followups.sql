-- Read-only preflight. Run as postgres after VERIFY_20261223014707 and before 20261223073549_write_retries_and_meetup_followups.sql.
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
  -- 1. Migration K is already applied: the first body it replaces is the one K issues.
  SELECT pg_catalog.md5(p.prosrc) INTO stored
    FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure('public.rl_posts_before_insert()');
  IF stored = '7aecc81b9911dc0309bbae2545afe3c8' THEN
    RAISE EXCEPTION 'write_retries_and_meetup_followups_precheck_already_applied';
  END IF;
  -- 2. Migration J is applied: the block boundary has the body J issued.
  stored := NULL;
  SELECT pg_catalog.md5(p.prosrc) INTO stored
    FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure('public.enforce_chat_block_boundary()');
  IF stored IS DISTINCT FROM 'bf02004e65ba5a25a37fec7d0db4e6e1' THEN
    RAISE EXCEPTION 'write_retries_and_meetup_followups_precheck_missing_j';
  END IF;
  -- 3. The six bodies K replaces (1-6) are the ones it was written against, the ones staging and production hold
  --    (D-70 item 0), and so is the report detail the admin page keeps reading next to the list K adds (7).
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.rl_posts_before_insert()', '9a9c58f8ae22fc7785f85cead870e834'),
    (2, 'public.process_listing_notification_job(integer)', 'bee8499dcd3ffc8633865737cb26a3d3'),
    (3, 'public.make_offer(uuid,numeric,uuid,text)', '1bbf7069e0ed4019eea3ee95019abb44'),
    (4, 'public.respond_to_offer(uuid,text,uuid,numeric,text)', 'b762965ef122f0458af8f5c51f378dd2'),
    (5, 'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)', '353c3c3191ed8b96aeb5e3daedfe52da'),
    (6, 'public.seed_digest_reminders(integer,integer,integer)', '00fd09e3bee950f43b7d85aadb5efb44'),
    (7, 'public.admin_get_report_detail(uuid)', 'acaae3fedb31e79a867e7a685ad326b5')
    ) AS known(ord, signature, body_md5) ORDER BY ord
  LOOP
    stored := NULL;
    SELECT pg_catalog.md5(p.prosrc) INTO stored
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF pg_catalog.to_regprocedure(expected.signature) IS NULL OR stored IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'write_retries_and_meetup_followups_precheck_drift:%', expected.signature;
    END IF;
  END LOOP;
  -- 4. Owner and attributes of the six, which K states again, and their grants, which CREATE OR REPLACE keeps:
  --    exactly the API roles named may execute each; 'internal' means not PUBLIC, anon or authenticated.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.rl_posts_before_insert()', 'search_path=public', 'pg_catalog.trigger', 'internal'),
    (2, 'public.process_listing_notification_job(integer)', 'search_path=pg_catalog|statement_timeout=5s|lock_timeout=2s', 'pg_catalog.jsonb', 'service_role'),
    (3, 'public.make_offer(uuid,numeric,uuid,text)', 'search_path=pg_catalog', 'public.offers', 'authenticated'),
    (4, 'public.respond_to_offer(uuid,text,uuid,numeric,text)', 'search_path=pg_catalog', 'public.offers', 'authenticated'),
    (5, 'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)', 'search_path=pg_catalog', 'public.meetups', 'authenticated'),
    (6, 'public.seed_digest_reminders(integer,integer,integer)', 'search_path=pg_catalog', 'pg_catalog.jsonb', 'service_role')
    ) AS known(ord, signature, settings, result_type, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef, p.provolatile::text AS volatility,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings, p.proacl,
           (SELECT tn.nspname::text || '.' || t.typname::text FROM pg_catalog.pg_type AS t
              JOIN pg_catalog.pg_namespace AS tn ON tn.oid = t.typnamespace WHERE t.oid = p.prorettype) AS result_type
      INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS NOT TRUE
       OR routine.volatility IS DISTINCT FROM 'v' OR routine.settings IS DISTINCT FROM expected.settings
       OR routine.result_type IS DISTINCT FROM expected.result_type OR routine.proacl IS NULL
       OR (expected.api_roles = 'internal' AND listed NOT IN ('', 'service_role'))
       OR (expected.api_roles <> 'internal' AND listed IS DISTINCT FROM expected.api_roles) THEN
      RAISE EXCEPTION 'write_retries_and_meetup_followups_precheck_drift:settings:%', expected.signature;
    END IF;
  END LOOP;
  -- 5. No function has the name of the one K adds, whatever its arguments.
  SELECT pg_catalog.string_agg(p.oid::pg_catalog.regprocedure::text, ',' ORDER BY p.oid::pg_catalog.regprocedure::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.pronamespace = pg_catalog.to_regnamespace('public') AND p.proname = 'admin_list_target_reports';
  IF listed IS NOT NULL THEN
    RAISE EXCEPTION 'write_retries_and_meetup_followups_precheck_drift:function exists:%', listed;
  END IF;
  -- 6. The columns the added lines read, as schema.table.column:type.
  SELECT pg_catalog.string_agg(n.nspname || '.' || c.relname || '.' || a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod), ','
           ORDER BY (n.nspname || '.' || c.relname)::text COLLATE "C", a.attname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_attribute AS a
    JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
    JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
   WHERE a.attnum > 0 AND NOT a.attisdropped
     AND ((a.attrelid = pg_catalog.to_regclass('private.item_deals') AND a.attname IN ('conversation_id', 'item_id'))
       OR (a.attrelid = pg_catalog.to_regclass('public.items') AND a.attname IN ('description_i18n', 'title_i18n'))
       OR (a.attrelid = pg_catalog.to_regclass('public.offers') AND a.attname IN ('created_at', 'expires_at', 'note', 'parent_offer_id', 'price'))
       OR (a.attrelid = pg_catalog.to_regclass('translation_private.listing_jobs') AND a.attname IN ('item_id')));
  IF listed IS DISTINCT FROM 'private.item_deals.conversation_id:uuid,private.item_deals.item_id:uuid,public.items.description_i18n:jsonb,public.items.title_i18n:jsonb,public.offers.created_at:timestamp with time zone,public.offers.expires_at:timestamp with time zone,public.offers.note:text,public.offers.parent_offer_id:uuid,public.offers.price:numeric(10,2),translation_private.listing_jobs.item_id:uuid' THEN
    RAISE EXCEPTION 'write_retries_and_meetup_followups_precheck_drift:columns:%', coalesce(listed, 'none');
  END IF;
END
$precheck$;
ROLLBACK;
