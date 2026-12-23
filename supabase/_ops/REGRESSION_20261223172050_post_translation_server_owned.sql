-- Disposable L-SQL only: never run this write regression on a hosted database.
-- Every case, including a success, rolls back its own subtransaction.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '900s';
SET LOCAL search_path = pg_catalog, public;

-- Migration L (20261223172050): the translations of a post are written by the server. Members and visitors act
-- through the API roles and their row policies. The translation job and the administrator channel are called as
-- service_role, the role the API calls them with. What only time, an administrator or another service would
-- produce (an uploaded photo, a restriction, an organization's event, the member event switch, the hour a job
-- becomes due) is written by the session that owns this transaction.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1223-2026-4000-8071-' || lpad(n::text,12,'0'))::uuid $$;

CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'PTSO scenario %: got %, wanted %', label, coalesce(actual, 'NULL'), wanted;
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
-- A visitor who is not signed in.
CREATE FUNCTION pg_temp.visitor(statement text) RETURNS text LANGUAGE sql AS
$$ SELECT pg_temp.run_as('anon', NULL, statement) $$;
-- The API's own calls.
CREATE FUNCTION pg_temp.service(statement text) RETURNS text LANGUAGE sql AS
$$ SELECT pg_temp.run_as('service_role', NULL, statement) $$;
-- A row as stored: what must read the same before and after.
CREATE FUNCTION pg_temp.kept(row_id integer) RETURNS text LANGUAGE sql AS
$$ SELECT coalesce((SELECT to_jsonb(p)::text FROM public.posts AS p WHERE p.id = pg_temp.id(row_id)), 'no row') $$;
-- The translation map of a post as stored.
CREATE FUNCTION pg_temp.map_of(row_id integer) RETURNS text LANGUAGE sql AS
$$ SELECT coalesce((SELECT coalesce(p.content_i18n::text, '<null>') FROM public.posts AS p WHERE p.id = pg_temp.id(row_id)), 'no row') $$;
-- Four texts written in Chinese: a used bicycle for sale, a desk lamp for sale, a second-hand monitor wanted, and
-- pickup on Friday afternoon.
CREATE FUNCTION pg_temp.zh(n integer) RETURNS text LANGUAGE sql IMMUTABLE AS
$$ SELECT 'PTSO ' || (ARRAY[E'\u51FA\u4E00\u8F86\u4E8C\u624B\u81EA\u884C\u8F66', E'\u51FA\u4E00\u76CF\u53F0\u706F',
     E'\u6C42\u8D2D\u4E8C\u624B\u663E\u793A\u5668', E'\u5468\u4E94\u4E0B\u5348\u53EF\u4EE5\u6765\u53D6'])[n] $$;
-- A post as the app writes it: its text, the language it is written in and, when the app sends one, the map.
CREATE FUNCTION pg_temp.q_post(row_id integer, body text, map jsonb DEFAULT NULL, written_in text DEFAULT 'zh') RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH p AS (INSERT INTO public.posts(id,user_id,content,source_lang%s) VALUES (%L,auth.uid(),%L,%L%s) RETURNING 1) SELECT count(*) FROM p',
     CASE WHEN map IS NULL THEN '' ELSE ',content_i18n' END, pg_temp.id(row_id), body, written_in,
     CASE WHEN map IS NULL THEN '' ELSE format(',%L', map) END) $$;
-- The map of a post written again.
CREATE FUNCTION pg_temp.q_rewrite(row_id integer, map jsonb) RETURNS text LANGUAGE sql AS
$$ SELECT format('WITH u AS (UPDATE public.posts SET content_i18n = %L WHERE id = %L RETURNING 1) SELECT count(*) FROM u', map, pg_temp.id(row_id)) $$;
-- One administrator action as the API sends it.
CREATE FUNCTION pg_temp.q_admin(request integer, action text, payload jsonb) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT public.admin_execute_mutation(%L, %L, %L, %L, %L::jsonb)::text', repeat('a', 64), pg_temp.id(request), repeat('f', 64), action, payload) $$;

