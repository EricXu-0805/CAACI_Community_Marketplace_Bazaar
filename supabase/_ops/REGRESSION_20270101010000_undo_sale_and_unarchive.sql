-- Disposable L-SQL only: never run this write regression on a hosted database.
-- Every case, including a success, rolls back its own subtransaction.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '900s';
SET LOCAL search_path = pg_catalog, public;

-- 20270101010000: for 48 hours the owner can put a listing marked sold back on sale, as long as nobody has rated the
-- sale and it is still the sale the page showed; and a member can take a conversation out of their own archive.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac2027-0101-4000-8000-' || lpad(n::text,12,'0'))::uuid $$;

-- 'ok', or the error as SQLSTATE:message; a statement that succeeds keeps its rows until its case rolls back.
CREATE FUNCTION pg_temp.try(statement text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE statement;
  RETURN 'ok';
EXCEPTION WHEN OTHERS THEN
  RETURN SQLSTATE || ':' || SQLERRM;
END
$$;
CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'TAKEBACK scenario %: got %, wanted %', label, coalesce(actual, 'NULL'), coalesce(wanted, 'NULL');
  END IF;
END
$$;
-- One statement under an API role, with that member's token when a member is given: 'ok:' and its single value,
-- or SQLSTATE:message.
CREATE FUNCTION pg_temp.as_role(role_name text, member integer, statement text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', coalesce(pg_temp.id(member)::text, ''), true);
  PERFORM set_config('request.jwt.claims', CASE WHEN member IS NULL THEN jsonb_build_object('role', role_name)
    ELSE jsonb_build_object('sub', pg_temp.id(member), 'role', role_name) END::text, true);
  EXECUTE format('SET LOCAL ROLE %I', role_name);
  EXECUTE statement INTO answer;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '{}', true);
  RETURN 'ok:' || coalesce(answer, '<null>');
EXCEPTION WHEN OTHERS THEN
  RESET ROLE;
  RETURN SQLSTATE || ':' || SQLERRM;
END
$$;
-- One statement as a signed-in member, who is also the account the client believes it is signed in as.
CREATE FUNCTION pg_temp.as_member(member integer, statement text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.as_role('authenticated', member, replace(statement, ':me', quote_literal(pg_temp.id(member))))
$$;
-- The calls the cases make, as statements.
CREATE FUNCTION pg_temp.sell(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT r.status::text FROM public.mark_item_sold_without_buyer(%L,:me) AS r', pg_temp.id(item))
$$;
CREATE FUNCTION pg_temp.deal(item integer, offer uuid) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT r.status::text FROM public.mark_item_sold(%L,%L,:me) AS r', pg_temp.id(item), offer)
$$;
CREATE FUNCTION pg_temp.undoable(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT public.undoable_item_sale(%L,:me)::text', pg_temp.id(item))
$$;
CREATE FUNCTION pg_temp.undo(item integer, sale text) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT r.status::text FROM public.undo_item_sale(%L,%L,:me) AS r', pg_temp.id(item), sale)
$$;
CREATE FUNCTION pg_temp.eligible(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT e.eligible::text FROM public.get_transaction_rating_eligibility(%L,:me) AS e', pg_temp.id(item))
$$;
CREATE FUNCTION pg_temp.rate(item integer, ratee integer) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT r.stars::text FROM public.submit_transaction_rating(%L,%L,5,%L,:me) AS r',
    pg_temp.id(item), pg_temp.id(ratee), 'TAKEBACK rating')
$$;
CREATE FUNCTION pg_temp.offer(conversation integer, price integer, answer text) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT o.%I::text FROM public.make_offer(p_conversation_id => %L, p_price => %L, expected_user_id_in => :me) AS o',
    answer, pg_temp.id(conversation), price)
$$;
CREATE FUNCTION pg_temp.archive(conversation integer) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT public.archive_conversation(%L,:me)::text', pg_temp.id(conversation))
$$;
CREATE FUNCTION pg_temp.unarchive(conversation integer) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT public.unarchive_conversation(%L,:me)::text', pg_temp.id(conversation))
$$;
-- What the cases read as postgres.
CREATE FUNCTION pg_temp.status(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT i.status::text FROM public.items AS i WHERE i.id = pg_temp.id(item)
$$;
CREATE FUNCTION pg_temp.sold_at(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce((SELECT d.confirmed_at FROM private.item_deals AS d WHERE d.item_id = pg_temp.id(item)),
    (SELECT s.confirmed_at FROM private.item_direct_sales AS s WHERE s.item_id = pg_temp.id(item)))::text
$$;
CREATE FUNCTION pg_temp.ledger(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(nullif(concat_ws(' ',
    (SELECT 'deal with ' || coalesce(right(d.counterparty_id::text, 1), 'nobody') FROM private.item_deals AS d WHERE d.item_id = pg_temp.id(item)),
    (SELECT 'without buyer' FROM private.item_direct_sales AS s WHERE s.item_id = pg_temp.id(item))), ''), 'none')
$$;
CREATE FUNCTION pg_temp.notices(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(right(n.user_id::text, 1) || ':' || n.type || ':' || n.body, ' ' ORDER BY n.user_id, n.type, n.body), 'none')
  FROM public.notifications AS n WHERE n.item_id = pg_temp.id(item) AND n.type IN ('sold', 'system')
$$;
CREATE FUNCTION pg_temp.offers(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(right(o.from_user::text, 1) || '=' || o.status, ' ' ORDER BY o.created_at, o.id)
  FROM public.offers AS o WHERE o.item_id = pg_temp.id(item)
$$;
-- The images of a listing that are due to be deleted.
CREATE FUNCTION pg_temp.cleanup(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(j.image_url, ' ' ORDER BY j.image_url), 'none') FROM private.moderation_media_jobs AS j WHERE j.target_id = pg_temp.id(item)
$$;
-- Runs the worker that tells followers and saved searches of new listings until it has nothing left to do.
CREATE FUNCTION pg_temp.tell_everybody() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  FOR batch IN 1..100 LOOP
    EXIT WHEN NOT (public.process_listing_notification_job(200) ->> 'worked')::boolean;
  END LOOP;
END
$$;
-- Every row the undo could write, whole, with the place the listing's own row is stored at.
CREATE FUNCTION pg_temp.record(item integer) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws(' # ',
    (SELECT i.ctid::text || i::text FROM public.items AS i WHERE i.id = pg_temp.id(item)),
    (SELECT d::text FROM private.item_deals AS d WHERE d.item_id = pg_temp.id(item)),
    (SELECT s::text FROM private.item_direct_sales AS s WHERE s.item_id = pg_temp.id(item)),
    (SELECT string_agg(n::text, ',' ORDER BY n.id) FROM public.notifications AS n WHERE n.item_id = pg_temp.id(item)),
    (SELECT string_agg(o::text, ',' ORDER BY o.id) FROM public.offers AS o WHERE o.item_id = pg_temp.id(item)))
$$;
-- A whole DO statement has one statement_timestamp(), so a sale is given its age by hand.
CREATE FUNCTION pg_temp.sold_since(item integer, age interval) RETURNS text LANGUAGE sql AS $$
  UPDATE private.item_deals SET confirmed_at = statement_timestamp() - age WHERE item_id = pg_temp.id(item);
  UPDATE private.item_direct_sales SET confirmed_at = statement_timestamp() - age WHERE item_id = pg_temp.id(item);
  SELECT pg_temp.sold_at(item);
$$;
-- Member 5, whose first offer the sale cancelled, makes another one and the owner accepts it.
CREATE FUNCTION pg_temp.second_buyer() RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  made text;
BEGIN
  made := pg_temp.as_member(5, pg_temp.offer(304, 47, 'id'));
  PERFORM pg_temp.expect('another offer', left(made, 3), 'ok:');
  PERFORM pg_temp.expect('accepted', pg_temp.as_member(1,
    format('SELECT o.status FROM public.respond_to_offer(p_offer_id => %L, p_action => %L, expected_user_id_in => :me) AS o',
      substr(made, 4), 'accept')), 'ok:accepted');
  RETURN substr(made, 4)::uuid;
END
$$;

-- Member 1 sells; 2 and 5 are buyers; 3 has saved listings; 4 is an outsider.
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'takeback-'||n||'@example.invalid','authenticated','authenticated',
 jsonb_build_object('nickname','TAKEBACK member '||n) FROM generate_series(1,5) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'TAKEBACK member '||n,'takeback-'||n||'@example.invalid' FROM generate_series(1,5) n
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;
-- 201 takes no offers, 202 is free and reserved, 203 has an accepted offer and an open one, 204 is a ride that has
-- left and 205 a lease that has ended; neither of the two has an English title yet, and both have a photo.
INSERT INTO public.items(id,user_id,title,price,negotiable,status,category,listing_details,created_at) VALUES
 (pg_temp.id(201),pg_temp.id(1),'TAKEBACK desk lamp',30,false,'active','other',NULL,now()-interval '20 days'),
 (pg_temp.id(202),pg_temp.id(1),'TAKEBACK moving boxes',0,false,'reserved','other',NULL,now()-interval '21 days'),
 (pg_temp.id(203),pg_temp.id(1),'TAKEBACK road bike',50,true,'active','other',NULL,now()-interval '22 days'),
 (pg_temp.id(204),pg_temp.id(1),'周五下午去芝加哥，还有两个座位',25,false,'active','rideshare',
  '{"kind":"rideshare","origin":"Champaign","destination":"Chicago","departure_date":"2026-01-16","departure_time":"15:30","seats":2,"price_unit":"person","time_zone":"America/Chicago"}',now()-interval '23 days'),
 (pg_temp.id(205),pg_temp.id(1),'毕业转租主卧，五月中旬到期',600,false,'active','housing',
  '{"kind":"housing","available_from":"2025-08-20","available_to":"2026-05-15","price_unit":"month","room_type":"private"}',now()-interval '24 days');
-- A photo is taken only from the seller's own folder of the site the request comes from.
INSERT INTO storage.objects(bucket_id,name,owner,metadata)
SELECT 'item-images','items/'||pg_temp.id(1)||'/'||n||'.jpg',pg_temp.id(1),'{"mimetype":"image/jpeg","size":2048}' FROM generate_series(204,205) n;
SET LOCAL request.jwt.claims = '{"iss":"https://aaaaaaaaaaaaaaaaaaaa.supabase.co/auth/v1"}';
UPDATE public.items AS i SET images = ARRAY['https://aaaaaaaaaaaaaaaaaaaa.supabase.co/storage/v1/object/public/item-images/'||o.name]
FROM storage.objects AS o WHERE o.name = 'items/'||i.user_id||'/'||right(i.id::text,3)||'.jpg';
SET LOCAL request.jwt.claims = '{}';
INSERT INTO public.conversations(id,item_id,buyer_id,seller_id) VALUES
 (pg_temp.id(301),pg_temp.id(201),pg_temp.id(2),pg_temp.id(1)),
 (pg_temp.id(303),pg_temp.id(203),pg_temp.id(2),pg_temp.id(1)),
 (pg_temp.id(304),pg_temp.id(203),pg_temp.id(5),pg_temp.id(1));
INSERT INTO public.offers(id,conversation_id,item_id,from_user,to_user,price,status,expires_at,created_at,updated_at) VALUES
 (pg_temp.id(401),pg_temp.id(303),pg_temp.id(203),pg_temp.id(2),pg_temp.id(1),45,'accepted',now()+interval '20 hours',now()-interval '4 hours',now()-interval '1 hour'),
 (pg_temp.id(402),pg_temp.id(304),pg_temp.id(203),pg_temp.id(5),pg_temp.id(1),44,'pending',now()+interval '22 hours',now()-interval '2 hours',now()-interval '2 hours');
INSERT INTO public.favorites(user_id,item_id) VALUES
 (pg_temp.id(3),pg_temp.id(201)),
 (pg_temp.id(3),pg_temp.id(203)),
 (pg_temp.id(2),pg_temp.id(203));

CREATE TEMP TABLE takeback_cases(ord integer, name text, statement text);
INSERT INTO takeback_cases VALUES
(1,'sale-without-buyer-taken-back',$case$
PERFORM pg_temp.expect('nothing to undo yet', pg_temp.as_member(1, pg_temp.undoable(201)), 'ok:<null>');
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.sell(201)), 'ok:sold');
sale := pg_temp.sold_at(201);
PERFORM pg_temp.expect('the server names the sale', pg_temp.as_member(1, pg_temp.undoable(201)), 'ok:' || sale);
PERFORM pg_temp.expect('the saver was told', pg_temp.notices(201), '3:sold:$30.00');
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(201, sale)), 'ok:active');
PERFORM pg_temp.expect('status', pg_temp.status(201), 'active');
PERFORM pg_temp.expect('no ledger row', pg_temp.ledger(201), 'none');
PERFORM pg_temp.expect('no notice is left or sent', pg_temp.notices(201), 'none');
PERFORM pg_temp.expect('old place in every list', (SELECT (created_at = now() - interval '20 days')::text FROM public.items WHERE id = pg_temp.id(201)), 'true');
PERFORM pg_temp.expect('nothing to undo any more', pg_temp.as_member(1, pg_temp.undoable(201)), 'ok:<null>');
$case$),
(2,'sale-to-a-buyer-taken-back',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
sale := pg_temp.sold_at(203);
PERFORM pg_temp.expect('the server names the sale', pg_temp.as_member(1, pg_temp.undoable(203)), 'ok:' || sale);
PERFORM pg_temp.expect('buyer and saver were told', pg_temp.notices(203), '2:sold:deal_marked_sold 3:sold:$50.00');
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(203, sale)), 'ok:active');
PERFORM pg_temp.expect('status', pg_temp.status(203), 'active');
PERFORM pg_temp.expect('no ledger row', pg_temp.ledger(203), 'none');
PERFORM pg_temp.expect('the agreed offer stays, the cancelled one stays cancelled', pg_temp.offers(203), '2=accepted 5=cancelled');
PERFORM pg_temp.expect('only the buyer is told', pg_temp.notices(203), '2:system:deal_sale_undone');
PERFORM pg_temp.expect('the notice', (SELECT title || '|' || source_event_key || '|' || is_read::text FROM public.notifications
  WHERE item_id = pg_temp.id(203) AND body = 'deal_sale_undone'),
  '卖家撤回了已售 · Sale taken back|item-sale-undone:' || pg_temp.id(203) || ':' || pg_temp.id(2) || '|false');
PERFORM pg_temp.expect('old place in every list', (SELECT (created_at = now() - interval '22 days')::text FROM public.items WHERE id = pg_temp.id(203)), 'true');
$case$),
(3,'reserved-listing-comes-back-on-sale',$case$
PERFORM pg_temp.expect('reserved before', pg_temp.status(202), 'reserved');
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.sell(202)), 'ok:sold');
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(202, pg_temp.sold_at(202))), 'ok:active');
PERFORM pg_temp.expect('status', pg_temp.status(202), 'active');
PERFORM pg_temp.expect('no ledger row', pg_temp.ledger(202), 'none');
$case$),
(4,'listing-works-again',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
PERFORM pg_temp.expect('no offer on a sold listing', pg_temp.as_member(5, pg_temp.offer(304, 46, 'status')), '55000:item_unavailable_for_offer');
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(203, pg_temp.sold_at(203))), 'ok:active');
PERFORM pg_temp.expect('the owner edits', pg_temp.as_member(1,
  format('UPDATE public.items SET title = %L WHERE id = %L RETURNING title', 'TAKEBACK blue road bike', pg_temp.id(203))), 'ok:TAKEBACK blue road bike');
