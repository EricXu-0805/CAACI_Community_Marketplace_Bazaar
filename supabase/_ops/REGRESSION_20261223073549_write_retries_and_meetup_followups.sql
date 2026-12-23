-- Disposable L-SQL only: never run this write regression on a hosted database.
-- Every case, including a success, rolls back its own subtransaction.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '900s';
SET LOCAL search_path = pg_catalog, public;

-- Migration K (20261223073549), sections 1 to 6. Members act through the authenticated role and its row policies.
-- The listing worker, the reminder job and the report list are called as service_role, the role the API calls
-- them with. What only time, an administrator or a missing service would produce (a meetup whose time has come
-- and gone, a job or an offer that is some minutes old, an uploaded photo, a report, a restriction) is written by
-- the session that owns this transaction.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1223-2026-4000-8070-' || lpad(n::text,12,'0'))::uuid $$;

CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'WRMF scenario %: got %, wanted %', label, coalesce(actual, 'NULL'), wanted;
  END IF;
END
$$;
-- One statement under a role: 'ok:' and its single value, or SQLSTATE:message. A member's token names the member
-- and an issuer, which the write boundary needs before it accepts a photo; without a member the token is the
-- role's own.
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
-- A row as stored, without the columns named: what must read the same before and after.
CREATE FUNCTION pg_temp.kept(relation regclass, row_id integer, dropped text[] DEFAULT '{}') RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  stored jsonb;
BEGIN
  EXECUTE format('SELECT to_jsonb(t) FROM %s AS t WHERE t.id = $1', relation) INTO stored USING pg_temp.id(row_id);
  RETURN coalesce((stored - dropped)::text, 'no row');
END
$$;

-- Section 1 writes as member 11. Section 2: members 21 and 22 sell, 23, 24 and 27 keep saved searches, 25 follows
-- member 21, 26 has blocked member 21. Section 3: member 31 sells, 32 and 33 make offers. Section 4: members 42, 43
-- and 44 report listings of member 41. Section 5: member 52 proposes meetups to member 51. Section 6: member 61
-- sells, 62, 63 and 64 buy.
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'k-'||n||'@example.invalid','authenticated','authenticated',
 jsonb_build_object('nickname','K member '||n) FROM unnest(ARRAY[11,21,22,23,24,25,26,27,31,32,33,41,42,43,44,51,52,61,62,63,64]) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'K member '||n,'k-'||n||'@example.invalid' FROM unnest(ARRAY[11,21,22,23,24,25,26,27,31,32,33,41,42,43,44,51,52,61,62,63,64]) n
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
      ('authenticated', 'public.make_offer(uuid,numeric,uuid,text)'),
      ('authenticated', 'public.respond_to_offer(uuid,text,uuid,numeric,text)'),
      ('authenticated', 'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)'),
      ('authenticated', 'public.mark_item_sold(uuid,uuid,uuid)'),
      ('authenticated', 'public.mark_item_sold_without_buyer(uuid,uuid)'),
      ('service_role', 'public.process_listing_notification_job(integer)'),
      ('service_role', 'public.background_job_status()'),
      ('service_role', 'public.claim_listing_translation()'),
      ('service_role', 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)'),
      ('service_role', 'public.seed_digest_reminders(integer,integer,integer)')
    ) AS f(role_name, signature)
   WHERE to_regprocedure(f.signature) IS NULL
      OR NOT has_function_privilege(f.role_name, to_regprocedure(f.signature), 'EXECUTE');
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'WRMF fixture: not executable: %', missing;
  END IF;
  IF (SELECT count(*) FROM public.profiles WHERE id IN (SELECT pg_temp.id(n) FROM unnest(ARRAY[11,21,22,23,24,25,26,27,31,32,33,41,42,43,44,51,52,61,62,63,64]) n)) <> 21 THEN
    RAISE EXCEPTION 'WRMF fixture: members are incomplete';
  END IF;
END
$callable$;

CREATE TEMP TABLE wrmf_cases(ord integer, name text, statement text);

-- Section 1: posts without text. Member 11 owns two listings and has uploaded two photos.
INSERT INTO public.items(id,user_id,title,price,status) VALUES
 (pg_temp.id(111),pg_temp.id(11),'K1 desk lamp',15,'active'),
 (pg_temp.id(112),pg_temp.id(11),'K1 floor fan',20,'active');
INSERT INTO storage.objects(bucket_id,name,metadata) VALUES
 ('item-images','items/'||pg_temp.id(11)::text||'/k1-photo-a.jpg','{"mimetype":"image/jpeg","size":100}'),
 ('item-images','items/'||pg_temp.id(11)::text||'/k1-photo-b.jpg','{"mimetype":"image/jpeg","size":100}');

-- The public address of a photo the member uploaded.
CREATE FUNCTION pg_temp.photo(member integer, name text) RETURNS text LANGUAGE sql AS
$$ SELECT 'https://example12.supabase.co/storage/v1/object/public/item-images/items/' || pg_temp.id(member)::text || '/' || name $$;
-- A post as the app writes it: the text, or one space when there is none, and its photos.
CREATE FUNCTION pg_temp.q_post(row_id integer, body text, photos text[] DEFAULT '{}') RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH p AS (INSERT INTO public.posts(id,user_id,content,images) VALUES (pg_temp.id(%s),auth.uid(),%L,%L) RETURNING 1) SELECT count(*) FROM p',
     row_id, body, photos) $$;
-- A listing linked to a post, which the app writes after the post itself.
CREATE FUNCTION pg_temp.q_link(post integer, item integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH l AS (INSERT INTO public.post_items(post_id,item_id,display_order) VALUES (pg_temp.id(%s),pg_temp.id(%s),0) RETURNING 1) SELECT count(*) FROM l',
     post, item) $$;

INSERT INTO wrmf_cases VALUES
(101,'s1-two-photo-posts-in-a-minute',$case$
PERFORM pg_temp.expect('a post with one photo and no text', pg_temp.member(11, pg_temp.q_post(1101, ' ', ARRAY[pg_temp.photo(11, 'k1-photo-a.jpg')])), 'ok:1');
PERFORM pg_temp.expect('a second one with another photo', pg_temp.member(11, pg_temp.q_post(1102, ' ', ARRAY[pg_temp.photo(11, 'k1-photo-b.jpg')])), 'ok:1');
PERFORM pg_temp.expect('both stored, each with its photo and one space as text', (SELECT count(*)::text FROM public.posts
  WHERE id IN (pg_temp.id(1101), pg_temp.id(1102)) AND user_id = pg_temp.id(11) AND content = ' ' AND cardinality(images) = 1), '2');
PERFORM pg_temp.expect('the two photos differ', (SELECT count(DISTINCT images[1])::text FROM public.posts WHERE id IN (pg_temp.id(1101), pg_temp.id(1102))), '2');
PERFORM pg_temp.expect('written less than a minute apart', (SELECT (max(created_at) - min(created_at) < interval '60 seconds')::text
  FROM public.posts WHERE id IN (pg_temp.id(1101), pg_temp.id(1102))), 'true');
$case$),
(102,'s1-two-posts-with-only-a-linked-listing',$case$
PERFORM pg_temp.expect('a post without text or photo', pg_temp.member(11, pg_temp.q_post(1103, ' ')), 'ok:1');
PERFORM pg_temp.expect('its listing is linked', pg_temp.member(11, pg_temp.q_link(1103, 111)), 'ok:1');
PERFORM pg_temp.expect('a second one', pg_temp.member(11, pg_temp.q_post(1104, ' ')), 'ok:1');
PERFORM pg_temp.expect('another listing is linked to it', pg_temp.member(11, pg_temp.q_link(1104, 112)), 'ok:1');
PERFORM pg_temp.expect('two posts, each with its own listing', (SELECT string_agg(right(l.post_id::text, 4) || '>' || right(l.item_id::text, 3), ',' ORDER BY l.post_id)
  FROM public.post_items AS l WHERE l.post_id IN (pg_temp.id(1103), pg_temp.id(1104))), '1103>111,1104>112');
$case$),
(103,'s1-same-text-twice-still-refused',$case$
PERFORM pg_temp.expect('a post with text', pg_temp.member(11, pg_temp.q_post(1105, 'K1 selling my desk lamp today')), 'ok:1');
PERFORM pg_temp.expect('the same text again', pg_temp.member(11, pg_temp.q_post(1106, 'K1 selling my desk lamp today')), 'P0001:duplicate_post');
PERFORM pg_temp.expect('one post stored', (SELECT count(*)::text FROM public.posts WHERE user_id = pg_temp.id(11)), '1');
$case$),
(104,'s1-text-differing-in-spacing-and-case-still-refused',$case$
PERFORM pg_temp.expect('a post with text', pg_temp.member(11, pg_temp.q_post(1107, 'K1 Selling my  Desk Lamp')), 'ok:1');
PERFORM pg_temp.expect('the same words, spaced and cased differently', pg_temp.member(11, pg_temp.q_post(1108, ' k1 selling MY desk   lamp ')), 'P0001:duplicate_post');
PERFORM pg_temp.expect('the same text with a photo added', pg_temp.member(11, pg_temp.q_post(1109, 'K1 Selling my  Desk Lamp', ARRAY[pg_temp.photo(11, 'k1-photo-a.jpg')])), 'P0001:duplicate_post');
PERFORM pg_temp.expect('one post stored', (SELECT count(*)::text FROM public.posts WHERE user_id = pg_temp.id(11)), '1');
$case$),
(105,'s1-different-text-accepted',$case$
PERFORM pg_temp.expect('a post with text', pg_temp.member(11, pg_temp.q_post(1110, 'K1 selling my desk lamp today')), 'ok:1');
PERFORM pg_temp.expect('another text right after', pg_temp.member(11, pg_temp.q_post(1111, 'K1 selling my floor fan today')), 'ok:1');
PERFORM pg_temp.expect('a post without text after those', pg_temp.member(11, pg_temp.q_post(1112, ' ', ARRAY[pg_temp.photo(11, 'k1-photo-a.jpg')])), 'ok:1');
$case$),
(106,'s1-eleventh-post-in-an-hour-refused',$case$
FOR n IN 1..10 LOOP
  PERFORM pg_temp.expect('post ' || n || ' of the hour', pg_temp.member(11, pg_temp.q_post(1120 + n, 'K1 hourly post number ' || n)), 'ok:1');
END LOOP;
PERFORM pg_temp.expect('the eleventh', pg_temp.member(11, pg_temp.q_post(1131, 'K1 hourly post number 11')), 'P0001:rate_limit_posts_hour');
PERFORM pg_temp.expect('ten posts stored', (SELECT count(*)::text FROM public.posts WHERE user_id = pg_temp.id(11)), '10');
$case$),
(107,'s1-posts-without-text-count-toward-the-hourly-limit',$case$
FOR n IN 1..10 LOOP
  PERFORM pg_temp.expect('post ' || n || ' without text', pg_temp.member(11, pg_temp.q_post(1140 + n, ' ')), 'ok:1');
END LOOP;
PERFORM pg_temp.expect('the eleventh without text', pg_temp.member(11, pg_temp.q_post(1151, ' ')), 'P0001:rate_limit_posts_hour');
PERFORM pg_temp.expect('the eleventh with text', pg_temp.member(11, pg_temp.q_post(1152, 'K1 one more with text')), 'P0001:rate_limit_posts_hour');
PERFORM pg_temp.expect('ten posts stored', (SELECT count(*)::text FROM public.posts WHERE user_id = pg_temp.id(11)), '10');
$case$),
(108,'s1-posts-without-text-count-toward-the-daily-limit',$case$
-- Thirty posts of this member from earlier today, older than the hourly window.
INSERT INTO public.posts(user_id,content,created_at)
SELECT pg_temp.id(11), 'K1 earlier today number ' || n, now() - interval '2 hours' FROM generate_series(1, 30) AS n;
PERFORM pg_temp.expect('thirty posts in the last day, none in the last hour', (SELECT count(*) || ':' || count(*) FILTER (WHERE created_at > now() - interval '1 hour')
  FROM public.posts WHERE user_id = pg_temp.id(11)), '30:0');
PERFORM pg_temp.expect('one more without text', pg_temp.member(11, pg_temp.q_post(1161, ' ')), 'P0001:rate_limit_posts_day');
PERFORM pg_temp.expect('one more with text', pg_temp.member(11, pg_temp.q_post(1162, 'K1 one more today')), 'P0001:rate_limit_posts_day');
$case$);

