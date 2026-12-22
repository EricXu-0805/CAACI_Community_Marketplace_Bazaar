-- Read-only preflight. Run as postgres before 20261222182610_listing_sold_without_buyer.sql.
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
  -- 1. Migration H is already applied.
  IF pg_catalog.to_regclass('private.item_direct_sales') IS NOT NULL
     OR pg_catalog.to_regprocedure('public.mark_item_sold_without_buyer(uuid,uuid)') IS NOT NULL THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_precheck_already_applied';
  END IF;
  -- 2. The body H replaces (1), the function its new function calls (3) and the three whose locks it was ordered
  --    against (2, 4, 5) are the reviewed ones.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.guard_item_sale_attribution()', '354f545ade9ea1f08eb7a74642aecc42', false, 'v', ''),
    (2, 'public.mark_item_sold(uuid,uuid,uuid)', '06fdda34f500508d2fcbd74268c42526', true, 'v', 'authenticated'),
    (3, 'public.get_item_sale_candidates(uuid,uuid)', '37ad25075699537e8c144490c5ed97c1', true, 's', 'authenticated'),
    (4, 'public.respond_to_offer(uuid,text,uuid,numeric,text)', 'b762965ef122f0458af8f5c51f378dd2', true, 'v', 'authenticated'),
    (5, 'public.make_offer(uuid,numeric,uuid,text)', '1bbf7069e0ed4019eea3ee95019abb44', true, 'v', 'authenticated')
    ) AS known(ord, signature, body_md5, definer, volatility, api_roles) ORDER BY ord
  LOOP
    stored := NULL;
    SELECT pg_catalog.md5(p.prosrc) INTO stored
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF pg_catalog.to_regprocedure(expected.signature) IS NULL OR stored IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'listing_sold_without_buyer_precheck_drift:%', expected.signature;
    END IF;
  END LOOP;
  -- 3. Owner, attributes and the API roles that may execute each of the five.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.guard_item_sale_attribution()', '354f545ade9ea1f08eb7a74642aecc42', false, 'v', ''),
    (2, 'public.mark_item_sold(uuid,uuid,uuid)', '06fdda34f500508d2fcbd74268c42526', true, 'v', 'authenticated'),
    (3, 'public.get_item_sale_candidates(uuid,uuid)', '37ad25075699537e8c144490c5ed97c1', true, 's', 'authenticated'),
    (4, 'public.respond_to_offer(uuid,text,uuid,numeric,text)', 'b762965ef122f0458af8f5c51f378dd2', true, 'v', 'authenticated'),
    (5, 'public.make_offer(uuid,numeric,uuid,text)', '1bbf7069e0ed4019eea3ee95019abb44', true, 'v', 'authenticated')
    ) AS known(ord, signature, body_md5, definer, volatility, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef, p.provolatile::text AS volatility,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings, p.proacl INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM expected.volatility
       OR routine.settings IS DISTINCT FROM 'search_path=pg_catalog' OR routine.proacl IS NULL
       OR listed IS DISTINCT FROM expected.api_roles THEN
      RAISE EXCEPTION 'listing_sold_without_buyer_precheck_drift:settings:%', expected.signature;
    END IF;
  END LOOP;
  -- 4. The ledger the guard already reads, and the two tables the new ledger references.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.item_deals'),
    (2, 'public.items'),
    (3, 'public.profiles')
    ) AS wanted(ord, relation) ORDER BY ord
  LOOP
    IF pg_catalog.to_regclass(expected.relation) IS NULL THEN
      RAISE EXCEPTION 'listing_sold_without_buyer_precheck_drift:%', expected.relation;
    END IF;
  END LOOP;
  -- 5. The guard runs in its trigger, which is enabled.
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger AS t
     WHERE t.tgrelid = pg_catalog.to_regclass('public.items') AND t.tgname = 'item_deal_attribution_guard'
       AND t.tgfoid = pg_catalog.to_regprocedure('public.guard_item_sale_attribution()')
       AND NOT t.tgisinternal AND t.tgenabled = 'O'
  ) THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_precheck_drift:%', 'item_deal_attribution_guard';
  END IF;
  -- 6. Every trigger on public.items, by name and kind, is what the reviewed tree has.
  SELECT pg_catalog.string_agg(t.tgname::text || ':' || t.tgtype::text, ',' ORDER BY t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
   WHERE t.tgrelid = pg_catalog.to_regclass('public.items') AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'aa_restricted_account_write:19,apply_street_location_check:23,authoritative_public_write_boundary:23,enforce_actor_items:7,enqueue_moderation_media_cleanup:21,guard_listing_details:23,guard_moderation_status:19,item_deal_attribution_guard:19,item_lifecycle_guard_delete:11,item_lifecycle_guard_update:19,moderate_items:23,on_item_price_drop:17,on_item_sold:17,queue_listing_english_insert:5,queue_listing_english_update:17,serialize_public_write_actor:7,set_items_updated_at:19,sync_listing_search_insert:5,sync_listing_search_update:17,trg_block_currency_exchange:23,trg_notify_deal_buyer_on_sold:17,trg_notify_followers_on_new_item:5,trg_notify_saved_search_matches:5,trg_rl_items_before_insert:7' THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_precheck_drift:triggers:%', 'public.items';
  END IF;
END
$precheck$;
ROLLBACK;
