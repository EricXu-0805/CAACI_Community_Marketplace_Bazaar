-- D-68, migration H: a seller can mark a listing that has no accepted offer as sold without naming a buyer. The sale
-- is recorded in private.item_direct_sales and never in private.item_deals, so it gives no rating authority and sends
-- no buyer notice; a listing with an accepted offer is refused. One table, one index, one new function and one
-- function body are written; no trigger is added or dropped. VERIFY_20261222182610_listing_sold_without_buyer.sql checks it.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- The guard body replaced below must be the one this migration was written against, still running in its trigger.
DO $precheck$
DECLARE
  stored text;
BEGIN
  SELECT pg_catalog.md5(routine.prosrc) INTO stored
    FROM pg_catalog.pg_proc AS routine
   WHERE routine.oid = pg_catalog.to_regprocedure('public.guard_item_sale_attribution()');
  IF stored IS DISTINCT FROM '354f545ade9ea1f08eb7a74642aecc42' THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_guard_drift:%', coalesce(stored, 'missing');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger AS t
     WHERE t.tgrelid = pg_catalog.to_regclass('public.items') AND t.tgname = 'item_deal_attribution_guard'
       AND t.tgfoid = pg_catalog.to_regprocedure('public.guard_item_sale_attribution()')
       AND NOT t.tgisinternal AND t.tgenabled = 'O'
  ) THEN
    RAISE EXCEPTION 'listing_sold_without_buyer_guard_trigger_missing';
  END IF;
END
$precheck$;

