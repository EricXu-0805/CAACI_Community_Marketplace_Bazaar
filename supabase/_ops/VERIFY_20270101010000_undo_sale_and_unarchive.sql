-- Read-only verification for 20270101010000_undo_sale_and_unarchive.sql. Run as postgres.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $verify$
DECLARE
  expected record;
  routine record;
  listed text;
  raised text;
BEGIN
  -- The three functions the migration adds: stored body, then owner, attributes and the names the client calls the
  -- arguments by, then the API roles that may execute them.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.undoable_item_sale(uuid,uuid)', 'e58f38fc5fed96a49c471a984492320d', 's', 'timestamp with time zone', 'p_item_id,expected_user_id_in'),
    (2, 'public.undo_item_sale(uuid,timestamp with time zone,uuid)', 'aee818ca253d1f47265bf789033a1f1a', 'v', 'public.items', 'p_item_id,confirmed_at_in,expected_user_id_in'),
    (3, 'public.unarchive_conversation(uuid,uuid)', '3319d936c41e6129cf8da2c8610f4a89', 'v', 'void', 'conversation_id_in,expected_user_id_in')
    ) AS known(ord, signature, body_md5, volatility, result_type, arguments) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5, pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef,
           p.provolatile::text AS volatility, coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
           pg_catalog.format_type(p.prorettype, NULL) AS result_type,
           pg_catalog.array_to_string(p.proargnames, ',') AS arguments, p.proacl INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'undo_sale_and_unarchive_function_body:%:%', expected.signature, coalesce(routine.body_md5, 'missing');
    END IF;
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM true
       OR routine.volatility IS DISTINCT FROM expected.volatility
       OR routine.settings IS DISTINCT FROM 'search_path=pg_catalog'
       OR routine.result_type IS DISTINCT FROM expected.result_type
       OR routine.arguments IS DISTINCT FROM expected.arguments THEN
      RAISE EXCEPTION 'undo_sale_and_unarchive_function_settings:%:%|%|%|%|%|%', expected.signature, routine.owner,
        routine.prosecdef, routine.volatility, routine.settings, routine.result_type, routine.arguments;
    END IF;
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF routine.proacl IS NULL OR listed IS DISTINCT FROM 'authenticated' THEN
      RAISE EXCEPTION 'undo_sale_and_unarchive_function_grants:%:%', expected.signature, listed;
    END IF;
  END LOOP;
  -- What the API roles may do with the archive: a member still reads only, and takes a row out through the function.
  SELECT pg_catalog.string_agg(held.privilege, ',' ORDER BY held.privilege COLLATE "C") INTO listed
    FROM (
      SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END || ':' || acl.privilege_type AS privilege, acl.grantee
        FROM pg_catalog.pg_class AS c CROSS JOIN LATERAL pg_catalog.aclexplode(c.relacl) AS acl
       WHERE c.oid = pg_catalog.to_regclass('public.conversation_archives')
      UNION ALL
      SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END || ':' || acl.privilege_type || '(' || a.attname::text || ')', acl.grantee
        FROM pg_catalog.pg_attribute AS a CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) AS acl
       WHERE a.attrelid = pg_catalog.to_regclass('public.conversation_archives') AND a.attnum > 0 AND NOT a.attisdropped
    ) AS held
   WHERE held.grantee = 0 OR pg_catalog.pg_get_userbyid(held.grantee)::text IN ('anon', 'authenticated', 'service_role');
  IF listed IS DISTINCT FROM 'authenticated:SELECT(archived_at),authenticated:SELECT(conversation_id),authenticated:SELECT(user_id),service_role:DELETE,service_role:INSERT,service_role:SELECT,service_role:UPDATE' THEN
    RAISE EXCEPTION 'undo_sale_and_unarchive_archive_grants:%', coalesce(listed, 'none');
  END IF;
  -- Every trigger on public.items, by name and kind: the migration adds and drops none.
  SELECT pg_catalog.string_agg(t.tgname::text || ':' || t.tgtype::text, ',' ORDER BY t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
   WHERE t.tgrelid = pg_catalog.to_regclass('public.items') AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'aa_restricted_account_write:19,apply_street_location_check:23,authoritative_public_write_boundary:23,enforce_actor_items:7,enqueue_moderation_media_cleanup:21,guard_listing_details:23,guard_moderation_status:19,item_deal_attribution_guard:19,item_lifecycle_guard_delete:11,item_lifecycle_guard_update:19,moderate_items:23,on_item_price_drop:17,on_item_sold:17,queue_listing_english_insert:5,queue_listing_english_update:17,serialize_public_write_actor:7,set_items_updated_at:19,sync_listing_search_insert:5,sync_listing_search_update:17,trg_block_currency_exchange:23,trg_notify_deal_buyer_on_sold:17,trg_notify_followers_on_new_item:5,trg_notify_saved_search_matches:5,trg_rl_items_before_insert:7' THEN
    RAISE EXCEPTION 'undo_sale_and_unarchive_triggers:%:%', 'public.items', coalesce(listed, 'none');
  END IF;
  -- What each function answers a caller with no account: refused before anything is read or written.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.undoable_item_sale(NULL, NULL)'),
    (2, 'public.undo_item_sale(NULL, NULL, NULL)'),
    (3, 'public.unarchive_conversation(NULL, NULL)')
    ) AS known(ord, call) ORDER BY ord
  LOOP
    BEGIN
      EXECUTE 'SELECT ' || expected.call;
      raised := 'none';
    EXCEPTION WHEN OTHERS THEN
      raised := SQLSTATE || ':' || SQLERRM;
    END;
    IF raised IS DISTINCT FROM '42501:not_authenticated' THEN
      RAISE EXCEPTION 'undo_sale_and_unarchive_probe:%:%', expected.call, raised;
    END IF;
  END LOOP;
  RAISE NOTICE 'undo_sale_and_unarchive_verified';
END
$verify$;
ROLLBACK;
