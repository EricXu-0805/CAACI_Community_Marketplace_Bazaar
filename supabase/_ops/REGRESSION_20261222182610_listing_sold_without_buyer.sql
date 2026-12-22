-- Disposable L-SQL only: never run this write regression on a hosted database.
-- Every case, including a success, rolls back its own subtransaction.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '900s';
SET LOCAL search_path = pg_catalog, public;

-- Migration H (20261222182610): the owner marks a listing that has no accepted offer as sold without naming a
-- buyer. The sale gives no rating authority and sends no buyer notice; an accepted offer refuses it.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1222-2026-4000-8068-' || lpad(n::text,12,'0'))::uuid $$;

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
    RAISE EXCEPTION 'SOLDNB scenario %: got %, wanted %', label, coalesce(actual, 'NULL'), wanted;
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
-- The calls the cases make, as statements. The second argument is the account the client believes it is signed in as.
CREATE FUNCTION pg_temp.mark(item integer, believed integer) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT r.status::text FROM public.mark_item_sold_without_buyer(%L,%L) AS r', pg_temp.id(item), pg_temp.id(believed))
$$;
CREATE FUNCTION pg_temp.eligible(item integer, member integer) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT e.eligible::text FROM public.get_transaction_rating_eligibility(%L,%L) AS e', pg_temp.id(item), pg_temp.id(member))
$$;
CREATE FUNCTION pg_temp.rate(item integer, rater integer, ratee integer) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT r.id::text FROM public.submit_transaction_rating(%L,%L,5,%L,%L) AS r',
    pg_temp.id(item), pg_temp.id(ratee), 'SOLDNB rating', pg_temp.id(rater))
$$;

-- Member 1 sells; 2 and 5 are buyers; 3 has saved listings; 4 is an outsider.
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'soldnb-'||n||'@example.invalid','authenticated','authenticated',
 jsonb_build_object('nickname','SOLDNB member '||n) FROM generate_series(1,5) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'SOLDNB member '||n,'soldnb-'||n||'@example.invalid' FROM generate_series(1,5) n
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;
-- 201 takes no offers, 202 is free and reserved, 203 has an offer the owner could select, 204 has only open ones.
INSERT INTO public.items(id,user_id,title,price,negotiable,status) VALUES
 (pg_temp.id(201),pg_temp.id(1),'SOLDNB desk lamp',30,false,'active'),
 (pg_temp.id(202),pg_temp.id(1),'SOLDNB moving boxes',0,false,'reserved'),
 (pg_temp.id(203),pg_temp.id(1),'SOLDNB road bike',50,true,'active'),
 (pg_temp.id(204),pg_temp.id(1),'SOLDNB book shelf',40,true,'active');
INSERT INTO public.conversations(id,item_id,buyer_id,seller_id) VALUES
 (pg_temp.id(301),pg_temp.id(201),pg_temp.id(2),pg_temp.id(1)),
 (pg_temp.id(303),pg_temp.id(203),pg_temp.id(2),pg_temp.id(1)),
 (pg_temp.id(304),pg_temp.id(203),pg_temp.id(5),pg_temp.id(1)),
 (pg_temp.id(305),pg_temp.id(204),pg_temp.id(2),pg_temp.id(1)),
 (pg_temp.id(306),pg_temp.id(204),pg_temp.id(5),pg_temp.id(1));
