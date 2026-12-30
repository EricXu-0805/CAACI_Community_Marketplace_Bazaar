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
-- Q also lets the English text of a topic be as long as that of a reply. Member 31 writes topics, replies and
-- listings; the translation job claims and hands in its English text as service_role, as the API does.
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
      ('service_role', 'public.process_listing_notification_job(integer)'),
      ('service_role', 'public.claim_public_content_translation()'),
      ('service_role', 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)')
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

-- Member 31, a verified member who writes topics, replies and listings.
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
VALUES (pg_temp.id(31),'q-31@example.invalid','authenticated','authenticated',jsonb_build_object('nickname','Q member 31'));
INSERT INTO public.profiles(id,nickname,email) VALUES (pg_temp.id(31),'Q member 31','q-31@example.invalid')
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;
UPDATE public.profiles SET is_illini_verified=true WHERE id=pg_temp.id(31);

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

-- A text of exactly n characters: n times U+5468 U+4E94 U+4E0B U+5348 U+53EF U+4EE5 U+6765 U+53D6, pickup on Friday
-- afternoon, cut to length; or an English sentence repeated and cut to length, ending in a full stop.
CREATE FUNCTION pg_temp.chinese(n integer) RETURNS text LANGUAGE sql IMMUTABLE AS
$$ SELECT left(repeat(E'\u5468\u4E94\u4E0B\u5348\u53EF\u4EE5\u6765\u53D6', n / 8 + 1), n) $$;
CREATE FUNCTION pg_temp.english(n integer) RETURNS text LANGUAGE sql IMMUTABLE AS
$$ SELECT left(repeat('Pickup on Friday afternoon. ', n / 28 + 1), n - 1) || '.' $$;
-- A topic as the app writes it, written in Chinese, with the map the app sends or none.
CREATE FUNCTION pg_temp.q_topic(row_id integer, body text, map jsonb DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH p AS (INSERT INTO public.posts(id,user_id,title,content,category,source_lang%s) VALUES (%L,auth.uid(),%L,%L,%L,%L%s) RETURNING 1) SELECT count(*) FROM p',
     CASE WHEN map IS NULL THEN '' ELSE ',content_i18n' END, pg_temp.id(row_id), 'Q topic', body, 'campus-life', 'zh',
     CASE WHEN map IS NULL THEN '' ELSE format(',%L', map) END) $$;
-- A reply as the app writes it; the answer names the reply.
CREATE FUNCTION pg_temp.q_reply(post integer, body text) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH c AS (INSERT INTO public.post_comments(post_id,user_id,content) VALUES (%L,auth.uid(),%L) RETURNING id) SELECT id FROM c',
     pg_temp.id(post), body) $$;
CREATE FUNCTION pg_temp.q_item(row_id integer, title text, description text, english_title text, english_description text) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH i AS (INSERT INTO public.items(id,user_id,title,description,price,category,source_lang,title_i18n,description_i18n) VALUES (%L,auth.uid(),%L,%L,20,%L,%L,%L,%L) RETURNING 1) SELECT count(*) FROM i',
     pg_temp.id(row_id), title, description, 'other', 'en', jsonb_build_object('en', english_title), jsonb_build_object('en', english_description)) $$;
-- The one translation job that is due is the one of this topic or reply; a lease it held has run out.
CREATE FUNCTION pg_temp.due(kind text, content uuid) RETURNS void LANGUAGE sql AS $$
  UPDATE translation_private.public_content_jobs SET available_at = now() + interval '1 day';
  UPDATE translation_private.public_content_jobs SET available_at = now() - interval '1 minute', lease = NULL, lease_until = NULL
   WHERE public_content_jobs.kind = due.kind AND content_id = due.content;
