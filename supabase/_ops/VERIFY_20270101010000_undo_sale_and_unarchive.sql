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
  -- Every trigger on public.items, whether it fires (O) and its whole definition: the migration changes none.
  SELECT pg_catalog.string_agg(CASE WHEN known.line IS NULL THEN 'found ' || held.line ELSE 'missing ' || known.line END, '; '
           ORDER BY coalesce(known.line, held.line) COLLATE "C") INTO listed
    FROM (VALUES
    ('O CREATE TRIGGER aa_restricted_account_write BEFORE UPDATE OF title, description, price, images, image_dimensions, location, category, listing_details, negotiable, condition, title_i18n, description_i18n, source_lang, location_check_token, status ON public.items FOR EACH ROW EXECUTE FUNCTION private.enforce_restricted_account_write()'),
    ('O CREATE TRIGGER apply_street_location_check BEFORE INSERT OR UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION private.apply_street_location_check()'),
    ('O CREATE TRIGGER authoritative_public_write_boundary BEFORE INSERT OR UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION private.enforce_public_write_payload_boundary()'),
    ('O CREATE TRIGGER enforce_actor_items BEFORE INSERT ON public.items FOR EACH ROW EXECUTE FUNCTION public.trg_enforce_actor()'),
    ('O CREATE TRIGGER enqueue_moderation_media_cleanup AFTER INSERT OR UPDATE OF status ON public.items FOR EACH ROW EXECUTE FUNCTION private.enqueue_moderation_media_cleanup()'),
    ('O CREATE TRIGGER guard_listing_details BEFORE INSERT OR UPDATE OF category, listing_details ON public.items FOR EACH ROW EXECUTE FUNCTION private.guard_listing_details()'),
    ('O CREATE TRIGGER guard_moderation_status BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION public.guard_moderation_status()'),
    ('O CREATE TRIGGER item_deal_attribution_guard BEFORE UPDATE OF status ON public.items FOR EACH ROW EXECUTE FUNCTION public.guard_item_sale_attribution()'),
    ('O CREATE TRIGGER item_lifecycle_guard_delete BEFORE DELETE ON public.items FOR EACH ROW EXECUTE FUNCTION public.guard_item_lifecycle_boundaries()'),
    ('O CREATE TRIGGER item_lifecycle_guard_update BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION public.guard_item_lifecycle_boundaries()'),
    ('O CREATE TRIGGER moderate_items BEFORE INSERT OR UPDATE OF title, description ON public.items FOR EACH ROW EXECUTE FUNCTION public.trg_moderate_items()'),
    ('O CREATE TRIGGER on_item_price_drop AFTER UPDATE OF price ON public.items FOR EACH ROW WHEN ((new.price < old.price)) EXECUTE FUNCTION public.notify_price_drop()'),
    ('O CREATE TRIGGER on_item_sold AFTER UPDATE OF status ON public.items FOR EACH ROW WHEN (((old.status = ANY (ARRAY[''active''::public.item_status, ''reserved''::public.item_status])) AND (new.status = ''sold''::public.item_status))) EXECUTE FUNCTION public.notify_item_sold()'),
    ('O CREATE TRIGGER queue_listing_english_insert AFTER INSERT ON public.items FOR EACH ROW EXECUTE FUNCTION translation_private.sync_listing_job()'),
    ('O CREATE TRIGGER queue_listing_english_update AFTER UPDATE ON public.items FOR EACH ROW WHEN ((((((old.title IS DISTINCT FROM new.title) OR (old.description IS DISTINCT FROM new.description)) OR (old.title_i18n IS DISTINCT FROM new.title_i18n)) OR (old.description_i18n IS DISTINCT FROM new.description_i18n)) OR (old.status IS DISTINCT FROM new.status))) EXECUTE FUNCTION translation_private.sync_listing_job()'),
    ('O CREATE TRIGGER serialize_public_write_actor BEFORE INSERT ON public.items FOR EACH ROW EXECUTE FUNCTION private.serialize_public_write_actor()'),
    ('O CREATE TRIGGER set_items_updated_at BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at()'),
    ('O CREATE TRIGGER sync_listing_search_insert AFTER INSERT ON public.items FOR EACH ROW EXECUTE FUNCTION search_private.sync_item_fields()'),
    ('O CREATE TRIGGER sync_listing_search_update AFTER UPDATE ON public.items FOR EACH ROW WHEN (((((((old.user_id IS DISTINCT FROM new.user_id) OR (old.title IS DISTINCT FROM new.title)) OR (old.title_i18n IS DISTINCT FROM new.title_i18n)) OR (old.description IS DISTINCT FROM new.description)) OR (old.description_i18n IS DISTINCT FROM new.description_i18n)) OR (old.listing_details IS DISTINCT FROM new.listing_details))) EXECUTE FUNCTION search_private.sync_item_fields()'),
    ('O CREATE TRIGGER trg_block_currency_exchange BEFORE INSERT OR UPDATE OF category ON public.items FOR EACH ROW EXECUTE FUNCTION public.block_currency_exchange_items()'),
    ('O CREATE TRIGGER trg_notify_deal_buyer_on_sold AFTER UPDATE OF status ON public.items FOR EACH ROW WHEN (((old.status = ANY (ARRAY[''active''::public.item_status, ''reserved''::public.item_status])) AND (new.status = ''sold''::public.item_status))) EXECUTE FUNCTION public.notify_deal_buyer_on_sold()'),
    ('O CREATE TRIGGER trg_notify_followers_on_new_item AFTER INSERT ON public.items FOR EACH ROW EXECUTE FUNCTION public.notify_followers_on_new_item()'),
    ('O CREATE TRIGGER trg_notify_saved_search_matches AFTER INSERT ON public.items FOR EACH ROW EXECUTE FUNCTION public.notify_saved_search_matches()'),
    ('O CREATE TRIGGER trg_rl_items_before_insert BEFORE INSERT ON public.items FOR EACH ROW EXECUTE FUNCTION public.rl_items_before_insert()')
    ) AS known(line)
    FULL JOIN (
      SELECT t.tgenabled::text || ' ' || pg_catalog.pg_get_triggerdef(t.oid) AS line
        FROM pg_catalog.pg_trigger AS t
       WHERE t.tgrelid = pg_catalog.to_regclass('public.items') AND NOT t.tgisinternal
    ) AS held USING (line)
   WHERE known.line IS NULL OR held.line IS NULL;
  IF listed IS NOT NULL THEN
    RAISE EXCEPTION 'undo_sale_and_unarchive_triggers:public.items:%', listed;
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