PERFORM pg_temp.expect('a new offer', pg_temp.as_member(5, pg_temp.offer(304, 46, 'status')), 'ok:pending');
PERFORM pg_temp.expect('a meetup', pg_temp.as_member(2,
  format('SELECT m.status FROM public.propose_meetup(p_conversation_id => %L, p_spot => %L, p_meet_at => %L, expected_user_id_in => :me) AS m',
    pg_temp.id(303), 'Illini Union', now() + interval '1 day')), 'ok:pending');
PERFORM pg_temp.expect('the agreed offer is chosen again', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
PERFORM pg_temp.expect('another listing sold', pg_temp.as_member(1, pg_temp.sell(201)), 'ok:sold');
PERFORM pg_temp.expect('and taken back', pg_temp.as_member(1, pg_temp.undo(201, pg_temp.sold_at(201))), 'ok:active');
PERFORM pg_temp.expect('the owner deletes it', pg_temp.as_member(1,
  format('DELETE FROM public.items WHERE id = %L RETURNING right(id::text, 3)', pg_temp.id(201))), 'ok:201');
$case$),
(5,'sold-again-to-the-same-buyer',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
sale := pg_temp.sold_since(203, interval '3 hours');
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(203, sale)), 'ok:active');
first_notice := (SELECT id FROM public.notifications WHERE item_id = pg_temp.id(203) AND body = 'deal_sale_undone');
PERFORM pg_temp.expect('sold again', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
PERFORM pg_temp.expect('one sold notice each', pg_temp.notices(203),
  '2:sold:deal_marked_sold 2:system:deal_sale_undone 3:sold:$50.00');
PERFORM pg_temp.expect('new 48 hours', pg_temp.as_member(1, pg_temp.undoable(203)), 'ok:' || statement_timestamp());
PERFORM pg_temp.expect('taken back again', pg_temp.as_member(1, pg_temp.undo(203, pg_temp.sold_at(203))), 'ok:active');
PERFORM pg_temp.expect('one notice', pg_temp.notices(203), '2:system:deal_sale_undone');
PERFORM pg_temp.expect('and it is a new one', (SELECT (id <> first_notice)::text FROM public.notifications
  WHERE item_id = pg_temp.id(203) AND body = 'deal_sale_undone'), 'true');
$case$),
(6,'sold-again-to-another-buyer',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
sale := pg_temp.sold_since(203, interval '3 hours');
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(203, sale)), 'ok:active');
first_notice := (SELECT id FROM public.notifications WHERE item_id = pg_temp.id(203) AND body = 'deal_sale_undone');
PERFORM pg_temp.expect('sold to member 5', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.second_buyer())), 'ok:sold');
PERFORM pg_temp.expect('the new buyer is told, and the first one as a saver', pg_temp.notices(203),
  '2:sold:$50.00 2:system:deal_sale_undone 3:sold:$50.00 5:sold:deal_marked_sold');
