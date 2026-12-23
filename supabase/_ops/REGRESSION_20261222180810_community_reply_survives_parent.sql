-- Disposable L-SQL only: never run this write regression on a hosted database.
-- Every case, including a success, rolls back its own subtransaction.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '900s';
SET LOCAL search_path = pg_catalog, public;

-- Migration G (20261222180810): removing a reply no longer removes the replies under it; they stay in the topic as
-- top-level replies. Members act through the authenticated role and its row policies, moderators through the
-- administrator dispatcher, and an account is deleted the way api/auth/delete-account.js does it.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1222-2026-4000-8068-' || lpad(n::text,12,'0'))::uuid $$;

CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'RSP scenario %: got %, wanted %', label, coalesce(actual, 'NULL'), wanted;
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
-- A reply to topic 101 as the client writes it: under a thread's first reply or at the top level, naming the reply
-- it answers. Its id.
CREATE FUNCTION pg_temp.reply(member integer, body text, thread uuid DEFAULT NULL, answered uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  answer text := pg_temp.member_try(member, format(
    'INSERT INTO public.post_comments(post_id,user_id,content,parent_comment_id,reply_to_comment_id) VALUES (%L,auth.uid(),%L,%L,%L) RETURNING id',
    pg_temp.id(101), body, thread, answered));
BEGIN
  IF left(answer, 3) <> 'ok:' THEN
    RAISE EXCEPTION 'RSP scenario reply by member %: %', member, answer;
  END IF;
  RETURN substr(answer, 4)::uuid;
END
$$;
-- A member removes a reply: 'ok:' and how many rows went.
CREATE FUNCTION pg_temp.remove(member integer, reply uuid) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.member_try(member, format(
    'WITH gone AS (DELETE FROM public.post_comments WHERE id = %L RETURNING 1) SELECT count(*) FROM gone', reply))
$$;
-- Member 1 (A) replies to the topic, member 2 (B) answers that reply, and member 3 (D) answers B inside the
-- thread. Both answers are written in Chinese, so each waits for its English.
CREATE FUNCTION pg_temp.thread(tag text, OUT first_reply uuid, OUT answer_b uuid, OUT answer_d uuid) LANGUAGE plpgsql AS $$
BEGIN
  first_reply := pg_temp.reply(1, 'RSP ' || tag || ' reply by A');
  answer_b := pg_temp.reply(2, 'RSP ' || tag || ' answer by B ' || chr(21487) || chr(20197), first_reply, first_reply);
  answer_d := pg_temp.reply(3, 'RSP ' || tag || ' answer by D to B ' || chr(21487) || chr(33021), first_reply, answer_b);
END
$$;
-- Two replies: how many are left, and how many of them still hang under another reply.
CREATE FUNCTION pg_temp.placed(one uuid, other uuid) RETURNS text LANGUAGE sql AS $$
  SELECT count(*) || ':' || count(c.parent_comment_id) FROM public.post_comments AS c WHERE c.id IN (one, other)
$$;
-- What must read the same on a reply that outlives the one above it.
CREATE FUNCTION pg_temp.kept(reply uuid) RETURNS text LANGUAGE sql AS $$
  SELECT format('%s|%s|%s|%s', c.content, c.created_at, c.status, coalesce(c.content_i18n::text, '<null>'))
    FROM public.post_comments AS c WHERE c.id = reply
$$;
-- The translation jobs of two replies, as stored.
CREATE FUNCTION pg_temp.waiting(one uuid, other uuid) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(job::text, ' ' ORDER BY job.content_id), 'none')
    FROM translation_private.public_content_jobs AS job WHERE job.kind = 'comment' AND job.content_id IN (one, other)
$$;
CREATE FUNCTION pg_temp.counted() RETURNS integer LANGUAGE sql AS $$
  SELECT comment_count FROM public.posts WHERE id = pg_temp.id(101)
$$;