-- Section 2: saved searches. Each search is saved by its member through the API role, then dated a day back, as a
-- search that existed before the listings of the cases.
CREATE TEMP TABLE wrmf_searches(tag text PRIMARY KEY, id uuid NOT NULL);
CREATE FUNCTION pg_temp.save_search(tag text, member integer, keyword text, category text DEFAULT NULL,
  price_min numeric DEFAULT NULL, price_max numeric DEFAULT NULL, listing_type text DEFAULT 'sell') RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  answer text;
BEGIN
  answer := pg_temp.member(member, format(
    'INSERT INTO public.saved_searches(user_id,keyword,category,price_min,price_max,listing_type) VALUES (auth.uid(),%L,%L,%L,%L,%L) RETURNING id',
    keyword, category, price_min, price_max, listing_type));
  IF answer NOT LIKE 'ok:%' THEN
    RAISE EXCEPTION 'WRMF fixture: search % not saved: %', tag, answer;
  END IF;
  INSERT INTO wrmf_searches VALUES (tag, substr(answer, 4)::uuid);
END
$$;
DO $searches$
BEGIN
  PERFORM pg_temp.expect('member 25 follows member 21', pg_temp.member(25,
    'WITH f AS (INSERT INTO public.follows(follower_id,followee_id) VALUES (auth.uid(),pg_temp.id(21)) RETURNING 1) SELECT count(*) FROM f'), 'ok:1');
  PERFORM pg_temp.expect('member 26 blocks member 21', pg_temp.member(26,
    'WITH b AS (INSERT INTO public.blocks(blocker_id,blocked_id) VALUES (auth.uid(),pg_temp.id(21)) RETURNING 1) SELECT count(*) FROM b'), 'ok:1');
  PERFORM pg_temp.save_search('words', 23, 'ECON 101 textbook');
  PERFORM pg_temp.save_search('percent', 23, '100%');
  PERFORM pg_temp.save_search('underscore', 23, 'a_b');
  PERFORM pg_temp.save_search('backslash', 23, 'back\slash');
  -- U+4E66 U+684C, the word for a desk.
  PERFORM pg_temp.save_search('desk-in-chinese', 23, E'\u4E66\u684C');
  PERFORM pg_temp.save_search('lamp', 23, 'lamp');
  PERFORM pg_temp.save_search('phone', 24, 'iPhone 13');
  PERFORM pg_temp.save_search('desk', 24, 'desk');
  -- A keyword of one line break holds no word; the length check of the table counts it as one character, so the
  -- API role can save it.
  PERFORM pg_temp.save_search('no-word', 24, E'\n');
  PERFORM pg_temp.save_search('plain', 27, 'bike');
  PERFORM pg_temp.save_search('other-category', 27, 'bike', 'other');
  PERFORM pg_temp.save_search('cheaper', 27, 'bike', NULL, NULL, 50);
  PERFORM pg_temp.save_search('in-range', 27, 'bike', NULL, 50, 150);
  PERFORM pg_temp.save_search('wanted', 27, 'bike', NULL, NULL, NULL, 'wanted');
  PERFORM pg_temp.save_search('either-type', 27, 'bike', NULL, NULL, NULL, 'both');
  PERFORM pg_temp.save_search('blocked', 26, 'bike');
  PERFORM pg_temp.save_search('own', 21, 'bike');
  PERFORM pg_temp.save_search('saved-later', 23, 'bike');
END
$searches$;
UPDATE public.saved_searches AS s SET created_at = CASE WHEN k.tag = 'saved-later' THEN now() + interval '1 hour' ELSE now() - interval '1 day' END
  FROM wrmf_searches AS k WHERE k.id = s.id;
UPDATE public.follows SET created_at = now() - interval '1 day' WHERE follower_id = pg_temp.id(25) AND followee_id = pg_temp.id(21);
DO $searches_saved$
BEGIN
  IF (SELECT count(*) FROM public.saved_searches AS s JOIN wrmf_searches AS k ON k.id = s.id WHERE s.last_notified_at IS NULL) <> 18
     OR (SELECT count(*) FROM public.saved_searches) <> 18 THEN
    RAISE EXCEPTION 'WRMF fixture: saved searches are incomplete';
  END IF;
END
$searches_saved$;

-- A listing as the app publishes it: the text, and the same text under its language in the two translation maps
-- (app/src/pages/publish/index.vue). english_title and english_description add a translation that is already there.
CREATE FUNCTION pg_temp.q_listing(row_id integer, title text, description text DEFAULT NULL, lang text DEFAULT 'en',
  price numeric DEFAULT 20, category text DEFAULT 'other', english_title text DEFAULT NULL, english_description text DEFAULT NULL)
RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH i AS (INSERT INTO public.items(id,user_id,title,description,price,category,source_lang,title_i18n,description_i18n) VALUES (pg_temp.id(%s),auth.uid(),%L,%L,%s,%L,%L,%L,%L) RETURNING 1) SELECT count(*) FROM i',
     row_id, title, description, price, category, lang,
     jsonb_build_object(lang, title) || CASE WHEN english_title IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('en', english_title) END,
     CASE WHEN description IS NULL THEN NULL ELSE jsonb_build_object(lang, description)
       || CASE WHEN english_description IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('en', english_description) END END) $$;
-- U+5B9C U+5BB6 U+4E66 U+684C, an IKEA desk, and U+4E5D U+6210 U+65B0, like new: a listing written in Chinese.
CREATE FUNCTION pg_temp.q_chinese_listing(row_id integer) RETURNS text LANGUAGE sql AS
$$ SELECT pg_temp.q_listing(row_id, E'\u5B9C\u5BB6\u4E66\u684C', E'\u4E5D\u6210\u65B0', 'zh') $$;
-- Fixture listings of every section queued their own jobs; a case starts from empty queues.
CREATE FUNCTION pg_temp.empty_queues() RETURNS void LANGUAGE sql AS
$$ DELETE FROM private.listing_notification_jobs; DELETE FROM translation_private.listing_jobs; $$;
-- One call of the worker.
CREATE FUNCTION pg_temp.q_work(batch integer DEFAULT 200) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT public.process_listing_notification_job(%s)::text', batch) $$;
-- One round of the worker as api/background-jobs.js runs it: it asks until a call reports no work, 100 times at most.
CREATE FUNCTION pg_temp.round(batch integer DEFAULT 200) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer text;
  report jsonb;
  calls integer := 0;
  batches integer := 0;
  inserted integer := 0;
BEGIN
  LOOP
    answer := pg_temp.service(pg_temp.q_work(batch));
    IF answer NOT LIKE 'ok:{%' THEN
      RETURN answer;
    END IF;
    report := substr(answer, 4)::jsonb;
    calls := calls + 1;
    EXIT WHEN NOT (report ->> 'worked')::boolean OR calls >= 100;
    batches := batches + 1;
    inserted := inserted + (report ->> 'inserted')::integer;
  END LOOP;
  RETURN format('calls=%s batches=%s inserted=%s', calls, batches, inserted);
END
$$;
-- Where the job of a listing stands: followers, searches, complete, or none.
CREATE FUNCTION pg_temp.job(item integer) RETURNS text LANGUAGE sql AS
$$ SELECT coalesce((SELECT j.phase || CASE WHEN (j.completed_at IS NULL) = (j.phase = 'complete') THEN '?' ELSE '' END
     FROM private.listing_notification_jobs AS j WHERE j.item_id = pg_temp.id(item)), 'none') $$;
-- The job was created that long ago.
CREATE FUNCTION pg_temp.age(item integer, how_long interval) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE private.listing_notification_jobs SET created_at = clock_timestamp() - how_long WHERE item_id = pg_temp.id(item);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'WRMF fixture: listing % has no job', item;
  END IF;
