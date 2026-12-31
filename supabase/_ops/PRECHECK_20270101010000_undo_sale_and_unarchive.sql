-- Read-only preflight. Run as postgres before 20270101010000_undo_sale_and_unarchive.sql.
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
  -- 1. The migration is already applied.
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc
     WHERE pronamespace = pg_catalog.to_regnamespace('public')
       AND proname IN ('undoable_item_sale', 'undo_item_sale', 'unarchive_conversation')
  ) THEN
    RAISE EXCEPTION 'undo_sale_and_unarchive_precheck_already_applied';
  END IF;
  -- 2. The functions the new ones undo (1, 2), take turns with (3), pass (4, 5), call (6, 7), and whose notices they
  --    delete (8, 9), and the one whose lock they share (10): stored body, owner, attributes and the API roles that
  --    may execute each. Function 9 is stored with or without one blank line; both are the reviewed body.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.mark_item_sold(uuid,uuid,uuid)', '06fdda34f500508d2fcbd74268c42526', true, 'v', 'search_path=pg_catalog', 'authenticated'),
    (2, 'public.mark_item_sold_without_buyer(uuid,uuid)', 'bee9c0c4d128026edd638ca728716775', true, 'v', 'search_path=pg_catalog', 'authenticated'),
    (3, 'public.submit_transaction_rating(uuid,uuid,integer,text,uuid)', '7b42793c41dc26c0cbc0f98afa612d8d', true, 'v', 'search_path=pg_catalog', 'authenticated'),
    (4, 'public.guard_item_lifecycle_boundaries()', '40c67fed151eeaf3090748c1b74d4e4b', false, 'v', 'search_path=pg_catalog', 'service_role'),
    (5, 'public.guard_item_sale_attribution()', '81821c658910a2320b93b84d40db1725', false, 'v', 'search_path=pg_catalog', ''),
    (6, 'moderation_private.assert_posting_allowed(uuid)', 'bce717345cade3cf4d4656b20d5ae2df', true, 's', 'search_path=pg_catalog', ''),
    (7, 'private.enqueue_activity_notification(uuid,uuid,text,text,text,uuid,text)', 'fdb7928eb1930389cdd68173ea7f55eb', true, 'v', 'search_path=pg_catalog', ''),
    (8, 'public.notify_item_sold()', 'a0ff9ead03319ca74ebe3341a945f201', true, 'v', 'search_path=public', 'service_role'),
    (9, 'public.notify_deal_buyer_on_sold()', '34ac352fd70eb134308f074466cd79b1 e6b18df08c885de3a8db7ccd56b54cb3', true, 'v', 'search_path=pg_catalog', ''),
    (10, 'public.archive_conversation(uuid,uuid)', 'dadae16b9fda4f13cb8fd4ac497f3a2b', true, 'v', 'search_path=pg_catalog', 'authenticated')
    ) AS known(ord, signature, body_md5, definer, volatility, settings, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5, pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef,
           p.provolatile::text AS volatility, coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings, p.proacl INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND OR routine.body_md5 <> ALL (pg_catalog.string_to_array(expected.body_md5, ' ')) THEN
      RAISE EXCEPTION 'undo_sale_and_unarchive_precheck_drift:%', expected.signature;
    END IF;
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM expected.volatility
       OR routine.settings IS DISTINCT FROM expected.settings OR routine.proacl IS NULL
       OR listed IS DISTINCT FROM expected.api_roles THEN
      RAISE EXCEPTION 'undo_sale_and_unarchive_precheck_drift:settings:%', expected.signature;
    END IF;
  END LOOP;
  -- 3. The columns of the two sale ledgers and of the archive, in order, as name:type:not-null.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.item_deals', 'item_id:uuid:true,offer_id:uuid:false,conversation_id:uuid:false,owner_id:uuid:false,counterparty_id:uuid:false,agreed_price:numeric(10,2):true,accepted_at:timestamp with time zone:true,confirmed_at:timestamp with time zone:true'),
    (2, 'private.item_direct_sales', 'item_id:uuid:true,owner_id:uuid:false,confirmed_at:timestamp with time zone:true'),
    (3, 'public.conversation_archives', 'user_id:uuid:true,conversation_id:uuid:true,archived_at:timestamp with time zone:true')
    ) AS known(ord, relation, columns) ORDER BY ord
  LOOP
    SELECT pg_catalog.string_agg(a.attname::text || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' ORDER BY a.attnum) INTO listed
      FROM pg_catalog.pg_attribute AS a
     WHERE a.attrelid = pg_catalog.to_regclass(expected.relation) AND a.attnum > 0 AND NOT a.attisdropped;
    IF listed IS DISTINCT FROM expected.columns THEN
      RAISE EXCEPTION 'undo_sale_and_unarchive_precheck_drift:columns:%', expected.relation;
    END IF;
  END LOOP;
  -- 4. What the API roles may do with the archive: a member reads, and only a function writes for them.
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
    RAISE EXCEPTION 'undo_sale_and_unarchive_precheck_drift:grants:%', 'public.conversation_archives';
  END IF;
  -- 5. Every trigger on public.items, by name and kind, is what the reviewed tree has.
  SELECT pg_catalog.string_agg(t.tgname::text || ':' || t.tgtype::text, ',' ORDER BY t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
   WHERE t.tgrelid = pg_catalog.to_regclass('public.items') AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'aa_restricted_account_write:19,apply_street_location_check:23,authoritative_public_write_boundary:23,enforce_actor_items:7,enqueue_moderation_media_cleanup:21,guard_listing_details:23,guard_moderation_status:19,item_deal_attribution_guard:19,item_lifecycle_guard_delete:11,item_lifecycle_guard_update:19,moderate_items:23,on_item_price_drop:17,on_item_sold:17,queue_listing_english_insert:5,queue_listing_english_update:17,serialize_public_write_actor:7,set_items_updated_at:19,sync_listing_search_insert:5,sync_listing_search_update:17,trg_block_currency_exchange:23,trg_notify_deal_buyer_on_sold:17,trg_notify_followers_on_new_item:5,trg_notify_saved_search_matches:5,trg_rl_items_before_insert:7' THEN
    RAISE EXCEPTION 'undo_sale_and_unarchive_precheck_drift:triggers:%', 'public.items';
  END IF;
END
$precheck$;
ROLLBACK;