-- Member 11 writes posts and 12 is another member; 13 is under a posting restriction and owns a post from before
-- it; 14 administers; 15 is the official account.
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'ptso-'||n||'@example.invalid','authenticated','authenticated',
 jsonb_build_object('nickname','PTSO member '||n) FROM unnest(ARRAY[11,12,13,14,15]) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'PTSO member '||n,'ptso-'||n||'@example.invalid' FROM unnest(ARRAY[11,12,13,14,15]) n
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;
UPDATE public.profiles SET is_illini_verified=true WHERE id IN (SELECT pg_temp.id(n) FROM unnest(ARRAY[11,12,13,14,15]) n);
INSERT INTO public.admin_tokens(id,token_hash,admin_id,admin_name,admin_email,role,expires_at,revoked_at,created_by) VALUES
 (pg_temp.id(91),repeat('a',64),pg_temp.id(14),'PTSO Owner','ptso-14@example.invalid','owner',now()+interval '30 days',NULL,pg_temp.id(14));

DO $callable$
DECLARE
  missing text;
BEGIN
  -- The replay image ends the server process on a refused EXECUTE instead of answering 42501, so every function a
  -- case calls is read from the catalog first.
  SELECT string_agg(f.role_name || ' ' || f.signature, ', ') INTO missing
    FROM (VALUES
      ('authenticated', 'auth.uid()'),
      ('authenticated', 'public.create_member_event(uuid,text,text,jsonb)'),
      ('service_role', 'public.claim_public_content_translation()'),
      ('service_role', 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)'),
      ('service_role', 'public.admin_execute_mutation(text,uuid,text,text,jsonb)')
    ) AS f(role_name, signature)
   WHERE to_regprocedure(f.signature) IS NULL
      OR NOT has_function_privilege(f.role_name, to_regprocedure(f.signature), 'EXECUTE');
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'PTSO fixture: not executable: %', missing;
  END IF;
  IF (SELECT count(*) FROM public.profiles WHERE id IN (SELECT pg_temp.id(n) FROM unnest(ARRAY[11,12,13,14,15]) n)) <> 5 THEN
    RAISE EXCEPTION 'PTSO fixture: members are incomplete';
  END IF;
END
$callable$;

-- Posts that exist before the cases: 1201 by member 11 and 1203 by member 13, each with its own text under its
-- language. Member 11 has uploaded one photo. Member 13's restriction starts after the post was written.
INSERT INTO public.posts(id,user_id,content,content_i18n,source_lang) VALUES
 (pg_temp.id(1201),pg_temp.id(11),pg_temp.zh(1),jsonb_build_object('zh',pg_temp.zh(1)),'zh'),
 (pg_temp.id(1203),pg_temp.id(13),pg_temp.zh(2),jsonb_build_object('zh',pg_temp.zh(2)),'zh');
INSERT INTO storage.objects(bucket_id,name,metadata) VALUES
 ('item-images','items/'||pg_temp.id(11)::text||'/ptso-photo-a.jpg','{"mimetype":"image/jpeg","size":100}');
INSERT INTO public.suspensions(profile_id,level,reason,started_at,ends_at,lifted_at) VALUES
 (pg_temp.id(13),2,'PTSO restriction',now()-interval '1 hour',NULL,NULL);
-- Two events of organizations, as their writers produce them: 51 is an official event, 52 a partner's.
INSERT INTO public.community_event_partners(id,slug,name_zh,name_en,consent_ref,consent_recorded_on,contact_role,allowed_link_hosts) VALUES
 (pg_temp.id(41),'ptso-chess-club','PTSO chess club','PTSO Chess Club','PTSO-CONSENT-001','2026-12-01','President',ARRAY['chess.example.test']);
INSERT INTO public.community_events(id,source_type,source_key,title,title_en,starts_at,ends_at,page_url,register_url,registration_mode,location) VALUES
 (pg_temp.id(51),'caaci',pg_temp.id(9001)::text,'PTSO welcome night','PTSO welcome night',now()+interval '3 days',now()+interval '3 days 2 hours',
  'https://caaciorg.com/events/#ptso-welcome-night','https://caaciorg.com/events/ptso-welcome-night/register/','caaci_site','Illini Union');
INSERT INTO public.community_events(id,source_type,source_key,partner_id,consent_ref,title,summary,starts_at,page_url,registration_mode,location) VALUES
 (pg_temp.id(52),'partner','ptso-chess-club|https://chess.example.test/open',pg_temp.id(41),'PTSO-CONSENT-001','PTSO open tournament','PTSO open tournament.',
  now()+interval '3 days','https://chess.example.test/open','info_only','ARC');

