-- D-69, migration J: a block between two members stops new dealings in their conversations, not the closing of old
-- ones. After either side blocked the other, the seller can still delete a listing people have chatted about and mark
-- a listing with a pending offer as sold. Only the body of public.enforce_chat_block_boundary() changes; no trigger,
-- grant or other function does. VERIFY_20261223014707_block_boundary_allows_closing.sql checks the result.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- The body replaced below must be the one this migration was written against, the one
-- VERIFY_20261114015420_restricted_account_writes.sql pins, with its owner and attributes, still running in its six
-- triggers, and the columns the two new shapes read must be there.
DO $precheck$
DECLARE
  routine record;
  listed text;
BEGIN
  SELECT pg_catalog.md5(p.prosrc) AS body_md5, pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef,
         p.provolatile::text AS volatility, coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
         pg_catalog.format_type(p.prorettype, NULL) AS result_type
    INTO routine
    FROM pg_catalog.pg_proc AS p
   WHERE p.oid = pg_catalog.to_regprocedure('public.enforce_chat_block_boundary()');
  IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM '5e471e1bc792fe4d13e49e8179fbb3c3' THEN
    RAISE EXCEPTION 'block_boundary_allows_closing_boundary_drift:%', coalesce(routine.body_md5, 'missing');
  END IF;
  IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS NOT TRUE
     OR routine.volatility IS DISTINCT FROM 'v' OR routine.settings IS DISTINCT FROM 'search_path=pg_catalog'
     OR routine.result_type IS DISTINCT FROM 'trigger' THEN
    RAISE EXCEPTION 'block_boundary_allows_closing_boundary_settings:%|%|%|%|%', routine.owner, routine.prosecdef,
      routine.volatility, routine.settings, routine.result_type;
  END IF;
  -- Each trigger that runs it, as table:name:type:enabled:has a WHEN clause.
  SELECT pg_catalog.string_agg(pg_catalog.concat_ws(':', n.nspname || '.' || c.relname, t.tgname, t.tgtype, t.tgenabled,
           t.tgqual IS NOT NULL), ',' ORDER BY c.relname::text COLLATE "C", t.tgname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_trigger AS t
    JOIN pg_catalog.pg_class AS c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
   WHERE t.tgfoid = pg_catalog.to_regprocedure('public.enforce_chat_block_boundary()') AND NOT t.tgisinternal;
  IF listed IS DISTINCT FROM 'public.conversations:trg_chat_block_boundary:23:O:f,public.meetups:trg_chat_block_boundary:7:O:f,public.meetups:trg_chat_block_boundary_update:19:O:t,public.messages:trg_chat_block_boundary:7:O:f,public.messages:trg_chat_block_boundary_update:19:O:t,public.offers:trg_chat_block_boundary:23:O:f' THEN
    RAISE EXCEPTION 'block_boundary_allows_closing_boundary_triggers:%', coalesce(listed, 'none');
  END IF;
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
    RAISE EXCEPTION 'block_boundary_allows_closing_boundary_columns:%', coalesce(listed, 'none');
  END IF;
END
$precheck$;

-- The stored body with one block added right after the caller check: the two UPDATE shapes that pass. Every other line
-- is the body 20261114015420 issued. CREATE OR REPLACE keeps the owner and the grants: no API role may execute it.
-- d69:fn:enforce_chat_block_boundary:begin
CREATE OR REPLACE FUNCTION public.enforce_chat_block_boundary()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  caller uuid := auth.uid();
  buyer uuid;
  seller uuid;
  conversation_id_value uuid;
  item_owner uuid;
BEGIN
  IF caller IS NULL THEN
    RETURN NEW;
  END IF;

  -- A block stops new dealings between the two members; it does not stop an old one from being closed. Two UPDATE
  -- shapes pass here, before the participants and the block are looked up.
  IF TG_OP = 'UPDATE' THEN
    -- 1. What the ON DELETE SET NULL action of a deleted listing writes on a conversation, an offer or a meetup:
    --    item_id goes from a value to NULL, the listing it named is gone, and nothing else in the row changes.
    --    Clearing item_id while the listing exists, or pointing it at another listing, is not this shape.
    IF TG_TABLE_NAME IN ('conversations', 'offers', 'meetups') THEN
      IF OLD.item_id IS NOT NULL AND NEW.item_id IS NULL
         AND NOT EXISTS (SELECT 1 FROM public.items AS item WHERE item.id = OLD.item_id)
         AND (pg_catalog.to_jsonb(NEW) - 'item_id') IS NOT DISTINCT FROM
             (pg_catalog.to_jsonb(OLD) - 'item_id') THEN
        RETURN NEW;
      END IF;
    END IF;
    -- 2. What the two mark-sold functions write when a listing is sold: a pending offer becomes cancelled and
    --    nothing else in the row changes but updated_at.
    IF TG_TABLE_NAME = 'offers' THEN
      IF OLD.status = 'pending' AND NEW.status = 'cancelled'
         AND (pg_catalog.to_jsonb(NEW) - 'status' - 'updated_at') IS NOT DISTINCT FROM
             (pg_catalog.to_jsonb(OLD) - 'status' - 'updated_at') THEN
        RETURN NEW;
      END IF;
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'conversations' THEN
    buyer := NEW.buyer_id;
    seller := NEW.seller_id;

    IF TG_OP = 'UPDATE' AND NEW.is_direct IS DISTINCT FROM OLD.is_direct THEN
      RAISE EXCEPTION 'immutable_participant_fields' USING ERRCODE = '42501';
    END IF;
    IF TG_OP = 'INSERT' THEN
      IF NEW.is_direct THEN
        IF NEW.item_id IS NOT NULL OR buyer = seller OR caller <> buyer THEN
          RAISE EXCEPTION 'conversation_unavailable' USING ERRCODE = '42501';
        END IF;
        -- Both people must exist and be free of an active posting restriction.
        -- The answer comes from the action log, not the cached profile columns,
        -- and stays inside this non-callable trigger: the caller learns nothing
        -- about the other person's state (D-49).
        IF (SELECT count(*) FROM public.profiles p
            WHERE p.id IN (buyer, seller)
              AND public.is_posting_allowed(p.id)) <> 2 THEN
          RAISE EXCEPTION 'conversation_unavailable' USING ERRCODE = '42501';
        END IF;
      ELSE
        SELECT item.user_id INTO item_owner
        FROM public.items AS item
        WHERE item.id = NEW.item_id AND item.status <> 'deleted'::public.item_status;
        IF NEW.item_id IS NULL OR item_owner IS NULL OR item_owner <> seller THEN
          RAISE EXCEPTION 'invalid_conversation_item' USING ERRCODE = '42501';
        END IF;
      END IF;
    END IF;
  ELSE
    conversation_id_value := NEW.conversation_id;
    SELECT conversation.buyer_id, conversation.seller_id
      INTO buyer, seller
    FROM public.conversations AS conversation
    WHERE conversation.id = conversation_id_value;
  END IF;

  IF buyer IS NULL OR seller IS NULL OR caller NOT IN (buyer, seller) THEN
    RAISE EXCEPTION 'conversation_unavailable'
      USING ERRCODE = '42501';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      LEAST(buyer::text, seller::text) || ':' ||
      GREATEST(buyer::text, seller::text),
      0
    )
  );

  IF EXISTS (
    SELECT 1
    FROM public.blocks AS block_relation
    WHERE (block_relation.blocker_id = buyer AND block_relation.blocked_id = seller)
       OR (block_relation.blocker_id = seller AND block_relation.blocked_id = buyer)
  ) THEN
    -- One generic error deliberately hides block direction from the caller.
    RAISE EXCEPTION 'conversation_unavailable'
      USING ERRCODE = '42501';
  END IF;

  IF TG_TABLE_NAME = 'conversations' AND TG_OP = 'INSERT' THEN
    IF NEW.is_direct THEN
      -- Serialize starts across different peers as well as on the pair.
      PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('direct-start:' || caller::text, 0));
      IF (SELECT count(*) FROM public.conversations c WHERE c.is_direct AND c.buyer_id = caller AND c.created_at > now() - interval '1 minute') >= 10
         OR (SELECT count(*) FROM public.conversations c WHERE c.is_direct AND c.buyer_id = caller AND c.created_at > now() - interval '1 day') >= 100 THEN
        RAISE EXCEPTION 'rate_limit_conversations' USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END
$function$;
-- d69:fn:enforce_chat_block_boundary:end

COMMIT;