END
$$;
CREATE FUNCTION pg_temp.matched(tag text) RETURNS text LANGUAGE sql AS
$$ SELECT CASE WHEN s.last_notified_at IS NULL THEN 'no' ELSE 'yes' END FROM public.saved_searches AS s JOIN wrmf_searches AS k ON k.id = s.id WHERE k.tag = $1 $$;
-- How often a member was told that a listing matches a saved search, and that someone they follow listed it.
CREATE FUNCTION pg_temp.told(member integer, item integer) RETURNS text LANGUAGE sql AS
$$ SELECT count(*)::text FROM public.notifications AS n
    WHERE n.user_id = pg_temp.id(member) AND n.item_id = pg_temp.id(item) AND n.type = 'system' AND n.body = 'saved_search_match' $$;
CREATE FUNCTION pg_temp.told_as_follower(member integer, item integer) RETURNS text LANGUAGE sql AS
$$ SELECT count(*)::text FROM public.notifications AS n
    WHERE n.user_id = pg_temp.id(member) AND n.item_id = pg_temp.id(item) AND n.type = 'system' AND n.body = 'new_listing_from_followee' $$;
CREATE FUNCTION pg_temp.queued_for_translation(item integer) RETURNS text LANGUAGE sql AS
$$ SELECT count(*)::text FROM translation_private.listing_jobs AS t WHERE t.item_id = pg_temp.id(item) $$;
-- What the monitor reads.
CREATE FUNCTION pg_temp.backlog(field text) RETURNS text LANGUAGE sql AS
$$ SELECT substr(pg_temp.service('SELECT public.background_job_status()::text'), 4)::jsonb ->> field $$;
-- The translation worker claims the listing and stores its English text, the way api/_listing-translation.js does.
CREATE FUNCTION pg_temp.translation_arrives(item integer, english_title text, english_description text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer text;
  claimed jsonb;
BEGIN
  answer := pg_temp.service('SELECT public.claim_listing_translation()::text');
  IF answer NOT LIKE 'ok:{%' THEN
    RETURN 'claim ' || answer;
  END IF;
  claimed := substr(answer, 4)::jsonb;
  IF claimed ->> 'id' IS DISTINCT FROM pg_temp.id(item)::text THEN
    RETURN 'claimed another listing';
  END IF;
  RETURN pg_temp.service(format('SELECT public.finish_listing_translation(%L, %s, %L, %L, %L, %L, %L)::text',
    claimed ->> 'id', claimed ->> 'revision', claimed ->> 'lease', claimed ->> 'title', claimed ->> 'description',
    english_title, english_description));
END
$$;

INSERT INTO wrmf_cases VALUES
(201,'s2-every-word-in-any-order',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 22 lists it', pg_temp.member(22, pg_temp.q_listing(2201, 'Textbook for ECON 101')), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=3 batches=2 inserted=1');
PERFORM pg_temp.expect('search ECON 101 textbook', pg_temp.matched('words'), 'yes');
PERFORM pg_temp.expect('its owner is told once', pg_temp.told(23, 2201), '1');
PERFORM pg_temp.expect('job', pg_temp.job(2201), 'complete');
$case$),
(202,'s2-words-inside-longer-words',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 22 lists it', pg_temp.member(22, pg_temp.q_listing(2202, 'ECON101 used textbook')), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=3 batches=2 inserted=1');
PERFORM pg_temp.expect('search ECON 101 textbook', pg_temp.matched('words'), 'yes');
PERFORM pg_temp.expect('its owner is told once', pg_temp.told(23, 2202), '1');
$case$),
(203,'s2-a-missing-word-is-no-match',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 22 lists it', pg_temp.member(22, pg_temp.q_listing(2203, 'ECON 101 lecture notes', 'Two of the three are here')), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=3 batches=2 inserted=0');
PERFORM pg_temp.expect('search ECON 101 textbook', pg_temp.matched('words'), 'no');
PERFORM pg_temp.expect('its owner is not told', pg_temp.told(23, 2203), '0');
PERFORM pg_temp.expect('job', pg_temp.job(2203), 'complete');
$case$),
(204,'s2-letters-and-digits-run-together',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 22 lists it', pg_temp.member(22, pg_temp.q_listing(2204, 'iPhone13 Pro')), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=3 batches=2 inserted=1');
PERFORM pg_temp.expect('search iPhone 13', pg_temp.matched('phone'), 'yes');
PERFORM pg_temp.expect('its owner is told once', pg_temp.told(24, 2204), '1');
$case$),
(205,'s2-percent-underscore-backslash-are-plain-characters',$case$
PERFORM pg_temp.empty_queues();
-- As patterns the three keywords would match this listing: any characters for %, one for _, an escape for \.
PERFORM pg_temp.expect('member 22 lists it', pg_temp.member(22, pg_temp.q_listing(2205, 'Shirt 1000 cotton', 'model axb with backslash stand')), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=3 batches=2 inserted=0');
PERFORM pg_temp.expect('none of the three', pg_temp.matched('percent') || pg_temp.matched('underscore') || pg_temp.matched('backslash'), 'nonono');
PERFORM pg_temp.expect('member 22 lists another', pg_temp.member(22, pg_temp.q_listing(2206, 'Shirt 100% cotton', 'model a_b with back\slash stand')), 'ok:1');
PERFORM pg_temp.expect('another round', pg_temp.round(), 'calls=3 batches=2 inserted=1');
PERFORM pg_temp.expect('all three', pg_temp.matched('percent') || pg_temp.matched('underscore') || pg_temp.matched('backslash'), 'yesyesyes');
PERFORM pg_temp.expect('their owner is told once', pg_temp.told(23, 2206), '1');
$case$),
(206,'s2-a-keyword-without-a-word-matches-nothing',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 22 lists it, the description in two lines', pg_temp.member(22, pg_temp.q_listing(2207, 'K2 bedside table', E'First line\nsecond line')), 'ok:1');
PERFORM pg_temp.expect('the description holds the line break', (SELECT (strpos(description, E'\n') > 0)::text FROM public.items WHERE id = pg_temp.id(2207)), 'true');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=3 batches=2 inserted=0');
PERFORM pg_temp.expect('search of one line break', pg_temp.matched('no-word'), 'no');
PERFORM pg_temp.expect('its owner is not told', pg_temp.told(24, 2207), '0');
$case$),
(207,'s2-translations-present-are-searched',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 22 lists a Chinese title that already has its English', pg_temp.member(22,
  pg_temp.q_listing(2208, E'\u5B9C\u5BB6\u4E66\u684C', NULL, 'zh', 20, 'other', 'IKEA desk')), 'ok:1');
PERFORM pg_temp.expect('nothing left to translate', pg_temp.queued_for_translation(2208), '0');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=3 batches=2 inserted=2');
PERFORM pg_temp.expect('search desk, by the translation', pg_temp.matched('desk'), 'yes');
PERFORM pg_temp.expect('search in Chinese, by the title as written', pg_temp.matched('desk-in-chinese'), 'yes');
PERFORM pg_temp.expect('each owner is told once', pg_temp.told(24, 2208) || pg_temp.told(23, 2208), '11');
PERFORM pg_temp.expect('member 22 lists another whose Chinese description has its English', pg_temp.member(22,
  pg_temp.q_listing(2209, 'K2 reading light', E'\u4E5D\u6210\u65B0', 'zh', 20, 'other', NULL, 'Like new lamp')), 'ok:1');