PERFORM pg_temp.expect('taken back again', pg_temp.as_member(1, pg_temp.undo(203, pg_temp.sold_at(203))), 'ok:active');
PERFORM pg_temp.expect('each buyer keeps one notice', pg_temp.notices(203), '2:system:deal_sale_undone 5:system:deal_sale_undone');
PERFORM pg_temp.expect('the first buyer has the first one', (SELECT (id = first_notice)::text FROM public.notifications
  WHERE item_id = pg_temp.id(203) AND user_id = pg_temp.id(2)), 'true');
$case$),
(7,'forty-eight-hours',$case$
PERFORM pg_temp.expect('sold without a buyer', pg_temp.as_member(1, pg_temp.sell(201)), 'ok:sold');
PERFORM pg_temp.expect('sold to a buyer', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
FOREACH listing IN ARRAY ARRAY[201, 203] LOOP
  sale := pg_temp.sold_since(listing, interval '48 hours');
  kept := pg_temp.record(listing);
  PERFORM pg_temp.expect('48:00 is not offered', pg_temp.as_member(1, pg_temp.undoable(listing)), 'ok:<null>');
  PERFORM pg_temp.expect('48:00 is refused', pg_temp.as_member(1, pg_temp.undo(listing, sale)), '55000:sale_undo_expired');
  PERFORM pg_temp.expect('nothing changed', pg_temp.record(listing), kept);
  sale := pg_temp.sold_since(listing, interval '47 hours 59 minutes');
  PERFORM pg_temp.expect('47:59 is offered', pg_temp.as_member(1, pg_temp.undoable(listing)), 'ok:' || sale);
  PERFORM pg_temp.expect('47:59 is taken back', pg_temp.as_member(1, pg_temp.undo(listing, sale)), 'ok:active');
END LOOP;
$case$),
(8,'only-the-sale-that-was-shown',$case$
PERFORM pg_temp.expect('sold to member 2', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
sale := pg_temp.sold_since(203, interval '3 hours');
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(203, sale)), 'ok:active');
PERFORM pg_temp.expect('sold to member 5', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.second_buyer())), 'ok:sold');
kept := pg_temp.record(203);
PERFORM pg_temp.expect('the first sale is over', pg_temp.as_member(1, pg_temp.undo(203, sale)), 'P0001:sale_undo_changed');
PERFORM pg_temp.expect('no sale named', pg_temp.as_member(1, pg_temp.undo(203, NULL)), 'P0001:sale_undo_changed');
PERFORM pg_temp.expect('a microsecond off', pg_temp.as_member(1,
  pg_temp.undo(203, (pg_temp.sold_at(203)::timestamptz - interval '1 microsecond')::text)), 'P0001:sale_undo_changed');
