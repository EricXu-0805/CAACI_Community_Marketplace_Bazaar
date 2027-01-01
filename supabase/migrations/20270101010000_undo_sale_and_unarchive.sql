-- For 48 hours the owner of a listing marked sold can put it back on sale, as long as nobody has rated the sale; and a
-- member can take a conversation out of their own archive. Three functions are added. No table, column, index, policy
-- or trigger is written and no existing function is replaced; the comment on private.item_deals is reworded, because
-- one of its rows can now go. VERIFY_20270101010000_undo_sale_and_unarchive.sql checks the result.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- The two sale functions whose rows are taken back, the two functions called below and the one whose lock is shared
-- must be the ones this migration was written against.
DO $precheck$
DECLARE
  expected record;
  stored text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc
     WHERE pronamespace = pg_catalog.to_regnamespace('public')
       AND proname IN ('undoable_item_sale', 'undo_item_sale', 'unarchive_conversation')
  ) THEN
    RAISE EXCEPTION 'undo_sale_and_unarchive_already_applied';
  END IF;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.mark_item_sold(uuid,uuid,uuid)', '06fdda34f500508d2fcbd74268c42526'),
    (2, 'public.mark_item_sold_without_buyer(uuid,uuid)', 'bee9c0c4d128026edd638ca728716775'),
    (3, 'moderation_private.assert_posting_allowed(uuid)', 'bce717345cade3cf4d4656b20d5ae2df'),
    (4, 'private.enqueue_activity_notification(uuid,uuid,text,text,text,uuid,text)', 'fdb7928eb1930389cdd68173ea7f55eb'),
    (5, 'public.archive_conversation(uuid,uuid)', 'dadae16b9fda4f13cb8fd4ac497f3a2b')
    ) AS known(ord, signature, body_md5) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(routine.prosrc) INTO stored
      FROM pg_catalog.pg_proc AS routine
     WHERE routine.oid = pg_catalog.to_regprocedure(expected.signature);
    IF stored IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'undo_sale_and_unarchive_drift:%:%', expected.signature, coalesce(stored, 'missing');
    END IF;
  END LOOP;
END
$precheck$;

COMMENT ON TABLE private.item_deals IS
  'Private sale-attribution ledger. A row is written with the sale and stays as written, unless the owner takes the sale back: that is possible for 48 hours while nobody has rated it, and deletes the row. Participant links are cleared by FK SET NULL on account/conversation deletion; item owner deletion cascades the whole row.';

-- The moment the listing's present sale was recorded, while that sale can still be taken back, else NULL. The page
-- hands the value back to undo_item_sale, so it stands for this one sale. A listing of somebody else answers like one
-- that was never sold.
CREATE FUNCTION public.undoable_item_sale(
  p_item_id uuid,
  expected_user_id_in uuid
)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  caller_id uuid := auth.uid();
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM caller_id THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;

  RETURN (
    SELECT coalesce(deal.confirmed_at, direct_sale.confirmed_at)
    FROM public.items AS item
    LEFT JOIN private.item_deals AS deal ON deal.item_id = item.id
    LEFT JOIN private.item_direct_sales AS direct_sale ON direct_sale.item_id = item.id
    WHERE item.id = p_item_id
      AND item.user_id = caller_id
      AND item.status = 'sold'::public.item_status
      AND coalesce(deal.confirmed_at, direct_sale.confirmed_at)
          > pg_catalog.statement_timestamp() - interval '48 hours'
      AND NOT EXISTS (
        SELECT 1
        FROM public.ratings AS rating
        WHERE rating.item_id = item.id
      )
  );
END
$function$;