-- Members: 1 (A) writes the reply that is removed; 2 (B) and 3 (D) answer it; 4 moderates; 5 writes the topic;
-- 6 reads, answers and reports afterwards; 7 watches the topic.
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'rsp-'||n||'@example.invalid','authenticated','authenticated',
 jsonb_build_object('nickname','RSP member '||n) FROM generate_series(1,7) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'RSP member '||n,'rsp-'||n||'@example.invalid' FROM generate_series(1,7) n
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;
INSERT INTO public.admin_tokens(id,token_hash,admin_id,admin_name,admin_email,role,expires_at,revoked_at,created_by) VALUES
 (pg_temp.id(92),repeat('b',64),pg_temp.id(4),'RSP Operator','rsp-4@example.invalid','operator',now()+interval '30 days',NULL,pg_temp.id(4));
INSERT INTO public.posts(id,user_id,content,title,category) VALUES
 (pg_temp.id(101),pg_temp.id(5),'RSP topic body','RSP topic','campus-life');
INSERT INTO public.post_follows(user_id,post_id) VALUES (pg_temp.id(7),pg_temp.id(101));
-- Reply notices are on in both hosted databases (root RUNBOOK, Reply notice switch); here too, until the rollback.
UPDATE private.community_reply_notice_config SET enabled = true;