CREATE TABLE private.item_direct_sales (
  item_id uuid PRIMARY KEY
    REFERENCES public.items(id) ON DELETE CASCADE,
  owner_id uuid
    REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

COMMENT ON TABLE private.item_direct_sales IS
  'Private ledger of listings their owner marked sold without naming a buyer. A row names no counterparty and gives no rating authority; account deletion clears owner_id by FK SET NULL and item deletion cascades the row.';

ALTER TABLE private.item_direct_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.item_direct_sales FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.item_direct_sales
  FROM PUBLIC, anon, authenticated, service_role;

CREATE INDEX item_direct_sales_owner_id_idx
  ON private.item_direct_sales (owner_id);

-- Same refusals, error codes and grants as mark_item_sold. The item row is locked FOR NO KEY UPDATE, not FOR UPDATE:
-- respond_to_offer and make_offer insert rows that reference this item while they hold an offer row lock or a
-- conversation advisory lock, and those inserts take FOR KEY SHARE on the item, which FOR UPDATE would make wait on
-- this transaction while it waits on theirs. The listing's pending and accepted offers are then locked in id order,
-- and only after that are they judged, so an offer that exists when the locking starts cannot be accepted while the
-- listing is marked sold without a buyer.
-- d68:fn:mark_item_sold_without_buyer:begin
CREATE FUNCTION public.mark_item_sold_without_buyer(
  p_item_id uuid,
  expected_user_id_in uuid
)
RETURNS public.items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  caller_id uuid := auth.uid();
  selected_item public.items;
  existing_deal private.item_deals;
  existing_direct_sale private.item_direct_sales;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM caller_id THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;
  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'invalid_sale_selection' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO selected_item
  FROM public.items AS item
  WHERE item.id = p_item_id
  FOR NO KEY UPDATE;

  -- Do not reveal whether another account owns the supplied item UUID.
  IF selected_item.id IS NULL OR selected_item.user_id <> caller_id THEN
    RAISE EXCEPTION 'item_unavailable' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO existing_deal
  FROM private.item_deals AS deal
  WHERE deal.item_id = p_item_id;

  SELECT * INTO existing_direct_sale
  FROM private.item_direct_sales AS direct_sale
  WHERE direct_sale.item_id = p_item_id;

  IF selected_item.status = 'sold'::public.item_status THEN
    -- A response-lost retry returns the same row; a sale made through an offer keeps its attribution.
    IF existing_deal.item_id IS NULL
       AND existing_direct_sale.item_id IS NOT NULL
       AND existing_direct_sale.owner_id = caller_id THEN
      RETURN selected_item;
    END IF;
    RAISE EXCEPTION 'sale_already_attributed' USING ERRCODE = '55000';
  END IF;

  IF selected_item.status NOT IN (
    'active'::public.item_status,
    'reserved'::public.item_status
  ) THEN
    RAISE EXCEPTION 'item_unavailable_for_sale' USING ERRCODE = '55000';
  END IF;
  IF existing_deal.item_id IS NOT NULL
     OR existing_direct_sale.item_id IS NOT NULL THEN
    RAISE EXCEPTION 'sale_attribution_conflict' USING ERRCODE = '55000';
  END IF;

  PERFORM 1
  FROM public.offers AS listing_offer
  WHERE listing_offer.status IN ('pending', 'accepted')
    AND (
      listing_offer.item_id = p_item_id
      OR EXISTS (
        SELECT 1
        FROM public.conversations AS offer_conversation
        WHERE offer_conversation.id = listing_offer.conversation_id
          AND offer_conversation.item_id = p_item_id
      )
    )
  ORDER BY listing_offer.id
  FOR UPDATE OF listing_offer;

  -- Judged only now, with the locks held: the offers the owner could select through mark_item_sold.
  IF EXISTS (
    SELECT 1
    FROM public.get_item_sale_candidates(p_item_id, caller_id)
  ) THEN
    RAISE EXCEPTION 'accepted_offer_exists' USING ERRCODE = '55000';
  END IF;

  INSERT INTO private.item_direct_sales (
    item_id,
    owner_id,
    confirmed_at
  ) VALUES (
    p_item_id,
    caller_id,
    pg_catalog.statement_timestamp()
  );

  UPDATE public.offers AS open_offer
  SET status = 'cancelled',
      updated_at = pg_catalog.statement_timestamp()
  WHERE open_offer.status = 'pending'
    AND (
      open_offer.item_id = p_item_id
      OR EXISTS (
        SELECT 1
        FROM public.conversations AS offer_conversation
        WHERE offer_conversation.id = open_offer.conversation_id
          AND offer_conversation.item_id = p_item_id
      )
    );

  UPDATE public.items AS item
  SET status = 'sold'::public.item_status
  WHERE item.id = p_item_id
  RETURNING * INTO selected_item;

  IF selected_item.id IS NULL THEN
    RAISE EXCEPTION 'sale_status_update_failed' USING ERRCODE = '55000';
  END IF;

  -- notify_item_sold() owns favoritor notifications, and notify_deal_buyer_on_sold() finds no deal row and
  -- writes nothing. This RPC adds none, so the transition and an idempotent retry cannot double-notify.
  RETURN selected_item;
END
$function$;
-- d68:fn:mark_item_sold_without_buyer:end

REVOKE ALL ON FUNCTION public.mark_item_sold_without_buyer(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_item_sold_without_buyer(uuid, uuid)
  TO authenticated;

-- The stored body plus one alternative: a direct-sale row whose owner is the item owner. Direct sold transitions by
-- client roles still fail first, and a trusted write still needs one of the two ledger rows.
-- d68:fn:guard_item_sale_attribution:begin
CREATE OR REPLACE FUNCTION public.guard_item_sale_attribution()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status
     AND NEW.status = 'sold'::public.item_status THEN
    IF current_user IN ('anon', 'authenticated') THEN
      RAISE EXCEPTION 'mark_item_sold_rpc_required' USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM private.item_deals AS deal
      WHERE deal.item_id = NEW.id
        AND deal.owner_id = NEW.user_id
        AND deal.offer_id IS NOT NULL
        AND deal.conversation_id IS NOT NULL
        AND deal.counterparty_id IS NOT NULL
    ) AND NOT EXISTS (
      SELECT 1
      FROM private.item_direct_sales AS direct_sale
      WHERE direct_sale.item_id = NEW.id
        AND direct_sale.owner_id = NEW.user_id
    ) THEN
      RAISE EXCEPTION 'item_sale_attribution_required' USING ERRCODE = '55000';
    END IF;
  END IF;
  RETURN NEW;
END
$function$;
-- d68:fn:guard_item_sale_attribution:end

NOTIFY pgrst, 'reload schema';

COMMIT;