$$;
-- The translation job as the API runs it: it claims the job that is due and hands in the English text. The answer
-- is the kind the claim named and what the finish returned.
CREATE FUNCTION pg_temp.translate(english text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer text;
  job jsonb;
BEGIN
  answer := pg_temp.service('SELECT public.claim_public_content_translation()::text');
  IF answer NOT LIKE 'ok:{%' THEN
    RETURN 'claim ' || answer;
  END IF;
  job := substr(answer, 4)::jsonb;
  RETURN (job ->> 'kind') || ' ' || pg_temp.service(format(
    'SELECT public.finish_public_content_translation(%L, %L, %s, %L, %L, %L)::text',
    job ->> 'kind', job ->> 'id', job ->> 'revision', job ->> 'lease', job ->> 'content', english));
END
$$;
-- Whether the English text stored for a topic or reply is this one: true, false, or absent.
CREATE FUNCTION pg_temp.stored(kind text, content uuid, english text) RETURNS text LANGUAGE sql AS
$$ SELECT coalesce((SELECT (m.map ->> 'en') = english FROM (
     SELECT p.content_i18n AS map FROM public.posts AS p WHERE stored.kind = 'post' AND p.id = stored.content
     UNION ALL SELECT c.content_i18n FROM public.post_comments AS c WHERE stored.kind = 'comment' AND c.id = stored.content) AS m)::text, 'absent') $$;
-- The translation job of a topic or reply: none, or the failure it last noted.
CREATE FUNCTION pg_temp.translation_job(kind text, content uuid) RETURNS text LANGUAGE sql AS
$$ SELECT coalesce((SELECT coalesce(j.last_failure, 'waiting') FROM translation_private.public_content_jobs AS j
     WHERE j.kind = translation_job.kind AND j.content_id = translation_job.content), 'none') $$;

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
$case$),
(6,'a-long-topic-keeps-an-english-text-of-five-thousand-characters',$case$
PERFORM pg_temp.expect('member 31 writes a topic of 2000 characters with its own text', pg_temp.member(31,
  pg_temp.q_topic(1801, pg_temp.chinese(2000), jsonb_build_object('zh', pg_temp.chinese(2000)))), 'ok:1');
PERFORM pg_temp.expect('its job waits', pg_temp.translation_job('post', pg_temp.id(1801)), 'waiting');
PERFORM pg_temp.due('post', pg_temp.id(1801));
PERFORM pg_temp.expect('the job hands in 5000 characters', pg_temp.translate(pg_temp.english(5000)), 'post ok:true');
PERFORM pg_temp.expect('the English is stored', pg_temp.stored('post', pg_temp.id(1801), pg_temp.english(5000)), 'true');
PERFORM pg_temp.expect('the Chinese is as it was', (SELECT (content_i18n ->> 'zh') = pg_temp.chinese(2000) AND content = pg_temp.chinese(2000)
  FROM public.posts WHERE id = pg_temp.id(1801))::text, 'true');
PERFORM pg_temp.expect('the job is gone', pg_temp.translation_job('post', pg_temp.id(1801)), 'none');
$case$),
(7,'a-long-topic-keeps-an-english-text-of-eight-thousand-characters',$case$
PERFORM pg_temp.expect('member 31 writes a topic of 2000 characters without a map', pg_temp.member(31,
  pg_temp.q_topic(1802, pg_temp.chinese(2000))), 'ok:1');
PERFORM pg_temp.due('post', pg_temp.id(1802));
PERFORM pg_temp.expect('the job hands in 8000 characters', pg_temp.translate(pg_temp.english(8000)), 'post ok:true');
PERFORM pg_temp.expect('the English is stored', pg_temp.stored('post', pg_temp.id(1802), pg_temp.english(8000)), 'true');
PERFORM pg_temp.expect('the job is gone', pg_temp.translation_job('post', pg_temp.id(1802)), 'none');
$case$),
(8,'an-english-text-over-eight-thousand-characters-is-refused',$case$
PERFORM pg_temp.expect('member 31 writes a topic of 2000 characters', pg_temp.member(31, pg_temp.q_topic(1803, pg_temp.chinese(2000))), 'ok:1');
PERFORM pg_temp.due('post', pg_temp.id(1803));
PERFORM pg_temp.expect('the job hands in 8001 characters', pg_temp.translate(pg_temp.english(8001)), 'post P0001:invalid_english_content');
PERFORM pg_temp.expect('nothing is stored', pg_temp.stored('post', pg_temp.id(1803), pg_temp.english(8001)), 'absent');
PERFORM pg_temp.expect('the job stays', pg_temp.translation_job('post', pg_temp.id(1803)), 'waiting');
$case$),
(9,'an-english-text-with-a-refused-word-or-nothing-visible-is-not-stored',$case$
PERFORM pg_temp.expect('member 31 writes a topic', pg_temp.member(31, pg_temp.q_topic(1804, pg_temp.chinese(40))), 'ok:1');
PERFORM pg_temp.due('post', pg_temp.id(1804));
PERFORM pg_temp.expect('the job hands in a text with a refused word', pg_temp.translate('Pickup on Friday afternoon at the casino.'), 'post ok:true');
PERFORM pg_temp.expect('nothing is stored', pg_temp.stored('post', pg_temp.id(1804), 'Pickup on Friday afternoon at the casino.'), 'absent');
PERFORM pg_temp.expect('the job notes the translation', pg_temp.translation_job('post', pg_temp.id(1804)), 'invalid_translation');
-- U+200B three times: no visible character.
PERFORM pg_temp.expect('member 31 writes another topic', pg_temp.member(31, pg_temp.q_topic(1805, pg_temp.chinese(41))), 'ok:1');
PERFORM pg_temp.due('post', pg_temp.id(1805));
PERFORM pg_temp.expect('the job hands in invisible characters only', pg_temp.translate(repeat(E'\u200B', 3)), 'post ok:true');
PERFORM pg_temp.expect('nothing is stored', pg_temp.stored('post', pg_temp.id(1805), repeat(E'\u200B', 3)), 'absent');
PERFORM pg_temp.expect('the job notes the translation', pg_temp.translation_job('post', pg_temp.id(1805)), 'invalid_translation');
$case$),
(10,'a-member-topic-holds-its-own-text-of-two-thousand-characters-only',$case$
PERFORM pg_temp.expect('2001 characters', pg_temp.member(31, pg_temp.q_topic(1806, pg_temp.chinese(2001))),
  '22023:public_write_boundary:post_content_size');
PERFORM pg_temp.expect('its text and a short other text', pg_temp.member(31, pg_temp.q_topic(1807, pg_temp.chinese(2000),
  jsonb_build_object('zh', pg_temp.chinese(2000), 'en', pg_temp.english(40)))), '22023:public_write_boundary:post_content_i18n_original_only');
PERFORM pg_temp.expect('nothing stored', (SELECT count(*)::text FROM public.posts WHERE id IN (pg_temp.id(1806), pg_temp.id(1807))), '0');
$case$),
(11,'a-long-other-text-in-a-member-topic-is-not-its-own',$case$
PERFORM pg_temp.expect('its text and 5000 other characters', pg_temp.member(31, pg_temp.q_topic(1808, pg_temp.chinese(40),
  jsonb_build_object('zh', pg_temp.chinese(40), 'en', pg_temp.english(5000)))), '22023:public_write_boundary:post_content_i18n_original_only');
PERFORM pg_temp.expect('nothing stored', (SELECT count(*)::text FROM public.posts WHERE id = pg_temp.id(1808)), '0');
$case$),
(12,'the-limits-of-a-reply-stay',$case$
PERFORM pg_temp.expect('member 31 writes a topic', pg_temp.member(31, pg_temp.q_topic(1809, pg_temp.chinese(40))), 'ok:1');
PERFORM pg_temp.expect('a reply of 1001 characters', pg_temp.member(31, pg_temp.q_reply(1809, pg_temp.chinese(1001))),
  '22023:public_write_boundary:comment_content_size');
DECLARE
  reply uuid;
BEGIN
  reply := substr(pg_temp.member(31, pg_temp.q_reply(1809, pg_temp.chinese(1000))), 4)::uuid;
  PERFORM pg_temp.expect('a reply of 1000 characters waits for its English', pg_temp.translation_job('comment', reply), 'waiting');
  PERFORM pg_temp.due('comment', reply);
  PERFORM pg_temp.expect('the job hands in 8001 characters', pg_temp.translate(pg_temp.english(8001)), 'comment P0001:invalid_english_content');
  PERFORM pg_temp.due('comment', reply);
  PERFORM pg_temp.expect('the job hands in 8000 characters', pg_temp.translate(pg_temp.english(8000)), 'comment ok:true');
  PERFORM pg_temp.expect('the English is stored', pg_temp.stored('comment', reply, pg_temp.english(8000)), 'true');
  PERFORM pg_temp.expect('the job is gone', pg_temp.translation_job('comment', reply), 'none');
END;
$case$),
(13,'the-limits-of-a-listing-title-and-description-stay',$case$
PERFORM pg_temp.expect('a title of 201 characters', pg_temp.member(31, pg_temp.q_item(1812, pg_temp.english(201), 'Oak desk.', 'Oak desk', 'Oak desk.')),
  '22023:public_write_boundary:item_title_size');
PERFORM pg_temp.expect('a description of 2001 characters', pg_temp.member(31, pg_temp.q_item(1813, 'Oak desk', pg_temp.english(2001), 'Oak desk', 'Oak desk.')),
  '22023:public_write_boundary:item_description_size');
PERFORM pg_temp.expect('an English title of 201 characters', pg_temp.member(31, pg_temp.q_item(1814, 'Oak desk', 'Oak desk.', pg_temp.english(201), 'Oak desk.')),
  '22023:public_write_boundary:item_title_i18n_en_size');
PERFORM pg_temp.expect('an English description of 2001 characters', pg_temp.member(31, pg_temp.q_item(1815, 'Oak desk', 'Oak desk.', 'Oak desk', pg_temp.english(2001))),
  '22023:public_write_boundary:item_description_i18n_en_size');
PERFORM pg_temp.expect('a title of 200 and a description of 2000 characters, the same in English', pg_temp.member(31,
  pg_temp.q_item(1816, pg_temp.english(200), pg_temp.english(2000), pg_temp.english(200), pg_temp.english(2000))), 'ok:1');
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
  IF total <> 13 OR passed <> total THEN
    RAISE EXCEPTION 'saved_search_ride_route_regression_failed';
  END IF;
END
$summary$;
ROLLBACK;