PERFORM pg_temp.expect('nothing left to translate', pg_temp.queued_for_translation(2209), '0');
PERFORM pg_temp.expect('another round', pg_temp.round(), 'calls=3 batches=2 inserted=1');
PERFORM pg_temp.expect('search lamp, by the translated description', pg_temp.matched('lamp'), 'yes');
$case$),
(208,'s2-searches-wait-for-the-translation',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 21 lists it in Chinese', pg_temp.member(21, pg_temp.q_chinese_listing(2210)), 'ok:1');
PERFORM pg_temp.expect('queued for translation', pg_temp.queued_for_translation(2210), '1');
-- The followers stage runs; the searches stage waits, and the next call ends the round.
PERFORM pg_temp.expect('first round of the worker', pg_temp.round(), 'calls=2 batches=1 inserted=1');
PERFORM pg_temp.expect('the follower is told at once', pg_temp.told_as_follower(25, 2210), '1');
PERFORM pg_temp.expect('job', pg_temp.job(2210), 'searches');
PERFORM pg_temp.expect('no search has been tried', (SELECT count(*)::text FROM public.saved_searches WHERE last_notified_at IS NOT NULL), '0');
PERFORM pg_temp.expect('a call that finds only this job', pg_temp.service(pg_temp.q_work()), 'ok:{"worked": false, "scanned": 0, "inserted": 0}');
-- Three minutes on, the monitor still counts the job, and a round ends on its first call.
PERFORM pg_temp.age(2210, interval '3 minutes');
PERFORM pg_temp.expect('pending jobs the monitor sees', pg_temp.backlog('listing_pending'), '1');
PERFORM pg_temp.expect('age of the oldest, at least three minutes', (pg_temp.backlog('listing_oldest_seconds')::integer >= 180)::text, 'true');
PERFORM pg_temp.expect('round at minute three', pg_temp.round(), 'calls=1 batches=0 inserted=0');
-- The translation lands.
PERFORM pg_temp.expect('the translation worker stores the English text', pg_temp.translation_arrives(2210, 'IKEA desk', 'Like new'), 'ok:true');
PERFORM pg_temp.expect('the listing holds it', (SELECT title_i18n ->> 'en' FROM public.items WHERE id = pg_temp.id(2210)), 'IKEA desk');
PERFORM pg_temp.expect('no longer queued for translation', pg_temp.queued_for_translation(2210), '0');
PERFORM pg_temp.expect('next round', pg_temp.round(), 'calls=2 batches=1 inserted=2');
PERFORM pg_temp.expect('search desk, by the translation', pg_temp.matched('desk'), 'yes');
PERFORM pg_temp.expect('search in Chinese, by the title as written', pg_temp.matched('desk-in-chinese'), 'yes');
PERFORM pg_temp.expect('the owner of search desk is told once', pg_temp.told(24, 2210), '1');
PERFORM pg_temp.expect('job', pg_temp.job(2210), 'complete');
PERFORM pg_temp.expect('nothing pending', pg_temp.backlog('listing_pending'), '0');
PERFORM pg_temp.expect('a later round finds nothing', pg_temp.round(), 'calls=1 batches=0 inserted=0');
PERFORM pg_temp.expect('still told once', pg_temp.told(24, 2210), '1');
$case$),
(209,'s2-a-translation-that-never-comes-is-waited-for-ten-minutes',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 22 lists it in Chinese', pg_temp.member(22, pg_temp.q_chinese_listing(2211)), 'ok:1');
PERFORM pg_temp.expect('first round of the worker', pg_temp.round(), 'calls=2 batches=1 inserted=0');
PERFORM pg_temp.expect('job', pg_temp.job(2211), 'searches');
PERFORM pg_temp.age(2211, interval '9 minutes');
PERFORM pg_temp.expect('round at minute nine', pg_temp.round(), 'calls=1 batches=0 inserted=0');
PERFORM pg_temp.age(2211, interval '10 minutes');
PERFORM pg_temp.expect('still queued for translation', pg_temp.queued_for_translation(2211), '1');
PERFORM pg_temp.expect('round at minute ten', pg_temp.round(), 'calls=2 batches=1 inserted=1');
PERFORM pg_temp.expect('search in Chinese, by the title as written', pg_temp.matched('desk-in-chinese'), 'yes');
PERFORM pg_temp.expect('search desk has no translation to match', pg_temp.matched('desk'), 'no');
PERFORM pg_temp.expect('told: Chinese search, then English search', pg_temp.told(23, 2211) || pg_temp.told(24, 2211), '10');
PERFORM pg_temp.expect('job', pg_temp.job(2211), 'complete');
PERFORM pg_temp.expect('nothing pending', pg_temp.backlog('listing_pending'), '0');
$case$),
(210,'s2-a-later-job-goes-ahead-of-a-waiting-one',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 21 lists one in Chinese', pg_temp.member(21, pg_temp.q_chinese_listing(2212)), 'ok:1');
PERFORM pg_temp.expect('member 22 lists one in English after it', pg_temp.member(22, pg_temp.q_listing(2213, 'Standing desk')), 'ok:1');
PERFORM pg_temp.expect('the Chinese one is first in the queue', (SELECT string_agg(right(item_id::text, 4), ',' ORDER BY created_at, item_id)
  FROM private.listing_notification_jobs), '2212,2213');
-- Followers of the first, followers of the second, searches of the second, then nothing a call can take.
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=4 batches=3 inserted=2');
PERFORM pg_temp.expect('first job', pg_temp.job(2212), 'searches');
PERFORM pg_temp.expect('second job', pg_temp.job(2213), 'complete');
PERFORM pg_temp.expect('the owner of search desk is told of the second', pg_temp.told(24, 2213), '1');
PERFORM pg_temp.expect('one job pending', pg_temp.backlog('listing_pending'), '1');
$case$),
(211,'s2-second-match-within-a-day-is-not-told',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 22 lists a desk', pg_temp.member(22, pg_temp.q_listing(2214, 'Oak desk')), 'ok:1');
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=3 batches=2 inserted=1');
PERFORM pg_temp.expect('the owner of search desk is told', pg_temp.told(24, 2214), '1');
PERFORM pg_temp.expect('member 22 lists another desk', pg_temp.member(22, pg_temp.q_listing(2215, 'Pine desk')), 'ok:1');
PERFORM pg_temp.expect('another round', pg_temp.round(), 'calls=3 batches=2 inserted=0');
PERFORM pg_temp.expect('not told of the second', pg_temp.told(24, 2215), '0');
$case$),
(212,'s2-followers-are-told-without-waiting',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 21 lists it in Chinese', pg_temp.member(21, pg_temp.q_chinese_listing(2216)), 'ok:1');
PERFORM pg_temp.expect('queued for translation', pg_temp.queued_for_translation(2216), '1');
PERFORM pg_temp.expect('the first call', pg_temp.service(pg_temp.q_work()), 'ok:{"worked": true, "scanned": 1, "inserted": 1}');
PERFORM pg_temp.expect('the follower is told', pg_temp.told_as_follower(25, 2216), '1');
$case$),
(213,'s2-an-empty-queue-reports-no-work',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('a call with no job', pg_temp.service(pg_temp.q_work()), 'ok:{"worked": false, "scanned": 0, "inserted": 0}');
PERFORM pg_temp.expect('a round with no job', pg_temp.round(), 'calls=1 batches=0 inserted=0');
$case$),
(214,'s2-other-conditions-unchanged',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 21 lists a bike for 100', pg_temp.member(21, pg_temp.q_listing(2217, 'Road bike', NULL, 'en', 100, 'electronics')), 'ok:1');
-- The follower, then member 27 once for the three searches that fit.
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(), 'calls=3 batches=2 inserted=2');
PERFORM pg_temp.expect('no filter, price range, either type', pg_temp.matched('plain') || pg_temp.matched('in-range') || pg_temp.matched('either-type'), 'yesyesyes');
PERFORM pg_temp.expect('other category, lower price cap, wanted only', pg_temp.matched('other-category') || pg_temp.matched('cheaper') || pg_temp.matched('wanted'), 'nonono');
PERFORM pg_temp.expect('blocked pair, own listing, saved after the listing', pg_temp.matched('blocked') || pg_temp.matched('own') || pg_temp.matched('saved-later'), 'nonono');
PERFORM pg_temp.expect('told: member 27, 26, 21, 23', pg_temp.told(27, 2217) || pg_temp.told(26, 2217) || pg_temp.told(21, 2217) || pg_temp.told(23, 2217), '1000');
$case$),
(215,'s2-searches-are-still-read-in-batches',$case$
PERFORM pg_temp.empty_queues();
PERFORM pg_temp.expect('member 21 lists a bike for 100', pg_temp.member(21, pg_temp.q_listing(2218, 'Road bike', NULL, 'en', 100, 'electronics')), 'ok:1');
-- Five at a time: the follower, then eighteen searches in four calls, the last of them short.
PERFORM pg_temp.expect('one round of the worker', pg_temp.round(5), 'calls=6 batches=5 inserted=2');
PERFORM pg_temp.expect('no filter, price range, either type', pg_temp.matched('plain') || pg_temp.matched('in-range') || pg_temp.matched('either-type'), 'yesyesyes');
PERFORM pg_temp.expect('told: member 27, 26, 21, 23', pg_temp.told(27, 2218) || pg_temp.told(26, 2218) || pg_temp.told(21, 2218) || pg_temp.told(23, 2218), '1000');
PERFORM pg_temp.expect('job', pg_temp.job(2218), 'complete');
$case$);

-- Section 3: offers sent again. Member 31 sells listing 311 and talks about it with member 32 and with member 33.
INSERT INTO public.items(id,user_id,title,price,negotiable,status) VALUES
 (pg_temp.id(311),pg_temp.id(31),'K3 drafting table',50,true,'active');
INSERT INTO public.conversations(id,item_id,buyer_id,seller_id) VALUES
 (pg_temp.id(321),pg_temp.id(311),pg_temp.id(32),pg_temp.id(31)),
 (pg_temp.id(322),pg_temp.id(311),pg_temp.id(33),pg_temp.id(31));

