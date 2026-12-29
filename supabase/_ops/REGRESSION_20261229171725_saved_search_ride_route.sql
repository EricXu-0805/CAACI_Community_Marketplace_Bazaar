-- Disposable L-SQL only: never run this write regression on a hosted database.
-- Every case, including a success, rolls back its own subtransaction.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '600s';
SET LOCAL search_path = pg_catalog, public;

-- Migration Q (20261229171725): saved searches read the route of a ride and the words for a ride. The helpers are those of
-- REGRESSION_20261223073549_write_retries_and_meetup_followups.sql: members save their searches and list through the
-- authenticated role and its row policies, and the listing worker is called as service_role, the role the API
-- calls it with. Member 11 lists; members 21 to 28 each keep one saved search; member 28 has blocked member 11.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1229-2026-4000-8073-' || lpad(n::text,12,'0'))::uuid $$;

CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'SSRR scenario %: got %, wanted %', label, coalesce(actual, 'NULL'), wanted;
  END IF;
END
$$;
-- One statement under a role: 'ok:' and its single value, or SQLSTATE:message.
CREATE FUNCTION pg_temp.run_as(role_name text, member integer, statement text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', coalesce(pg_temp.id(member)::text, ''), true);
  PERFORM set_config('request.jwt.claims', CASE WHEN member IS NULL THEN jsonb_build_object('role', role_name)
    ELSE jsonb_build_object('sub', pg_temp.id(member), 'role', 'authenticated',
      'iss', 'https://example12.supabase.co/auth/v1') END::text, true);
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
-- The API's own calls.
CREATE FUNCTION pg_temp.service(statement text) RETURNS text LANGUAGE sql AS
$$ SELECT pg_temp.run_as('service_role', NULL, statement) $$;

INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'q-'||n||'@example.invalid','authenticated','authenticated',
 jsonb_build_object('nickname','Q member '||n) FROM unnest(ARRAY[11,21,22,23,24,25,26,27,28]) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'Q member '||n,'q-'||n||'@example.invalid' FROM unnest(ARRAY[11,21,22,23,24,25,26,27,28]) n
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;

DO $callable$
DECLARE
  missing text;
BEGIN
  -- The replay image ends the server process on a refused EXECUTE instead of answering 42501, so every function a
  -- case calls is read from the catalog first.
  SELECT string_agg(f.role_name || ' ' || f.signature, ', ') INTO missing
    FROM (VALUES
      ('authenticated', 'auth.uid()'),
      ('service_role', 'public.process_listing_notification_job(integer)')
    ) AS f(role_name, signature)
   WHERE to_regprocedure(f.signature) IS NULL
      OR NOT has_function_privilege(f.role_name, to_regprocedure(f.signature), 'EXECUTE');
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'SSRR fixture: not executable: %', missing;
  END IF;
  IF (SELECT count(*) FROM public.profiles WHERE id IN (SELECT pg_temp.id(n) FROM unnest(ARRAY[11,21,22,23,24,25,26,27,28]) n)) <> 9 THEN
    RAISE EXCEPTION 'SSRR fixture: members are incomplete';
  END IF;
END
$callable$;

-- Each search is saved by its member through the API role, then dated a day back, as a search that existed before
-- the listings of the cases. Each member keeps one, so that what a member is told belongs to one keyword.
CREATE TEMP TABLE ssrr_searches(tag text PRIMARY KEY, id uuid NOT NULL);
CREATE FUNCTION pg_temp.save_search(tag text, member integer, keyword text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  answer text;
BEGIN
  answer := pg_temp.member(member, format(
    'INSERT INTO public.saved_searches(user_id,keyword,listing_type) VALUES (auth.uid(),%L,%L) RETURNING id', keyword, 'both'));
  IF answer NOT LIKE 'ok:%' THEN
    RAISE EXCEPTION 'SSRR fixture: search % not saved: %', tag, answer;
  END IF;
  INSERT INTO ssrr_searches VALUES (tag, substr(answer, 4)::uuid);
END
$$;
DO $searches$
BEGIN
  PERFORM pg_temp.expect('member 28 blocks member 11', pg_temp.member(28,
    'WITH b AS (INSERT INTO public.blocks(blocker_id,blocked_id) VALUES (auth.uid(),pg_temp.id(11)) RETURNING 1) SELECT count(*) FROM b'), 'ok:1');
  PERFORM pg_temp.save_search('airport', 21, 'ORD');
  -- U+62FC U+8F66, carpool; U+829D U+52A0 U+54E5, Chicago; U+8F66, car, one character of the first.
  PERFORM pg_temp.save_search('carpool', 22, E'\u62FC\u8F66');
  PERFORM pg_temp.save_search('carpool-to-chicago', 23, E'\u62FC\u8F66 \u829D\u52A0\u54E5');
  PERFORM pg_temp.save_search('rideshare', 24, 'Rideshare');
  PERFORM pg_temp.save_search('car', 25, E'\u8F66');
  PERFORM pg_temp.save_search('share', 26, 'share');
  PERFORM pg_temp.save_search('desk', 27, 'desk');
  PERFORM pg_temp.save_search('blocked', 28, 'ORD');
END
$searches$;
UPDATE public.saved_searches AS s SET created_at = now() - interval '1 day' FROM ssrr_searches AS k WHERE k.id = s.id;
DO $searches_saved$
BEGIN
  IF (SELECT count(*) FROM public.saved_searches AS s JOIN ssrr_searches AS k ON k.id = s.id WHERE s.last_notified_at IS NULL) <> 8 THEN
    RAISE EXCEPTION 'SSRR fixture: saved searches are incomplete';
  END IF;
END
$searches_saved$;

-- A ride as the app publishes it: a Chinese title with the English one that is already there, or an English title,
-- and the ride's details with its route; or no details at all, as on a ride listed before details existed.
-- U+5468 U+516D U+4E24 U+4E2A U+5EA7 U+4F4D, two seats on Saturday.
CREATE FUNCTION pg_temp.q_ride(row_id integer, title text, lang text, english_title text, route jsonb) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH i AS (INSERT INTO public.items(id,user_id,title,price,category,source_lang,title_i18n,listing_details) VALUES (pg_temp.id(%s),auth.uid(),%L,20,%L,%L,%L,%L) RETURNING 1) SELECT count(*) FROM i',
     row_id, title, 'rideshare', lang,
     jsonb_build_object(lang, title) || CASE WHEN english_title IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('en', english_title) END,
     CASE WHEN route IS NULL THEN NULL ELSE jsonb_build_object('kind', 'rideshare', 'departure_date', '2027-01-16', 'departure_time', '09:00',
       'seats', 2, 'price_unit', 'person', 'time_zone', 'America/Chicago') || route END) $$;
-- From the university to U+829D U+52A0 U+54E5 ORD U+673A U+573A, the airport of Chicago, written in Chinese.
CREATE FUNCTION pg_temp.airport_route() RETURNS jsonb LANGUAGE sql AS
$$ SELECT jsonb_build_object('origin', 'UIUC', 'destination', E'\u829D\u52A0\u54E5 ORD \u673A\u573A') $$;
CREATE FUNCTION pg_temp.q_listing(row_id integer, title text) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH i AS (INSERT INTO public.items(id,user_id,title,price,category,source_lang,title_i18n) VALUES (pg_temp.id(%s),auth.uid(),%L,20,%L,%L,%L) RETURNING 1) SELECT count(*) FROM i',
     row_id, title, 'other', 'en', jsonb_build_object('en', title)) $$;