PERFORM pg_temp.expect('listing, ledger, notices and offers as they were', pg_temp.record(203), kept);
PERFORM pg_temp.expect('the present sale', pg_temp.as_member(1, pg_temp.undo(203, pg_temp.sold_at(203))), 'ok:active');
$case$),
(9,'repeat-writes-nothing',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
sale := pg_temp.sold_at(203);
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(203, sale)), 'ok:active');
kept := pg_temp.record(203);
PERFORM pg_temp.expect('the same call again', pg_temp.as_member(1, pg_temp.undo(203, sale)), 'ok:active');
PERFORM pg_temp.expect('nothing written', pg_temp.record(203), kept);
PERFORM pg_temp.expect('reserved', pg_temp.as_member(1,
  format('UPDATE public.items SET status = %L WHERE id = %L RETURNING status::text', 'reserved', pg_temp.id(203))), 'ok:reserved');
kept := pg_temp.record(203);
PERFORM pg_temp.expect('a late repeat', pg_temp.as_member(1, pg_temp.undo(203, sale)), 'ok:reserved');
PERFORM pg_temp.expect('the reservation stays', pg_temp.record(203), kept);
$case$),
(10,'sale-rated-by-the-buyer-stays',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
sale := pg_temp.sold_at(203);
PERFORM pg_temp.expect('the buyer rates', pg_temp.as_member(2, pg_temp.rate(203, 1)), 'ok:5');
kept := pg_temp.record(203);
PERFORM pg_temp.expect('not offered', pg_temp.as_member(1, pg_temp.undoable(203)), 'ok:<null>');
PERFORM pg_temp.expect('refused', pg_temp.as_member(1, pg_temp.undo(203, sale)), '55000:sale_undo_rated');
PERFORM pg_temp.expect('nothing changed', pg_temp.record(203), kept);
$case$),
(11,'sale-rated-by-the-owner-stays',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
sale := pg_temp.sold_at(203);
PERFORM pg_temp.expect('the owner rates', pg_temp.as_member(1, pg_temp.rate(203, 2)), 'ok:5');
PERFORM pg_temp.expect('not offered', pg_temp.as_member(1, pg_temp.undoable(203)), 'ok:<null>');
PERFORM pg_temp.expect('refused', pg_temp.as_member(1, pg_temp.undo(203, sale)), '55000:sale_undo_rated');
PERFORM pg_temp.expect('still sold', pg_temp.status(203) || ' ' || pg_temp.ledger(203), 'sold deal with 2');
$case$),
(12,'nobody-rates-a-sale-taken-back',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
PERFORM pg_temp.expect('owner eligible', pg_temp.as_member(1, pg_temp.eligible(203)), 'ok:true');
PERFORM pg_temp.expect('buyer eligible', pg_temp.as_member(2, pg_temp.eligible(203)), 'ok:true');
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(203, pg_temp.sold_at(203))), 'ok:active');
PERFORM pg_temp.expect('owner not eligible', pg_temp.as_member(1, pg_temp.eligible(203)), 'ok:false');
PERFORM pg_temp.expect('buyer not eligible', pg_temp.as_member(2, pg_temp.eligible(203)), 'ok:false');
PERFORM pg_temp.expect('the owner cannot rate', pg_temp.as_member(1, pg_temp.rate(203, 2)), '42501:rating_not_permitted');
PERFORM pg_temp.expect('the buyer cannot rate', pg_temp.as_member(2, pg_temp.rate(203, 1)), '42501:rating_not_permitted');
PERFORM pg_temp.expect('no rating', (SELECT count(*)::text FROM public.ratings WHERE item_id = pg_temp.id(203)), '0');
PERFORM pg_temp.expect('sold again', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
PERFORM pg_temp.expect('the buyer rates the new sale', pg_temp.as_member(2, pg_temp.rate(203, 1)), 'ok:5');
$case$),
(13,'restricted-owner-refused',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.sell(201)), 'ok:sold');
sale := pg_temp.sold_at(201);
INSERT INTO public.suspensions(profile_id,level,reason,started_at,ends_at)
VALUES (pg_temp.id(1),2,'TAKEBACK restriction',now()-interval '1 hour',now()+interval '1 day');
kept := pg_temp.record(201);
PERFORM pg_temp.expect('refused', left(pg_temp.as_member(1, pg_temp.undo(201, sale)), 26), 'P0001:suspension_active:2:');
PERFORM pg_temp.expect('before the listing is looked at', left(pg_temp.as_member(1, pg_temp.undo(999, sale)), 26), 'P0001:suspension_active:2:');
PERFORM pg_temp.expect('nothing changed', pg_temp.record(201), kept);
UPDATE public.suspensions SET lifted_at = now() WHERE profile_id = pg_temp.id(1);
PERFORM pg_temp.expect('after the restriction', pg_temp.as_member(1, pg_temp.undo(201, sale)), 'ok:active');
$case$),
(14,'removed-listing-refused',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.sell(201)), 'ok:sold');
sale := pg_temp.sold_at(201);
PERFORM pg_temp.expect('taken down', pg_temp.try(format('UPDATE public.items SET status = %L WHERE id = %L', 'deleted', pg_temp.id(201))), 'ok');
kept := pg_temp.record(201);
PERFORM pg_temp.expect('not offered', pg_temp.as_member(1, pg_temp.undoable(201)), 'ok:<null>');
PERFORM pg_temp.expect('refused', pg_temp.as_member(1, pg_temp.undo(201, sale)), '42501:item_unavailable');
PERFORM pg_temp.expect('nothing changed', pg_temp.record(201), kept);
$case$),
(15,'sold-without-a-record-counts-as-expired',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.sell(201)), 'ok:sold');
sale := pg_temp.sold_at(201);
DELETE FROM private.item_direct_sales WHERE item_id = pg_temp.id(201);
PERFORM pg_temp.expect('not offered', pg_temp.as_member(1, pg_temp.undoable(201)), 'ok:<null>');
PERFORM pg_temp.expect('refused', pg_temp.as_member(1, pg_temp.undo(201, sale)), '55000:sale_undo_expired');
PERFORM pg_temp.expect('refused without a sale too', pg_temp.as_member(1, pg_temp.undo(201, NULL)), '55000:sale_undo_expired');
PERFORM pg_temp.expect('still sold', pg_temp.status(201), 'sold');
$case$),
(16,'block-between-the-two',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
INSERT INTO public.blocks(blocker_id,blocked_id) VALUES (pg_temp.id(2),pg_temp.id(1));
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(203, pg_temp.sold_at(203))), 'ok:active');
PERFORM pg_temp.expect('no notice across the block', pg_temp.notices(203), 'none');
$case$),
(17,'buyer-account-gone',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
-- What the foreign keys leave when the buyer's account is deleted.
UPDATE private.item_deals SET counterparty_id = NULL, offer_id = NULL, conversation_id = NULL WHERE item_id = pg_temp.id(203);
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(203, pg_temp.sold_at(203))), 'ok:active');
PERFORM pg_temp.expect('no ledger row', pg_temp.ledger(203), 'none');
PERFORM pg_temp.expect('nobody is told', pg_temp.notices(203), 'none');
$case$),
(18,'only-the-owner',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.deal(203, pg_temp.id(401))), 'ok:sold');
sale := pg_temp.sold_at(203);
kept := pg_temp.record(203);
PERFORM pg_temp.expect('the buyer', pg_temp.as_member(2, pg_temp.undo(203, sale)), '42501:item_unavailable');
PERFORM pg_temp.expect('an outsider', pg_temp.as_member(4, pg_temp.undo(203, sale)), '42501:item_unavailable');
PERFORM pg_temp.expect('nothing is told to the buyer', pg_temp.as_member(2, pg_temp.undoable(203)), 'ok:<null>');
PERFORM pg_temp.expect('nothing is told to an outsider', pg_temp.as_member(4, pg_temp.undoable(203)), 'ok:<null>');
PERFORM pg_temp.expect('an unknown listing', pg_temp.as_member(1, pg_temp.undo(999, sale)), '42501:item_unavailable');
PERFORM pg_temp.expect('no listing', pg_temp.as_member(1, 'SELECT r.status::text FROM public.undo_item_sale(NULL,now(),:me) AS r'), '42501:item_unavailable');
FOREACH got IN ARRAY ARRAY[pg_temp.undoable(203), pg_temp.undo(203, sale)] LOOP
  PERFORM pg_temp.expect('another account than the page believes', pg_temp.as_role('authenticated', 1,
    replace(got, ':me', quote_literal(pg_temp.id(4)))), '42501:account_changed');
  PERFORM pg_temp.expect('no expected account', pg_temp.as_role('authenticated', 1, replace(got, ':me', 'NULL')), '42501:account_changed');
  PERFORM pg_temp.expect('no account', pg_temp.as_role('authenticated', NULL,
    replace(got, ':me', quote_literal(pg_temp.id(1)))), '42501:not_authenticated');