-- The one job that is due is the one of this post.
CREATE FUNCTION pg_temp.due(row_id integer) RETURNS void LANGUAGE sql AS $$
  UPDATE translation_private.public_content_jobs SET available_at = now() + interval '1 day';
  UPDATE translation_private.public_content_jobs SET available_at = now() - interval '1 minute'
   WHERE kind = 'post' AND content_id = pg_temp.id(row_id);
$$;
-- The translation job as the API runs it: it claims the job that is due and hands in the English text. The answer
-- is the post the claim named and what the finish returned.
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
  RETURN (job ->> 'kind') || ' ' || right(job ->> 'id', 4) || ' ' || pg_temp.service(format(
    'SELECT public.finish_public_content_translation(%L, %L, %s, %L, %L, %L)::text',
    job ->> 'kind', job ->> 'id', job ->> 'revision', job ->> 'lease', job ->> 'content', english));
END
$$;
-- The jobs waiting for a post.
CREATE FUNCTION pg_temp.jobs(row_id integer) RETURNS text LANGUAGE sql AS
$$ SELECT count(*)::text FROM translation_private.public_content_jobs AS j WHERE j.kind = 'post' AND j.content_id = pg_temp.id(row_id) $$;
-- The public address of a photo the member uploaded.
CREATE FUNCTION pg_temp.photo(member integer, name text) RETURNS text LANGUAGE sql AS
$$ SELECT 'https://example12.supabase.co/storage/v1/object/public/item-images/items/' || pg_temp.id(member)::text || '/' || name $$;