INSERT INTO public.offers(id,conversation_id,item_id,from_user,to_user,price,status,expires_at,created_at,updated_at) VALUES
 -- 203: accepted in time, and one still open.
 (pg_temp.id(401),pg_temp.id(303),pg_temp.id(203),pg_temp.id(2),pg_temp.id(1),45,'accepted',now()+interval '20 hours',now()-interval '4 hours',now()-interval '1 hour'),
 (pg_temp.id(402),pg_temp.id(304),pg_temp.id(203),pg_temp.id(5),pg_temp.id(1),44,'pending',now()+interval '22 hours',now()-interval '2 hours',now()-interval '2 hours'),
 -- 204: two open (404 reaches the listing only through its conversation), then countered, declined, and accepted
 -- after it had expired, which the owner cannot select.
 (pg_temp.id(403),pg_temp.id(305),pg_temp.id(204),pg_temp.id(2),pg_temp.id(1),35,'pending',now()+interval '22 hours',now()-interval '2 hours',now()-interval '2 hours'),
 (pg_temp.id(404),pg_temp.id(306),NULL,pg_temp.id(1),pg_temp.id(5),38,'pending',now()+interval '22 hours',now()-interval '1 hour',now()-interval '1 hour'),
 (pg_temp.id(405),pg_temp.id(306),pg_temp.id(204),pg_temp.id(5),pg_temp.id(1),30,'countered',now()+interval '22 hours',now()-interval '3 hours',now()-interval '1 hour'),
 (pg_temp.id(406),pg_temp.id(305),pg_temp.id(204),pg_temp.id(2),pg_temp.id(1),20,'declined',now()+interval '20 hours',now()-interval '5 hours',now()-interval '4 hours'),
 (pg_temp.id(407),pg_temp.id(305),pg_temp.id(204),pg_temp.id(2),pg_temp.id(1),33,'accepted',now()-interval '2 hours',now()-interval '30 hours',now()-interval '1 hour');
INSERT INTO public.favorites(user_id,item_id) VALUES
 (pg_temp.id(3),pg_temp.id(201)),
 (pg_temp.id(3),pg_temp.id(204)),
 (pg_temp.id(2),pg_temp.id(204));