END LOOP;
PERFORM pg_temp.expect('nothing changed', pg_temp.record(203), kept);
-- anon and service_role are read from the catalog: the replay image ends the server process on a refused EXECUTE
-- instead of answering 42501, so a refused call cannot be a case here.
FOREACH got IN ARRAY ARRAY['anon', 'service_role'] LOOP
  PERFORM pg_temp.expect(got || ' holds no EXECUTE',
    (has_function_privilege(got, 'public.undoable_item_sale(uuid,uuid)', 'EXECUTE')
     OR has_function_privilege(got, 'public.undo_item_sale(uuid,timestamptz,uuid)', 'EXECUTE')
     OR has_function_privilege(got, 'public.unarchive_conversation(uuid,uuid)', 'EXECUTE'))::text, 'false');
END LOOP;
$case$),
(19,'listings-that-are-over-come-back',$case$
FOREACH listing IN ARRAY ARRAY[204, 205] LOOP
  kept := (SELECT listing_details::text || images::text FROM public.items WHERE id = pg_temp.id(listing));
  PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.sell(listing)), 'ok:sold');
  PERFORM pg_temp.expect('a sold listing is not translated', (SELECT count(*)::text FROM translation_private.listing_jobs WHERE item_id = pg_temp.id(listing)), '0');
  PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(listing, pg_temp.sold_at(listing))), 'ok:active');
  PERFORM pg_temp.expect('with its dates and its photo', (SELECT listing_details::text || images::text FROM public.items WHERE id = pg_temp.id(listing)), kept);
  PERFORM pg_temp.expect('the missing translation is queued', (SELECT count(*)::text FROM translation_private.listing_jobs WHERE item_id = pg_temp.id(listing)), '1');
  PERFORM pg_temp.expect('no notice', pg_temp.notices(listing), 'none');
  PERFORM pg_temp.expect('the photo is not due to be deleted', pg_temp.cleanup(listing), 'none');
  PERFORM pg_temp.expect('taken down', pg_temp.try(format('UPDATE public.items SET status = %L WHERE id = %L', 'deleted', pg_temp.id(listing))), 'ok');
  PERFORM pg_temp.expect('that is when it is', pg_temp.cleanup(listing), (SELECT images[1] FROM public.items WHERE id = pg_temp.id(listing)));