-- Fixture listings queue their own jobs; a case starts from empty queues.
CREATE FUNCTION pg_temp.empty_queues() RETURNS void LANGUAGE sql AS
$$ DELETE FROM private.listing_notification_jobs; DELETE FROM translation_private.listing_jobs; $$;
-- One round of the worker as api/background-jobs.js runs it: it asks until a call reports no work, 100 times at most.
CREATE FUNCTION pg_temp.round() RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer text;
  calls integer := 0;
BEGIN
  LOOP
    answer := pg_temp.service('SELECT public.process_listing_notification_job(200)::text');
    IF answer NOT LIKE 'ok:{%' THEN
      RETURN answer;
    END IF;
    calls := calls + 1;
    EXIT WHEN NOT (substr(answer, 4)::jsonb ->> 'worked')::boolean OR calls >= 100;
  END LOOP;
  RETURN 'done';
END
$$;
-- Where the job of a listing stands: followers, searches, complete, or none.
CREATE FUNCTION pg_temp.job(item integer) RETURNS text LANGUAGE sql AS
$$ SELECT coalesce((SELECT j.phase FROM private.listing_notification_jobs AS j WHERE j.item_id = pg_temp.id(item)), 'none') $$;
-- How often the members, in this order, were told that a listing matches their saved search: one digit each.
CREATE FUNCTION pg_temp.told(item integer, members integer[]) RETURNS text LANGUAGE sql AS
$$ SELECT string_agg((SELECT count(*) FROM public.notifications AS n
     WHERE n.user_id = pg_temp.id(m.member) AND n.item_id = pg_temp.id(item) AND n.type = 'system' AND n.body = 'saved_search_match')::text,
     '' ORDER BY m.ord) FROM unnest(members) WITH ORDINALITY AS m(member, ord) $$;