CREATE TEMP TABLE soldnb_cases(ord integer, name text, statement text);
INSERT INTO soldnb_cases VALUES
(1,'fixed-price-listing-sold',$case$
PERFORM pg_temp.expect('the owner marks it', pg_temp.as_role('authenticated', 1, pg_temp.mark(201, 1)), 'ok:sold');
PERFORM pg_temp.expect('status', (SELECT status::text FROM public.items WHERE id = pg_temp.id(201)), 'sold');
PERFORM pg_temp.expect('no deal row', (SELECT count(*)::text FROM private.item_deals WHERE item_id = pg_temp.id(201)), '0');
PERFORM pg_temp.expect('one direct-sale row', (SELECT count(*)::text FROM private.item_direct_sales
  WHERE item_id = pg_temp.id(201) AND owner_id = pg_temp.id(1) AND confirmed_at IS NOT NULL), '1');
$case$),
(2,'free-reserved-listing-sold',$case$
PERFORM pg_temp.expect('the owner marks it', pg_temp.as_role('authenticated', 1, pg_temp.mark(202, 1)), 'ok:sold');
PERFORM pg_temp.expect('status', (SELECT status::text FROM public.items WHERE id = pg_temp.id(202)), 'sold');
PERFORM pg_temp.expect('no deal row', (SELECT count(*)::text FROM private.item_deals WHERE item_id = pg_temp.id(202)), '0');
PERFORM pg_temp.expect('one direct-sale row', (SELECT count(*)::text FROM private.item_direct_sales
  WHERE item_id = pg_temp.id(202) AND owner_id = pg_temp.id(1)), '1');
$case$),
(3,'no-rating-authority',$case$
PERFORM pg_temp.expect('marked', pg_temp.as_role('authenticated', 1, pg_temp.mark(201, 1)), 'ok:sold');
PERFORM pg_temp.expect('owner not eligible', pg_temp.as_role('authenticated', 1, pg_temp.eligible(201, 1)), 'ok:false');
PERFORM pg_temp.expect('other party not eligible', pg_temp.as_role('authenticated', 2, pg_temp.eligible(201, 2)), 'ok:false');
PERFORM pg_temp.expect('owner cannot rate', pg_temp.as_role('authenticated', 1, pg_temp.rate(201, 1, 2)), '42501:rating_not_permitted');
PERFORM pg_temp.expect('other party cannot rate', pg_temp.as_role('authenticated', 2, pg_temp.rate(201, 2, 1)), '42501:rating_not_permitted');
PERFORM pg_temp.expect('no rating row', (SELECT count(*)::text FROM public.ratings WHERE item_id = pg_temp.id(201)), '0');
$case$),
(4,'savers-notified-once-no-buyer-notice',$case$
PERFORM pg_temp.expect('nothing before', (SELECT count(*)::text FROM public.notifications WHERE item_id = pg_temp.id(204)), '0');
PERFORM pg_temp.expect('marked', pg_temp.as_role('authenticated', 1, pg_temp.mark(204, 1)), 'ok:sold');
PERFORM pg_temp.expect('member 3 saved it', (SELECT count(*)::text FROM public.notifications
  WHERE item_id = pg_temp.id(204) AND user_id = pg_temp.id(3) AND type = 'sold'), '1');
PERFORM pg_temp.expect('member 2 saved it and had an open offer', (SELECT count(*)::text FROM public.notifications
  WHERE item_id = pg_temp.id(204) AND user_id = pg_temp.id(2) AND type = 'sold'), '1');
PERFORM pg_temp.expect('nobody else', (SELECT count(*)::text FROM public.notifications WHERE item_id = pg_temp.id(204)), '2');
PERFORM pg_temp.expect('no buyer notice', (SELECT count(*)::text FROM public.notifications
  WHERE source_event_key = 'item-sold-buyer:' || pg_temp.id(204)::text), '0');
$case$),
(5,'repeat-is-idempotent',$case$
PERFORM pg_temp.expect('first call', pg_temp.as_role('authenticated', 1, pg_temp.mark(201, 1)), 'ok:sold');
got := (SELECT ctid::text FROM public.items WHERE id = pg_temp.id(201));
PERFORM pg_temp.expect('second call', pg_temp.as_role('authenticated', 1, pg_temp.mark(201, 1)), 'ok:sold');
PERFORM pg_temp.expect('row not written again', (SELECT ctid::text FROM public.items WHERE id = pg_temp.id(201)), got);
PERFORM pg_temp.expect('one direct-sale row', (SELECT count(*)::text FROM private.item_direct_sales WHERE item_id = pg_temp.id(201)), '1');
PERFORM pg_temp.expect('one notification', (SELECT count(*)::text FROM public.notifications WHERE item_id = pg_temp.id(201)), '1');
$case$),
(6,'only-the-owner',$case$
PERFORM pg_temp.expect('another member', pg_temp.as_role('authenticated', 4, pg_temp.mark(201, 4)), '42501:item_unavailable');
-- anon and service_role are read from the catalog: the replay image ends the server process on a refused EXECUTE
-- instead of answering 42501, so a refused call cannot be a case here.
PERFORM pg_temp.expect('anon holds no EXECUTE', has_function_privilege('anon',
  'public.mark_item_sold_without_buyer(uuid,uuid)', 'EXECUTE')::text, 'false');
PERFORM pg_temp.expect('service_role holds no EXECUTE', has_function_privilege('service_role',
  'public.mark_item_sold_without_buyer(uuid,uuid)', 'EXECUTE')::text, 'false');
PERFORM pg_temp.expect('token of another account', pg_temp.as_role('authenticated', 4, pg_temp.mark(201, 1)), '42501:account_changed');
PERFORM pg_temp.expect('no account', pg_temp.as_role('authenticated', NULL, pg_temp.mark(201, 1)), '42501:not_authenticated');
PERFORM pg_temp.expect('no listing', pg_temp.as_role('authenticated', 1,
  format('SELECT r.status::text FROM public.mark_item_sold_without_buyer(NULL,%L) AS r', pg_temp.id(1))), '22023:invalid_sale_selection');
PERFORM pg_temp.expect('unknown listing', pg_temp.as_role('authenticated', 1, pg_temp.mark(999, 1)), '42501:item_unavailable');
PERFORM pg_temp.expect('still active', (SELECT status::text FROM public.items WHERE id = pg_temp.id(201)), 'active');
PERFORM pg_temp.expect('nothing recorded', (SELECT count(*)::text FROM private.item_direct_sales), '0');
$case$),
(7,'closed-listing-refused',$case$
PERFORM pg_temp.expect('taken down', pg_temp.try(format('UPDATE public.items SET status = %L WHERE id = %L', 'deleted', pg_temp.id(201))), 'ok');
PERFORM pg_temp.expect('the owner marks it', pg_temp.as_role('authenticated', 1, pg_temp.mark(201, 1)), '55000:item_unavailable_for_sale');
PERFORM pg_temp.expect('nothing recorded', (SELECT count(*)::text FROM private.item_direct_sales), '0');
$case$),
(8,'accepted-offer-refuses',$case$
PERFORM pg_temp.expect('the owner marks it', pg_temp.as_role('authenticated', 1, pg_temp.mark(203, 1)), '55000:accepted_offer_exists');
PERFORM pg_temp.expect('still active', (SELECT status::text FROM public.items WHERE id = pg_temp.id(203)), 'active');
PERFORM pg_temp.expect('open offer untouched', (SELECT status FROM public.offers WHERE id = pg_temp.id(402)), 'pending');
PERFORM pg_temp.expect('nothing recorded', (SELECT count(*)::text FROM private.item_direct_sales), '0');
$case$),
(9,'offer-path-unchanged',$case$
PERFORM pg_temp.expect('the owner selects the offer', pg_temp.as_role('authenticated', 1,
  format('SELECT r.status::text FROM public.mark_item_sold(%L,%L,%L) AS r', pg_temp.id(203), pg_temp.id(401), pg_temp.id(1))), 'ok:sold');
PERFORM pg_temp.expect('deal row', (SELECT count(*)::text FROM private.item_deals
  WHERE item_id = pg_temp.id(203) AND counterparty_id = pg_temp.id(2)), '1');
PERFORM pg_temp.expect('open offer cancelled', (SELECT status FROM public.offers WHERE id = pg_temp.id(402)), 'cancelled');
PERFORM pg_temp.expect('owner eligible', pg_temp.as_role('authenticated', 1, pg_temp.eligible(203, 1)), 'ok:true');
PERFORM pg_temp.expect('buyer eligible', pg_temp.as_role('authenticated', 2, pg_temp.eligible(203, 2)), 'ok:true');
PERFORM pg_temp.expect('then without a buyer', pg_temp.as_role('authenticated', 1, pg_temp.mark(203, 1)), '55000:sale_already_attributed');
PERFORM pg_temp.expect('no direct-sale row', (SELECT count(*)::text FROM private.item_direct_sales), '0');
$case$),
(10,'open-offers-cancelled',$case$
PERFORM pg_temp.expect('marked', pg_temp.as_role('authenticated', 1, pg_temp.mark(204, 1)), 'ok:sold');
PERFORM pg_temp.expect('offers of the listing', (SELECT string_agg(right(id::text, 3) || '=' || status, ',' ORDER BY id)
  FROM public.offers WHERE conversation_id IN (pg_temp.id(305), pg_temp.id(306))),
  '403=cancelled,404=cancelled,405=countered,406=declined,407=accepted');
PERFORM pg_temp.expect('cancelled just now', (SELECT bool_and(updated_at > now() - interval '5 minutes')::text
  FROM public.offers WHERE id IN (pg_temp.id(403), pg_temp.id(404))), 'true');
PERFORM pg_temp.expect('another listing untouched', (SELECT status FROM public.offers WHERE id = pg_temp.id(402)), 'pending');
PERFORM pg_temp.expect('no deal row', (SELECT count(*)::text FROM private.item_deals WHERE item_id = pg_temp.id(204)), '0');
$case$),
(11,'direct-status-write-refused',$case$
PERFORM pg_temp.expect('the owner writes sold', pg_temp.as_role('authenticated', 1,
  format('UPDATE public.items SET status = %L WHERE id = %L RETURNING status::text', 'sold', pg_temp.id(201))), '42501:mark_item_sold_rpc_required');
PERFORM pg_temp.expect('trusted write, no ledger row', pg_temp.try(
  format('UPDATE public.items SET status = %L WHERE id = %L', 'sold', pg_temp.id(201))), '55000:item_sale_attribution_required');
INSERT INTO private.item_direct_sales(item_id, owner_id) VALUES (pg_temp.id(201), pg_temp.id(4));
PERFORM pg_temp.expect('trusted write, ledger row of another account', pg_temp.try(
  format('UPDATE public.items SET status = %L WHERE id = %L', 'sold', pg_temp.id(201))), '55000:item_sale_attribution_required');
UPDATE private.item_direct_sales SET owner_id = pg_temp.id(1) WHERE item_id = pg_temp.id(201);
PERFORM pg_temp.expect('trusted write, ledger row of the owner', pg_temp.try(
  format('UPDATE public.items SET status = %L WHERE id = %L', 'sold', pg_temp.id(201))), 'ok');
PERFORM pg_temp.expect('status', (SELECT status::text FROM public.items WHERE id = pg_temp.id(201)), 'sold');
$case$),
(12,'ledger-closed-to-api-roles',$case$
-- authenticated has USAGE on schema private, so its refusal names the table.
PERFORM pg_temp.expect('authenticated reads', pg_temp.as_role('authenticated', NULL,
  'SELECT count(*)::text FROM private.item_direct_sales'), '42501:permission denied for table item_direct_sales');
PERFORM pg_temp.expect('authenticated writes', pg_temp.as_role('authenticated', NULL,
  format('INSERT INTO private.item_direct_sales(item_id,owner_id) VALUES (%L,%L) RETURNING item_id::text', pg_temp.id(201), pg_temp.id(1))),
  '42501:permission denied for table item_direct_sales');
-- anon and service_role are stopped at the schema, which would hide a grant on the table; read the table's own privileges.
FOREACH got IN ARRAY ARRAY['anon', 'service_role'] LOOP
  PERFORM pg_temp.expect(got || ' table privileges', coalesce((SELECT string_agg(privilege, ',' ORDER BY privilege)
    FROM unnest(ARRAY['DELETE', 'INSERT', 'REFERENCES', 'SELECT', 'TRIGGER', 'TRUNCATE', 'UPDATE']) AS privilege
    WHERE has_table_privilege(got, 'private.item_direct_sales', privilege)), 'none'), 'none');
END LOOP;
$case$),
(13,'sold-is-final-for-the-owner',$case$
PERFORM pg_temp.expect('marked', pg_temp.as_role('authenticated', 1, pg_temp.mark(202, 1)), 'ok:sold');
PERFORM pg_temp.expect('edit', pg_temp.as_role('authenticated', 1,
  format('UPDATE public.items SET title = %L WHERE id = %L RETURNING title', 'SOLDNB renamed boxes', pg_temp.id(202))), '55000:terminal_item_update_forbidden:sold');
PERFORM pg_temp.expect('back to active', pg_temp.as_role('authenticated', 1,
  format('UPDATE public.items SET status = %L WHERE id = %L RETURNING status::text', 'active', pg_temp.id(202))), '55000:terminal_item_update_forbidden:sold');
PERFORM pg_temp.expect('delete', pg_temp.as_role('authenticated', 1,
  format('DELETE FROM public.items WHERE id = %L RETURNING id::text', pg_temp.id(202))), '55000:terminal_item_delete_forbidden:sold');
PERFORM pg_temp.expect('trusted delete', pg_temp.try(format('DELETE FROM public.items WHERE id = %L', pg_temp.id(202))), 'ok');
PERFORM pg_temp.expect('ledger row gone with the listing', (SELECT count(*)::text FROM private.item_direct_sales), '0');
$case$);

CREATE TEMP TABLE soldnb_results(name text, passed boolean, detail text);
DO $run$
DECLARE
  c record;
  passed boolean;
  detail text;
BEGIN
  FOR c IN SELECT * FROM soldnb_cases ORDER BY ord LOOP
    passed := false;
    detail := '';
    BEGIN
      EXECUTE 'DO $one$ DECLARE got text; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='soldnb_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO soldnb_results VALUES(c.name,passed,detail);
    RAISE NOTICE 'SOLDNB_CASE|%|pass=%|%', c.name, CASE WHEN passed THEN 't' ELSE 'f' END, detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE
  passed integer;
  total integer;
BEGIN
  SELECT count(*) FILTER (WHERE r.passed),count(*) INTO passed,total FROM soldnb_results AS r;
  RAISE NOTICE 'SOLDNB_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF total <> 13 OR passed <> total THEN
    RAISE EXCEPTION 'SOLDNB regression failed';
  END IF;
END
$summary$;
ROLLBACK;