-- An offer through the API role: the id of the row the function returns.
CREATE FUNCTION pg_temp.q_offer(conversation integer, price numeric, note text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT r.id::text FROM public.make_offer(pg_temp.id(%s), %L::numeric, auth.uid(), %L) AS r', conversation, price, note) $$;
-- An answer to an offer: id and status of the row the function returns.
CREATE FUNCTION pg_temp.q_answer(offer text, action text, price numeric DEFAULT NULL, note text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT r.id::text || '':'' || r.status FROM public.respond_to_offer(%L::uuid, %L, auth.uid(), %L::numeric, %L) AS r', offer, action, price, note) $$;
-- Everything a call can write in a conversation: how many offers and offer notices it holds, those rows as stored,
-- and the physical place of the conversation row, which moves whenever the row is written, even with the values it
-- already had (every write in this file happens at the one time this transaction started).
CREATE FUNCTION pg_temp.dealing(conversation integer) RETURNS text LANGUAGE sql AS $$
  SELECT (SELECT count(*) FROM public.offers AS o WHERE o.conversation_id = pg_temp.id(conversation))::text || ' offers '
    || (SELECT count(*) FROM public.notifications AS n WHERE n.conversation_id = pg_temp.id(conversation) AND n.type = 'offer')::text || ' notices '
    || md5(coalesce((SELECT string_agg(to_jsonb(o)::text, ';' ORDER BY o.id) FROM public.offers AS o WHERE o.conversation_id = pg_temp.id(conversation)), '')
      || coalesce((SELECT string_agg(to_jsonb(n)::text, ';' ORDER BY n.id) FROM public.notifications AS n
                    WHERE n.conversation_id = pg_temp.id(conversation) AND n.type = 'offer'), ''))
    || ' at ' || (SELECT c.ctid::text FROM public.conversations AS c WHERE c.id = pg_temp.id(conversation))
$$;

INSERT INTO wrmf_cases VALUES
(301,'s3-an-offer-sent-again-is-the-same-offer',$case$
got := pg_temp.member(32, pg_temp.q_offer(321, 25.004, '  same  '));
PERFORM pg_temp.expect('the first call makes an offer', left(got, 3), 'ok:');
PERFORM pg_temp.expect('one offer and one notice', left(pg_temp.dealing(321), 19), '1 offers 1 notices ');
was := ARRAY[pg_temp.dealing(321)];
PERFORM pg_temp.expect('the same rounded price and trimmed note again', pg_temp.member(32, pg_temp.q_offer(321, 25, 'same')), got);
PERFORM pg_temp.expect('nothing was written: no offer, no notice, the conversation row where it was', pg_temp.dealing(321), was[1]);
got := pg_temp.member(33, pg_temp.q_offer(322, 30));
PERFORM pg_temp.expect('an offer without a note', left(got, 3), 'ok:');
PERFORM pg_temp.expect('a note of spaces is no note: the same offer', pg_temp.member(33, pg_temp.q_offer(322, 30, '   ')), got);
PERFORM pg_temp.expect('one offer and one notice there too', left(pg_temp.dealing(322), 19), '1 offers 1 notices ');
$case$),
(302,'s3-another-price-note-or-sender-is-a-new-offer',$case$
PERFORM pg_temp.expect('an offer', left(pg_temp.member(32, pg_temp.q_offer(321, 25, 'first')), 3), 'ok:');
PERFORM pg_temp.expect('another price', left(pg_temp.member(32, pg_temp.q_offer(321, 26, 'first')), 3), 'ok:');
PERFORM pg_temp.expect('another note', left(pg_temp.member(32, pg_temp.q_offer(321, 25, 'second')), 3), 'ok:');
PERFORM pg_temp.expect('the other member, same price and note', left(pg_temp.member(31, pg_temp.q_offer(321, 25, 'first')), 3), 'ok:');
PERFORM pg_temp.expect('the same price and note in another conversation', left(pg_temp.member(33, pg_temp.q_offer(322, 25, 'first')), 3), 'ok:');
PERFORM pg_temp.expect('four offers and four notices in the first conversation', left(pg_temp.dealing(321), 19), '4 offers 4 notices ');
PERFORM pg_temp.expect('one of each in the other', left(pg_temp.dealing(322), 19), '1 offers 1 notices ');
$case$),
(303,'s3-ten-minutes-is-exact',$case$
got := pg_temp.member(32, pg_temp.q_offer(321, 25, 'same'));
UPDATE public.offers SET created_at = now() - interval '10 minutes' WHERE id = substr(got, 4)::uuid;
PERFORM pg_temp.expect('made exactly ten minutes ago: still the same offer', pg_temp.member(32, pg_temp.q_offer(321, 25, 'same')), got);
UPDATE public.offers SET created_at = now() - interval '10 minutes' - interval '1 microsecond' WHERE id = substr(got, 4)::uuid;
PERFORM pg_temp.expect('a microsecond older: offering the same again is meant, a new offer',
  (pg_temp.member(32, pg_temp.q_offer(321, 25, 'same')) <> got)::text, 'true');
PERFORM pg_temp.expect('two offers and two notices', left(pg_temp.dealing(321), 19), '2 offers 2 notices ');
$case$),
(304,'s3-an-expired-offer-is-not-reused',$case$
got := pg_temp.member(32, pg_temp.q_offer(321, 25, 'same'));
UPDATE public.offers SET expires_at = now() - interval '1 second' WHERE id = substr(got, 4)::uuid;
PERFORM pg_temp.expect('its reply window has closed: a new offer', (pg_temp.member(32, pg_temp.q_offer(321, 25, 'same')) <> got)::text, 'true');
PERFORM pg_temp.expect('two offers and two notices', left(pg_temp.dealing(321), 19), '2 offers 2 notices ');
$case$),
(305,'s3-a-counter-offer-sent-again-is-the-same-counter-offer',$case$
got := pg_temp.member(32, pg_temp.q_offer(321, 25, 'offer'));
was := ARRAY[substr(got, 4), pg_temp.member(31, pg_temp.q_answer(substr(got, 4), 'counter', 40, 'counter'))];
PERFORM pg_temp.expect('the counter-offer is a new pending offer', right(was[2], 8), ':pending');
PERFORM pg_temp.expect('two offers and two notices', left(pg_temp.dealing(321), 19), '2 offers 2 notices ');
was := was || pg_temp.dealing(321);
PERFORM pg_temp.expect('the same counter-offer again, price and note not yet rounded and trimmed',
  pg_temp.member(31, pg_temp.q_answer(was[1], 'counter', 40.001, ' counter ')), was[2]);
PERFORM pg_temp.expect('nothing was written', pg_temp.dealing(321), was[3]);
-- The buyer answers the counter-offer; the seller's repeat still gets that counter-offer, as it now is.
PERFORM pg_temp.expect('the buyer accepts the counter-offer',
  right(pg_temp.member(32, pg_temp.q_answer(substr(was[2], 4, 36), 'accept')), 9), ':accepted');
was := was || pg_temp.dealing(321);
PERFORM pg_temp.expect('the same counter-offer once more, accepted by now',
  pg_temp.member(31, pg_temp.q_answer(was[1], 'counter', 40, 'counter')), replace(was[2], ':pending', ':accepted'));
PERFORM pg_temp.expect('nothing was written', pg_temp.dealing(321), was[4]);
PERFORM pg_temp.expect('accepting the offer that was countered is still refused',
  pg_temp.member(31, pg_temp.q_answer(was[1], 'accept')), '55000:offer is no longer pending');
PERFORM pg_temp.expect('another counter price is not that counter-offer',
  pg_temp.member(31, pg_temp.q_answer(was[1], 'counter', 41, 'counter')), '55000:offer is no longer pending');
PERFORM pg_temp.expect('another note is not that counter-offer',
  pg_temp.member(31, pg_temp.q_answer(was[1], 'counter', 40, 'other')), '55000:offer is no longer pending');
PERFORM pg_temp.expect('nothing was written by the refusals', pg_temp.dealing(321), was[4]);
$case$),
(306,'s3-an-accept-or-decline-sent-again-returns-the-offer',$case$
got := pg_temp.member(32, pg_temp.q_offer(321, 25, 'first'));
PERFORM pg_temp.expect('the seller accepts', pg_temp.member(31, pg_temp.q_answer(substr(got, 4), 'accept')), got || ':accepted');
was := ARRAY[pg_temp.dealing(321)];
PERFORM pg_temp.expect('accept again: the accepted offer', pg_temp.member(31, pg_temp.q_answer(substr(got, 4), 'accept')), got || ':accepted');
PERFORM pg_temp.expect('nothing was written', pg_temp.dealing(321), was[1]);
PERFORM pg_temp.expect('declining what was accepted is still refused',
  pg_temp.member(31, pg_temp.q_answer(substr(got, 4), 'decline')), '55000:offer is no longer pending');
PERFORM pg_temp.expect('so is a counter-offer to it',
  pg_temp.member(31, pg_temp.q_answer(substr(got, 4), 'counter', 40)), '55000:offer is no longer pending');
got := pg_temp.member(33, pg_temp.q_offer(322, 30, 'second'));
PERFORM pg_temp.expect('the seller declines another', pg_temp.member(31, pg_temp.q_answer(substr(got, 4), 'decline')), got || ':declined');
was := ARRAY[pg_temp.dealing(322)];
PERFORM pg_temp.expect('decline again: the declined offer', pg_temp.member(31, pg_temp.q_answer(substr(got, 4), 'decline')), got || ':declined');
PERFORM pg_temp.expect('nothing was written', pg_temp.dealing(322), was[1]);
PERFORM pg_temp.expect('accepting what was declined is still refused',
  pg_temp.member(31, pg_temp.q_answer(substr(got, 4), 'accept')), '55000:offer is no longer pending');
$case$),
(307,'s3-make-offer-takes-its-own-advisory-lock',$case$
PERFORM pg_temp.expect('an offer', left(pg_temp.member(32, pg_temp.q_offer(321, 25, 'lock')), 3), 'ok:');
-- A transaction-level advisory lock on a bigint key shows in pg_locks as its two halves.
PERFORM pg_temp.expect('this transaction holds the lock named after that conversation and that member', (SELECT count(*)::text
  FROM pg_locks AS held
  WHERE held.locktype = 'advisory' AND held.pid = pg_backend_pid() AND held.granted AND held.objsubid = 1
    AND ((held.classid::bigint << 32) | held.objid::bigint)
      = hashtextextended('make-offer:' || pg_temp.id(321)::text || ':' || pg_temp.id(32)::text, 0)), '1');
$case$),
(308,'s3-a-block-refuses-the-repeat',$case$
got := pg_temp.member(32, pg_temp.q_offer(321, 25, 'same'));
was := ARRAY[pg_temp.member(33, pg_temp.q_offer(322, 30, 'other'))];
PERFORM pg_temp.expect('the seller declines the second offer', pg_temp.member(31, pg_temp.q_answer(substr(was[1], 4), 'decline')), was[1] || ':declined');
PERFORM pg_temp.expect('the seller blocks both buyers', pg_temp.member(31,
  'WITH b AS (INSERT INTO public.blocks(blocker_id,blocked_id) VALUES (auth.uid(),pg_temp.id(32)),(auth.uid(),pg_temp.id(33)) RETURNING 1) SELECT count(*) FROM b'), 'ok:2');
was := was || pg_temp.dealing(321) || pg_temp.dealing(322);
PERFORM pg_temp.expect('the same offer again is refused, not answered with the earlier one',
  pg_temp.member(32, pg_temp.q_offer(321, 25, 'same')), '42501:conversation_unavailable');
PERFORM pg_temp.expect('the same decline again is refused too',
  pg_temp.member(31, pg_temp.q_answer(substr(was[1], 4), 'decline')), '42501:offer_unavailable');
PERFORM pg_temp.expect('nothing was written in the first conversation', pg_temp.dealing(321), was[2]);
PERFORM pg_temp.expect('nor in the second', pg_temp.dealing(322), was[3]);
$case$),
(309,'s3-a-restriction-refuses-the-repeat',$case$
got := pg_temp.member(32, pg_temp.q_offer(321, 25, 'same'));
was := ARRAY[pg_temp.member(33, pg_temp.q_offer(322, 30, 'other'))];
PERFORM pg_temp.expect('the seller declines the second offer', pg_temp.member(31, pg_temp.q_answer(substr(was[1], 4), 'decline')), was[1] || ':declined');
INSERT INTO public.suspensions(profile_id,level,reason,ends_at) VALUES
 (pg_temp.id(32),2,'WRMF fixture',now() + interval '1 day'),
 (pg_temp.id(31),2,'WRMF fixture',now() + interval '1 day');
was := was || pg_temp.dealing(321) || pg_temp.dealing(322);
PERFORM pg_temp.expect('the restricted buyer sends the same offer again',
  left(pg_temp.member(32, pg_temp.q_offer(321, 25, 'same')), 24), 'P0001:suspension_active:');
PERFORM pg_temp.expect('the restricted seller sends the same decline again',
  left(pg_temp.member(31, pg_temp.q_answer(substr(was[1], 4), 'decline')), 24), 'P0001:suspension_active:');
PERFORM pg_temp.expect('nothing was written in the first conversation', pg_temp.dealing(321), was[2]);
PERFORM pg_temp.expect('nor in the second', pg_temp.dealing(322), was[3]);
$case$),
(310,'s3-a-sold-listing-refuses-the-repeat',$case$
got := pg_temp.member(32, pg_temp.q_offer(321, 25, 'same'));
was := ARRAY[pg_temp.member(33, pg_temp.q_offer(322, 30, 'other'))];
PERFORM pg_temp.expect('the seller declines the second offer', pg_temp.member(31, pg_temp.q_answer(substr(was[1], 4), 'decline')), was[1] || ':declined');
PERFORM pg_temp.expect('the seller marks the listing sold without naming a buyer', pg_temp.member(31,
  'SELECT r.status::text FROM public.mark_item_sold_without_buyer(pg_temp.id(311), auth.uid()) AS r'), 'ok:sold');
PERFORM pg_temp.expect('the sale cancelled the offer still pending', (SELECT o.status FROM public.offers AS o WHERE o.id = substr(got, 4)::uuid), 'cancelled');
was := was || pg_temp.dealing(321) || pg_temp.dealing(322);
PERFORM pg_temp.expect('the same offer again is refused, not answered with the cancelled one',
  pg_temp.member(32, pg_temp.q_offer(321, 25, 'same')), '55000:item_unavailable_for_offer');
PERFORM pg_temp.expect('the same decline again is refused too',
  pg_temp.member(31, pg_temp.q_answer(substr(was[1], 4), 'decline')), '55000:item_unavailable_for_offer');
PERFORM pg_temp.expect('nothing was written in the first conversation', pg_temp.dealing(321), was[2]);
PERFORM pg_temp.expect('nor in the second', pg_temp.dealing(322), was[3]);
$case$);

-- Section 4: every report of one target. Members 44, 43 and 42 reported listing 411 of member 41, the first of
-- them three minutes ago, and two of the three reports were handled since; member 42 also reported listing 412.
INSERT INTO public.items(id,user_id,title,price,negotiable,status) VALUES
 (pg_temp.id(411),pg_temp.id(41),'K4 road bike',120,true,'active'),
 (pg_temp.id(412),pg_temp.id(41),'K4 bike lock',10,true,'active');
INSERT INTO public.reports(id,reporter_id,target_type,target_id,reason,note,status,created_at) VALUES
 (pg_temp.id(421),pg_temp.id(42),'item',pg_temp.id(411),'spam','K4 first note','pending',now() - interval '3 minutes'),
 (pg_temp.id(422),pg_temp.id(43),'item',pg_temp.id(411),'harassment','K4 second note','resolved',now() - interval '2 minutes'),
 (pg_temp.id(423),pg_temp.id(44),'item',pg_temp.id(411),'other',NULL,'dismissed',now() - interval '1 minute'),
 (pg_temp.id(424),pg_temp.id(42),'item',pg_temp.id(412),'spam','K4 another listing','pending',now());

-- The list as the admin API reads it, as service_role: one value computed over the rows, r.n being the place of a
-- row in the order the function returned them.
CREATE FUNCTION pg_temp.q_reports(target_type text, target integer, row_limit integer, answer text) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT %s FROM public.admin_list_target_reports(%L, pg_temp.id(%s), %L::integer) WITH ORDINALITY AS r(id, reporter_nickname, reason, note, status, created_at, total_count, n)',
     answer, target_type, target, row_limit) $$;

INSERT INTO wrmf_cases VALUES
(401,'s4-every-report-of-a-target-newest-first',$case$
PERFORM pg_temp.expect('three reports, the newest first, each with its reason',
  pg_temp.service(pg_temp.q_reports('item', 411, 100, 'string_agg(r.reason, '','' ORDER BY r.n)')), 'ok:other,harassment,spam');
PERFORM pg_temp.expect('its reporter by nickname',
  pg_temp.service(pg_temp.q_reports('item', 411, 100, 'string_agg(r.reporter_nickname, '','' ORDER BY r.n)')), 'ok:K member 44,K member 43,K member 42');
PERFORM pg_temp.expect('its note, when it has one',
  pg_temp.service(pg_temp.q_reports('item', 411, 100, 'string_agg(coalesce(r.note, ''<none>''), '','' ORDER BY r.n)')), 'ok:<none>,K4 second note,K4 first note');
PERFORM pg_temp.expect('its status, the handled ones included',
  pg_temp.service(pg_temp.q_reports('item', 411, 100, 'string_agg(r.status, '','' ORDER BY r.n)')), 'ok:dismissed,resolved,pending');
PERFORM pg_temp.expect('its id and how many seconds ago it was made',
  pg_temp.service(pg_temp.q_reports('item', 411, 100, 'string_agg(right(r.id::text, 3) || ''@'' || extract(epoch FROM now() - r.created_at)::integer, '','' ORDER BY r.n)')),
  'ok:423@60,422@120,421@180');
PERFORM pg_temp.expect('and the total on every row',
  pg_temp.service(pg_temp.q_reports('item', 411, 100, 'string_agg(r.total_count::text, '','' ORDER BY r.n)')), 'ok:3,3,3');
$case$),
(402,'s4-a-row-has-seven-fields-and-no-email',$case$
PERFORM pg_temp.expect('the fields of a row', pg_temp.service(
  'SELECT string_agg(k, '','' ORDER BY k COLLATE "C") FROM public.admin_list_target_reports(''item'', pg_temp.id(411), 1) AS r, jsonb_object_keys(to_jsonb(r)) AS k'),
  'ok:created_at,id,note,reason,reporter_nickname,status,total_count');
PERFORM pg_temp.expect('the reporters do have an email address on file', (SELECT count(*)::text FROM public.profiles AS p
  WHERE p.id IN (pg_temp.id(42), pg_temp.id(43), pg_temp.id(44)) AND p.email LIKE '%@example.invalid'), '3');
PERFORM pg_temp.expect('no row carries one', pg_temp.service(
  'SELECT count(*) FROM public.admin_list_target_reports(''item'', pg_temp.id(411), 100) AS r WHERE to_jsonb(r)::text LIKE ''%@example.invalid%'''), 'ok:0');
$case$),
(403,'s4-at-most-a-hundred-rows-with-the-total',$case$
INSERT INTO public.reports(id,reporter_id,target_type,target_id,reason,status,created_at)
SELECT pg_temp.id(4300 + n),pg_temp.id(42),'item',pg_temp.id(411),'spam','dismissed',now() - interval '2 days' - n * interval '1 minute'
  FROM generate_series(1, 101) AS n;
PERFORM pg_temp.expect('a hundred of 104 when no limit is given',
  pg_temp.service(pg_temp.q_reports('item', 411, NULL, 'count(*)::text || '' of '' || min(r.total_count)::text')), 'ok:100 of 104');
PERFORM pg_temp.expect('a hundred when more are asked for',
  pg_temp.service(pg_temp.q_reports('item', 411, 1000, 'count(*)::text || '' of '' || min(r.total_count)::text')), 'ok:100 of 104');
PERFORM pg_temp.expect('as many as asked for below that',
  pg_temp.service(pg_temp.q_reports('item', 411, 2, 'count(*)::text || '' of '' || min(r.total_count)::text')), 'ok:2 of 104');
PERFORM pg_temp.expect('one when none is asked for',
  pg_temp.service(pg_temp.q_reports('item', 411, 0, 'count(*)::text || '' of '' || min(r.total_count)::text')), 'ok:1 of 104');
PERFORM pg_temp.expect('one when fewer than none is asked for',
  pg_temp.service(pg_temp.q_reports('item', 411, -5, 'count(*)::text || '' of '' || min(r.total_count)::text')), 'ok:1 of 104');
-- The hundred are the three recent reports and the 97 newest of the older ones.
PERFORM pg_temp.expect('the newest hundred: the oldest of them was made two days and 97 minutes ago',
  pg_temp.service(pg_temp.q_reports('item', 411, 100, 'extract(epoch FROM now() - min(r.created_at))::integer')), 'ok:178620');
PERFORM pg_temp.expect('returned in the order newest first, then by id',
  pg_temp.service(pg_temp.q_reports('item', 411, 100,
    '(string_agg(right(r.id::text, 4), '','' ORDER BY r.n) = string_agg(right(r.id::text, 4), '','' ORDER BY r.created_at DESC, r.id DESC))::text')), 'ok:true');
$case$),
(404,'s4-other-targets-are-left-out',$case$
PERFORM pg_temp.expect('the other listing has its one report',
  pg_temp.service(pg_temp.q_reports('item', 412, 100, 'string_agg(r.note, '','') || '' of '' || min(r.total_count)::text')), 'ok:K4 another listing of 1');
PERFORM pg_temp.expect('the same id under another kind of target has none',
  pg_temp.service(pg_temp.q_reports('post', 411, 100, 'count(*)')), 'ok:0');
PERFORM pg_temp.expect('a listing nobody reported has none',
  pg_temp.service(pg_temp.q_reports('item', 311, 100, 'count(*)')), 'ok:0');
$case$),
(405,'s4-only-the-service-role-may-execute-it',$case$
-- Read from the catalog: the replay image ends the server process on a refused EXECUTE instead of answering 42501.
PERFORM pg_temp.expect('one function of that name', (SELECT count(*)::text FROM pg_proc AS p
  WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'admin_list_target_reports'), '1');
PERFORM pg_temp.expect('who may execute it', (SELECT string_agg(r.role_name || '=' || has_function_privilege(r.role_name, p.oid, 'EXECUTE'), ',' ORDER BY r.role_name)
  FROM pg_proc AS p CROSS JOIN (VALUES ('anon'), ('authenticated'), ('service_role')) AS r(role_name)
  WHERE p.oid = to_regprocedure('public.admin_list_target_reports(text,uuid,integer)')), 'anon=false,authenticated=false,service_role=true');
PERFORM pg_temp.expect('PUBLIC holds nothing on it', (SELECT count(*)::text FROM pg_proc AS p, aclexplode(p.proacl) AS acl
  WHERE p.oid = to_regprocedure('public.admin_list_target_reports(text,uuid,integer)') AND acl.grantee = 0), '0');
PERFORM pg_temp.expect('it runs as its owner on a fixed search path and only reads', (SELECT pg_get_userbyid(p.proowner)::text || '|' || p.prosecdef
    || '|' || array_to_string(p.proconfig, ',') || '|' || p.provolatile::text
  FROM pg_proc AS p WHERE p.oid = to_regprocedure('public.admin_list_target_reports(text,uuid,integer)')), 'postgres|true|search_path=pg_catalog|s');
$case$);

-- Section 5: answering a meetup proposal whose time has passed. Member 52 asked member 51 about seven listings and
-- proposed a meetup in each conversation; the rows below are what those proposals look like some hours later.
INSERT INTO public.items(id,user_id,title,price,negotiable,status)
SELECT pg_temp.id(510 + n),pg_temp.id(51),'K5 bookshelf ' || n,30,true,'active' FROM generate_series(1, 7) AS n;
INSERT INTO public.conversations(id,item_id,buyer_id,seller_id)
SELECT pg_temp.id(520 + n),pg_temp.id(510 + n),pg_temp.id(52),pg_temp.id(51) FROM generate_series(1, 7) AS n;
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status,expires_at,created_at,updated_at) VALUES
 -- Proposed twelve hours ago for a time now three hours past; the reply window has twelve hours left.
 (pg_temp.id(551),pg_temp.id(521),pg_temp.id(511),pg_temp.id(52),pg_temp.id(51),'K5 Main Library',now()-interval '3 hours','pending',now()+interval '12 hours',now()-interval '12 hours',now()-interval '12 hours'),
 -- One hour past.
 (pg_temp.id(552),pg_temp.id(522),pg_temp.id(512),pg_temp.id(52),pg_temp.id(51),'K5 Illini Union',now()-interval '1 hour','pending',now()+interval '12 hours',now()-interval '12 hours',now()-interval '12 hours'),
 -- Still ahead.
 (pg_temp.id(553),pg_temp.id(523),pg_temp.id(513),pg_temp.id(52),pg_temp.id(51),'K5 Grainger',now()+interval '2 days','pending',now()+interval '1 day',now(),now()),
 -- Exactly two hours past, and one microsecond more than that.
 (pg_temp.id(554),pg_temp.id(524),pg_temp.id(514),pg_temp.id(52),pg_temp.id(51),'K5 Armory',now()-interval '2 hours','pending',now()+interval '12 hours',now()-interval '12 hours',now()-interval '12 hours'),
 (pg_temp.id(555),pg_temp.id(525),pg_temp.id(515),pg_temp.id(52),pg_temp.id(51),'K5 Altgeld Hall',now()-interval '2 hours'-interval '1 microsecond','pending',now()+interval '12 hours',now()-interval '12 hours',now()-interval '12 hours'),
 -- Three hours past and the reply window closed an hour ago.
 (pg_temp.id(556),pg_temp.id(526),pg_temp.id(516),pg_temp.id(52),pg_temp.id(51),'K5 Foellinger',now()-interval '3 hours','pending',now()-interval '1 hour',now()-interval '25 hours',now()-interval '25 hours'),
 -- Three hours past, in a conversation that also holds a confirmed meetup for the day after tomorrow.
 (pg_temp.id(557),pg_temp.id(527),pg_temp.id(517),pg_temp.id(52),pg_temp.id(51),'K5 Lincoln Hall',now()-interval '3 hours','pending',now()+interval '12 hours',now()-interval '12 hours',now()-interval '12 hours'),
 (pg_temp.id(558),pg_temp.id(527),pg_temp.id(517),pg_temp.id(52),pg_temp.id(51),'K5 Noyes Lab',now()+interval '2 days','accepted',now()+interval '1 day',now()-interval '13 hours',now()-interval '13 hours');