REVOKE ALL ON FUNCTION public.undoable_item_sale(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.undoable_item_sale(uuid, uuid)
  TO authenticated;

-- The item row is locked first and with the lock of the status change itself, as in mark_item_sold_without_buyer: a
-- rating, a sale, an offer, an answer to an offer and a removal by a moderator all lock that row before they write, so
-- each of them happens wholly before the undo or wholly after it. No offer is locked, because none is changed.
-- The account row of the buyer is not covered. A deletion of that account holds it and goes on to the notice and the
-- ledger row deleted here, while the notice written here needs it: if the two meet in between, PostgreSQL ends one of
-- them with 40P01. That one leaves nothing behind and can be sent again.
CREATE FUNCTION public.undo_item_sale(
  p_item_id uuid,
  confirmed_at_in timestamptz,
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
  recorded_at timestamptz;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM caller_id THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;
  -- An account under an active posting restriction may record a sale but not put a listing on sale again. It is refused
  -- here, before anything is read, locked or written.
  PERFORM moderation_private.assert_posting_allowed(caller_id);

  SELECT * INTO selected_item
  FROM public.items AS item
  WHERE item.id = p_item_id
  FOR NO KEY UPDATE;

  -- Do not reveal whether another account owns the supplied item UUID.
  IF selected_item.id IS NULL
     OR selected_item.user_id <> caller_id
     OR selected_item.status = 'deleted'::public.item_status THEN
    RAISE EXCEPTION 'item_unavailable' USING ERRCODE = '42501';
  END IF;

  -- A repeat after a lost answer, or a second tab: the listing is on sale already, and nothing is written.
  IF selected_item.status <> 'sold'::public.item_status THEN
    RETURN selected_item;
  END IF;

  SELECT * INTO existing_deal
  FROM private.item_deals AS deal
  WHERE deal.item_id = p_item_id;

  recorded_at := coalesce(existing_deal.confirmed_at, (
    SELECT direct_sale.confirmed_at
    FROM private.item_direct_sales AS direct_sale
    WHERE direct_sale.item_id = p_item_id
  ));

  -- The listing was taken back and sold again since the caller's page was read: this sale is not the one it showed.
  IF recorded_at IS NOT NULL AND recorded_at IS DISTINCT FROM confirmed_at_in THEN
    RAISE EXCEPTION 'sale_undo_changed' USING ERRCODE = 'P0001';
  END IF;

  IF public.undoable_item_sale(p_item_id, caller_id) IS NULL THEN
    IF EXISTS (
      SELECT 1
      FROM public.ratings AS rating
      WHERE rating.item_id = p_item_id
    ) THEN
      RAISE EXCEPTION 'sale_undo_rated' USING ERRCODE = '55000';
    END IF;
    RAISE EXCEPTION 'sale_undo_expired' USING ERRCODE = '55000';
  END IF;

  -- The sold notices are no longer true. The buyer's one also has to go because its event key names only the listing:
  -- while it exists, no later sale of the listing tells its buyer. An earlier notice of a sale taken back makes way for
  -- the one below if it went to this same buyer; one that went to another buyer is still true and stays.
  DELETE FROM public.notifications AS notice
  WHERE notice.item_id = p_item_id
    AND (
      notice.type = 'sold'
      OR (
        notice.body = 'deal_sale_undone'
        AND notice.user_id = existing_deal.counterparty_id
      )
    );

  DELETE FROM private.item_deals AS deal
  WHERE deal.item_id = p_item_id;
  DELETE FROM private.item_direct_sales AS direct_sale
  WHERE direct_sale.item_id = p_item_id;

  -- Writes nothing when the sale named no buyer, when that account is gone, or between two people of whom one has
  -- blocked the other.
  PERFORM private.enqueue_activity_notification(
    existing_deal.counterparty_id,
    caller_id,
    'system',
    '卖家撤回了已售 · Sale taken back',
    'deal_sale_undone',
    p_item_id,
    pg_catalog.format('item-sale-undone:%s:%s', p_item_id::text, existing_deal.counterparty_id::text)
  );

  UPDATE public.items AS item
  SET status = 'active'::public.item_status
  WHERE item.id = p_item_id
  RETURNING * INTO selected_item;

  RETURN selected_item;
END
$function$;

REVOKE ALL ON FUNCTION public.undo_item_sale(uuid, timestamptz, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.undo_item_sale(uuid, timestamptz, uuid)
  TO authenticated;

-- The counterpart of archive_conversation: the same refusals and the same lock, so that a message, an offer or a
-- meetup that arrives at the same moment is served in turn. Only the caller's own row goes. No row is no error: a
-- repeat after a lost answer finds none.
CREATE FUNCTION public.unarchive_conversation(
  conversation_id_in uuid,
  expected_user_id_in uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  caller_id uuid := auth.uid();
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM caller_id THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;
  IF conversation_id_in IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.conversations AS conversation
    WHERE conversation.id = conversation_id_in
      AND caller_id IN (conversation.buyer_id, conversation.seller_id)
  ) THEN
    RAISE EXCEPTION 'conversation_unavailable' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(conversation_id_in::text, 20260718)
  );

  DELETE FROM public.conversation_archives AS archive
  WHERE archive.user_id = caller_id
    AND archive.conversation_id = conversation_id_in;
END
$function$;

REVOKE ALL ON FUNCTION public.unarchive_conversation(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.unarchive_conversation(uuid, uuid)
  TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
