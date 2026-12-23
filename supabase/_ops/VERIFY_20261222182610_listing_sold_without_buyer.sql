-- Read-only verification for 20261222182610_listing_sold_without_buyer.sql. Run as postgres.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $verify$
DECLARE
  expected record;
  routine record;
  ledger record;
  listed text;
  raised text;
BEGIN
  -- The two functions H issues: stored body, then owner and attributes, then the API roles that may execute them.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.mark_item_sold_without_buyer(uuid,uuid)', 'bee9c0c4d128026edd638ca728716775', true, 'v', 'public.items', 'authenticated'),
    (2, 'public.guard_item_sale_attribution()', '81821c658910a2320b93b84d40db1725', false, 'v', 'trigger', '')
    ) AS known(ord, signature, body_md5, definer, volatility, result_type, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5 INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'listing_sold_without_buyer_function_body:%:%', expected.signature, coalesce(routine.body_md5, 'missing');
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.mark_item_sold_without_buyer(uuid,uuid)', 'bee9c0c4d128026edd638ca728716775', true, 'v', 'public.items', 'authenticated'),
    (2, 'public.guard_item_sale_attribution()', '81821c658910a2320b93b84d40db1725', false, 'v', 'trigger', '')
    ) AS known(ord, signature, body_md5, definer, volatility, result_type, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef, p.provolatile::text AS volatility,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
           pg_catalog.format_type(p.prorettype, NULL) AS result_type INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM expected.volatility
       OR routine.settings IS DISTINCT FROM 'search_path=pg_catalog'
       OR routine.result_type IS DISTINCT FROM expected.result_type THEN
      RAISE EXCEPTION 'listing_sold_without_buyer_function_settings:%:%|%|%|%|%', expected.signature,
        routine.owner, routine.prosecdef, routine.volatility, routine.settings, routine.result_type;
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.mark_item_sold_without_buyer(uuid,uuid)', 'bee9c0c4d128026edd638ca728716775', true, 'v', 'public.items', 'authenticated'),
    (2, 'public.guard_item_sale_attribution()', '81821c658910a2320b93b84d40db1725', false, 'v', 'trigger', '')
    ) AS known(ord, signature, body_md5, definer, volatility, result_type, api_roles) ORDER BY ord
  LOOP
    SELECT p.proacl INTO routine FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF routine.proacl IS NULL OR listed IS DISTINCT FROM expected.api_roles THEN
      RAISE EXCEPTION 'listing_sold_without_buyer_function_grants:%:%', expected.signature, listed;
    END IF;
  END LOOP;
  -- The ledger: owner, row security enabled and forced with no policy, and no privilege for PUBLIC or an API role.
  SELECT pg_catalog.pg_get_userbyid(c.relowner)::text AS owner, c.relkind::text AS kind, c.relrowsecurity, c.relforcerowsecurity,
         (SELECT pg_catalog.count(*) FROM pg_catalog.pg_policy AS pol WHERE pol.polrelid = c.oid) AS policies,
         coalesce((SELECT pg_catalog.string_agg(DISTINCT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END, ',')
                     FROM pg_catalog.aclexplode(coalesce(c.relacl, pg_catalog.acldefault('r', c.relowner))) AS acl
                    WHERE acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role')), '') AS api_roles
    INTO ledger
    FROM pg_catalog.pg_class AS c WHERE c.oid = pg_catalog.to_regclass('private.item_direct_sales');
  IF NOT FOUND OR ledger.owner IS DISTINCT FROM 'postgres' OR ledger.kind IS DISTINCT FROM 'r'
     OR ledger.relrowsecurity IS NOT TRUE OR ledger.relforcerowsecurity IS NOT TRUE
     OR ledger.policies <> 0 OR ledger.api_roles <> '' THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_ledger_access:%|%|%|%|%|%', ledger.owner, ledger.kind,
      ledger.relrowsecurity, ledger.relforcerowsecurity, ledger.policies, ledger.api_roles;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute AS a
     WHERE a.attrelid = pg_catalog.to_regclass('private.item_direct_sales') AND a.attnum > 0 AND NOT a.attisdropped
       AND a.attacl IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_ledger_access:%', 'column privilege';
  END IF;
  -- Its columns, in order, as name:type:not-null.
  SELECT pg_catalog.string_agg(a.attname::text || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' ORDER BY a.attnum) INTO listed
    FROM pg_catalog.pg_attribute AS a
   WHERE a.attrelid = pg_catalog.to_regclass('private.item_direct_sales') AND a.attnum > 0 AND NOT a.attisdropped;
  IF listed IS DISTINCT FROM 'item_id:uuid:true,owner_id:uuid:false,confirmed_at:timestamp with time zone:true' THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_ledger_columns:%', coalesce(listed, 'none');
  END IF;
  -- Its constraints, by definition: one row per item, gone with the item; the owner link cleared with the account.
  SELECT pg_catalog.string_agg(con.contype::text || ':' || con.convalidated::text || ':' || pg_catalog.pg_get_constraintdef(con.oid), ' | ' ORDER BY con.contype::text COLLATE "C", pg_catalog.pg_get_constraintdef(con.oid) COLLATE "C") INTO listed
    FROM pg_catalog.pg_constraint AS con
   WHERE con.conrelid = pg_catalog.to_regclass('private.item_direct_sales') AND con.contype <> 'n';
  IF listed IS DISTINCT FROM 'f:true:FOREIGN KEY (item_id) REFERENCES public.items(id) ON DELETE CASCADE | f:true:FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE SET NULL | p:true:PRIMARY KEY (item_id)' THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_ledger_constraints:%', coalesce(listed, 'none');
  END IF;
  -- Each foreign key has a full btree index that leads with its column (VERIFY_20260719083511 asks this of every one).
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint AS fk
     WHERE fk.conrelid = pg_catalog.to_regclass('private.item_direct_sales') AND fk.contype = 'f'
       AND NOT EXISTS (
         SELECT 1 FROM pg_catalog.pg_index AS i
           JOIN pg_catalog.pg_class AS ic ON ic.oid = i.indexrelid
           JOIN pg_catalog.pg_am AS am ON am.oid = ic.relam
          WHERE i.indrelid = fk.conrelid AND i.indisvalid AND i.indisready AND i.indislive
            AND am.amname = 'btree' AND i.indpred IS NULL AND i.indexprs IS NULL
            AND (i.indkey::smallint[])[0] = fk.conkey[1]
       )
  ) OR pg_catalog.to_regclass('private.item_direct_sales_owner_id_idx') IS NULL THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_ledger_index:%', 'foreign key without a leading index';
  END IF;
  -- The guard still runs in its trigger; every trigger on public.items, by name and kind: H adds and drops none.
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger AS t
     WHERE t.tgrelid = pg_catalog.to_regclass('public.items') AND t.tgname = 'item_deal_attribution_guard'
       AND t.tgfoid = pg_catalog.to_regprocedure('public.guard_item_sale_attribution()')
       AND NOT t.tgisinternal AND t.tgenabled = 'O'
  ) THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_triggers:%:%', 'public.items', 'item_deal_attribution_guard';
  END IF;
  SELECT pg_catalog.string_agg(t.tgname::text || ':' || t.tgtype::text, ',' ORDER BY t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
   WHERE t.tgrelid = pg_catalog.to_regclass('public.items') AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'aa_restricted_account_write:19,apply_street_location_check:23,authoritative_public_write_boundary:23,enforce_actor_items:7,enqueue_moderation_media_cleanup:21,guard_listing_details:23,guard_moderation_status:19,item_deal_attribution_guard:19,item_lifecycle_guard_delete:11,item_lifecycle_guard_update:19,moderate_items:23,on_item_price_drop:17,on_item_sold:17,queue_listing_english_insert:5,queue_listing_english_update:17,serialize_public_write_actor:7,set_items_updated_at:19,sync_listing_search_insert:5,sync_listing_search_update:17,trg_block_currency_exchange:23,trg_notify_deal_buyer_on_sold:17,trg_notify_followers_on_new_item:5,trg_notify_saved_search_matches:5,trg_rl_items_before_insert:7' THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_triggers:%:%', 'public.items', coalesce(listed, 'none');
  END IF;
  -- What the new function answers a caller with no account: refused before anything is read or written.
  BEGIN
    PERFORM public.mark_item_sold_without_buyer(NULL, NULL);
    raised := 'none';
  EXCEPTION WHEN OTHERS THEN
    raised := SQLSTATE || ':' || SQLERRM;
  END;
  IF raised IS DISTINCT FROM '42501:not_authenticated' THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_probe:%', raised;
  END IF;
  RAISE NOTICE 'listing_sold_without_buyer_verified';
END
$verify$;
ROLLBACK;