CREATE FUNCTION pg_temp.q_answer_meetup(meetup integer, action text) RETURNS text LANGUAGE sql AS
$$ SELECT CASE action WHEN 'reschedule'
     THEN format('SELECT r.status FROM public.respond_to_meetup(pg_temp.id(%s), %L, auth.uid(), %L, now() + interval ''3 days'', %L) AS r',
       meetup, action, 'K5 Illini Union', 'K5 a few days later')
     ELSE format('SELECT r.status FROM public.respond_to_meetup(pg_temp.id(%s), %L, auth.uid()) AS r', meetup, action) END $$;

INSERT INTO wrmf_cases VALUES
(501,'s5-accept-refused-once-the-time-is-long-past',$case$
was := ARRAY[pg_temp.kept('public.meetups', 551), pg_temp.kept('public.conversations', 521), (SELECT count(*)::text FROM public.notifications)];
PERFORM pg_temp.expect('the proposal can still be answered', (SELECT status || ':' || (expires_at > now()) || ':' || (meet_at = now() - interval '3 hours')
  FROM public.meetups WHERE id = pg_temp.id(551)), 'pending:true:true');
PERFORM pg_temp.expect('member 51 accepts', pg_temp.member(51, pg_temp.q_answer_meetup(551, 'accept')), '55000:meetup_time_passed');
PERFORM pg_temp.expect('proposal as it was', pg_temp.kept('public.meetups', 551), was[1]);
PERFORM pg_temp.expect('conversation as it was', pg_temp.kept('public.conversations', 521), was[2]);
PERFORM pg_temp.expect('nobody notified', (SELECT count(*)::text FROM public.notifications), was[3]);
-- Refused, not expired: the same proposal can still be turned down.
PERFORM pg_temp.expect('member 51 declines after all', pg_temp.member(51, pg_temp.q_answer_meetup(551, 'decline')), 'ok:declined');
$case$),
(502,'s5-decline-unchanged-after-the-time',$case$
was := ARRAY[(SELECT count(*)::text FROM public.notifications WHERE user_id = pg_temp.id(52))];
PERFORM pg_temp.expect('member 51 declines', pg_temp.member(51, pg_temp.q_answer_meetup(551, 'decline')), 'ok:declined');
PERFORM pg_temp.expect('proposal declined', (SELECT status FROM public.meetups WHERE id = pg_temp.id(551)), 'declined');
PERFORM pg_temp.expect('the proposer is told', (SELECT (count(*) - was[1]::integer)::text FROM public.notifications WHERE user_id = pg_temp.id(52)), '1');
$case$),
(503,'s5-reschedule-unchanged-after-the-time',$case$
PERFORM pg_temp.expect('member 51 proposes another time', pg_temp.member(51, pg_temp.q_answer_meetup(551, 'reschedule')), 'ok:pending');
PERFORM pg_temp.expect('the old proposal is closed', (SELECT status FROM public.meetups WHERE id = pg_temp.id(551)), 'rescheduled');
PERFORM pg_temp.expect('a new one goes back to member 52', (SELECT count(*)::text FROM public.meetups
  WHERE parent_meetup_id = pg_temp.id(551) AND from_user = pg_temp.id(51) AND to_user = pg_temp.id(52)
    AND status = 'pending' AND meet_at = now() + interval '3 days'), '1');
$case$),
(504,'s5-accept-within-two-hours-of-the-time',$case$
PERFORM pg_temp.expect('member 51 accepts an hour late', pg_temp.member(51, pg_temp.q_answer_meetup(552, 'accept')), 'ok:accepted');
PERFORM pg_temp.expect('meetup confirmed', (SELECT status FROM public.meetups WHERE id = pg_temp.id(552)), 'accepted');
$case$),
(505,'s5-accept-before-the-time',$case$
PERFORM pg_temp.expect('member 51 accepts', pg_temp.member(51, pg_temp.q_answer_meetup(553, 'accept')), 'ok:accepted');
PERFORM pg_temp.expect('meetup confirmed', (SELECT status FROM public.meetups WHERE id = pg_temp.id(553)), 'accepted');
$case$),
(506,'s5-two-hour-grace-is-exact',$case$
was := ARRAY[pg_temp.kept('public.meetups', 555)];
PERFORM pg_temp.expect('exactly two hours past', pg_temp.member(51, pg_temp.q_answer_meetup(554, 'accept')), 'ok:accepted');
PERFORM pg_temp.expect('a microsecond more', pg_temp.member(51, pg_temp.q_answer_meetup(555, 'accept')), '55000:meetup_time_passed');
PERFORM pg_temp.expect('the later one as it was', pg_temp.kept('public.meetups', 555), was[1]);
$case$),
(507,'s5-closed-reply-window-still-expires',$case$
PERFORM pg_temp.expect('member 51 accepts after the reply window', pg_temp.member(51, pg_temp.q_answer_meetup(556, 'accept')), 'ok:expired');
PERFORM pg_temp.expect('proposal expired', (SELECT status FROM public.meetups WHERE id = pg_temp.id(556)), 'expired');
$case$),
(508,'s5-time-is-checked-before-the-confirmed-meetup',$case$
was := ARRAY[pg_temp.kept('public.meetups', 557), pg_temp.kept('public.meetups', 558)];
PERFORM pg_temp.expect('member 51 accepts', pg_temp.member(51, pg_temp.q_answer_meetup(557, 'accept')), '55000:meetup_time_passed');
PERFORM pg_temp.expect('proposal as it was', pg_temp.kept('public.meetups', 557), was[1]);
PERFORM pg_temp.expect('confirmed meetup as it was', pg_temp.kept('public.meetups', 558), was[2]);
$case$);

