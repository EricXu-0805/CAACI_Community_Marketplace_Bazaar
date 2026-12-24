-- Disposable PostgreSQL regression: members choose their own email reminders.
-- Run as the local fixture owner. All fixture writes are rolled back.
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('d7200000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'O %: got %, wanted %', label, coalesce(actual,'NULL'), wanted;
  END IF;
END $$;
CREATE FUNCTION pg_temp.member(member integer, enabled boolean) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub',coalesce(pg_temp.id(member)::text,''),true);
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub',pg_temp.id(member),'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM public.set_my_email_reminders(enabled);
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims','{}',true);
  RETURN 'ok';
EXCEPTION WHEN OTHERS THEN
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims','{}',true);
  RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.snapshot() RETURNS jsonb LANGUAGE sql AS $$
SELECT jsonb_agg(to_jsonb(p) || jsonb_build_object('ctid',p.ctid::text) ORDER BY p.id)
  FROM public.profiles p
$$;

INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'reminder-'||n||'@example.invalid','authenticated','authenticated',
  jsonb_build_object('nickname','Reminder member '||n) FROM generate_series(1,3) n;
UPDATE public.profiles SET email_digest_opt_out=false,updated_at='2026-01-01T00:00:00Z'
 WHERE id IN (pg_temp.id(1),pg_temp.id(2),pg_temp.id(3));
-- An existing nickname is unchanged by the preference write.
UPDATE public.profiles SET nickname='admin' WHERE id=pg_temp.id(3);
CREATE TEMP TABLE o_cases(name text PRIMARY KEY, body text NOT NULL);
INSERT INTO o_cases VALUES
('on-off-on',$case$
was := pg_temp.snapshot();
PERFORM pg_temp.expect('already on',pg_temp.member(1,true),'ok');
PERFORM pg_temp.expect('no write',pg_temp.snapshot()::text,was::text);
FOR enabled IN SELECT unnest(ARRAY[false,true]) LOOP
  SELECT to_jsonb(p)-'email_digest_opt_out'-'updated_at',p.ctid::text
    INTO own_before,tid FROM public.profiles p WHERE id=pg_temp.id(1);
  SELECT jsonb_agg(to_jsonb(p)||jsonb_build_object('ctid',p.ctid::text) ORDER BY id)
    INTO others_before FROM public.profiles p WHERE id<>pg_temp.id(1);
  PERFORM pg_temp.expect('switch',pg_temp.member(1,enabled),'ok');
  PERFORM pg_temp.expect('flag',(SELECT email_digest_opt_out::text FROM public.profiles WHERE id=pg_temp.id(1)),(NOT enabled)::text);
  PERFORM pg_temp.expect('caller fields',(SELECT (to_jsonb(p)-'email_digest_opt_out'-'updated_at')::text FROM public.profiles p WHERE id=pg_temp.id(1)),own_before::text);
  PERFORM pg_temp.expect('other profiles',(SELECT jsonb_agg(to_jsonb(p)||jsonb_build_object('ctid',p.ctid::text) ORDER BY id)::text FROM public.profiles p WHERE id<>pg_temp.id(1)),others_before::text);
  PERFORM pg_temp.expect('updated timestamp',(SELECT (updated_at=now())::text FROM public.profiles WHERE id=pg_temp.id(1)),'true');
  PERFORM pg_temp.expect('row updated',(SELECT (ctid::text<>tid)::text FROM public.profiles WHERE id=pg_temp.id(1)),'true');
  was := pg_temp.snapshot();
  PERFORM pg_temp.expect('same choice',pg_temp.member(1,enabled),'ok');
  PERFORM pg_temp.expect('same choice writes nothing',pg_temp.snapshot()::text,was::text);
END LOOP;
$case$),
('no-account',$case$
was := pg_temp.snapshot();
PERFORM pg_temp.expect('no account',pg_temp.member(NULL,false),'42501');
PERFORM pg_temp.expect('profiles unchanged',pg_temp.snapshot()::text,was::text);
$case$),
('null-choice',$case$
was := pg_temp.snapshot();
PERFORM pg_temp.expect('null choice',pg_temp.member(1,NULL),'22023');
PERFORM pg_temp.expect('profiles unchanged',pg_temp.snapshot()::text,was::text);
$case$),
('execute-grants',$case$
PERFORM pg_temp.expect('function exists',(to_regprocedure('public.set_my_email_reminders(boolean)') IS NOT NULL)::text,'true');
-- The local PG17 image cannot execute a function with refused EXECUTE. Check its ACL instead.
PERFORM pg_temp.expect('anonymous',has_function_privilege('anon','public.set_my_email_reminders(boolean)','EXECUTE')::text,'false');
PERFORM pg_temp.expect('service role',has_function_privilege('service_role','public.set_my_email_reminders(boolean)','EXECUTE')::text,'false');
PERFORM pg_temp.expect('member',has_function_privilege('authenticated','public.set_my_email_reminders(boolean)','EXECUTE')::text,'true');
$case$),
('restricted-account',$case$
FOR level IN 2..5 LOOP
  INSERT INTO public.suspensions(profile_id,level,reason,started_at,ends_at)
    VALUES(pg_temp.id(1),level,'Reminder fixture',now()-interval '1 day',NULL);
  PERFORM pg_temp.expect('restricted fixture',public.is_posting_allowed(pg_temp.id(1))::text,'false');
  PERFORM pg_temp.expect('off',pg_temp.member(1,false),'ok');
  PERFORM pg_temp.expect('off stored',(SELECT email_digest_opt_out::text FROM public.profiles WHERE id=pg_temp.id(1)),'true');
  PERFORM pg_temp.expect('on',pg_temp.member(1,true),'ok');
  DELETE FROM public.suspensions WHERE profile_id=pg_temp.id(1);
END LOOP;
$case$),
('existing-nickname',$case$
PERFORM pg_temp.expect('off',pg_temp.member(3,false),'ok');
PERFORM pg_temp.expect('on',pg_temp.member(3,true),'ok');
PERFORM pg_temp.expect('nickname',(SELECT nickname FROM public.profiles WHERE id=pg_temp.id(3)),'admin');
$case$);

CREATE TEMP TABLE o_results(name text, passed boolean, detail text);
DO $cases$
DECLARE c record; passed boolean; detail text;
BEGIN
  FOR c IN SELECT * FROM o_cases ORDER BY name LOOP
    passed := false; detail := '';
    BEGIN
      EXECUTE 'DO $case$ DECLARE was jsonb; own_before jsonb; others_before jsonb; tid text; enabled boolean; level integer; BEGIN '||c.body||' END $case$';
      passed := true;
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='case rollback';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
      WHEN OTHERS THEN detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO o_results VALUES(c.name,passed,detail);
  END LOOP;
END
$cases$;
SELECT 'O_CASE|'||name||'|'||CASE WHEN passed THEN 'PASS' ELSE 'FAIL' END||'|'||detail
  FROM o_results ORDER BY name;
DO $result$
BEGIN
  IF EXISTS(SELECT 1 FROM o_results WHERE NOT passed) THEN
    RAISE EXCEPTION 'email_reminder_switch_regression_failed';
  END IF;
END
$result$;
ROLLBACK;