CREATE TEMP TABLE ptso_cases(ord integer, name text, statement text);
INSERT INTO ptso_cases VALUES
-- A new post.
(101,'a-post-with-its-own-text-under-its-language',$case$
PERFORM pg_temp.expect('a Chinese post', pg_temp.member(11, pg_temp.q_post(1101, pg_temp.zh(3), jsonb_build_object('zh', pg_temp.zh(3)))), 'ok:1');
PERFORM pg_temp.expect('stored with its text under zh', pg_temp.map_of(1101), jsonb_build_object('zh', pg_temp.zh(3))::text);
PERFORM pg_temp.expect('an English post', pg_temp.member(11, pg_temp.q_post(1102, 'PTSO desk lamp for sale', jsonb_build_object('en', 'PTSO desk lamp for sale'), 'en')), 'ok:1');
PERFORM pg_temp.expect('stored with its text under en', pg_temp.map_of(1102), '{"en": "PTSO desk lamp for sale"}');
PERFORM pg_temp.expect('the same text under two languages', pg_temp.member(12, pg_temp.q_post(1103, pg_temp.zh(4),
  jsonb_build_object('zh', pg_temp.zh(4), 'zh-Hant', pg_temp.zh(4)))), 'ok:1');
PERFORM pg_temp.expect('three posts stored', (SELECT count(*)::text FROM public.posts WHERE id IN (pg_temp.id(1101), pg_temp.id(1102), pg_temp.id(1103))), '3');
$case$),
(102,'a-post-without-a-map',$case$
PERFORM pg_temp.expect('a post that sends no map', pg_temp.member(11, pg_temp.q_post(1104, pg_temp.zh(3))), 'ok:1');
PERFORM pg_temp.expect('stored without one', pg_temp.map_of(1104), '<null>');
$case$),
(103,'a-malformed-map-is-refused-as-before',$case$
PERFORM pg_temp.expect('an empty map', pg_temp.member(11, pg_temp.q_post(1105, pg_temp.zh(3), '{}'::jsonb)),
  '22023:public_write_boundary:post_content_i18n_language_count');
PERFORM pg_temp.expect('a map that is not an object', pg_temp.member(11, pg_temp.q_post(1106, pg_temp.zh(3), to_jsonb(pg_temp.zh(3)))),
  '22023:public_write_boundary:post_content_i18n_shape');
PERFORM pg_temp.expect('a language the app does not have', pg_temp.member(11, pg_temp.q_post(1107, pg_temp.zh(3), jsonb_build_object('fr', pg_temp.zh(3)))),
  '22023:public_write_boundary:post_content_i18n_language_shape');
PERFORM pg_temp.expect('nothing stored', (SELECT count(*)::text FROM public.posts WHERE id IN (pg_temp.id(1105), pg_temp.id(1106), pg_temp.id(1107))), '0');
$case$),
(104,'a-map-with-another-text-is-refused',$case$
PERFORM pg_temp.expect('the text and another text', pg_temp.member(11, pg_temp.q_post(1108, pg_temp.zh(3),
  jsonb_build_object('zh', pg_temp.zh(3), 'en', 'PTSO second-hand monitor wanted'))), '22023:public_write_boundary:post_content_i18n_original_only');
PERFORM pg_temp.expect('another text alone', pg_temp.member(11, pg_temp.q_post(1109, pg_temp.zh(3),
  jsonb_build_object('en', 'PTSO second-hand monitor wanted'))), '22023:public_write_boundary:post_content_i18n_original_only');
PERFORM pg_temp.expect('the text with one more space', pg_temp.member(11, pg_temp.q_post(1110, pg_temp.zh(3),
  jsonb_build_object('zh', pg_temp.zh(3) || ' '))), '22023:public_write_boundary:post_content_i18n_original_only');
PERFORM pg_temp.expect('the text in another letter case', pg_temp.member(11, pg_temp.q_post(1111, 'PTSO Desk Lamp',
  jsonb_build_object('en', 'PTSO desk lamp'), 'en')), '22023:public_write_boundary:post_content_i18n_original_only');
PERFORM pg_temp.expect('nothing stored', (SELECT count(*)::text FROM public.posts
  WHERE id IN (pg_temp.id(1108), pg_temp.id(1109), pg_temp.id(1110), pg_temp.id(1111))), '0');
$case$),
(105,'a-photo-only-post',$case$
PERFORM pg_temp.expect('one photo and no text', pg_temp.member(11, format(
  'WITH p AS (INSERT INTO public.posts(id,user_id,content,images) VALUES (%L,auth.uid(),%L,%L) RETURNING 1) SELECT count(*) FROM p',
  pg_temp.id(1112), ' ', ARRAY[pg_temp.photo(11, 'ptso-photo-a.jpg')])), 'ok:1');
PERFORM pg_temp.expect('stored with one space as text, its photo and no map', (SELECT (content = ' ')::text || '|' || cardinality(images)::text || '|' || coalesce(content_i18n::text, '<null>')
  FROM public.posts WHERE id = pg_temp.id(1112)), 'true|1|<null>');
$case$),
(106,'a-restricted-account-is-told-about-the-restriction-first',$case$
PERFORM pg_temp.expect('a post with its own text', pg_temp.member(13, pg_temp.q_post(1113, pg_temp.zh(3), jsonb_build_object('zh', pg_temp.zh(3)))),
  'P0001:suspension_active:2:permanent');
PERFORM pg_temp.expect('a post with another text in its map', pg_temp.member(13, pg_temp.q_post(1114, pg_temp.zh(3),
  jsonb_build_object('zh', pg_temp.zh(3), 'en', 'PTSO second-hand monitor wanted'))), 'P0001:suspension_active:2:permanent');
PERFORM pg_temp.expect('nothing stored', (SELECT count(*)::text FROM public.posts WHERE id IN (pg_temp.id(1113), pg_temp.id(1114))), '0');
$case$),
(107,'the-server-may-write-a-post-with-its-translation',$case$
INSERT INTO public.posts(id,user_id,content,content_i18n,source_lang) VALUES
 (pg_temp.id(1115),pg_temp.id(11),pg_temp.zh(3),jsonb_build_object('zh',pg_temp.zh(3),'en','PTSO second-hand monitor wanted'),'zh');
PERFORM pg_temp.expect('stored with both texts', pg_temp.map_of(1115), jsonb_build_object('zh', pg_temp.zh(3), 'en', 'PTSO second-hand monitor wanted')::text);
PERFORM pg_temp.expect('no English is missing, so no job waits', pg_temp.jobs(1115), '0');
$case$),
-- The map of a post that exists.
(201,'the-author-cannot-rewrite-the-map',$case$
was := pg_temp.kept(1201);
PERFORM pg_temp.expect('the author writes the map again', pg_temp.member(11, pg_temp.q_rewrite(1201,
  jsonb_build_object('zh', pg_temp.zh(1), 'en', 'PTSO used bicycle for sale'))), '42501:permission denied for table posts');
PERFORM pg_temp.expect('the author clears the map', pg_temp.member(11, pg_temp.q_rewrite(1201, NULL)), '42501:permission denied for table posts');
PERFORM pg_temp.expect('the post is as it was', pg_temp.kept(1201), was);
$case$),
(202,'another-member-cannot-rewrite-the-map',$case$
was := pg_temp.kept(1201);
PERFORM pg_temp.expect('another member writes the map', pg_temp.member(12, pg_temp.q_rewrite(1201,
  jsonb_build_object('zh', pg_temp.zh(1), 'en', 'PTSO used bicycle for sale'))), '42501:permission denied for table posts');
PERFORM pg_temp.expect('the post is as it was', pg_temp.kept(1201), was);
$case$),
(203,'a-visitor-cannot-rewrite-the-map',$case$
was := pg_temp.kept(1201);
PERFORM pg_temp.expect('a visitor writes the map', pg_temp.visitor(pg_temp.q_rewrite(1201,
  jsonb_build_object('zh', pg_temp.zh(1), 'en', 'PTSO used bicycle for sale'))), '42501:permission denied for table posts');
PERFORM pg_temp.expect('the post is as it was', pg_temp.kept(1201), was);
$case$),
(204,'a-restricted-account-cannot-rewrite-the-map',$case$
was := pg_temp.kept(1203);
PERFORM pg_temp.expect('the restricted author writes the map again', pg_temp.member(13, pg_temp.q_rewrite(1203,
  jsonb_build_object('zh', pg_temp.zh(2), 'en', 'PTSO desk lamp for sale'))), '42501:permission denied for table posts');
PERFORM pg_temp.expect('the post is as it was', pg_temp.kept(1203), was);
$case$),
-- The translation job.
(301,'the-translation-job-writes-english-and-keeps-the-original',$case$
PERFORM pg_temp.expect('a Chinese post', pg_temp.member(11, pg_temp.q_post(1116, pg_temp.zh(3), jsonb_build_object('zh', pg_temp.zh(3)))), 'ok:1');
PERFORM pg_temp.expect('its job waits', pg_temp.jobs(1116), '1');
PERFORM pg_temp.due(1116);
PERFORM pg_temp.expect('the job hands in the English', pg_temp.translate('PTSO second-hand monitor wanted'), 'post 1116 ok:true');
PERFORM pg_temp.expect('the English is stored and the Chinese is as it was', pg_temp.map_of(1116),
  jsonb_build_object('zh', pg_temp.zh(3), 'en', 'PTSO second-hand monitor wanted')::text);
PERFORM pg_temp.expect('the text is as it was', (SELECT content FROM public.posts WHERE id = pg_temp.id(1116)), pg_temp.zh(3));
PERFORM pg_temp.expect('the job is done', pg_temp.jobs(1116), '0');
$case$),
(302,'the-translation-job-fills-a-post-without-a-map',$case$
PERFORM pg_temp.expect('a Chinese post that sends no map', pg_temp.member(11, pg_temp.q_post(1117, pg_temp.zh(3))), 'ok:1');
PERFORM pg_temp.expect('its job waits', pg_temp.jobs(1117), '1');
PERFORM pg_temp.due(1117);
PERFORM pg_temp.expect('the job hands in the English', pg_temp.translate('PTSO second-hand monitor wanted'), 'post 1117 ok:true');
PERFORM pg_temp.expect('the English is stored', pg_temp.map_of(1117), '{"en": "PTSO second-hand monitor wanted"}');
PERFORM pg_temp.expect('the job is done', pg_temp.jobs(1117), '0');
$case$),
-- The three ways a topic is written for an event.
(401,'a-member-event-and-its-topic',$case$
UPDATE private.community_member_event_config SET enabled = true WHERE singleton;
got := pg_temp.member(11, format('SELECT public.create_member_event(%L, %L, %L, jsonb_build_object(%L, now() + interval %L, %L, %L))::text',
  pg_temp.id(1118), 'PTSO badminton', 'PTSO event body: three of us, three more welcome.', 'starts_at', '2 days', 'location', 'ARC'));
PERFORM pg_temp.expect('the member creates an event', left(got, 4), 'ok:{');
PERFORM pg_temp.expect('the event comes with its topic', substr(got, 4)::jsonb ->> 'post_id', pg_temp.id(1118)::text);
PERFORM pg_temp.expect('the topic', (SELECT user_id::text || '|' || category || '|' || title || '|' || content || '|' || coalesce(content_i18n::text, '<null>')
  FROM public.posts WHERE id = pg_temp.id(1118)), pg_temp.id(11)::text || '|events-social|PTSO badminton|PTSO event body: three of us, three more welcome.|<null>');
PERFORM pg_temp.expect('the event points at it', (SELECT source_type || '|' || organizer_user_id::text FROM public.community_events
  WHERE discussion_post_id = pg_temp.id(1118)), 'member|' || pg_temp.id(11)::text);
$case$),
(402,'the-discussion-topic-of-an-official-event',$case$
got := pg_temp.service(pg_temp.q_admin(9101, 'create_event_discussion', jsonb_build_object('event_id', pg_temp.id(51),
  'reason', 'PTSO discussion', 'official_profile_id', pg_temp.id(15))));
PERFORM pg_temp.expect('the administrator action is answered', left(got, 4), 'ok:{');
PERFORM pg_temp.expect('the discussion is opened', substr(got, 4)::jsonb #>> '{data,created}', 'true');
PERFORM pg_temp.expect('the topic', (SELECT p.user_id::text || '|' || p.is_official::text || '|' || p.category || '|' || p.title || '|' || p.status || '|' || coalesce(p.content_i18n::text, '<null>')
  FROM public.posts AS p JOIN public.community_events AS e ON e.discussion_post_id = p.id WHERE e.id = pg_temp.id(51)),
  pg_temp.id(15)::text || '|true|events-social|PTSO welcome night|active|<null>');
$case$),
(403,'the-discussion-topic-of-a-partner-event',$case$
got := pg_temp.service(pg_temp.q_admin(9102, 'create_event_discussion', jsonb_build_object('event_id', pg_temp.id(52),
  'reason', 'PTSO discussion', 'official_profile_id', pg_temp.id(15))));
PERFORM pg_temp.expect('the administrator action is answered', left(got, 4), 'ok:{');
PERFORM pg_temp.expect('the discussion is opened', substr(got, 4)::jsonb #>> '{data,created}', 'true');
PERFORM pg_temp.expect('the topic', (SELECT p.user_id::text || '|' || p.is_official::text || '|' || p.category || '|' || p.title || '|' || p.status || '|' || coalesce(p.content_i18n::text, '<null>')
  FROM public.posts AS p JOIN public.community_events AS e ON e.discussion_post_id = p.id WHERE e.id = pg_temp.id(52)),
  pg_temp.id(15)::text || '|true|events-social|PTSO open tournament|active|<null>');
$case$);

CREATE TEMP TABLE ptso_results(name text, passed boolean, detail text);
DO $run$
DECLARE
  c record;
  passed boolean;
  detail text;
BEGIN
  FOR c IN SELECT k.name, k.statement FROM ptso_cases AS k ORDER BY k.ord LOOP
    passed := false;
    detail := '';
    BEGIN
      EXECUTE 'DO $one$ DECLARE got text; was text; BEGIN ' || c.statement || ' END $one$;';
      RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'ptso_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE || ':' || SQLERRM;
    END;
    INSERT INTO ptso_results VALUES (c.name, passed, detail);
    RAISE NOTICE 'PTSO_CASE|%|pass=%|%', c.name, CASE WHEN passed THEN 't' ELSE 'f' END, detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE
  passed integer;
  total integer;
BEGIN
  SELECT count(*) FILTER (WHERE r.passed), count(*) INTO passed, total FROM ptso_results AS r;
  RAISE NOTICE 'PTSO_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF (SELECT enabled FROM private.community_member_event_config WHERE singleton) THEN
    RAISE EXCEPTION 'PTSO regression leaked switch state';
  END IF;
  IF total <> 16 OR passed <> total THEN
    RAISE EXCEPTION 'PTSO regression failed';
  END IF;
END
$summary$;
ROLLBACK;