END LOOP;
$case$),
(20,'sold-row-stays-closed-to-direct-writes',$case$
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.sell(202)), 'ok:sold');
PERFORM pg_temp.expect('back to active', pg_temp.as_member(1,
  format('UPDATE public.items SET status = %L WHERE id = %L RETURNING status::text', 'active', pg_temp.id(202))), '55000:terminal_item_update_forbidden:sold');
PERFORM pg_temp.expect('edit', pg_temp.as_member(1,
  format('UPDATE public.items SET title = %L WHERE id = %L RETURNING title', 'TAKEBACK renamed boxes', pg_temp.id(202))), '55000:terminal_item_update_forbidden:sold');
PERFORM pg_temp.expect('delete', pg_temp.as_member(1,
  format('DELETE FROM public.items WHERE id = %L RETURNING id::text', pg_temp.id(202))), '55000:terminal_item_delete_forbidden:sold');
$case$),
(21,'conversation-brought-back',$case$
PERFORM pg_temp.expect('the buyer archives', pg_temp.as_member(2, pg_temp.archive(301)), 'ok:');
PERFORM pg_temp.expect('the seller archives', pg_temp.as_member(1, pg_temp.archive(301)), 'ok:');
PERFORM pg_temp.expect('the buyer archives another one', pg_temp.as_member(2, pg_temp.archive(303)), 'ok:');
kept := (SELECT string_agg(a::text, ',' ORDER BY a::text) FROM public.conversation_archives AS a
  WHERE a.user_id = pg_temp.id(1) OR a.conversation_id = pg_temp.id(303));
PERFORM pg_temp.expect('the buyer brings one back', pg_temp.as_member(2, pg_temp.unarchive(301)), 'ok:');
PERFORM pg_temp.expect('the other two rows as they were', (SELECT string_agg(a::text, ',' ORDER BY a::text) FROM public.conversation_archives AS a), kept);
PERFORM pg_temp.expect('a repeat', pg_temp.as_member(2, pg_temp.unarchive(301)), 'ok:');
PERFORM pg_temp.expect('changes nothing', (SELECT string_agg(a::text, ',' ORDER BY a::text) FROM public.conversation_archives AS a), kept);
PERFORM pg_temp.expect('archived again', pg_temp.as_member(2, pg_temp.archive(301)), 'ok:');
PERFORM pg_temp.expect('three rows', (SELECT count(*)::text FROM public.conversation_archives), '3');
$case$),
(22,'only-a-participant-brings-back',$case$
PERFORM pg_temp.expect('the buyer archives', pg_temp.as_member(2, pg_temp.archive(301)), 'ok:');
PERFORM pg_temp.expect('an outsider', pg_temp.as_member(4, pg_temp.unarchive(301)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('an unknown conversation', pg_temp.as_member(2, pg_temp.unarchive(999)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('no conversation', pg_temp.as_member(2, 'SELECT public.unarchive_conversation(NULL,:me)::text'), '42501:conversation_unavailable');
PERFORM pg_temp.expect('another account than the page believes', pg_temp.as_role('authenticated', 2,
  replace(pg_temp.unarchive(301), ':me', quote_literal(pg_temp.id(1)))), '42501:account_changed');
PERFORM pg_temp.expect('no expected account', pg_temp.as_role('authenticated', 2,
  replace(pg_temp.unarchive(301), ':me', 'NULL')), '42501:account_changed');
PERFORM pg_temp.expect('no account', pg_temp.as_role('authenticated', NULL,
  replace(pg_temp.unarchive(301), ':me', quote_literal(pg_temp.id(2)))), '42501:not_authenticated');
PERFORM pg_temp.expect('the other person does not take it out', pg_temp.as_member(1, pg_temp.unarchive(301)), 'ok:');
PERFORM pg_temp.expect('the row stays', (SELECT string_agg(right(user_id::text, 1), ',') FROM public.conversation_archives), '2');
PERFORM pg_temp.expect('no direct delete', pg_temp.as_member(2,
  'DELETE FROM public.conversation_archives RETURNING conversation_id::text'), '42501:permission denied for table conversation_archives');
$case$),
(23,'restricted-member-brings-back',$case$
PERFORM pg_temp.expect('archived', pg_temp.as_member(2, pg_temp.archive(301)), 'ok:');
INSERT INTO public.suspensions(profile_id,level,reason,started_at,ends_at)
VALUES (pg_temp.id(2),4,'TAKEBACK restriction',now()-interval '1 hour',NULL);
PERFORM pg_temp.expect('brought back', pg_temp.as_member(2, pg_temp.unarchive(301)), 'ok:');
PERFORM pg_temp.expect('no row', (SELECT count(*)::text FROM public.conversation_archives), '0');
$case$),
(24,'not-announced-as-a-new-listing',$case$
-- Member 4 follows the seller and member 3 has a saved search for lamps. The listing's own round is long done and
-- cleared away, so nothing stands in the way of another one.
INSERT INTO public.follows(follower_id,followee_id,created_at) VALUES (pg_temp.id(4),pg_temp.id(1),now()-interval '30 days');
INSERT INTO public.saved_searches(user_id,keyword,created_at) VALUES (pg_temp.id(3),'desk lamp',now()-interval '30 days');
DELETE FROM private.listing_notification_jobs;
PERFORM pg_temp.expect('sold', pg_temp.as_member(1, pg_temp.sell(201)), 'ok:sold');
PERFORM pg_temp.expect('taken back', pg_temp.as_member(1, pg_temp.undo(201, pg_temp.sold_at(201))), 'ok:active');
PERFORM pg_temp.tell_everybody();
PERFORM pg_temp.expect('no notice of any kind', (SELECT count(*)::text FROM public.notifications WHERE item_id = pg_temp.id(201)), '0');
PERFORM pg_temp.expect('a new listing', pg_temp.as_member(1,
  format('INSERT INTO public.items(id,user_id,title,price,category) VALUES (%L,:me,%L,30,%L) RETURNING status::text', pg_temp.id(206), 'TAKEBACK desk lamp', 'other')), 'ok:active');
PERFORM pg_temp.tell_everybody();
PERFORM pg_temp.expect('reaches both', pg_temp.notices(206), '3:system:saved_search_match 4:system:new_listing_from_followee');
$case$);

CREATE TEMP TABLE takeback_results(name text, passed boolean, detail text);
DO $run$
DECLARE
  c record;
  passed boolean;
  detail text;
BEGIN
  FOR c IN SELECT * FROM takeback_cases ORDER BY ord LOOP
    passed := false;
    detail := '';
    BEGIN
      EXECUTE 'DO $one$ DECLARE got text; sale text; kept text; listing integer; first_notice uuid; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='takeback_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO takeback_results VALUES(c.name,passed,detail);
    RAISE NOTICE 'TAKEBACK_CASE|%|pass=%|%', c.name, CASE WHEN passed THEN 't' ELSE 'f' END, detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE
  passed integer;
  total integer;
BEGIN
  SELECT count(*) FILTER (WHERE r.passed),count(*) INTO passed,total FROM takeback_results AS r;
  RAISE NOTICE 'TAKEBACK_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF total <> 24 OR passed <> total THEN
    RAISE EXCEPTION 'TAKEBACK regression failed';
  END IF;
END
$summary$;
ROLLBACK;
