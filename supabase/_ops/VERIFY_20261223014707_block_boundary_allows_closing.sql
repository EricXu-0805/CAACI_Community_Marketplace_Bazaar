-- Read-only verification for 20261223014707_block_boundary_allows_closing.sql. Run as postgres.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $verify$
DECLARE
  expected record;
  routine record;
  listed text;
  held boolean;
BEGIN
  -- The function J issues: stored body, then owner and attributes, then the API roles that may execute it (none).
  -- From J on this file checks the function; VERIFY_20261114015420_restricted_account_writes.sql pins the body J
  -- replaced and stops at it.
  SELECT pg_catalog.md5(p.prosrc) AS body_md5, pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef,
         p.provolatile::text AS volatility, coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
         pg_catalog.format_type(p.prorettype, NULL) AS result_type, p.proacl INTO routine
    FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure('public.enforce_chat_block_boundary()');
  IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM 'bf02004e65ba5a25a37fec7d0db4e6e1' THEN
    RAISE EXCEPTION 'block_boundary_allows_closing_function_body:%:%', 'public.enforce_chat_block_boundary()', coalesce(routine.body_md5, 'missing');
  END IF;
  IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS NOT TRUE
     OR routine.volatility IS DISTINCT FROM 'v' OR routine.settings IS DISTINCT FROM 'search_path=pg_catalog'
     OR routine.result_type IS DISTINCT FROM 'trigger' THEN
    RAISE EXCEPTION 'block_boundary_allows_closing_function_settings:%:%|%|%|%|%', 'public.enforce_chat_block_boundary()',
      routine.owner, routine.prosecdef, routine.volatility, routine.settings, routine.result_type;
  END IF;
  listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
  IF routine.proacl IS NULL OR listed IS DISTINCT FROM '' THEN
    RAISE EXCEPTION 'block_boundary_allows_closing_function_grants:%:%', 'public.enforce_chat_block_boundary()', listed;
  END IF;
  -- The six triggers it runs in, each as table:name:type:enabled:has a WHEN clause: J adds, drops and changes none.
  SELECT pg_catalog.string_agg(pg_catalog.concat_ws(':', n.nspname || '.' || c.relname, t.tgname, t.tgtype, t.tgenabled,
           t.tgqual IS NOT NULL), ',' ORDER BY c.relname::text COLLATE "C", t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
    JOIN pg_catalog.pg_class AS c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
   WHERE t.tgfoid = pg_catalog.to_regprocedure('public.enforce_chat_block_boundary()') AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'public.conversations:trg_chat_block_boundary:23:O:f,public.meetups:trg_chat_block_boundary:7:O:f,public.meetups:trg_chat_block_boundary_update:19:O:t,public.messages:trg_chat_block_boundary:7:O:f,public.messages:trg_chat_block_boundary_update:19:O:t,public.offers:trg_chat_block_boundary:23:O:f' THEN
    RAISE EXCEPTION 'block_boundary_allows_closing_boundary_triggers:%', coalesce(listed, 'none');
  END IF;
  -- What each shape fires. A deleted listing clears item_id alone, and a sale writes status and updated_at of an
  -- offer: the enabled triggers on UPDATE with no column list or with one naming such a column, each as name:type.
  -- On offers and meetups the block boundary is the only one that runs before the row is written; on conversations
  -- trg_conv_flag_ownership, which lets the same cleared item_id through since 20260903013000, runs after it.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.conversations', 'item_id', 'guard_conversation_manual_unread:19,trg_chat_block_boundary:23,trg_conv_flag_ownership:19'),
    (2, 'public.offers', 'item_id', 'trg_chat_block_boundary:23'),
    (3, 'public.meetups', 'item_id', 'trg_chat_block_boundary_update:19'),
    (4, 'public.offers', 'status,updated_at', 'trg_chat_block_boundary:23,trg_clear_archives_offer_update:17')
    ) AS shape(ord, relation, written, fired) ORDER BY ord
  LOOP
    SELECT pg_catalog.string_agg(pg_catalog.concat_ws(':', tg.tgname, tg.tgtype), ',' ORDER BY tg.tgname::text COLLATE "C") INTO listed
      FROM pg_catalog.pg_trigger AS tg
     WHERE tg.tgrelid = pg_catalog.to_regclass(expected.relation) AND NOT tg.tgisinternal
       AND tg.tgenabled <> 'D' AND (tg.tgtype & 16) <> 0
       AND (coalesce(pg_catalog.array_length(tg.tgattr::smallint[], 1), 0) = 0
         OR EXISTS (SELECT 1 FROM pg_catalog.pg_attribute AS a
                     WHERE a.attrelid = tg.tgrelid AND NOT a.attisdropped
                       AND a.attname::text = ANY (pg_catalog.string_to_array(expected.written, ','))
                       AND a.attnum = ANY (tg.tgattr::smallint[])));
    IF listed IS DISTINCT FROM expected.fired THEN
      RAISE EXCEPTION 'block_boundary_allows_closing_triggers:%:%:%', expected.relation, expected.written, coalesce(listed, 'none');
    END IF;
  END LOOP;
  -- The columns the two shapes read, as table.column:type.
  SELECT pg_catalog.string_agg(c.relname || '.' || a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod), ','
           ORDER BY c.relname::text COLLATE "C", a.attname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_attribute AS a
    JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
   WHERE a.attnum > 0 AND NOT a.attisdropped
     AND ((a.attrelid = pg_catalog.to_regclass('public.conversations') AND a.attname = 'item_id')
       OR (a.attrelid = pg_catalog.to_regclass('public.meetups') AND a.attname = 'item_id')
       OR (a.attrelid = pg_catalog.to_regclass('public.offers') AND a.attname IN ('item_id', 'status', 'updated_at')));
  IF listed IS DISTINCT FROM 'conversations.item_id:uuid,meetups.item_id:uuid,offers.item_id:uuid,offers.status:text,offers.updated_at:timestamp with time zone' THEN
    RAISE EXCEPTION 'block_boundary_allows_closing_columns:%', coalesce(listed, 'none');
  END IF;
  -- The foreign key on item_id of each of the three tables, as table:delete action:update action:validated:
  -- referenced table. Each has one, and it clears item_id when its listing is deleted.
  SELECT pg_catalog.string_agg(pg_catalog.concat_ws(':', fk.conrelid::pg_catalog.regclass, fk.confdeltype, fk.confupdtype, fk.convalidated,
           fk.confrelid::pg_catalog.regclass), ',' ORDER BY fk.conrelid::pg_catalog.regclass::text COLLATE "C", fk.conname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_constraint AS fk
    JOIN pg_catalog.pg_attribute AS a ON a.attrelid = fk.conrelid AND a.attname = 'item_id' AND NOT a.attisdropped
   WHERE fk.contype = 'f' AND fk.conkey = ARRAY[a.attnum]
     AND fk.conrelid IN (pg_catalog.to_regclass('public.conversations'), pg_catalog.to_regclass('public.offers'), pg_catalog.to_regclass('public.meetups'));
  IF listed IS DISTINCT FROM 'public.conversations:n:a:t:public.items,public.meetups:n:a:t:public.items,public.offers:n:a:t:public.items' THEN
    RAISE EXCEPTION 'block_boundary_allows_closing_delete_action:%', coalesce(listed, 'none');
  END IF;
  -- No client role can send either shape itself: anon and authenticated hold no UPDATE on the columns the shapes
  -- write, item_id of the three tables and status of offers. The shapes reach these rows only through the delete
  -- action of a listing and through the two mark-sold functions.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'anon', 'public.conversations', 'item_id'),
    (2, 'anon', 'public.offers', 'item_id'),
    (3, 'anon', 'public.offers', 'status'),
    (4, 'anon', 'public.meetups', 'item_id'),
    (5, 'authenticated', 'public.conversations', 'item_id'),
    (6, 'authenticated', 'public.offers', 'item_id'),
    (7, 'authenticated', 'public.offers', 'status'),
    (8, 'authenticated', 'public.meetups', 'item_id')
    ) AS client(ord, role_name, relation, column_name) ORDER BY ord
  LOOP
    held := pg_catalog.has_column_privilege(expected.role_name, expected.relation, expected.column_name, 'UPDATE');
    IF held IS NOT FALSE THEN
      RAISE EXCEPTION 'block_boundary_allows_closing_client_writes:%.%:%', expected.relation, expected.column_name, expected.role_name;
    END IF;
  END LOOP;
  RAISE NOTICE 'block_boundary_allows_closing_verified';
END
$verify$;
ROLLBACK;