-- Section 6: meetup reminders after a sale. Member 61 sells three listings. Members 62 and 63 each have a confirmed
-- meetup tomorrow for listing 611, and member 63 holds the accepted offer on it; member 64 has one for listing 612
-- and member 62 another for listing 613.
INSERT INTO public.items(id,user_id,title,price,negotiable,status) VALUES
 (pg_temp.id(611),pg_temp.id(61),'K6 standing desk',80,true,'active'),
 (pg_temp.id(612),pg_temp.id(61),'K6 monitor arm',25,true,'active'),
 (pg_temp.id(613),pg_temp.id(61),'K6 desk mat',10,false,'active');
INSERT INTO public.conversations(id,item_id,buyer_id,seller_id) VALUES
 (pg_temp.id(621),pg_temp.id(611),pg_temp.id(62),pg_temp.id(61)),
 (pg_temp.id(622),pg_temp.id(611),pg_temp.id(63),pg_temp.id(61)),
 (pg_temp.id(623),pg_temp.id(612),pg_temp.id(64),pg_temp.id(61)),
 (pg_temp.id(624),pg_temp.id(613),pg_temp.id(62),pg_temp.id(61));
INSERT INTO public.offers(id,conversation_id,item_id,from_user,to_user,price,status,expires_at,created_at,updated_at) VALUES
 (pg_temp.id(641),pg_temp.id(622),pg_temp.id(611),pg_temp.id(63),pg_temp.id(61),75,'accepted',now()+interval '20 hours',now()-interval '4 hours',now()-interval '1 hour');
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status,expires_at) VALUES
 (pg_temp.id(651),pg_temp.id(621),pg_temp.id(611),pg_temp.id(62),pg_temp.id(61),'K6 Main Library',now()+interval '20 hours','accepted',now()+interval '1 day'),
 (pg_temp.id(652),pg_temp.id(622),pg_temp.id(611),pg_temp.id(63),pg_temp.id(61),'K6 Illini Union',now()+interval '21 hours','accepted',now()+interval '1 day'),
 (pg_temp.id(653),pg_temp.id(623),pg_temp.id(612),pg_temp.id(64),pg_temp.id(61),'K6 Grainger',now()+interval '22 hours','accepted',now()+interval '1 day'),
 (pg_temp.id(654),pg_temp.id(624),pg_temp.id(613),pg_temp.id(62),pg_temp.id(61),'K6 Armory',now()+interval '23 hours','accepted',now()+interval '1 day');

