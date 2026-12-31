-- Disposable PostgreSQL regression: an author edits the text and the board of a topic.
-- Run as the local fixture owner. All fixture writes are rolled back.
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Members 1 to 3 write topics, member 4 reads them, member 5 is restricted, member 9 moderates.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('e2701010-2000-4000-8000-' || lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'topic edit %: got %, wanted %', label, coalesce(actual,'NULL'), wanted;
  END IF;
END $$;
-- One statement under an API role: its value, or SQLSTATE:message.
CREATE FUNCTION pg_temp.run_as(role_name text, member integer, statement text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  answer text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',coalesce(pg_temp.id(member)::text,''),true);
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub',pg_temp.id(member),'role',role_name)::text,true);
  EXECUTE format('SET LOCAL ROLE %I',role_name);
  EXECUTE statement INTO answer;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims','{}',true);
  RETURN answer;
EXCEPTION WHEN OTHERS THEN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims','{}',true);
  RETURN SQLSTATE || ':' || SQLERRM;
END $$;
-- The edit the topic page sends: the board only when the author chose one.
CREATE FUNCTION pg_temp.edit(member integer, topic integer, content text, board text, seen timestamptz) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.run_as('authenticated',member,format('SELECT public.edit_my_topic(%L,%L,%L,%L,%L,%L)',
    pg_temp.id(topic),content,board,'en',seen,pg_temp.id(member)))
$$;
CREATE FUNCTION pg_temp.moderate(action text, payload jsonb) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.run_as('service_role',NULL,format('SELECT public.admin_execute_mutation(%L,%L,%L,%L,%L)',
    repeat('e',64),gen_random_uuid(),repeat('f',64),action,payload || '{"reason":"Topic edit fixture"}'))
$$;
CREATE FUNCTION pg_temp.topic(n integer) RETURNS public.posts LANGUAGE sql AS
$$ SELECT post FROM public.posts AS post WHERE id=pg_temp.id(n) $$;
CREATE FUNCTION pg_temp.place(n integer) RETURNS text LANGUAGE sql AS
$$ SELECT ctid::text FROM public.posts WHERE id=pg_temp.id(n) $$;
CREATE FUNCTION pg_temp.job(n integer) RETURNS text LANGUAGE sql AS
$$ SELECT revision||'/'||attempts FROM translation_private.public_content_jobs WHERE kind='post' AND content_id=pg_temp.id(n) $$;

INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'topic-'||n||'@example.invalid','authenticated','authenticated',
  jsonb_build_object('nickname','Topic member '||n) FROM unnest(ARRAY[1,2,3,4,5,9]) n;
INSERT INTO public.admin_tokens(token_hash,admin_id,admin_name,admin_email,role)
VALUES(repeat('e',64),pg_temp.id(9),'Topic moderator','topic-9@example.invalid','owner');
-- Topic 21 waits for its translation, topic 22 is in English.
INSERT INTO public.posts(id,user_id,title,content,category,source_lang) VALUES
  (pg_temp.id(21),pg_temp.id(1),'Topic edit fixture',U&'\54EA\91CC\4E70\4E66\684C\FF1F','settling-market','zh'),
  (pg_temp.id(22),pg_temp.id(1),'Topic edit fixture','Where do you buy a desk?','settling-market','en'),
  (pg_temp.id(23),pg_temp.id(5),'Topic edit fixture','Where do you buy a chair?','settling-market','en');

CREATE TEMP TABLE edit_cases(name text PRIMARY KEY, body text NOT NULL);
INSERT INTO edit_cases VALUES
('text',$case$
was := to_jsonb(pg_temp.topic(22));
SELECT count(*) INTO notices FROM public.notifications;
answer := pg_temp.edit(1,22,'The desk is found.',NULL,NULL)::jsonb;
now_ := to_jsonb(pg_temp.topic(22));
PERFORM pg_temp.expect('answer',answer::text,(SELECT jsonb_build_object('content','The desk is found.','category','settling-market',
  'source_lang','en','edited_at',(pg_temp.topic(22)).edited_at))::text);
PERFORM pg_temp.expect('marked',((now_->>'edited_at') IS NOT NULL)::text,'true');
PERFORM pg_temp.expect('nothing else',(now_-'content'-'edited_at'-'updated_at')::text,(was-'content'-'edited_at'-'updated_at')::text);
PERFORM pg_temp.expect('no notice',(SELECT count(*)::text FROM public.notifications),notices::text);
$case$),
('text-and-board',$case$
answer := pg_temp.edit(1,22,'The desk is found.','campus-life',NULL)::jsonb;
PERFORM pg_temp.expect('stored',(pg_temp.topic(22)).content||'/'||(pg_temp.topic(22)).category,'The desk is found./campus-life');
$case$),
('translation-of-the-old-text',$case$
PERFORM pg_temp.expect('waiting',pg_temp.job(21),'1/0');
UPDATE translation_private.public_content_jobs SET lease=pg_temp.id(90),lease_until=now()+interval '1 minute',attempts=1 WHERE content_id=pg_temp.id(21);
source := (pg_temp.topic(21)).content;
answer := pg_temp.edit(1,21,source||source,NULL,NULL)::jsonb;
PERFORM pg_temp.expect('new job',pg_temp.job(21),'2/0');
PERFORM pg_temp.expect('late answer',public.finish_public_content_translation('post',pg_temp.id(21),1,pg_temp.id(90),source,'The first text.')::text,'false');
PERFORM pg_temp.expect('no translation',((pg_temp.topic(21)).content_i18n IS NULL)::text,'true');
UPDATE public.posts SET content_i18n='{"en":"The second text."}' WHERE id=pg_temp.id(21);
seen := (pg_temp.topic(21)).edited_at;
answer := pg_temp.edit(1,21,source||source,'campus-life',seen)::jsonb;
PERFORM pg_temp.expect('board alone keeps it',(pg_temp.topic(21)).content_i18n->>'en','The second text.');
PERFORM pg_temp.expect('board alone keeps the language',answer->>'source_lang','en');
PERFORM pg_temp.expect('board alone is an edit',((pg_temp.topic(21)).edited_at > seen)::text,'true');
answer := pg_temp.edit(1,21,source,NULL,(pg_temp.topic(21)).edited_at)::jsonb;
PERFORM pg_temp.expect('new text drops it',((pg_temp.topic(21)).content_i18n IS NULL)::text,'true');
$case$),
('second-press-and-conflict',$case$
answer := pg_temp.edit(1,22,'The desk is found.','campus-life',NULL)::jsonb;
place := pg_temp.place(22);
PERFORM pg_temp.expect('same answer',pg_temp.edit(1,22,'The desk is found.','campus-life',NULL),answer::text);
PERFORM pg_temp.expect('nothing written',pg_temp.place(22),place);
PERFORM pg_temp.expect('another text',pg_temp.edit(1,22,'Still looking.',NULL,NULL),'P0001:topic_edit_conflict');
PERFORM pg_temp.expect('another board',pg_temp.edit(1,22,'The desk is found.','local-deals',NULL),'P0001:topic_edit_conflict');
PERFORM pg_temp.expect('still nothing written',pg_temp.place(22),place);
PERFORM pg_temp.expect('after reading again',pg_temp.edit(1,22,'Still looking.',NULL,(pg_temp.topic(22)).edited_at)::jsonb->>'content','Still looking.');
$case$),
('refused-texts',$case$
INSERT INTO public.moderation_keywords(keyword,category) VALUES('zqxvoucher','custom');
place := pg_temp.place(22);
PERFORM pg_temp.expect('blank',split_part(pg_temp.edit(1,22,' ',NULL,NULL),':',1),'23514');
PERFORM pg_temp.expect('missing',pg_temp.edit(1,22,NULL,NULL,NULL),'22023:public_write_boundary:post_content_required');
PERFORM pg_temp.expect('oversize',pg_temp.edit(1,22,repeat('x',2001),NULL,NULL),'22023:public_write_boundary:post_content_size');
PERFORM pg_temp.expect('moderated word',pg_temp.edit(1,22,'Get a zqxvoucher.',NULL,NULL),'22023:moderation_block:post_content:sensitive_word');
PERFORM pg_temp.expect('unknown board',split_part(pg_temp.edit(1,22,'A new text.','housing',NULL),':',1),'23514');
PERFORM pg_temp.expect('nothing written',pg_temp.place(22),place);
$case$),
('reported-text',$case$
PERFORM pg_temp.expect('report',pg_temp.run_as('authenticated',4,format(
  'WITH report AS (INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,%L,%L,%L)) SELECT %L',
  pg_temp.id(4),'post',pg_temp.id(22),'spam','stored')),'stored');
answer := pg_temp.edit(1,22,'The desk is found.',NULL,NULL)::jsonb;
PERFORM pg_temp.expect('reported text',(SELECT target_snapshot->>'content' FROM public.reports WHERE target_id=pg_temp.id(22)),'Where do you buy a desk?');
$case$),
('official-topics',$case$
FOR flags IN SELECT * FROM (VALUES(false,false),(true,false),(false,true),(true,true)) AS f(pinned,featured) LOOP
  UPDATE public.posts SET is_official=true,is_pinned=flags.pinned,is_featured=flags.featured WHERE id=pg_temp.id(22);
  answer := pg_temp.edit(1,22,'Move-in is on '||flags::text,NULL,(pg_temp.topic(22)).edited_at)::jsonb;
  PERFORM pg_temp.expect('stored',answer->>'content','Move-in is on '||flags::text);
  PERFORM pg_temp.expect('flags',(SELECT concat_ws('/',is_official,is_pinned,is_featured) FROM public.posts WHERE id=pg_temp.id(22)),
    concat_ws('/',true,flags.pinned,flags.featured));
END LOOP;
$case$),
('closed-topics',$case$
FOREACH change IN ARRAY ARRAY['locked_at=now()','locked_at=now(),is_official=true','is_pinned=true','status=''hidden''',
  'status=''deleted''','title=NULL,category=NULL'] LOOP
  UPDATE public.posts SET locked_at=NULL,is_official=false,is_pinned=false,status='active',title='Topic edit fixture',category='settling-market'
   WHERE id=pg_temp.id(22);
  EXECUTE format('UPDATE public.posts SET %s WHERE id=%L',change,pg_temp.id(22));
  place := pg_temp.place(22);
  PERFORM pg_temp.expect(change,pg_temp.edit(1,22,'A new text.',NULL,NULL),'42501:topic_not_editable');
  PERFORM pg_temp.expect(change,pg_temp.edit(1,22,(pg_temp.topic(22)).content,NULL,NULL),'42501:topic_not_editable');
  PERFORM pg_temp.expect(change,pg_temp.place(22),place);
END LOOP;
$case$),
('events',$case$
INSERT INTO public.community_events(id,source_type,source_key,title,starts_at,page_url,registration_mode)
VALUES(pg_temp.id(40),'caaci',pg_temp.id(40)::text,'Lantern festival',now()+interval '3 days','https://caaciorg.com/events/#lantern','caaci_site');
answer := pg_temp.moderate('create_event_discussion',jsonb_build_object('event_id',pg_temp.id(40),'official_profile_id',pg_temp.id(2)))::jsonb;
PERFORM pg_temp.expect('an organization''s event',pg_temp.run_as('authenticated',2,format('SELECT public.edit_my_topic(%L,%L,NULL,NULL,NULL,%L)',
  answer->'data'->>'post_id','A new text.',pg_temp.id(2))),'42501:topic_not_editable');
UPDATE private.community_member_event_config SET enabled=true;
UPDATE public.profiles SET is_illini_verified=true WHERE id=pg_temp.id(3);
PERFORM pg_temp.expect('member event',pg_temp.run_as('authenticated',3,format('SELECT public.create_member_event(%L,%L,%L,%L)->>%L',
  pg_temp.id(41),'Board games on the quad','Bring a game.',jsonb_build_object('location','Main Quad','starts_at',now()+interval '2 days'),
  'post_id')),pg_temp.id(41)::text);
PERFORM pg_temp.expect('link',pg_temp.edit(3,41,'Sign up at games.com',NULL,NULL),'23514:member_event_link_not_allowed');
PERFORM pg_temp.expect('hidden character',pg_temp.edit(3,41,'Sign up at ga'||chr(8203)||'mes.com',NULL,NULL),'23514:member_event_link_not_allowed');
PERFORM pg_temp.expect('board',pg_temp.edit(3,41,'Bring two games.','campus-life',NULL),'23514:topic_board_fixed');
PERFORM pg_temp.expect('text',pg_temp.edit(3,41,'Bring two games.',NULL,NULL)::jsonb->>'content','Bring two games.');
$case$),
('moderator-board',$case$
PERFORM pg_temp.expect('moved',pg_temp.moderate('set_post_category',jsonb_build_object('post_id',pg_temp.id(22),'category','local-deals')),'{"success": true}');
PERFORM pg_temp.expect('no edit',((pg_temp.topic(22)).edited_at IS NULL)::text,'true');
PERFORM pg_temp.expect('board',pg_temp.edit(1,22,'A new text.','campus-life',NULL),'23514:topic_board_fixed');
PERFORM pg_temp.expect('text',pg_temp.edit(1,22,'A new text.',NULL,NULL)::jsonb->>'category','local-deals');
PERFORM pg_temp.expect('another topic',pg_temp.edit(1,21,(pg_temp.topic(21)).content,'campus-life',NULL)::jsonb->>'category','campus-life');
$case$),
('restricted-account',$case$
place := pg_temp.place(23);
FOR level IN 2..5 LOOP
  INSERT INTO public.suspensions(profile_id,level,reason,started_at) VALUES(pg_temp.id(5),level,'Topic edit fixture',now()-interval '1 day');
  PERFORM pg_temp.expect('text',pg_temp.edit(5,23,'A new text.',NULL,NULL),'P0001:suspension_active:'||level||':permanent');
  PERFORM pg_temp.expect('board',pg_temp.edit(5,23,'Where do you buy a chair?','campus-life',NULL),'P0001:suspension_active:'||level||':permanent');
  DELETE FROM public.suspensions WHERE profile_id=pg_temp.id(5);
END LOOP;
PERFORM pg_temp.expect('nothing written',pg_temp.place(23),place);
PERFORM pg_temp.expect('restriction over',pg_temp.edit(5,23,'A new text.',NULL,NULL)::jsonb->>'content','A new text.');
$case$),
('other-accounts',$case$
place := pg_temp.place(22);
PERFORM pg_temp.expect('another member',pg_temp.edit(4,22,'Not mine.',NULL,NULL),'42501:topic_not_editable');
PERFORM pg_temp.expect('missing topic',pg_temp.edit(4,99,'Not mine.',NULL,NULL),'42501:topic_not_editable');
PERFORM pg_temp.expect('another account signed in',pg_temp.run_as('authenticated',4,format('SELECT public.edit_my_topic(%L,%L,NULL,NULL,NULL,%L)',
  pg_temp.id(22),'Not mine.',pg_temp.id(1))),'42501:account_changed');
PERFORM pg_temp.expect('no account',pg_temp.run_as('authenticated',NULL,format('SELECT public.edit_my_topic(%L,%L,NULL,NULL,NULL,%L)',
  pg_temp.id(22),'Not mine.',pg_temp.id(1))),'42501:not_authenticated');
PERFORM pg_temp.expect('nothing written',pg_temp.place(22),place);
$case$),
('grants',$case$
-- The local PG17 image cannot execute a function with refused EXECUTE. Check its ACL instead.
FOR role_name,allowed IN SELECT * FROM (VALUES('anon',false),('service_role',false),('authenticated',true)) AS r(role_name,allowed) LOOP
  PERFORM pg_temp.expect(role_name,has_function_privilege(role_name,'public.edit_my_topic(uuid,text,text,text,timestamptz,uuid)','EXECUTE')::text,allowed::text);
END LOOP;
answer := pg_temp.edit(1,22,'The desk is found.',NULL,NULL)::jsonb;
FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
  PERFORM pg_temp.expect(role_name||' reads the mark',pg_temp.run_as(role_name,4,format('SELECT edited_at IS NOT NULL FROM public.posts WHERE id=%L',pg_temp.id(22))),'true');
END LOOP;
PERFORM pg_temp.expect('direct text',pg_temp.run_as('authenticated',1,format('UPDATE public.posts SET content=%L WHERE id=%L','Directly.',pg_temp.id(22))),'42501:permission denied for table posts');
PERFORM pg_temp.expect('direct mark',pg_temp.run_as('authenticated',1,format('UPDATE public.posts SET edited_at=NULL WHERE id=%L',pg_temp.id(22))),'42501:permission denied for table posts');
PERFORM pg_temp.expect('mark of a new topic',pg_temp.run_as('authenticated',1,format(
  'INSERT INTO public.posts(user_id,title,content,category,edited_at) VALUES(%L,%L,%L,%L,now())',pg_temp.id(1),'A title','A text','campus-life')),'42501:permission denied for table posts');
$case$);

CREATE TEMP TABLE edit_results(name text, passed boolean, detail text);
DO $cases$
DECLARE c record; passed boolean; detail text;
BEGIN
  FOR c IN SELECT * FROM edit_cases ORDER BY name LOOP
    passed := false; detail := '';
    BEGIN
      EXECUTE 'DO $case$ DECLARE was jsonb; now_ jsonb; answer jsonb; notices bigint; place text; source text; seen timestamptz; '
        || 'flags record; change text; level integer; role_name text; allowed boolean; BEGIN '||c.body||' END $case$';
      passed := true;
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='case rollback';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
      WHEN OTHERS THEN detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO edit_results VALUES(c.name,passed,detail);
  END LOOP;
END
$cases$;
SELECT 'EDIT_CASE|'||name||'|'||CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END||'|'||detail
  FROM edit_results ORDER BY name;
DO $result$
BEGIN
  IF EXISTS(SELECT 1 FROM edit_results WHERE NOT passed) THEN
    RAISE EXCEPTION 'edit_my_topic_regression_failed';
  END IF;
END
$result$;
ROLLBACK;
