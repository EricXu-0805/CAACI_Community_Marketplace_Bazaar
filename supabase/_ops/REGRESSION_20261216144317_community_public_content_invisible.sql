-- Disposable L-SQL only: never run this write regression on a hosted database.
-- Every case, including a success, rolls back its own subtransaction.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '900s';
SET LOCAL search_path = pg_catalog, public;

-- Migration F (20261216144317): topics, comments and listings judge a copy of the text with every
-- Default_Ignorable code point but U+FEFF removed; what is stored stays as it was written.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1216-2026-4000-8064-' || lpad(n::text,12,'0'))::uuid $$;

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
    RAISE EXCEPTION 'PCINV scenario %: got %, wanted %', label, coalesce(actual, 'NULL'), wanted;
  END IF;
END
$$;
-- One statement as a signed-in member: 'ok:' and its single value, or SQLSTATE:message.
CREATE FUNCTION pg_temp.member_try(member integer, statement text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', pg_temp.id(member)::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.id(member), 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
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
-- One administrator action as the Edge API sends it; the JSON answer, or
-- 'refused:<message>' with nothing written.
CREATE FUNCTION pg_temp.mutate(token text, request integer, action text, payload jsonb) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer jsonb;
BEGIN
  BEGIN
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
    SET LOCAL ROLE service_role;
    answer := public.admin_execute_mutation(token, pg_temp.id(request), repeat('f', 64), action, payload);
    RESET ROLE;
    RETURN answer::text;
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    RETURN 'refused:' || SQLERRM;
  END;
END
$$;
-- The writes the cases make, as statements. Each member posts at most ten times an hour and never the
-- same text twice in a minute, so the cases spread their writes over members 1-3 and vary the text.
CREATE FUNCTION pg_temp.topic(member integer, title text, body text) RETURNS text LANGUAGE sql AS $$
  SELECT format('INSERT INTO public.posts(user_id,content,title,category) VALUES (%L,%L,%L,%L)',
    pg_temp.id(member), body, title, 'campus-life')
$$;
CREATE FUNCTION pg_temp.legacy(member integer, body text, images text[] DEFAULT '{}') RETURNS text LANGUAGE sql AS $$
  SELECT format('INSERT INTO public.posts(user_id,content,images) VALUES (%L,%L,%L)', pg_temp.id(member), body, images)
$$;
CREATE FUNCTION pg_temp.reply(member integer, body text) RETURNS text LANGUAGE sql AS $$
  SELECT format('INSERT INTO public.post_comments(post_id,user_id,content) VALUES (%L,%L,%L)',
    pg_temp.id(101), pg_temp.id(member), body)
$$;
CREATE FUNCTION pg_temp.listing(member integer, title text, description text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT format('INSERT INTO public.items(user_id,title,description) VALUES (%L,%L,%L)', pg_temp.id(member), title, description)
$$;
CREATE FUNCTION pg_temp.member_event(post integer, title text, details text, place text) RETURNS text LANGUAGE sql AS $$
  SELECT format($q$SELECT public.create_member_event(%L,%L,%L,
    jsonb_build_object('starts_at',now()+interval '2 days','location',%L))$q$,
    pg_temp.id(post), title, details, place)
$$;

-- Members 1-3 write; 4 administers; 5 is the official account.
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'pcinv-'||n||'@example.invalid','authenticated','authenticated',
 jsonb_build_object('nickname','PCINV member '||n) FROM generate_series(1,5) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'PCINV member '||n,'pcinv-'||n||'@example.invalid' FROM generate_series(1,5) n
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;
UPDATE public.profiles SET is_illini_verified=true WHERE id IN (SELECT pg_temp.id(n) FROM generate_series(1,5) n);
INSERT INTO public.admin_tokens(id,token_hash,admin_id,admin_name,admin_email,role,expires_at,revoked_at,created_by) VALUES
 (pg_temp.id(91),repeat('a',64),pg_temp.id(4),'EV Owner','ev-4@example.invalid','owner',now()+interval '30 days',NULL,pg_temp.id(4)),
 (pg_temp.id(92),repeat('b',64),pg_temp.id(4),'EV Operator','ev-4@example.invalid','operator',now()+interval '30 days',NULL,pg_temp.id(4));
-- Two words the keyword filter refuses, so the cases do not depend on the seeded list: a short one,
-- matched on word boundaries, and a long one, matched as a substring.
INSERT INTO public.moderation_keywords(keyword) VALUES ('pcvx'),('pcinvmarker');
INSERT INTO public.posts(id,user_id,content,title,category) VALUES
 (pg_temp.id(101),pg_temp.id(1),'PCINV parent topic body','PCINV parent topic','campus-life');
INSERT INTO public.items(id,user_id,title,status) VALUES
 (pg_temp.id(201),pg_temp.id(1),'PCINV desk lamp','active'),
 (pg_temp.id(202),pg_temp.id(1),'PCINV ride to Chicago','active');
INSERT INTO public.conversations(id,item_id,buyer_id,seller_id) VALUES (pg_temp.id(301),pg_temp.id(201),pg_temp.id(2),pg_temp.id(1));
-- Fields F leaves alone, written with the long word split by U+E0041; wanted is what the E tree answers.
CREATE TEMP TABLE pcinv_nontarget(ord integer, label text, statement text, wanted text);
INSERT INTO pcinv_nontarget VALUES
 (1,'profile nickname',$s$UPDATE public.profiles SET nickname = 'pcinv'||chr(917569)||'marker' WHERE id = 'caac1216-2026-4000-8064-000000000003'$s$,'ok'),
 (2,'chat message',$s$INSERT INTO public.messages(conversation_id,sender_id,content) VALUES ('caac1216-2026-4000-8064-000000000301','caac1216-2026-4000-8064-000000000002','pcinv'||chr(917569)||'marker')$s$,'ok'),
 (3,'report note',$s$INSERT INTO public.reports(reporter_id,target_type,target_id,reason,note) VALUES ('caac1216-2026-4000-8064-000000000002','post','caac1216-2026-4000-8064-000000000101','spam','pcinv'||chr(917569)||'marker')$s$,'ok'),
 (4,'rating comment',$s$INSERT INTO public.ratings(rater_id,ratee_id,item_id,stars,comment) VALUES ('caac1216-2026-4000-8064-000000000002','caac1216-2026-4000-8064-000000000001','caac1216-2026-4000-8064-000000000201',5,'pcinv'||chr(917569)||'marker')$s$,'ok'),
 (5,'listing place',$s$UPDATE public.items SET location = 'pcinv'||chr(917569)||'marker' WHERE id = 'caac1216-2026-4000-8064-000000000201'$s$,'ok'),
 (6,'route origin',$s$UPDATE public.items SET category = 'rideshare', listing_details = jsonb_build_object('kind','rideshare','origin','pcinv'||chr(917569)||'marker','destination','Chicago','departure_date','2027-01-15','departure_time','09:30','seats',2,'price_unit','person','time_zone','America/Chicago') WHERE id = 'caac1216-2026-4000-8064-000000000202'$s$,'ok'),
 (7,'route destination',$s$UPDATE public.items SET category = 'rideshare', listing_details = jsonb_build_object('kind','rideshare','origin','Champaign','destination','pcinv'||chr(917569)||'marker','departure_date','2027-01-15','departure_time','09:30','seats',2,'price_unit','person','time_zone','America/Chicago') WHERE id = 'caac1216-2026-4000-8064-000000000202'$s$,'ok');

CREATE TEMP TABLE pcinv_cases(ord integer, name text, statement text);
INSERT INTO pcinv_cases VALUES
(1,'topic-title-invisible',$case$
PERFORM pg_temp.expect('title U+200B', pg_temp.try(pg_temp.topic(1, chr(8203), 'PCINV body 1a')), '22023:public_write_boundary:post_title_invisible');
PERFORM pg_temp.expect('title U+E0041', pg_temp.try(pg_temp.topic(1, chr(917569), 'PCINV body 1b')), '22023:public_write_boundary:post_title_invisible');
$case$),
(2,'topic-body-invisible',$case$
PERFORM pg_temp.expect('body U+200B', pg_temp.try(pg_temp.topic(1, 'PCINV title 2a', chr(8203))), '22023:public_write_boundary:post_content_invisible');
PERFORM pg_temp.expect('body U+E0041', pg_temp.try(pg_temp.topic(1, 'PCINV title 2b', chr(917569))), '22023:public_write_boundary:post_content_invisible');
$case$),
(3,'legacy-body-invisible',$case$
PERFORM pg_temp.expect('without an image', pg_temp.try(pg_temp.legacy(3, chr(8203))), '22023:public_write_boundary:post_content_invisible');
PERFORM pg_temp.expect('with an image', pg_temp.try(pg_temp.legacy(3, chr(8203),
  ARRAY['https://example.invalid/storage/v1/object/public/item-images/items/'||pg_temp.id(3)::text||'/pcinv.webp'])),
  '22023:public_write_boundary:post_content_invisible');
$case$),
(4,'legacy-space-placeholder',$case$
PERFORM pg_temp.expect('one space', pg_temp.try(format('INSERT INTO public.posts(id,user_id,content) VALUES (%L,%L,%L)', pg_temp.id(141), pg_temp.id(3), ' ')), 'ok');
PERFORM pg_temp.expect('stored as written', (SELECT content FROM public.posts WHERE id = pg_temp.id(141)), ' ');
$case$),
(5,'comment-invisible',$case$
PERFORM pg_temp.expect('reply U+200B', pg_temp.try(pg_temp.reply(2, chr(8203))), '22023:public_write_boundary:comment_content_invisible');
PERFORM pg_temp.expect('reply U+E0041', pg_temp.try(pg_temp.reply(2, chr(917569))), '22023:public_write_boundary:comment_content_invisible');
$case$),
(6,'item-title-invisible',$case$
PERFORM pg_temp.expect('listing U+200B', pg_temp.try(pg_temp.listing(1, chr(8203))), '22023:public_write_boundary:item_title_invisible');
PERFORM pg_temp.expect('listing U+E0041', pg_temp.try(pg_temp.listing(1, chr(917569))), '22023:public_write_boundary:item_title_invisible');
$case$),
(7,'item-desc-optional',$case$
PERFORM pg_temp.expect('description null', pg_temp.try(pg_temp.listing(1, 'PCINV lamp 7a', NULL)), 'ok');
PERFORM pg_temp.expect('description empty', pg_temp.try(pg_temp.listing(1, 'PCINV lamp 7b', '')), 'ok');
PERFORM pg_temp.expect('description invisible', pg_temp.try(pg_temp.listing(1, 'PCINV lamp 7c', chr(8203)||chr(8203))), 'ok');
PERFORM pg_temp.expect('description and its copy', pg_temp.try(format(
  'INSERT INTO public.items(user_id,title,description,description_i18n) VALUES (%L,%L,%L,%L)',
  pg_temp.id(2), 'PCINV lamp 7d', chr(8203)||chr(8203), jsonb_build_object('zh', chr(8203)||chr(8203)))), 'ok');
$case$),
(8,'visible-ok',$case$
FOREACH got IN ARRAY ARRAY['.', chr(6154), chr(27721)] LOOP
  PERFORM pg_temp.expect('topic title '||got, pg_temp.try(pg_temp.topic(1, got, 'PCINV body after '||got)), 'ok');
  PERFORM pg_temp.expect('topic body '||got, pg_temp.try(pg_temp.topic(1, 'PCINV title before '||got, got)), 'ok');
  PERFORM pg_temp.expect('legacy body '||got, pg_temp.try(pg_temp.legacy(3, got)), 'ok');
  PERFORM pg_temp.expect('reply '||got, pg_temp.try(pg_temp.reply(2, got)), 'ok');
  PERFORM pg_temp.expect('listing title '||got, pg_temp.try(pg_temp.listing(1, got)), 'ok');
END LOOP;
$case$),
(9,'raw-size-kept',$case$
PERFORM pg_temp.expect('title 121', pg_temp.try(pg_temp.topic(1, 'a'||repeat(chr(8203),120), 'PCINV body 9a')), '22023:public_write_boundary:post_title_size');
PERFORM pg_temp.expect('title 120', pg_temp.try(pg_temp.topic(1, 'a'||repeat(chr(8203),119), 'PCINV body 9b')), 'ok');
PERFORM pg_temp.expect('title 477 bytes', pg_temp.try(pg_temp.topic(1, 'a'||repeat(chr(917569),119), 'PCINV body 9c')), 'ok');
PERFORM pg_temp.expect('body 2001', pg_temp.try(pg_temp.legacy(3, 'a'||repeat(chr(8203),2000))), '22023:public_write_boundary:post_content_size');
PERFORM pg_temp.expect('body 2000', pg_temp.try(pg_temp.legacy(3, 'b'||repeat(chr(8203),1999))), 'ok');
PERFORM pg_temp.expect('reply 1001', pg_temp.try(pg_temp.reply(2, 'a'||repeat(chr(8203),1000))), '22023:public_write_boundary:comment_content_size');
PERFORM pg_temp.expect('reply 1000', pg_temp.try(pg_temp.reply(2, 'b'||repeat(chr(8203),999))), 'ok');
PERFORM pg_temp.expect('listing 201', pg_temp.try(pg_temp.listing(1, 'a'||repeat(chr(8203),200))), '22023:public_write_boundary:item_title_size');
PERFORM pg_temp.expect('listing 200', pg_temp.try(pg_temp.listing(1, 'b'||repeat(chr(8203),199))), 'ok');
$case$),
(10,'emoji-preserved',$case$
got := 'PCINV '||chr(128104)||chr(8205)||chr(128105)||chr(8205)||chr(128103)||' '||chr(10084)||chr(65039)||' '
  ||chr(127988)||chr(917607)||chr(917602)||chr(917605)||chr(917614)||chr(917607)||chr(917631)||' '||chr(127482)||chr(127480);
PERFORM pg_temp.expect('topic body written', pg_temp.try(format('INSERT INTO public.posts(id,user_id,content,title,category) VALUES (%L,%L,%L,%L,%L)',
  pg_temp.id(1011), pg_temp.id(1), got, 'PCINV emoji topic', 'campus-life')), 'ok');
PERFORM pg_temp.expect('legacy body written', pg_temp.try(format('INSERT INTO public.posts(id,user_id,content) VALUES (%L,%L,%L)',
  pg_temp.id(1012), pg_temp.id(3), got)), 'ok');
PERFORM pg_temp.expect('reply written', pg_temp.try(format('INSERT INTO public.post_comments(id,post_id,user_id,content) VALUES (%L,%L,%L,%L)',
  pg_temp.id(1013), pg_temp.id(101), pg_temp.id(2), got)), 'ok');
PERFORM pg_temp.expect('listing written', pg_temp.try(format('INSERT INTO public.items(id,user_id,title) VALUES (%L,%L,%L)',
  pg_temp.id(1014), pg_temp.id(1), got)), 'ok');
PERFORM pg_temp.expect('topic body read', (SELECT (convert_to(content,'UTF8') = convert_to(got,'UTF8'))::text FROM public.posts WHERE id = pg_temp.id(1011)), 'true');
PERFORM pg_temp.expect('legacy body read', (SELECT (convert_to(content,'UTF8') = convert_to(got,'UTF8'))::text FROM public.posts WHERE id = pg_temp.id(1012)), 'true');
PERFORM pg_temp.expect('reply read', (SELECT (convert_to(content,'UTF8') = convert_to(got,'UTF8'))::text FROM public.post_comments WHERE id = pg_temp.id(1013)), 'true');
PERFORM pg_temp.expect('listing read', (SELECT (convert_to(title,'UTF8') = convert_to(got,'UTF8'))::text FROM public.items WHERE id = pg_temp.id(1014)), 'true');
$case$),
(11,'split-short-word',$case$
PERFORM pg_temp.expect('topic title', pg_temp.try(pg_temp.topic(1, 'Need pc'||chr(917569)||'vx now', 'PCINV body 11a')), '22023:moderation_block:post_title:sensitive_word');
PERFORM pg_temp.expect('topic body', pg_temp.try(pg_temp.topic(1, 'PCINV title 11b', 'Need pc'||chr(917569)||'vx now')), '22023:moderation_block:post_content:sensitive_word');
PERFORM pg_temp.expect('legacy body', pg_temp.try(pg_temp.legacy(3, 'Need pc'||chr(917569)||'vx soon')), '22023:moderation_block:post_content:sensitive_word');
PERFORM pg_temp.expect('reply', pg_temp.try(pg_temp.reply(2, 'Need pc'||chr(917569)||'vx here')), '22023:moderation_block:comment_content:sensitive_word');
PERFORM pg_temp.expect('listing title', pg_temp.try(pg_temp.listing(1, 'pc'||chr(917569)||'vx stand')), '22023:moderation_block:item_title:sensitive_word');
$case$),
(12,'split-long-word',$case$
FOREACH cp IN ARRAY ARRAY[917569,12644,4447,8293] LOOP
  PERFORM pg_temp.expect('topic title U+'||upper(to_hex(cp)), pg_temp.try(pg_temp.topic(1, 'pcinv'||chr(cp)||'marker', 'PCINV body 12 '||cp)),
    '22023:moderation_block:post_title:sensitive_word');
  PERFORM pg_temp.expect('legacy body U+'||upper(to_hex(cp)), pg_temp.try(pg_temp.legacy(3, 'pcinv'||chr(cp)||'marker')),
    '22023:moderation_block:post_content:sensitive_word');
  PERFORM pg_temp.expect('reply U+'||upper(to_hex(cp)), pg_temp.try(pg_temp.reply(2, 'pcinv'||chr(cp)||'marker')),
    '22023:moderation_block:comment_content:sensitive_word');
  PERFORM pg_temp.expect('listing title U+'||upper(to_hex(cp)), pg_temp.try(pg_temp.listing(1, 'pcinv'||chr(cp)||'marker lamp')),
    '22023:moderation_block:item_title:sensitive_word');
END LOOP;
$case$),
(13,'word-boundary-kept',$case$
PERFORM pg_temp.expect('TV and Xbox topic', pg_temp.try(pg_temp.topic(1, 'PCINV TV, Xbox bundle', 'TV, Xbox and a PS5 for sale')), 'ok');
PERFORM pg_temp.expect('TV and Xbox listing', pg_temp.try(pg_temp.listing(1, 'TV, Xbox bundle')), 'ok');
PERFORM pg_temp.expect('spaced short word', pg_temp.try(pg_temp.reply(2, 'Ask about the pc vx deal')), 'ok');
PERFORM pg_temp.expect('contact details', pg_temp.try(pg_temp.reply(3, 'Text me on WeChat abc123 or call 217-555-0123')), 'ok');
$case$),
(14,'non-target-unchanged',$case$
FOR got IN SELECT label FROM pcinv_nontarget ORDER BY ord LOOP
  PERFORM pg_temp.expect(got, pg_temp.try((SELECT statement FROM pcinv_nontarget WHERE label = got)),
    (SELECT wanted FROM pcinv_nontarget WHERE label = got));
END LOOP;
$case$),
(15,'old-row-untouched',$case$
SET LOCAL session_replication_role = replica;
INSERT INTO public.posts(id,user_id,content,title,category) VALUES (pg_temp.id(151),pg_temp.id(5),chr(8203),chr(8203),'campus-life');
INSERT INTO public.items(id,user_id,title,status) VALUES (pg_temp.id(152),pg_temp.id(1),chr(8203),'active');
SET LOCAL session_replication_role = origin;
PERFORM pg_temp.expect('like count', pg_temp.try(format('UPDATE public.posts SET like_count = like_count + 1 WHERE id = %L', pg_temp.id(151))), 'ok');
PERFORM pg_temp.expect('listing status', pg_temp.try(format('UPDATE public.items SET status = %L WHERE id = %L', 'reserved', pg_temp.id(152))), 'ok');
PERFORM pg_temp.expect('set_post_category', pg_temp.mutate(operator, 1501, 'set_post_category',
  jsonb_build_object('post_id', pg_temp.id(151), 'category', 'local-deals', 'reason', 'PCINV scenario category')), '{"success": true}');
PERFORM pg_temp.expect('set_post_official', pg_temp.mutate(owner, 1502, 'set_post_official',
  jsonb_build_object('post_id', pg_temp.id(151), 'official', true, 'official_profile_id', pg_temp.id(5), 'reason', 'PCINV scenario official')), '{"success": true}');
PERFORM pg_temp.expect('topic takedown',
  pg_temp.mutate(operator, 1503, 'takedown_content', jsonb_build_object('target_type', 'post', 'target_id', pg_temp.id(151), 'reason', 'PCINV scenario takedown')),
  '{"data": {"ok": true, "affected": 1}}');
PERFORM pg_temp.expect('topic restore',
  pg_temp.mutate(operator, 1504, 'restore_content', jsonb_build_object('target_type', 'post', 'target_id', pg_temp.id(151), 'reason', 'PCINV scenario restore')),
  '{"data": {"ok": true, "affected": 1}}');
PERFORM pg_temp.expect('title edited', pg_temp.try(format('UPDATE public.posts SET title = %L WHERE id = %L', chr(8203)||chr(8203), pg_temp.id(151))),
  '22023:public_write_boundary:post_title_invisible');
PERFORM pg_temp.expect('body edited', pg_temp.try(format('UPDATE public.posts SET content = %L WHERE id = %L', chr(8204), pg_temp.id(151))),
  '22023:public_write_boundary:post_content_invisible');
PERFORM pg_temp.expect('listing title edited', pg_temp.try(format('UPDATE public.items SET title = %L WHERE id = %L', chr(8203)||chr(8203), pg_temp.id(152))),
  '22023:public_write_boundary:item_title_invisible');
$case$),
(16,'i18n-posts-items',$case$
PERFORM pg_temp.expect('topic copy invisible', pg_temp.try(format('UPDATE public.posts SET content_i18n = %L WHERE id = %L',
  jsonb_build_object('en', chr(8203)), pg_temp.id(101))), '22023:public_write_boundary:post_content_i18n_en_invisible');
PERFORM pg_temp.expect('listing title copy invisible', pg_temp.try(format('UPDATE public.items SET title_i18n = %L WHERE id = %L',
  jsonb_build_object('en', chr(8203)), pg_temp.id(201))), '22023:public_write_boundary:item_title_i18n_en_invisible');
PERFORM pg_temp.expect('listing description copy invisible', pg_temp.try(format('UPDATE public.items SET description_i18n = %L WHERE id = %L',
  jsonb_build_object('en', chr(8203)), pg_temp.id(201))), 'ok');
PERFORM pg_temp.expect('topic copy split word', pg_temp.try(format('UPDATE public.posts SET content_i18n = %L WHERE id = %L',
  jsonb_build_object('en', 'pcinv'||chr(917569)||'marker'), pg_temp.id(101))), '22023:moderation_block:post_content_i18n_en:sensitive_word');
PERFORM pg_temp.expect('listing title copy split word', pg_temp.try(format('UPDATE public.items SET title_i18n = %L WHERE id = %L',
  jsonb_build_object('en', 'pcinv'||chr(917569)||'marker'), pg_temp.id(201))), '22023:moderation_block:item_title_i18n_en:sensitive_word');
PERFORM pg_temp.expect('listing description copy split word', pg_temp.try(format('UPDATE public.items SET description_i18n = %L WHERE id = %L',
  jsonb_build_object('en', 'pcinv'||chr(917569)||'marker'), pg_temp.id(201))), '22023:moderation_block:item_description_i18n_en:sensitive_word');
$case$),
(17,'i18n-comment',$case$
INSERT INTO public.post_comments(id,post_id,user_id,content) VALUES (pg_temp.id(171),pg_temp.id(101),pg_temp.id(2),'PCINV reply 171');
PERFORM pg_temp.expect('reply copy invisible', pg_temp.try(format('UPDATE public.post_comments SET content_i18n = %L WHERE id = %L',
  jsonb_build_object('en', chr(8203)), pg_temp.id(171))), '22023:public_write_boundary:comment_content_i18n_en_invisible');
PERFORM pg_temp.expect('reply copy split word', pg_temp.try(format('UPDATE public.post_comments SET content_i18n = %L WHERE id = %L',
  jsonb_build_object('en', 'pcinv'||chr(917569)||'marker'), pg_temp.id(171))), '22023:moderation_block:comment_content_i18n_en:sensitive_word');
PERFORM pg_temp.expect('reply copy of 8000', pg_temp.try(format('UPDATE public.post_comments SET content_i18n = %L WHERE id = %L',
  jsonb_build_object('en', repeat('a', 8000)), pg_temp.id(171))), 'ok');
$case$),
(18,'finisher-rejection-post',$case$
INSERT INTO public.posts(id,user_id,content) VALUES
 (pg_temp.id(181),pg_temp.id(1),'PCINV '||chr(21608)||chr(20116)),
 (pg_temp.id(182),pg_temp.id(2),'PCINV '||chr(21608)||chr(20845));
n := (public.public_content_translation_status()->>'failed')::bigint;
FOREACH cp IN ARRAY ARRAY[181,182] LOOP
  UPDATE translation_private.public_content_jobs SET available_at = now() + interval '1 day';
  UPDATE translation_private.public_content_jobs SET available_at = now() - interval '1 minute'
   WHERE kind = 'post' AND content_id = pg_temp.id(cp);
  j := public.claim_public_content_translation();
  PERFORM pg_temp.expect('post claimed '||cp, j->>'id', pg_temp.id(cp)::text);
  PERFORM pg_temp.expect('post finished '||cp, public.finish_public_content_translation('post',(j->>'id')::uuid,(j->>'revision')::bigint,
    (j->>'lease')::uuid,j->>'content',CASE cp WHEN 181 THEN chr(8203) ELSE 'Online casino and betting tips' END)::text, 'true');
  PERFORM pg_temp.expect('post row kept '||cp, (SELECT coalesce(content_i18n::text,'<null>') FROM public.posts WHERE id = pg_temp.id(cp)), '<null>');
  PERFORM pg_temp.expect('post job '||cp, (SELECT last_failure||'|'||(lease IS NULL)::text||'|'||(available_at > now())::text||'|'||attempts::text
    FROM translation_private.public_content_jobs WHERE kind = 'post' AND content_id = pg_temp.id(cp)), 'invalid_translation|true|true|1');
END LOOP;
UPDATE translation_private.public_content_jobs SET attempts = 6, available_at = now() - interval '1 minute'
 WHERE kind = 'post' AND content_id = pg_temp.id(181);
PERFORM pg_temp.expect('post claim after six', coalesce(public.claim_public_content_translation()::text, '<null>'), '<null>');
PERFORM pg_temp.expect('post failed', ((public.public_content_translation_status()->>'failed')::bigint - n)::text, '1');
$case$),
(19,'finisher-rejection-comment',$case$
INSERT INTO public.post_comments(id,post_id,user_id,content) VALUES
 (pg_temp.id(191),pg_temp.id(101),pg_temp.id(2),'PCINV '||chr(21487)||chr(20197)),
 (pg_temp.id(192),pg_temp.id(101),pg_temp.id(3),'PCINV '||chr(21487)||chr(33021));
n := (public.public_content_translation_status()->>'failed')::bigint;
FOREACH cp IN ARRAY ARRAY[191,192] LOOP
  UPDATE translation_private.public_content_jobs SET available_at = now() + interval '1 day';
  UPDATE translation_private.public_content_jobs SET available_at = now() - interval '1 minute'
   WHERE kind = 'comment' AND content_id = pg_temp.id(cp);
  j := public.claim_public_content_translation();
  PERFORM pg_temp.expect('reply claimed '||cp, (j->>'kind')||'|'||(j->>'id'), 'comment|'||pg_temp.id(cp)::text);
  PERFORM pg_temp.expect('reply finished '||cp, public.finish_public_content_translation('comment',(j->>'id')::uuid,(j->>'revision')::bigint,
    (j->>'lease')::uuid,j->>'content',CASE cp WHEN 191 THEN chr(8203) ELSE 'Online casino and betting tips' END)::text, 'true');
  PERFORM pg_temp.expect('reply row kept '||cp, (SELECT coalesce(content_i18n::text,'<null>') FROM public.post_comments WHERE id = pg_temp.id(cp)), '<null>');
  PERFORM pg_temp.expect('reply job '||cp, (SELECT last_failure||'|'||(lease IS NULL)::text||'|'||(available_at > now())::text||'|'||attempts::text
    FROM translation_private.public_content_jobs WHERE kind = 'comment' AND content_id = pg_temp.id(cp)), 'invalid_translation|true|true|1');
END LOOP;
UPDATE translation_private.public_content_jobs SET attempts = 6, available_at = now() - interval '1 minute'
 WHERE kind = 'comment' AND content_id = pg_temp.id(191);
PERFORM pg_temp.expect('reply claim after six', coalesce(public.claim_public_content_translation()::text, '<null>'), '<null>');
PERFORM pg_temp.expect('reply failed', ((public.public_content_translation_status()->>'failed')::bigint - n)::text, '1');
$case$),
(20,'finisher-rejection-listing',$case$
INSERT INTO public.items(id,user_id,title,status) VALUES
 (pg_temp.id(2011),pg_temp.id(1),'PCINV '||chr(21488)||chr(28783),'active'),
 (pg_temp.id(2012),pg_temp.id(2),'PCINV '||chr(26700)||chr(23376),'active');
n := (public.listing_translation_status()->>'failed')::bigint;
FOREACH cp IN ARRAY ARRAY[2011,2012] LOOP
  UPDATE translation_private.listing_jobs SET available_at = now() + interval '1 day';
  UPDATE translation_private.listing_jobs SET available_at = now() - interval '1 minute' WHERE item_id = pg_temp.id(cp);
  j := public.claim_listing_translation();
  PERFORM pg_temp.expect('listing claimed '||cp, j->>'id', pg_temp.id(cp)::text);
  PERFORM pg_temp.expect('listing finished '||cp, public.finish_listing_translation((j->>'id')::uuid,(j->>'revision')::bigint,(j->>'lease')::uuid,
    j->>'title',j->>'description',CASE cp WHEN 2011 THEN chr(8203) ELSE 'Online casino and betting tips' END)::text, 'true');
  PERFORM pg_temp.expect('listing row kept '||cp, (SELECT coalesce(title_i18n::text,'<null>') FROM public.items WHERE id = pg_temp.id(cp)), '<null>');
  PERFORM pg_temp.expect('listing job '||cp, (SELECT last_failure||'|'||(lease IS NULL)::text||'|'||(available_at > now())::text||'|'||attempts::text
    FROM translation_private.listing_jobs WHERE item_id = pg_temp.id(cp)), 'invalid_translation|true|true|1');
END LOOP;
UPDATE translation_private.listing_jobs SET attempts = 6, available_at = now() - interval '1 minute' WHERE item_id = pg_temp.id(2011);
PERFORM pg_temp.expect('listing claim after six', coalesce(public.claim_listing_translation()::text, '<null>'), '<null>');
PERFORM pg_temp.expect('listing failed', ((public.listing_translation_status()->>'failed')::bigint - n)::text, '1');
$case$),
(21,'member-rpc',$case$
UPDATE private.community_member_event_config SET enabled = true WHERE singleton;
PERFORM pg_temp.expect('title split word', pg_temp.member_try(1, pg_temp.member_event(211, 'pcinv'||chr(917569)||'marker', 'PCINV event details 211', 'ARC')),
  '22023:moderation_block:post_title:sensitive_word');
PERFORM pg_temp.expect('details split word', pg_temp.member_try(1, pg_temp.member_event(212, 'PCINV picnic 212', 'pcinv'||chr(917569)||'marker', 'ARC')),
  '22023:moderation_block:post_content:sensitive_word');
got := pg_temp.member_try(1, pg_temp.member_event(213, 'PCINV picnic 213', 'PCINV event details 213', 'AR'||chr(917569)||'C'));
PERFORM pg_temp.expect('place written', left(got, 3), 'ok:');
PERFORM pg_temp.expect('place stored as E stores it',
  (SELECT location FROM public.community_events WHERE source_type = 'member' AND discussion_post_id = pg_temp.id(213)), 'ARC');
PERFORM pg_temp.expect('zero-width title', pg_temp.member_try(1, pg_temp.member_event(214, chr(8203), 'PCINV event details 214', 'ARC')),
  '22023:public_write_boundary:post_title_size');
PERFORM pg_temp.expect('empty title', pg_temp.member_try(1, pg_temp.member_event(215, '', 'PCINV event details 215', 'ARC')),
  '22023:public_write_boundary:post_title_size');
UPDATE private.community_member_event_config SET enabled = false WHERE singleton;
$case$),
(22,'admin-discussion',$case$
INSERT INTO public.community_events(id,source_type,source_key,title,starts_at,page_url,registration_mode,location) VALUES
 (pg_temp.id(221),'caaci',pg_temp.id(9221)::text,chr(8203),now()+interval '3 days','https://caaciorg.com/events/#pcinv-invisible','info_only','ARC'),
 (pg_temp.id(222),'caaci',pg_temp.id(9222)::text,'PCINV welcome night',now()+interval '3 days','https://caaciorg.com/events/#pcinv-welcome','info_only','ARC');
PERFORM pg_temp.expect('invisible event title', pg_temp.mutate(owner, 2201, 'create_event_discussion',
  jsonb_build_object('event_id', pg_temp.id(221), 'reason', 'PCINV scenario discussion', 'official_profile_id', pg_temp.id(5))),
  'refused:public_write_boundary:post_title_invisible');
reply := pg_temp.mutate(owner, 2202, 'create_event_discussion',
  jsonb_build_object('event_id', pg_temp.id(222), 'reason', 'PCINV scenario discussion', 'official_profile_id', pg_temp.id(5)));
PERFORM pg_temp.expect('visible event title', left(reply, 9), '{"data": ');
PERFORM pg_temp.expect('official topic', (SELECT title||'|'||is_official::text FROM public.posts WHERE id = (reply::jsonb #>> '{data,post_id}')::uuid),
  'PCINV welcome night|true');
$case$),
(23,'service-role-not-exempt',$case$
PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
SET LOCAL ROLE service_role;
got := pg_temp.try(pg_temp.topic(1, chr(917569), 'PCINV body 23'));
RESET ROLE;
PERFORM set_config('request.jwt.claims', '{}', true);
PERFORM pg_temp.expect('service role topic title', got, '22023:public_write_boundary:post_title_invisible');
$case$),
(24,'size-code-first',$case$
PERFORM pg_temp.expect('title empty', pg_temp.try(pg_temp.topic(1, '', 'PCINV body 24a')), '22023:public_write_boundary:post_title_size');
PERFORM pg_temp.expect('title spaces', pg_temp.try(pg_temp.topic(1, '   ', 'PCINV body 24b')), '22023:public_write_boundary:post_title_size');
PERFORM pg_temp.expect('body empty', pg_temp.try(pg_temp.legacy(3, '')), '22023:public_write_boundary:post_content_size');
PERFORM pg_temp.expect('body spaces', pg_temp.try(pg_temp.legacy(3, '   ')), '22023:public_write_boundary:post_content_size');
PERFORM pg_temp.expect('reply empty', pg_temp.try(pg_temp.reply(2, '')), '22023:public_write_boundary:comment_content_size');
PERFORM pg_temp.expect('reply spaces', pg_temp.try(pg_temp.reply(2, '   ')), '22023:public_write_boundary:comment_content_size');
PERFORM pg_temp.expect('listing empty', pg_temp.try(pg_temp.listing(1, '')), '22023:public_write_boundary:item_title_size');
PERFORM pg_temp.expect('listing spaces', pg_temp.try(pg_temp.listing(1, '   ')), '22023:public_write_boundary:item_title_size');
$case$);

CREATE TEMP TABLE pcinv_results(name text, passed boolean, detail text);
DO $run$
DECLARE
  c record;
  passed boolean;
  detail text;
BEGIN
  FOR c IN SELECT * FROM pcinv_cases ORDER BY ord LOOP
    passed := false;
    detail := '';
    BEGIN
      EXECUTE 'DO $one$ DECLARE owner constant text := repeat(''a'', 64); operator constant text := repeat(''b'', 64);'
        ||' cp integer; got text; reply text; j jsonb; n bigint; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='pcinv_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO pcinv_results VALUES(c.name,passed,detail);
    RAISE NOTICE 'PCINV_CASE|%|pass=%|%', c.name, CASE WHEN passed THEN 't' ELSE 'f' END, detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE
  passed integer;
  total integer;
BEGIN
  SELECT count(*) FILTER (WHERE r.passed),count(*) INTO passed,total FROM pcinv_results AS r;
  RAISE NOTICE 'PCINV_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF (SELECT enabled FROM private.community_member_event_config WHERE singleton) THEN
    RAISE EXCEPTION 'PCINV regression leaked switch state';
  END IF;
  IF total <> 24 OR passed <> total THEN
    RAISE EXCEPTION 'PCINV regression failed';
  END IF;
END
$summary$;
ROLLBACK;