CREATE TEMP TABLE rsp_cases(ord integer, name text, statement text);
INSERT INTO rsp_cases VALUES
(1,'children-survive',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('one');
before := pg_temp.kept(answer_b) || ' / ' || pg_temp.kept(answer_d);
PERFORM pg_temp.expect('both answers hang under the reply', (SELECT count(*)::text FROM public.post_comments WHERE parent_comment_id = first_reply), '2');
PERFORM pg_temp.expect('its author removes the reply', pg_temp.remove(1, first_reply), 'ok:1');
PERFORM pg_temp.expect('the reply is gone', (SELECT count(*)::text FROM public.post_comments WHERE id = first_reply), '0');
PERFORM pg_temp.expect('both answers stay, at the top level', pg_temp.placed(answer_b, answer_d), '2:0');
PERFORM pg_temp.expect('their text, time, state and English read as before', pg_temp.kept(answer_b) || ' / ' || pg_temp.kept(answer_d), before);
PERFORM pg_temp.expect('the answer to B still names it', (SELECT (reply_to_comment_id = answer_b)::text FROM public.post_comments WHERE id = answer_d), 'true');
PERFORM pg_temp.expect('a member reads both at the top level', pg_temp.member_try(6, format(
  'SELECT count(*) FROM public.post_comments WHERE id IN (%L,%L) AND parent_comment_id IS NULL', answer_b, answer_d)), 'ok:2');
$case$),
(2,'count-minus-one',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('two');
PERFORM pg_temp.expect('three replies counted', pg_temp.counted()::text, '3');
PERFORM pg_temp.expect('its author removes the reply', pg_temp.remove(1, first_reply), 'ok:1');
PERFORM pg_temp.expect('the topic counts one reply fewer', pg_temp.counted()::text, '2');
PERFORM pg_temp.expect('as many as a member reads', pg_temp.member_try(6, format(
  'SELECT count(*) FROM public.post_comments WHERE post_id = %L', pg_temp.id(101))), 'ok:2');
$case$),
(3,'no-notice-no-requeue',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('three');
PERFORM pg_temp.expect('the watcher was told of each reply',
  (SELECT count(*)::text FROM public.notifications WHERE user_id = pg_temp.id(7) AND body LIKE 'followed_post_reply:%'), '3');
-- B's answer gets its English through the worker's two calls; D's keeps waiting.
UPDATE translation_private.public_content_jobs SET available_at = now() + interval '1 day';
UPDATE translation_private.public_content_jobs SET available_at = now() - interval '1 minute'
 WHERE kind = 'comment' AND content_id = answer_b;
j := public.claim_public_content_translation();
PERFORM pg_temp.expect('B''s answer claimed', (j->>'kind')||'|'||(j->>'id'), 'comment|'||answer_b::text);
PERFORM pg_temp.expect('B''s answer translated', public.finish_public_content_translation('comment',(j->>'id')::uuid,(j->>'revision')::bigint,
  (j->>'lease')::uuid,j->>'content','RSP three answer by B, in English')::text, 'true');
PERFORM pg_temp.expect('only D''s answer waits for its English', (SELECT count(*)::text || ':' || coalesce(bool_and(content_id = answer_d)::text, 'none')
  FROM translation_private.public_content_jobs WHERE kind = 'comment' AND content_id IN (answer_b, answer_d)), '1:true');
before := pg_temp.waiting(answer_b, answer_d);
DELETE FROM public.notifications;
PERFORM pg_temp.expect('its author removes the reply', pg_temp.remove(1, first_reply), 'ok:1');
PERFORM pg_temp.expect('both answers stay, at the top level', pg_temp.placed(answer_b, answer_d), '2:0');
PERFORM pg_temp.expect('nobody is told', (SELECT count(*)::text FROM public.notifications), '0');
PERFORM pg_temp.expect('B''s answer keeps its English', (SELECT content_i18n->>'en' FROM public.post_comments WHERE id = answer_b),
  'RSP three answer by B, in English');
PERFORM pg_temp.expect('no translation is queued again or dropped', pg_temp.waiting(answer_b, answer_d), before);
$case$),
(4,'restricted-author',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('four');
n := pg_temp.counted();
INSERT INTO public.suspensions(profile_id, level, reason, started_at) VALUES (pg_temp.id(1), 5, 'RSP scenario restriction', now() - interval '1 day');
PERFORM pg_temp.expect('the restricted account cannot write a reply', pg_temp.member_try(1, format(
  'INSERT INTO public.post_comments(post_id,user_id,content) VALUES (%L,auth.uid(),%L) RETURNING id', pg_temp.id(101), 'RSP four refused reply')),
  'P0001:suspension_active:5:permanent');
PERFORM pg_temp.expect('it still removes its own reply', pg_temp.remove(1, first_reply), 'ok:1');
PERFORM pg_temp.expect('both answers stay, at the top level', pg_temp.placed(answer_b, answer_d), '2:0');
PERFORM pg_temp.expect('the topic counts one reply fewer', (n - pg_temp.counted())::text, '1');
$case$),
(5,'locked-topic',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('five');
n := pg_temp.counted();
PERFORM pg_temp.expect('a moderator closes the topic', pg_temp.mutate(operator, 501, 'set_post_locked',
  jsonb_build_object('post_id', pg_temp.id(101), 'locked', true, 'reason', 'RSP scenario lock')), '{"success": true}');
PERFORM pg_temp.expect('a closed topic takes no reply', pg_temp.member_try(6, format(
  'INSERT INTO public.post_comments(post_id,user_id,content) VALUES (%L,auth.uid(),%L) RETURNING id', pg_temp.id(101), 'RSP five refused reply')),
  'P0001:post_locked');
PERFORM pg_temp.expect('its author removes the reply', pg_temp.remove(1, first_reply), 'ok:1');
PERFORM pg_temp.expect('both answers stay, at the top level', pg_temp.placed(answer_b, answer_d), '2:0');
PERFORM pg_temp.expect('one reply fewer, and still closed',
  (SELECT (n - comment_count)::text || ':' || (locked_at IS NOT NULL)::text FROM public.posts WHERE id = pg_temp.id(101)), '1:true');
$case$),
(6,'hidden-topic',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('six');
PERFORM pg_temp.expect('a moderator hides the topic', pg_temp.mutate(operator, 601, 'takedown_content',
  jsonb_build_object('target_type', 'post', 'target_id', pg_temp.id(101), 'reason', 'RSP scenario topic takedown')),
  '{"data": {"ok": true, "affected": 1}}');
PERFORM pg_temp.expect('a member cannot open it', pg_temp.member_try(6, format(
  'SELECT count(*) FROM public.posts WHERE id = %L', pg_temp.id(101))), 'ok:0');
n := pg_temp.counted();
PERFORM pg_temp.expect('its author removes the reply', pg_temp.remove(1, first_reply), 'ok:1');
PERFORM pg_temp.expect('both answers stay, at the top level', pg_temp.placed(answer_b, answer_d), '2:0');
PERFORM pg_temp.expect('one reply fewer, and still hidden',
  (SELECT (n - comment_count)::text || ':' || status FROM public.posts WHERE id = pg_temp.id(101)), '1:hidden');
$case$),
(7,'hidden-child',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('seven');
PERFORM pg_temp.expect('a moderator hides B''s answer', pg_temp.mutate(operator, 701, 'takedown_content',
  jsonb_build_object('target_type', 'comment', 'target_id', answer_b, 'reason', 'RSP scenario reply takedown')),
  '{"data": {"ok": true, "affected": 1}}');
n := pg_temp.counted();
PERFORM pg_temp.expect('its author removes the reply', pg_temp.remove(1, first_reply), 'ok:1');
PERFORM pg_temp.expect('both answers stay, at the top level', pg_temp.placed(answer_b, answer_d), '2:0');
PERFORM pg_temp.expect('the hidden answer is still hidden', (SELECT status FROM public.post_comments WHERE id = answer_b), 'hidden');
PERFORM pg_temp.expect('a member reads only the other one', pg_temp.member_try(6, format(
  'SELECT string_agg(id::text, %L) FROM public.post_comments WHERE id IN (%L,%L)', ',', answer_b, answer_d)), 'ok:' || answer_d::text);
PERFORM pg_temp.expect('the topic counts one reply fewer', (n - pg_temp.counted())::text, '1');
$case$),
(8,'account-deletion',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('eight');
-- A also answers inside its own thread: the thread once, B once.
own := pg_temp.reply(1, 'RSP eight answer by A', first_reply, first_reply);
extra := pg_temp.reply(1, 'RSP eight answer by A to B', first_reply, answer_b);
n := pg_temp.counted();
-- api/auth/delete-account.js prepares the deletion, sweeps Storage, deletes
-- Auth, sweeps again, then retires the WeChat credential. These fixtures have
-- neither stored objects nor a WeChat credential; the two sweeps are empty.
SET LOCAL ROLE service_role;
j := public.admin_prepare_account_deletion(pg_temp.id(1));
RESET ROLE;
PERFORM pg_temp.expect('deletion ready', j->>'ready', 'true');
UPDATE public.account_deletion_jobs SET stage='storage_deleted',updated_at=now(),last_error=NULL
 WHERE user_id=pg_temp.id(1) AND stage='requested';
DELETE FROM auth.users WHERE id=pg_temp.id(1);
UPDATE public.account_deletion_jobs SET stage='auth_deleted',updated_at=now(),last_error=NULL
 WHERE user_id=pg_temp.id(1) AND stage='storage_deleted';
UPDATE public.account_deletion_jobs SET stage='completed',updated_at=now(),last_error=NULL,completed_at=now(),wechat_openid=NULL
 WHERE user_id=pg_temp.id(1) AND stage='auth_deleted';
PERFORM pg_temp.expect('the deletion ran to its end', (SELECT stage FROM public.account_deletion_jobs WHERE user_id = pg_temp.id(1)), 'completed');
PERFORM pg_temp.expect('the account and all it wrote are gone', (SELECT count(*) FROM public.profiles WHERE id = pg_temp.id(1))::text || ':'
  || (SELECT count(*) FROM public.post_comments WHERE user_id = pg_temp.id(1) OR id IN (first_reply, own, extra))::text, '0:0');
PERFORM pg_temp.expect('what the others wrote stays, at the top level', pg_temp.placed(answer_b, answer_d), '2:0');
PERFORM pg_temp.expect('the answer to B still names it', (SELECT (reply_to_comment_id = answer_b)::text FROM public.post_comments WHERE id = answer_d), 'true');
PERFORM pg_temp.expect('the topic counts three replies fewer', (n - pg_temp.counted())::text, '3');
$case$),
(9,'restored-replies-usable',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('nine');
PERFORM pg_temp.expect('its author removes the reply', pg_temp.remove(1, first_reply), 'ok:1');
PERFORM pg_temp.expect('both answers stay, at the top level', pg_temp.placed(answer_b, answer_d), '2:0');
-- Each of the two is now the reply a thread hangs under.
DELETE FROM public.notifications;
extra := pg_temp.reply(6, 'RSP nine answer to B', answer_b, answer_b);
PERFORM pg_temp.expect('B is told it was answered',
  (SELECT string_agg(right(user_id::text, 1) || ':' || split_part(body, ':', 1), ' ' ORDER BY user_id) FROM public.notifications),
  '2:comment_reply 5:post_comment 7:followed_post_reply');
own := pg_temp.reply(6, 'RSP nine answer to D', answer_d, answer_d);
PERFORM pg_temp.expect('an answer hangs under each', (SELECT count(*)::text FROM public.post_comments
  WHERE (id = extra AND parent_comment_id = answer_b) OR (id = own AND parent_comment_id = answer_d)), '2');
PERFORM pg_temp.expect('a member reports D''s reply', pg_temp.member_try(6, format(
  'WITH filed AS (INSERT INTO public.reports(reporter_id,target_type,target_id,reason,note) VALUES (auth.uid(),%L,%L,%L,%L) RETURNING 1) SELECT count(*) FROM filed',
  'comment', answer_d, 'other', 'RSP scenario report')), 'ok:1');
PERFORM pg_temp.expect('the report holds the reply as it reads', (SELECT count(*)::text || ':'
  || coalesce(bool_and(target_snapshot->>'content' = (SELECT content FROM public.post_comments WHERE id = answer_d))::text, 'none')
  FROM public.reports WHERE reporter_id = pg_temp.id(6) AND target_type = 'comment' AND target_id = answer_d), '1:true');
PERFORM pg_temp.expect('D removes its reply', pg_temp.remove(3, answer_d), 'ok:1');
PERFORM pg_temp.expect('B removes its reply', pg_temp.remove(2, answer_b), 'ok:1');
PERFORM pg_temp.expect('the answers under them stay, at the top level', pg_temp.placed(extra, own), '2:0');
PERFORM pg_temp.expect('the topic counts the two that are left', pg_temp.counted()::text, '2');
$case$),
(10,'topic-delete-cascades',$case$
SELECT * INTO first_reply, answer_b, answer_d FROM pg_temp.thread('ten');
-- A second thread whose first reply its author has already removed.
extra := pg_temp.reply(1, 'RSP ten second reply by A');
own := pg_temp.reply(6, 'RSP ten answer under it', extra, extra);
PERFORM pg_temp.expect('its author removes the second reply', pg_temp.remove(1, extra), 'ok:1');
PERFORM pg_temp.expect('the topic author removes the topic', pg_temp.member_try(5, format(
  'WITH gone AS (DELETE FROM public.posts WHERE id = %L RETURNING 1) SELECT count(*) FROM gone', pg_temp.id(101))), 'ok:1');
PERFORM pg_temp.expect('every reply goes with the topic', (SELECT count(*)::text FROM public.post_comments
  WHERE post_id = pg_temp.id(101) OR id IN (first_reply, answer_b, answer_d, own)), '0');
$case$);

CREATE TEMP TABLE rsp_results(name text, passed boolean, detail text);
DO $run$
DECLARE
  c record;
  passed boolean;
  detail text;
BEGIN
  FOR c IN SELECT * FROM rsp_cases ORDER BY ord LOOP
    passed := false;
    detail := '';
    BEGIN
      EXECUTE 'DO $one$ DECLARE operator constant text := repeat(''b'', 64); first_reply uuid; answer_b uuid; answer_d uuid;'
        ||' own uuid; extra uuid; before text; j jsonb; n integer; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='rsp_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO rsp_results VALUES(c.name,passed,detail);
    RAISE NOTICE 'RSP_CASE|%|pass=%|%', c.name, CASE WHEN passed THEN 't' ELSE 'f' END, detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE
  passed integer;
  total integer;
BEGIN
  SELECT count(*) FILTER (WHERE r.passed),count(*) INTO passed,total FROM rsp_results AS r;
  RAISE NOTICE 'RSP_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF total <> 10 OR passed <> total THEN
    RAISE EXCEPTION 'RSP regression failed';
  END IF;
END
$summary$;
ROLLBACK;