-- Who was reminded of a meetup: the last two digits of each recipient.
CREATE FUNCTION pg_temp.reminded(meetup integer) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(right(n.user_id::text, 2), ',' ORDER BY n.user_id), 'nobody')
    FROM public.notifications AS n
   WHERE n.type = 'meetup' AND n.source_event_key LIKE 'meetup-reminder:' || pg_temp.id(meetup)::text || ':%'
$$;
-- The reminder job as the daily digest calls it; the answer is its report.
CREATE FUNCTION pg_temp.remind(meetup_limit integer DEFAULT 200) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  answer text;
BEGIN
  answer := pg_temp.service(format('SELECT public.seed_digest_reminders(%s, 500, 12)::text', meetup_limit));
  IF answer NOT LIKE 'ok:{%' THEN
    RAISE EXCEPTION 'K reminder job: %', answer;
  END IF;
  RETURN substr(answer, 4)::jsonb;
END
$$;
CREATE FUNCTION pg_temp.q_sold(item integer, offer integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT r.status::text FROM public.mark_item_sold(pg_temp.id(%s), pg_temp.id(%s), auth.uid()) AS r', item, offer) $$;
CREATE FUNCTION pg_temp.q_sold_without_buyer(item integer) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT r.status::text FROM public.mark_item_sold_without_buyer(pg_temp.id(%s), auth.uid()) AS r', item) $$;

INSERT INTO wrmf_cases VALUES
(601,'s6-buyer-who-did-not-get-the-listing-is-not-reminded',$case$
DECLARE
  report jsonb;
BEGIN
  PERFORM pg_temp.expect('member 61 records the sale to member 63', pg_temp.member(61, pg_temp.q_sold(611, 641)), 'ok:sold');
  PERFORM pg_temp.expect('the sale names the conversation with member 63', (SELECT count(*)::text FROM private.item_deals
    WHERE item_id = pg_temp.id(611) AND conversation_id = pg_temp.id(622) AND counterparty_id = pg_temp.id(63)), '1');
  was := ARRAY[pg_temp.kept('public.meetups', 651, ARRAY['reminded_at']), pg_temp.kept('public.conversations', 621),
    pg_temp.kept('public.meetups', 652, ARRAY['reminded_at'])];
  report := pg_temp.remind();
  PERFORM pg_temp.expect('reminded of the meetup with member 62', pg_temp.reminded(651), 'nobody');
  PERFORM pg_temp.expect('reminded of the meetup with member 63', pg_temp.reminded(652), '61,63');
  PERFORM pg_temp.expect('reminded of the meetup for another listing', pg_temp.reminded(653), '61,64');
  PERFORM pg_temp.expect('the meetup left out is stamped', (SELECT (reminded_at IS NOT NULL)::text FROM public.meetups WHERE id = pg_temp.id(651)), 'true');
  PERFORM pg_temp.expect('and still confirmed, nothing else changed', pg_temp.kept('public.meetups', 651, ARRAY['reminded_at']), was[1]);
  PERFORM pg_temp.expect('its conversation as it was', pg_temp.kept('public.conversations', 621), was[2]);
  PERFORM pg_temp.expect('the other meetup changed in nothing but its stamp', pg_temp.kept('public.meetups', 652, ARRAY['reminded_at']), was[3]);
  PERFORM pg_temp.expect('meetups looked at', report ->> 'meetup_sources_scanned', '4');
  PERFORM pg_temp.expect('reminders written', report ->> 'meetup_notifications', '6');
  -- A second run has nothing left to look at.
  report := pg_temp.remind();
  PERFORM pg_temp.expect('meetups looked at again', report ->> 'meetup_sources_scanned', '0');
  PERFORM pg_temp.expect('still nobody reminded of the meetup with member 62', pg_temp.reminded(651), 'nobody');
END;
$case$),
(602,'s6-buyer-of-record-and-other-listings-are-reminded',$case$
PERFORM pg_temp.expect('member 61 records the sale to member 63', pg_temp.member(61, pg_temp.q_sold(611, 641)), 'ok:sold');
PERFORM pg_temp.remind();
PERFORM pg_temp.expect('reminded of the meetup with member 63', pg_temp.reminded(652), '61,63');
PERFORM pg_temp.expect('reminded of the meetup for another listing', pg_temp.reminded(653), '61,64');
PERFORM pg_temp.expect('reminded of the meetup for a third listing', pg_temp.reminded(654), '61,62');
$case$),
(603,'s6-unsold-listing-reminds-every-buyer',$case$
PERFORM pg_temp.remind();
PERFORM pg_temp.expect('reminded of the meetup with member 62', pg_temp.reminded(651), '61,62');
PERFORM pg_temp.expect('reminded of the meetup with member 63', pg_temp.reminded(652), '61,63');
$case$),
(604,'s6-sale-without-a-recorded-buyer-still-reminds',$case$
PERFORM pg_temp.expect('member 61 marks the listing sold without a buyer', pg_temp.member(61, pg_temp.q_sold_without_buyer(613)), 'ok:sold');
PERFORM pg_temp.expect('no sale is attributed', (SELECT count(*)::text FROM private.item_deals WHERE item_id = pg_temp.id(613)), '0');
PERFORM pg_temp.remind();
PERFORM pg_temp.expect('reminded of the meetup with member 62', pg_temp.reminded(654), '61,62');
$case$),
(605,'s6-meetup-left-out-frees-its-place-in-the-scan',$case$
DECLARE
  report jsonb;
BEGIN
  PERFORM pg_temp.expect('member 61 records the sale to member 63', pg_temp.member(61, pg_temp.q_sold(611, 641)), 'ok:sold');
  -- One meetup per run, earliest first: the one left out comes first.
  report := pg_temp.remind(1);
  PERFORM pg_temp.expect('first run looks at one meetup', report ->> 'meetup_sources_scanned', '1');
  PERFORM pg_temp.expect('and writes no reminder', report ->> 'meetup_notifications', '0');
  PERFORM pg_temp.expect('it was the meetup with member 62', (SELECT (reminded_at IS NOT NULL)::text FROM public.meetups WHERE id = pg_temp.id(651)), 'true');
  report := pg_temp.remind(1);
  PERFORM pg_temp.expect('second run moves on', report ->> 'meetup_notifications', '2');
  PERFORM pg_temp.expect('to the meetup with member 63', pg_temp.reminded(652), '61,63');
END;
$case$),
(606,'s6-sale-recorded-in-a-conversation-since-deleted',$case$
PERFORM pg_temp.expect('member 61 records the sale to member 63', pg_temp.member(61, pg_temp.q_sold(611, 641)), 'ok:sold');
-- The conversation the sale was made in goes, and its meetup with it; the sale stays, naming no conversation.
DELETE FROM public.conversations WHERE id = pg_temp.id(622);
PERFORM pg_temp.expect('the sale names no conversation', (SELECT count(*) || ':' || count(conversation_id) FROM private.item_deals WHERE item_id = pg_temp.id(611)), '1:0');
PERFORM pg_temp.expect('the meetup of that conversation is gone', (SELECT count(*)::text FROM public.meetups WHERE id = pg_temp.id(652)), '0');
PERFORM pg_temp.remind();
PERFORM pg_temp.expect('reminded of the meetup with member 62', pg_temp.reminded(651), 'nobody');
PERFORM pg_temp.expect('reminded of the meetup for another listing', pg_temp.reminded(653), '61,64');
$case$);

CREATE TEMP TABLE wrmf_results(name text, passed boolean, detail text);
DO $run$
DECLARE
  c record;
  passed boolean;
  detail text;
BEGIN
  FOR c IN SELECT k.name, k.statement FROM wrmf_cases AS k ORDER BY k.ord LOOP
    passed := false;
    detail := '';
    BEGIN
      EXECUTE 'DO $one$ DECLARE got text; was text[]; BEGIN ' || c.statement || ' END $one$;';
      RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'wrmf_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE || ':' || SQLERRM;
    END;
    INSERT INTO wrmf_results VALUES (c.name, passed, detail);
    RAISE NOTICE 'WRMF_CASE|%|pass=%|%', c.name, CASE WHEN passed THEN 't' ELSE 'f' END, detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE
  passed integer;
  total integer;
BEGIN
  SELECT count(*) FILTER (WHERE r.passed), count(*) INTO passed, total FROM wrmf_results AS r;
  RAISE NOTICE 'WRMF_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF total <> 52 OR passed <> total THEN
    RAISE EXCEPTION 'WRMF regression failed';
  END IF;
END
$summary$;
ROLLBACK;