CREATE TEMP TABLE ssrr_cases(ord integer, name text, statement text);
INSERT INTO ssrr_cases VALUES
(1,'a-ride-is-found-by-its-route-and-by-the-word-for-a-ride',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 11 lists the ride', pg_temp.member(11,
  pg_temp.q_ride(101, E'\u5468\u516D\u4E24\u4E2A\u5EA7\u4F4D', 'zh', 'Two seats on Saturday', pg_temp.airport_route())), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'done');
PERFORM pg_temp.expect('job', pg_temp.job(101), 'complete');
-- ORD by the route, carpool by the word, carpool to Chicago by both.
PERFORM pg_temp.expect('told: ORD, carpool, carpool to Chicago', pg_temp.told(101, ARRAY[21,22,23]), '111');
-- A part of the word for a ride, a part of the word rideshare, a word in no part of it.
PERFORM pg_temp.expect('told: car, share, desk', pg_temp.told(101, ARRAY[25,26,27]), '000');
$case$),
(2,'a-ride-without-details-is-found-by-the-word-for-a-ride',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 11 lists a ride without details', pg_temp.member(11,
  pg_temp.q_ride(102, 'Two seats to Chicago on Sunday', 'en', NULL, NULL)), 'ok:1');
PERFORM pg_temp.expect('it has no details', (SELECT (listing_details IS NULL)::text FROM public.items WHERE id = pg_temp.id(102)), 'true');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'done');
PERFORM pg_temp.expect('job', pg_temp.job(102), 'complete');
PERFORM pg_temp.expect('told: Rideshare, ORD', pg_temp.told(102, ARRAY[24,21]), '10');
$case$),
(3,'a-blocked-pair-is-not-told',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 11 lists the ride', pg_temp.member(11,
  pg_temp.q_ride(103, 'Two seats on Saturday', 'en', NULL, pg_temp.airport_route())), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'done');
PERFORM pg_temp.expect('told: ORD, ORD from member 28 who blocked the seller', pg_temp.told(103, ARRAY[21,28]), '10');
PERFORM pg_temp.expect('the search of member 28 was not counted as told', (SELECT (s.last_notified_at IS NULL)::text
  FROM public.saved_searches AS s JOIN ssrr_searches AS k ON k.id = s.id WHERE k.tag = 'blocked'), 'true');
$case$),
(4,'a-second-ride-within-a-day-is-not-told',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 11 lists a ride', pg_temp.member(11,
  pg_temp.q_ride(104, 'Two seats on Saturday', 'en', NULL, pg_temp.airport_route())), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'done');
PERFORM pg_temp.expect('told of the first: ORD, carpool', pg_temp.told(104, ARRAY[21,22]), '11');
PERFORM pg_temp.expect('member 11 lists another', pg_temp.member(11,
  pg_temp.q_ride(105, 'One seat on Sunday', 'en', NULL, pg_temp.airport_route())), 'ok:1');
PERFORM pg_temp.expect('another round', pg_temp.round(), 'done');
PERFORM pg_temp.expect('job', pg_temp.job(105), 'complete');
PERFORM pg_temp.expect('told of the second: ORD, carpool', pg_temp.told(105, ARRAY[21,22]), '00');
$case$),
(5,'a-desk-is-found-by-desk-alone',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 11 lists a desk', pg_temp.member(11, pg_temp.q_listing(106, 'Oak desk')), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'done');
PERFORM pg_temp.expect('job', pg_temp.job(106), 'complete');
PERFORM pg_temp.expect('told: desk', pg_temp.told(106, ARRAY[27]), '1');
PERFORM pg_temp.expect('told: car, share, carpool, Rideshare, ORD', pg_temp.told(106, ARRAY[25,26,22,24,21]), '00000');
$case$);

CREATE TEMP TABLE ssrr_results(name text, passed boolean, detail text);
DO $run$
DECLARE
  c record;
  passed boolean;
  detail text;
BEGIN
  FOR c IN SELECT k.name, k.statement FROM ssrr_cases AS k ORDER BY k.ord LOOP
    passed := false;
    detail := '';
    BEGIN
      EXECUTE 'DO $one$ BEGIN ' || c.statement || ' END $one$;';
      RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'ssrr_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE || ':' || SQLERRM;
    END;
    INSERT INTO ssrr_results VALUES (c.name, passed, detail);
    RAISE NOTICE 'SSRR_CASE|%|pass=%|%', c.name, CASE WHEN passed THEN 't' ELSE 'f' END, detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE
  passed integer;
  total integer;
BEGIN
  SELECT count(*) FILTER (WHERE r.passed), count(*) INTO passed, total FROM ssrr_results AS r;
  RAISE NOTICE 'SSRR_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF total <> 5 OR passed <> total THEN
    RAISE EXCEPTION 'saved_search_ride_route_regression_failed';
  END IF;
END
$summary$;
ROLLBACK;
