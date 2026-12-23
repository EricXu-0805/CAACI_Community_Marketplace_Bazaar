-- Disposable L-SQL only: never run this write regression on a hosted database.
-- Every case, including a success, rolls back its own subtransaction.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '900s';
SET LOCAL search_path = pg_catalog, public;

-- Migration J (20261223014707): after either side of a listing conversation blocked the other, the seller can still
-- delete the listing and mark it sold; whatever starts or continues a dealing stays refused. Members act through the
-- authenticated role and its row policies. A write that role holds no privilege for is also sent from a session of the
-- table owner that carries the member's token: there privileges and row policies decide nothing, so the answer is the
-- trigger's.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1223-2026-4000-8069-' || lpad(n::text,12,'0'))::uuid $$;

CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'BBAC scenario %: got %, wanted %', label, coalesce(actual, 'NULL'), wanted;
  END IF;
END
$$;
-- One statement under a role, carrying that member's token: 'ok:' and its single value, or SQLSTATE:message.
CREATE FUNCTION pg_temp.run_as(role_name text, member integer, statement text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', pg_temp.id(member)::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.id(member), 'role', 'authenticated')::text, true);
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
-- A signed-in member, through the API role.
CREATE FUNCTION pg_temp.member(member integer, statement text) RETURNS text LANGUAGE sql AS
$$ SELECT pg_temp.run_as('authenticated', member, statement) $$;
-- The same member's token in a session of the role that owns the four tables.
CREATE FUNCTION pg_temp.owner(member integer, statement text) RETURNS text LANGUAGE sql AS
$$ SELECT pg_temp.run_as('postgres', member, statement) $$;
-- The block under test, written by its blocker through the API role.
CREATE FUNCTION pg_temp.block(state text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF state IN ('seller-blocks-buyer', 'both-block') THEN
    PERFORM pg_temp.expect('member 1 blocks member 2', pg_temp.member(1,
      'WITH b AS (INSERT INTO public.blocks(blocker_id,blocked_id) VALUES (auth.uid(),pg_temp.id(2)) RETURNING 1) SELECT count(*) FROM b'), 'ok:1');
  END IF;
  IF state IN ('buyer-blocks-seller', 'both-block') THEN
    PERFORM pg_temp.expect('member 2 blocks member 1', pg_temp.member(2,
      'WITH b AS (INSERT INTO public.blocks(blocker_id,blocked_id) VALUES (auth.uid(),pg_temp.id(1)) RETURNING 1) SELECT count(*) FROM b'), 'ok:1');
  END IF;
  PERFORM pg_temp.expect('blocks between members 1 and 2', (SELECT count(*)::text FROM public.blocks
    WHERE (blocker_id, blocked_id) IN ((pg_temp.id(1), pg_temp.id(2)), (pg_temp.id(2), pg_temp.id(1)))),
    CASE state WHEN 'both-block' THEN '2' ELSE '1' END);
END
$$;
-- A row as stored, without the columns named: what must read the same before and after.
CREATE FUNCTION pg_temp.kept(relation regclass, row_id integer, dropped text[] DEFAULT '{}') RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  stored jsonb;
BEGIN
  EXECUTE format('SELECT to_jsonb(t) FROM %s AS t WHERE t.id = $1', relation) INTO stored USING pg_temp.id(row_id);
  RETURN coalesce((stored - dropped)::text, 'no row');
END
$$;
CREATE FUNCTION pg_temp.listing_of(relation regclass, row_id integer) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  stored jsonb;
BEGIN
  EXECUTE format('SELECT to_jsonb(t) FROM %s AS t WHERE t.id = $1', relation) INTO stored USING pg_temp.id(row_id);
  RETURN CASE WHEN stored IS NULL THEN 'no row' ELSE coalesce(right(stored ->> 'item_id', 3), 'none') END;
END
$$;
-- Who has a conversation archived, and since when.
CREATE FUNCTION pg_temp.archived(conversation integer) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(right(a.user_id::text, 1) || '@' || a.archived_at, ',' ORDER BY a.user_id), 'nobody')
    FROM public.conversation_archives AS a WHERE a.conversation_id = pg_temp.id(conversation)
$$;
-- The statements the cases send more than once. Each returns one value.
CREATE FUNCTION pg_temp.q_archive(conversation integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT ''archived'' FROM public.archive_conversation(pg_temp.id(%s), auth.uid())', conversation) $$;
CREATE FUNCTION pg_temp.q_delete(item integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH gone AS (DELETE FROM public.items WHERE id = pg_temp.id(%s) RETURNING 1) SELECT count(*) FROM gone', item) $$;
CREATE FUNCTION pg_temp.q_sold_without_buyer(item integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT r.status::text FROM public.mark_item_sold_without_buyer(pg_temp.id(%s), auth.uid()) AS r', item) $$;
CREATE FUNCTION pg_temp.q_sold(item integer, offer integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT r.status::text FROM public.mark_item_sold(pg_temp.id(%s), pg_temp.id(%s), auth.uid()) AS r', item, offer) $$;
CREATE FUNCTION pg_temp.q_message(row_id integer, conversation integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH m AS (INSERT INTO public.messages(id,conversation_id,sender_id,content) VALUES (pg_temp.id(%s),pg_temp.id(%s),auth.uid(),%L) RETURNING 1) SELECT count(*) FROM m',
     row_id, conversation, 'BBAC is this still available ' || row_id) $$;
CREATE FUNCTION pg_temp.q_offer(conversation integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT r.status FROM public.make_offer(pg_temp.id(%s), 18, auth.uid(), %L) AS r', conversation, 'BBAC another offer') $$;
CREATE FUNCTION pg_temp.q_answer_offer(offer integer, action text) RETURNS text LANGUAGE sql AS
$$ SELECT CASE action WHEN 'counter'
     THEN format('SELECT r.status FROM public.respond_to_offer(pg_temp.id(%s), %L, auth.uid(), 23, %L) AS r', offer, action, 'BBAC counter')
     ELSE format('SELECT r.status FROM public.respond_to_offer(pg_temp.id(%s), %L, auth.uid()) AS r', offer, action) END $$;
CREATE FUNCTION pg_temp.q_meetup(conversation integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT r.status FROM public.propose_meetup(pg_temp.id(%s), %L, now() + interval ''2 days'', auth.uid(), %L) AS r',
     conversation, 'BBAC Main Library', 'BBAC by the entrance') $$;
CREATE FUNCTION pg_temp.q_answer_meetup(meetup integer, action text) RETURNS text LANGUAGE sql AS
$$ SELECT CASE action WHEN 'reschedule'
     THEN format('SELECT r.status FROM public.respond_to_meetup(pg_temp.id(%s), %L, auth.uid(), %L, now() + interval ''3 days'', %L) AS r',
       meetup, action, 'BBAC Illini Union', 'BBAC a day later')
     ELSE format('SELECT r.status FROM public.respond_to_meetup(pg_temp.id(%s), %L, auth.uid()) AS r', meetup, action) END $$;
CREATE FUNCTION pg_temp.q_conversation(item integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH c AS (INSERT INTO public.conversations(item_id,buyer_id,seller_id) VALUES (pg_temp.id(%s),auth.uid(),pg_temp.id(1)) RETURNING 1) SELECT count(*) FROM c', item) $$;
-- A write of one row that answers 'written'.
CREATE FUNCTION pg_temp.q_set(relation text, row_id integer, assignments text) RETURNS text LANGUAGE sql AS
$$ SELECT format('UPDATE public.%I SET %s WHERE id = pg_temp.id(%s) RETURNING ''written''', relation, assignments, row_id) $$;

-- Member 1 sells; member 2 buys and is the other side of the block; member 3 is another buyer; member 4 has no part.
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'bbac-'||n||'@example.invalid','authenticated','authenticated',
 jsonb_build_object('nickname','BBAC member '||n) FROM generate_series(1,4) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'BBAC member '||n,'bbac-'||n||'@example.invalid' FROM generate_series(1,4) n
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;
-- Listings of member 1: 201 is deleted, 202 is sold without a buyer, 203 is sold to member 3, 204 stays open, and
-- nobody has asked about 205.
INSERT INTO public.items(id,user_id,title,price,negotiable,status) VALUES
 (pg_temp.id(201),pg_temp.id(1),'BBAC floor lamp',30,true,'active'),
 (pg_temp.id(202),pg_temp.id(1),'BBAC bike rack',45,true,'active'),
 (pg_temp.id(203),pg_temp.id(1),'BBAC mini fridge',60,true,'active'),
 (pg_temp.id(204),pg_temp.id(1),'BBAC desk chair',25,true,'active'),
 (pg_temp.id(205),pg_temp.id(1),'BBAC bookshelf',20,true,'active');
-- Member 2 asked about 201-204, member 3 about 203.
INSERT INTO public.conversations(id,item_id,buyer_id,seller_id) VALUES
 (pg_temp.id(301),pg_temp.id(201),pg_temp.id(2),pg_temp.id(1)),
 (pg_temp.id(302),pg_temp.id(202),pg_temp.id(2),pg_temp.id(1)),
 (pg_temp.id(303),pg_temp.id(203),pg_temp.id(2),pg_temp.id(1)),
 (pg_temp.id(304),pg_temp.id(203),pg_temp.id(3),pg_temp.id(1)),
 (pg_temp.id(305),pg_temp.id(204),pg_temp.id(2),pg_temp.id(1));
INSERT INTO public.offers(id,conversation_id,item_id,from_user,to_user,price,status,expires_at,created_at,updated_at) VALUES
 -- Member 2's open offers on the three listings that are closed.
 (pg_temp.id(401),pg_temp.id(301),pg_temp.id(201),pg_temp.id(2),pg_temp.id(1),25,'pending',now()+interval '22 hours',now()-interval '2 hours',now()-interval '2 hours'),
 (pg_temp.id(402),pg_temp.id(302),pg_temp.id(202),pg_temp.id(2),pg_temp.id(1),40,'pending',now()+interval '22 hours',now()-interval '2 hours',now()-interval '2 hours'),
 (pg_temp.id(403),pg_temp.id(303),pg_temp.id(203),pg_temp.id(2),pg_temp.id(1),50,'pending',now()+interval '22 hours',now()-interval '2 hours',now()-interval '2 hours'),
 -- Member 3's offer on 203, accepted in time: the one the seller selects.
 (pg_temp.id(404),pg_temp.id(304),pg_temp.id(203),pg_temp.id(3),pg_temp.id(1),55,'accepted',now()+interval '20 hours',now()-interval '4 hours',now()-interval '1 hour'),
 -- On 204, which stays: an open offer the refused actions aim at, and an accepted one.
 (pg_temp.id(405),pg_temp.id(305),pg_temp.id(204),pg_temp.id(2),pg_temp.id(1),20,'pending',now()+interval '22 hours',now()-interval '2 hours',now()-interval '2 hours'),
 (pg_temp.id(406),pg_temp.id(305),pg_temp.id(204),pg_temp.id(1),pg_temp.id(2),22,'accepted',now()+interval '20 hours',now()-interval '5 hours',now()-interval '3 hours');
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status,expires_at) VALUES
 (pg_temp.id(501),pg_temp.id(301),pg_temp.id(201),pg_temp.id(2),pg_temp.id(1),'BBAC Main Library',now()+interval '2 days','pending',now()+interval '1 day'),
 (pg_temp.id(502),pg_temp.id(305),pg_temp.id(204),pg_temp.id(2),pg_temp.id(1),'BBAC Illini Union',now()+interval '2 days','pending',now()+interval '1 day'),
 (pg_temp.id(503),pg_temp.id(303),pg_temp.id(203),pg_temp.id(2),pg_temp.id(1),'BBAC Grainger',now()+interval '3 days','accepted',now()+interval '1 day');
INSERT INTO public.messages(id,conversation_id,sender_id,content,message_type) VALUES
 (pg_temp.id(601),pg_temp.id(301),pg_temp.id(2),'BBAC is the lamp still there','text'),
 (pg_temp.id(602),pg_temp.id(305),pg_temp.id(2),'BBAC would you take twenty','text');

DO $fixture$
DECLARE
  missing text;
BEGIN
  -- The replay image ends the server process on a refused EXECUTE instead of answering 42501, so every function a
  -- case calls is read from the catalog first.
  SELECT string_agg(f.role_name || ' ' || f.signature, ', ') INTO missing
    FROM (VALUES
      ('authenticated', 'public.archive_conversation(uuid,uuid)'),
      ('authenticated', 'public.mark_item_sold(uuid,uuid,uuid)'),
      ('authenticated', 'public.mark_item_sold_without_buyer(uuid,uuid)'),
      ('authenticated', 'public.make_offer(uuid,numeric,uuid,text)'),
      ('authenticated', 'public.respond_to_offer(uuid,text,uuid,numeric,text)'),
      ('authenticated', 'public.propose_meetup(uuid,text,timestamptz,uuid,text)'),
      ('authenticated', 'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)'),
      ('authenticated', 'public.reschedule_accepted_meetup(uuid,text,timestamptz,uuid,text)'),
      ('authenticated', 'public.set_conversation_read_state(uuid,uuid,boolean)'),
      ('authenticated', 'auth.uid()'),
      ('postgres', 'auth.uid()')
    ) AS f(role_name, signature)
   WHERE to_regprocedure(f.signature) IS NULL
      OR NOT has_function_privilege(f.role_name, to_regprocedure(f.signature), 'EXECUTE');
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'BBAC fixture: not executable: %', missing;
  END IF;
  -- The owner sessions below are sessions of the role that owns the four tables.
  IF EXISTS (
    SELECT 1 FROM pg_class AS c
     WHERE c.oid IN ('public.conversations'::regclass, 'public.offers'::regclass, 'public.meetups'::regclass, 'public.messages'::regclass)
       AND pg_get_userbyid(c.relowner) <> 'postgres'
  ) THEN
    RAISE EXCEPTION 'BBAC fixture: the four tables are not owned by postgres';
  END IF;
  IF (SELECT count(*) FROM public.profiles WHERE id IN (pg_temp.id(1), pg_temp.id(2), pg_temp.id(3), pg_temp.id(4))) <> 4
     OR (SELECT count(*) FROM public.items WHERE user_id = pg_temp.id(1) AND status = 'active') <> 5
     OR (SELECT count(*) FROM public.conversations WHERE seller_id = pg_temp.id(1)) <> 5
     OR (SELECT count(*) FROM public.offers WHERE pg_temp.id(1) IN (from_user, to_user)) <> 6
     OR (SELECT count(*) FROM public.meetups WHERE to_user = pg_temp.id(1)) <> 3
     OR (SELECT count(*) FROM public.messages WHERE sender_id = pg_temp.id(2)) <> 2
     OR (SELECT count(*) FROM public.blocks WHERE pg_temp.id(1) IN (blocker_id, blocked_id) OR pg_temp.id(2) IN (blocker_id, blocked_id)) <> 0 THEN
    RAISE EXCEPTION 'BBAC fixture is incomplete';
  END IF;
END
$fixture$;

CREATE TEMP TABLE bbac_states(ord integer, name text);
INSERT INTO bbac_states VALUES (1,'seller-blocks-buyer'), (2,'buyer-blocks-seller'), (3,'both-block');
-- blocked: the case runs once in each state; it places the block itself with pg_temp.block(state).
CREATE TEMP TABLE bbac_cases(ord integer, name text, blocked boolean, statement text);
INSERT INTO bbac_cases VALUES
(1,'seller-deletes-listing',true,$case$
PERFORM pg_temp.expect('the seller archives the conversation', pg_temp.member(1, pg_temp.q_archive(301)), 'ok:archived');
PERFORM pg_temp.expect('the buyer archives it too', pg_temp.member(2, pg_temp.q_archive(301)), 'ok:archived');
PERFORM pg_temp.block(state);
was := ARRAY[pg_temp.kept('public.conversations', 301, ARRAY['item_id']), pg_temp.kept('public.offers', 401, ARRAY['item_id']),
  pg_temp.kept('public.meetups', 501, ARRAY['item_id']), pg_temp.kept('public.messages', 601), pg_temp.archived(301)];
PERFORM pg_temp.expect('the seller deletes the listing', pg_temp.member(1, pg_temp.q_delete(201)), 'ok:1');
PERFORM pg_temp.expect('listing gone', (SELECT count(*)::text FROM public.items WHERE id = pg_temp.id(201)), '0');
PERFORM pg_temp.expect('conversation names no listing', pg_temp.listing_of('public.conversations', 301), 'none');
PERFORM pg_temp.expect('conversation otherwise as it was', pg_temp.kept('public.conversations', 301, ARRAY['item_id']), was[1]);
PERFORM pg_temp.expect('offer names no listing', pg_temp.listing_of('public.offers', 401), 'none');
PERFORM pg_temp.expect('offer otherwise as it was', pg_temp.kept('public.offers', 401, ARRAY['item_id']), was[2]);
PERFORM pg_temp.expect('offer still open', (SELECT status FROM public.offers WHERE id = pg_temp.id(401)), 'pending');
PERFORM pg_temp.expect('meetup names no listing', pg_temp.listing_of('public.meetups', 501), 'none');
PERFORM pg_temp.expect('meetup otherwise as it was', pg_temp.kept('public.meetups', 501, ARRAY['item_id']), was[3]);
PERFORM pg_temp.expect('message as it was', pg_temp.kept('public.messages', 601), was[4]);
PERFORM pg_temp.expect('both still have it archived', (SELECT count(*)::text FROM public.conversation_archives WHERE conversation_id = pg_temp.id(301)), '2');
PERFORM pg_temp.expect('archived since the same moments', pg_temp.archived(301), was[5]);
$case$),
(2,'sold-without-buyer',true,$case$
PERFORM pg_temp.expect('the seller archives the conversation', pg_temp.member(1, pg_temp.q_archive(302)), 'ok:archived');
PERFORM pg_temp.expect('the buyer archives it too', pg_temp.member(2, pg_temp.q_archive(302)), 'ok:archived');
PERFORM pg_temp.block(state);
was := ARRAY[pg_temp.kept('public.offers', 402, ARRAY['status', 'updated_at'])];
PERFORM pg_temp.expect('the seller marks the listing sold', pg_temp.member(1, pg_temp.q_sold_without_buyer(202)), 'ok:sold');
PERFORM pg_temp.expect('listing sold', (SELECT status::text FROM public.items WHERE id = pg_temp.id(202)), 'sold');
PERFORM pg_temp.expect('direct-sale row', (SELECT count(*)::text FROM private.item_direct_sales WHERE item_id = pg_temp.id(202) AND owner_id = pg_temp.id(1)), '1');
PERFORM pg_temp.expect('open offer cancelled', (SELECT status FROM public.offers WHERE id = pg_temp.id(402)), 'cancelled');
PERFORM pg_temp.expect('cancelled just now', (SELECT (updated_at > now() - interval '5 minutes')::text FROM public.offers WHERE id = pg_temp.id(402)), 'true');
PERFORM pg_temp.expect('offer otherwise as it was', pg_temp.kept('public.offers', 402, ARRAY['status', 'updated_at']), was[1]);
-- trg_clear_archives_offer_update takes the conversation out of both archives when an offer in it changes status.
PERFORM pg_temp.expect('nobody has the conversation archived any more', pg_temp.archived(302), 'nobody');
$case$),
(3,'sold-to-another-buyer',true,$case$
PERFORM pg_temp.expect('the seller archives the conversation', pg_temp.member(1, pg_temp.q_archive(303)), 'ok:archived');
PERFORM pg_temp.expect('the buyer archives it too', pg_temp.member(2, pg_temp.q_archive(303)), 'ok:archived');
PERFORM pg_temp.block(state);
was := ARRAY[pg_temp.kept('public.offers', 403, ARRAY['status', 'updated_at']), pg_temp.kept('public.offers', 404)];
PERFORM pg_temp.expect('the seller selects the offer of member 3', pg_temp.member(1, pg_temp.q_sold(203, 404)), 'ok:sold');
PERFORM pg_temp.expect('listing sold', (SELECT status::text FROM public.items WHERE id = pg_temp.id(203)), 'sold');
PERFORM pg_temp.expect('deal names member 3', (SELECT count(*)::text FROM private.item_deals
  WHERE item_id = pg_temp.id(203) AND offer_id = pg_temp.id(404) AND counterparty_id = pg_temp.id(3)), '1');
PERFORM pg_temp.expect('open offer of member 2 cancelled', (SELECT status FROM public.offers WHERE id = pg_temp.id(403)), 'cancelled');
PERFORM pg_temp.expect('offer otherwise as it was', pg_temp.kept('public.offers', 403, ARRAY['status', 'updated_at']), was[1]);
PERFORM pg_temp.expect('selected offer as it was', pg_temp.kept('public.offers', 404), was[2]);
PERFORM pg_temp.expect('nobody has the conversation with member 2 archived any more', pg_temp.archived(303), 'nobody');
$case$),
(4,'closing-shapes-in-an-owner-session',true,$case$
PERFORM pg_temp.block(state);
-- The second shape, sent by hand: a pending offer becomes cancelled, with updated_at and without.
PERFORM pg_temp.expect('pending to cancelled with updated_at', pg_temp.owner(1, pg_temp.q_set('offers', 405, $q$status = 'cancelled', updated_at = now()$q$)), 'ok:written');
PERFORM pg_temp.expect('pending to cancelled alone', pg_temp.owner(1, pg_temp.q_set('offers', 402, $q$status = 'cancelled'$q$)), 'ok:written');
-- The trigger does not ask who sends this shape: it is judged before the participants are looked up. What keeps
-- another member from sending it is the missing table privilege and the owner check of the two mark-sold functions
-- (case outsider-cannot-cancel).
PERFORM pg_temp.expect('the same write carrying the token of member 4', pg_temp.owner(4, pg_temp.q_set('offers', 403, $q$status = 'cancelled', updated_at = now()$q$)), 'ok:written');
-- The first shape, sent by hand. Listing 201 goes while foreign keys are not enforced, so the three references to
-- it are left the way the delete action finds them.
SET LOCAL session_replication_role = replica;
DELETE FROM public.items WHERE id = pg_temp.id(201);
SET LOCAL session_replication_role = origin;
PERFORM pg_temp.expect('the references dangle', pg_temp.listing_of('public.conversations', 301) || pg_temp.listing_of('public.offers', 401) || pg_temp.listing_of('public.meetups', 501)
  || (SELECT count(*) FROM public.items WHERE id = pg_temp.id(201)), '2012012010');
PERFORM pg_temp.expect('conversation: cleared and bumped', pg_temp.owner(1, pg_temp.q_set('conversations', 301, $q$item_id = NULL, last_message_at = last_message_at + interval '1 hour'$q$)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('conversation: pointed at another listing', pg_temp.owner(1, pg_temp.q_set('conversations', 301, 'item_id = pg_temp.id(205)')), '42501:conversation_unavailable');
PERFORM pg_temp.expect('conversation: cleared', pg_temp.owner(1, pg_temp.q_set('conversations', 301, 'item_id = NULL')), 'ok:written');
PERFORM pg_temp.expect('offer: cleared and repriced', pg_temp.owner(1, pg_temp.q_set('offers', 401, 'item_id = NULL, price = price + 1')), '42501:conversation_unavailable');
PERFORM pg_temp.expect('offer: pointed at another listing', pg_temp.owner(1, pg_temp.q_set('offers', 401, 'item_id = pg_temp.id(205)')), '42501:conversation_unavailable');
PERFORM pg_temp.expect('offer: cleared', pg_temp.owner(1, pg_temp.q_set('offers', 401, 'item_id = NULL')), 'ok:written');
PERFORM pg_temp.expect('meetup: cleared and moved', pg_temp.owner(1, pg_temp.q_set('meetups', 501, $q$item_id = NULL, spot = 'BBAC elsewhere'$q$)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('meetup: pointed at another listing', pg_temp.owner(1, pg_temp.q_set('meetups', 501, 'item_id = pg_temp.id(205)')), '42501:conversation_unavailable');
PERFORM pg_temp.expect('meetup: cleared', pg_temp.owner(1, pg_temp.q_set('meetups', 501, 'item_id = NULL')), 'ok:written');
$case$),
(5,'messages-still-refused',true,$case$
PERFORM pg_temp.block(state);
was := ARRAY[pg_temp.kept('public.messages', 602)];
PERFORM pg_temp.expect('the buyer sends a message', pg_temp.member(2, pg_temp.q_message(691, 305)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the seller sends a message', pg_temp.member(1, pg_temp.q_message(692, 305)), '42501:conversation_unavailable');
-- The row policy hides the message from its recipient, so marking it read writes nothing.
PERFORM pg_temp.expect('the seller marks the message read', pg_temp.member(1,
  'WITH m AS (UPDATE public.messages SET is_read = true WHERE id = pg_temp.id(602) RETURNING 1) SELECT count(*) FROM m'), 'ok:0');
PERFORM pg_temp.expect('the seller marks the conversation read', pg_temp.member(1,
  $q$SELECT 'set' FROM public.set_conversation_read_state(pg_temp.id(305), auth.uid(), false)$q$), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the buyer edits the message', pg_temp.member(2, pg_temp.q_set('messages', 602, $q$content = 'BBAC edited'$q$)), '42501:permission denied for table messages');
PERFORM pg_temp.expect('owner session: marked read', pg_temp.owner(1, pg_temp.q_set('messages', 602, 'is_read = true')), '42501:conversation_unavailable');
PERFORM pg_temp.expect('owner session: edited', pg_temp.owner(2, pg_temp.q_set('messages', 602, $q$content = 'BBAC edited'$q$)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('message as it was', pg_temp.kept('public.messages', 602), was[1]);
PERFORM pg_temp.expect('no message added', (SELECT count(*)::text FROM public.messages WHERE conversation_id = pg_temp.id(305)), '1');
$case$),
(6,'offers-still-refused',true,$case$
PERFORM pg_temp.block(state);
was := ARRAY[pg_temp.kept('public.offers', 405), pg_temp.kept('public.offers', 406)];
PERFORM pg_temp.expect('the buyer makes another offer', pg_temp.member(2, pg_temp.q_offer(305)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the seller makes an offer', pg_temp.member(1, pg_temp.q_offer(305)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the seller accepts', pg_temp.member(1, pg_temp.q_answer_offer(405, 'accept')), '42501:offer_unavailable');
PERFORM pg_temp.expect('the seller declines', pg_temp.member(1, pg_temp.q_answer_offer(405, 'decline')), '42501:offer_unavailable');
PERFORM pg_temp.expect('the seller counters', pg_temp.member(1, pg_temp.q_answer_offer(405, 'counter')), '42501:offer_unavailable');
PERFORM pg_temp.expect('the seller writes the offer', pg_temp.member(1, pg_temp.q_set('offers', 405, $q$status = 'accepted'$q$)), '42501:permission denied for table offers');
-- The same transitions in an owner session: the trigger refuses every one but the cancellation.
FOREACH got IN ARRAY ARRAY['accepted', 'declined', 'countered', 'expired'] LOOP
  PERFORM pg_temp.expect('owner session: pending to ' || got, pg_temp.owner(1, pg_temp.q_set('offers', 405, format('status = %L, updated_at = now()', got))), '42501:conversation_unavailable');
END LOOP;
PERFORM pg_temp.expect('owner session: a new offer row', pg_temp.owner(2,
  'INSERT INTO public.offers(conversation_id,item_id,from_user,to_user,price) VALUES (pg_temp.id(305),pg_temp.id(204),auth.uid(),pg_temp.id(1),19) RETURNING status'), '42501:conversation_unavailable');
PERFORM pg_temp.expect('open offer as it was', pg_temp.kept('public.offers', 405), was[1]);
PERFORM pg_temp.expect('accepted offer as it was', pg_temp.kept('public.offers', 406), was[2]);
PERFORM pg_temp.expect('no offer added', (SELECT count(*)::text FROM public.offers WHERE conversation_id = pg_temp.id(305)), '2');
$case$),
(7,'meetups-still-refused',true,$case$
PERFORM pg_temp.block(state);
was := ARRAY[pg_temp.kept('public.meetups', 502), pg_temp.kept('public.meetups', 503)];
PERFORM pg_temp.expect('the buyer proposes a meetup', pg_temp.member(2, pg_temp.q_meetup(302)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the seller proposes a meetup', pg_temp.member(1, pg_temp.q_meetup(302)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the seller accepts', pg_temp.member(1, pg_temp.q_answer_meetup(502, 'accept')), '42501:meetup_unavailable');
PERFORM pg_temp.expect('the seller declines', pg_temp.member(1, pg_temp.q_answer_meetup(502, 'decline')), '42501:meetup_unavailable');
PERFORM pg_temp.expect('the seller proposes another time', pg_temp.member(1, pg_temp.q_answer_meetup(502, 'reschedule')), '42501:meetup_unavailable');
PERFORM pg_temp.expect('the buyer changes the confirmed meetup', pg_temp.member(2,
  $q$SELECT r.status FROM public.reschedule_accepted_meetup(pg_temp.id(503), 'BBAC Illini Union', now() + interval '3 days', auth.uid(), 'BBAC a day later') AS r$q$), '42501:meetup_unavailable');
PERFORM pg_temp.expect('the seller writes the meetup', pg_temp.member(1, pg_temp.q_set('meetups', 502, $q$spot = 'BBAC elsewhere'$q$)), '42501:permission denied for table meetups');
FOREACH got IN ARRAY ARRAY[$q$status = 'accepted', updated_at = now()$q$, $q$status = 'declined', updated_at = now()$q$,
  $q$status = 'rescheduled', updated_at = now()$q$, $q$spot = 'BBAC elsewhere'$q$, $q$meet_at = meet_at + interval '1 day'$q$, $q$note = 'BBAC changed'$q$] LOOP
  PERFORM pg_temp.expect('owner session: ' || got, pg_temp.owner(1, pg_temp.q_set('meetups', 502, got)), '42501:conversation_unavailable');
END LOOP;
PERFORM pg_temp.expect('owner session: a new meetup row', pg_temp.owner(2,
  $q$INSERT INTO public.meetups(conversation_id,item_id,from_user,to_user,spot,meet_at) VALUES (pg_temp.id(305),pg_temp.id(204),auth.uid(),pg_temp.id(1),'BBAC Main Library',now() + interval '2 days') RETURNING status$q$), '42501:conversation_unavailable');
PERFORM pg_temp.expect('open meetup as it was', pg_temp.kept('public.meetups', 502), was[1]);
PERFORM pg_temp.expect('confirmed meetup as it was', pg_temp.kept('public.meetups', 503), was[2]);
PERFORM pg_temp.expect('no meetup added', (SELECT count(*)::text FROM public.meetups WHERE to_user = pg_temp.id(1) OR from_user = pg_temp.id(1)), '3');
$case$),
(8,'conversations-still-refused',true,$case$
PERFORM pg_temp.block(state);
was := ARRAY[pg_temp.kept('public.conversations', 305)];
PERFORM pg_temp.expect('the buyer asks about another listing', pg_temp.member(2, pg_temp.q_conversation(205)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the buyer starts a direct conversation', pg_temp.member(2,
  'WITH c AS (INSERT INTO public.conversations(buyer_id,seller_id,is_direct) VALUES (auth.uid(),pg_temp.id(1),true) RETURNING 1) SELECT count(*) FROM c'), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the seller starts a direct conversation', pg_temp.member(1,
  'WITH c AS (INSERT INTO public.conversations(buyer_id,seller_id,is_direct) VALUES (auth.uid(),pg_temp.id(2),true) RETURNING 1) SELECT count(*) FROM c'), '42501:conversation_unavailable');
-- The row policy hides the conversation from both, so a flag write reaches no row.
PERFORM pg_temp.expect('the seller pins the conversation', pg_temp.member(1,
  'WITH c AS (UPDATE public.conversations SET is_pinned_seller = true WHERE id = pg_temp.id(305) RETURNING 1) SELECT count(*) FROM c'), 'ok:0');
PERFORM pg_temp.expect('owner session: pinned', pg_temp.owner(1, pg_temp.q_set('conversations', 305, 'is_pinned_seller = true')), '42501:conversation_unavailable');
PERFORM pg_temp.expect('owner session: bumped', pg_temp.owner(2, pg_temp.q_set('conversations', 305, $q$last_message_at = last_message_at + interval '1 hour'$q$)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('conversation as it was', pg_temp.kept('public.conversations', 305), was[1]);
PERFORM pg_temp.expect('no conversation added', (SELECT count(*)::text FROM public.conversations
  WHERE pg_temp.id(2) IN (buyer_id, seller_id) AND pg_temp.id(1) IN (buyer_id, seller_id)), '4');
$case$),
(9,'item-reference-not-rewritten',true,$case$
DECLARE
  target record;
  change text;
  sender integer;
BEGIN
  PERFORM pg_temp.block(state);
  was := ARRAY[pg_temp.kept('public.conversations', 305), pg_temp.kept('public.offers', 405), pg_temp.kept('public.meetups', 502)];
  -- Listing 204 exists, so neither write is what the delete action of a listing sends.
  FOR target IN SELECT * FROM (VALUES ('conversations', 305), ('offers', 405), ('meetups', 502)) AS t(relation, row_id) LOOP
    FOREACH change IN ARRAY ARRAY['item_id = pg_temp.id(205)', 'item_id = NULL'] LOOP
      FOREACH sender IN ARRAY ARRAY[1, 2] LOOP
        PERFORM pg_temp.expect(format('owner session, member %s: %s %s', sender, target.relation, change),
          pg_temp.owner(sender, pg_temp.q_set(target.relation, target.row_id, change)), '42501:conversation_unavailable');
        PERFORM pg_temp.expect(format('member %s: %s %s', sender, target.relation, change),
          pg_temp.member(sender, pg_temp.q_set(target.relation, target.row_id, change)), '42501:permission denied for table ' || target.relation);
      END LOOP;
    END LOOP;
  END LOOP;
  PERFORM pg_temp.expect('conversation as it was', pg_temp.kept('public.conversations', 305), was[1]);
  PERFORM pg_temp.expect('offer as it was', pg_temp.kept('public.offers', 405), was[2]);
  PERFORM pg_temp.expect('meetup as it was', pg_temp.kept('public.meetups', 502), was[3]);
END;
$case$),
(10,'cancelling-changes-nothing-else',true,$case$
PERFORM pg_temp.block(state);
was := ARRAY[pg_temp.kept('public.offers', 405), pg_temp.kept('public.offers', 406)];
FOREACH got IN ARRAY ARRAY['price = price + 1', $q$note = 'BBAC changed'$q$, 'to_user = pg_temp.id(3)', 'from_user = pg_temp.id(3)',
  $q$expires_at = expires_at + interval '1 day'$q$, 'created_at = now()', 'item_id = NULL', 'item_id = pg_temp.id(205)', 'parent_offer_id = pg_temp.id(406)'] LOOP
  PERFORM pg_temp.expect('owner session: cancelled and ' || got, pg_temp.owner(1, pg_temp.q_set('offers', 405, $q$status = 'cancelled', updated_at = now(), $q$ || got)), '42501:conversation_unavailable');
END LOOP;
PERFORM pg_temp.expect('owner session: an accepted offer cancelled', pg_temp.owner(1, pg_temp.q_set('offers', 406, $q$status = 'cancelled', updated_at = now()$q$)), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the seller cancels and reprices', pg_temp.member(1, pg_temp.q_set('offers', 405, $q$status = 'cancelled', price = price + 1$q$)), '42501:permission denied for table offers');
PERFORM pg_temp.expect('the buyer cancels and renotes', pg_temp.member(2, pg_temp.q_set('offers', 405, $q$status = 'cancelled', note = 'BBAC changed'$q$)), '42501:permission denied for table offers');
PERFORM pg_temp.expect('the seller cancels and readdresses', pg_temp.member(1, pg_temp.q_set('offers', 405, $q$status = 'cancelled', to_user = pg_temp.id(3)$q$)), '42501:permission denied for table offers');
PERFORM pg_temp.expect('open offer as it was', pg_temp.kept('public.offers', 405), was[1]);
PERFORM pg_temp.expect('accepted offer as it was', pg_temp.kept('public.offers', 406), was[2]);
$case$),
(11,'outsider-cannot-cancel',true,$case$
PERFORM pg_temp.block(state);
was := ARRAY[pg_temp.kept('public.offers', 402), pg_temp.kept('public.offers', 403)];
PERFORM pg_temp.expect('member 4 marks the listing sold', pg_temp.member(4, pg_temp.q_sold_without_buyer(202)), '42501:item_unavailable');
PERFORM pg_temp.expect('member 4 selects an offer on a listing', pg_temp.member(4, pg_temp.q_sold(203, 404)), '42501:item_unavailable');
PERFORM pg_temp.expect('the buyer marks the listing sold', pg_temp.member(2, pg_temp.q_sold_without_buyer(202)), '42501:item_unavailable');
PERFORM pg_temp.expect('member 4 answers the offer', pg_temp.member(4, pg_temp.q_answer_offer(402, 'decline')), '42501:offer_unavailable');
PERFORM pg_temp.expect('member 4 cancels the offer', pg_temp.member(4, pg_temp.q_set('offers', 402, $q$status = 'cancelled'$q$)), '42501:permission denied for table offers');
PERFORM pg_temp.expect('the buyer cancels the offer', pg_temp.member(2, pg_temp.q_set('offers', 402, $q$status = 'cancelled'$q$)), '42501:permission denied for table offers');
PERFORM pg_temp.expect('member 4 sees no offer', pg_temp.member(4, 'SELECT count(*) FROM public.offers WHERE id IN (pg_temp.id(402), pg_temp.id(403))'), 'ok:0');
FOREACH got IN ARRAY ARRAY['anon', 'authenticated'] LOOP
  PERFORM pg_temp.expect(got || ' holds UPDATE on a column of offers', has_any_column_privilege(got, 'public.offers', 'UPDATE')::text, 'false');
  PERFORM pg_temp.expect(got || ' executes the trigger function', has_function_privilege(got, 'public.enforce_chat_block_boundary()', 'EXECUTE')::text, 'false');
END LOOP;
PERFORM pg_temp.expect('offer on 202 as it was', pg_temp.kept('public.offers', 402), was[1]);
PERFORM pg_temp.expect('offer on 203 as it was', pg_temp.kept('public.offers', 403), was[2]);
$case$),
(12,'closing-without-a-block',false,$case$
-- The same three closings when nobody blocked anybody: the archives end up the same way.
PERFORM pg_temp.expect('archives', pg_temp.member(1, pg_temp.q_archive(301)) || pg_temp.member(2, pg_temp.q_archive(301)) || pg_temp.member(1, pg_temp.q_archive(302))
  || pg_temp.member(2, pg_temp.q_archive(302)) || pg_temp.member(1, pg_temp.q_archive(303)) || pg_temp.member(2, pg_temp.q_archive(303)), repeat('ok:archived', 6));
was := ARRAY[pg_temp.archived(301)];
PERFORM pg_temp.expect('the seller deletes the listing', pg_temp.member(1, pg_temp.q_delete(201)), 'ok:1');
PERFORM pg_temp.expect('archived since the same moments', pg_temp.archived(301), was[1]);
PERFORM pg_temp.expect('the seller marks the listing sold', pg_temp.member(1, pg_temp.q_sold_without_buyer(202)), 'ok:sold');
PERFORM pg_temp.expect('open offer cancelled', (SELECT status FROM public.offers WHERE id = pg_temp.id(402)), 'cancelled');
PERFORM pg_temp.expect('nobody has that conversation archived any more', pg_temp.archived(302), 'nobody');
PERFORM pg_temp.expect('the seller selects the offer of member 3', pg_temp.member(1, pg_temp.q_sold(203, 404)), 'ok:sold');
PERFORM pg_temp.expect('open offer of member 2 cancelled', (SELECT status FROM public.offers WHERE id = pg_temp.id(403)), 'cancelled');
PERFORM pg_temp.expect('nobody has the conversation with member 2 archived any more', pg_temp.archived(303), 'nobody');
$case$),
(13,'unblocked-pair-still-works',false,$case$
-- What the refused cases send, when nobody blocked anybody.
PERFORM pg_temp.expect('the buyer sends a message', pg_temp.member(2, pg_temp.q_message(691, 305)), 'ok:1');
PERFORM pg_temp.expect('the seller marks a message read', pg_temp.member(1,
  'WITH m AS (UPDATE public.messages SET is_read = true WHERE id = pg_temp.id(602) RETURNING 1) SELECT count(*) FROM m'), 'ok:1');
PERFORM pg_temp.expect('the buyer makes another offer', pg_temp.member(2, pg_temp.q_offer(305)), 'ok:pending');
PERFORM pg_temp.expect('the seller accepts', pg_temp.member(1, pg_temp.q_answer_offer(405, 'accept')), 'ok:accepted');
PERFORM pg_temp.expect('the buyer proposes a meetup', pg_temp.member(2, pg_temp.q_meetup(302)), 'ok:pending');
PERFORM pg_temp.expect('the seller accepts the meetup', pg_temp.member(1, pg_temp.q_answer_meetup(502, 'accept')), 'ok:accepted');
PERFORM pg_temp.expect('the buyer asks about another listing', pg_temp.member(2, pg_temp.q_conversation(205)), 'ok:1');
PERFORM pg_temp.expect('the seller pins the conversation', pg_temp.member(1,
  'WITH c AS (UPDATE public.conversations SET is_pinned_seller = true WHERE id = pg_temp.id(305) RETURNING 1) SELECT count(*) FROM c'), 'ok:1');
-- The trigger is a rule about blocks, not about item_id: without a block it lets a participant's owner session
-- point an offer at another listing, as it always has.
PERFORM pg_temp.expect('owner session: offer pointed at another listing', pg_temp.owner(1, pg_temp.q_set('offers', 405, 'item_id = pg_temp.id(205)')), 'ok:written');
$case$);

CREATE TEMP TABLE bbac_results(name text, passed boolean, detail text);
DO $run$
DECLARE
  c record;
  passed boolean;
  detail text;
BEGIN
  FOR c IN
    SELECT k.name || CASE WHEN k.blocked THEN '@' || s.name ELSE '' END AS name, k.statement, s.name AS state
      FROM bbac_cases AS k LEFT JOIN bbac_states AS s ON k.blocked
     ORDER BY k.ord, s.ord
  LOOP
    passed := false;
    detail := '';
    BEGIN
      EXECUTE 'DO $one$ DECLARE got text; was text[]; state text := '||coalesce(quote_literal(c.state), 'NULL')||'; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='bbac_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO bbac_results VALUES(c.name,passed,detail);
    RAISE NOTICE 'BBAC_CASE|%|pass=%|%', c.name, CASE WHEN passed THEN 't' ELSE 'f' END, detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE
  passed integer;
  total integer;
BEGIN
  SELECT count(*) FILTER (WHERE r.passed),count(*) INTO passed,total FROM bbac_results AS r;
  RAISE NOTICE 'BBAC_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF total <> 35 OR passed <> total THEN
    RAISE EXCEPTION 'BBAC regression failed';
  END IF;
END
$summary$;
ROLLBACK;
