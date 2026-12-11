-- Disposable L-SQL only. Never run this write regression on a hosted database.
-- Each scenario rolls back; denied EXECUTE is checked through the catalog here.
-- Actual denied calls run only on stock PostgreSQL in community-campus-manual.test.mjs.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '900s';
SET LOCAL search_path = pg_catalog, public;

INSERT INTO public.moderation_keywords(keyword) VALUES ('campusmanualblockedmarker');
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1207-2026-4000-8000-' || lpad(n::text,12,'0'))::uuid $$;
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data) VALUES
 (pg_temp.id(4),'ev-4@example.invalid','authenticated','authenticated',jsonb_build_object('nickname','CAMPUSD moderator'));
INSERT INTO public.profiles(id,nickname,email) VALUES (pg_temp.id(4),'CAMPUSD moderator','ev-4@example.invalid')
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;
INSERT INTO public.admin_tokens(id,token_hash,admin_id,admin_name,admin_email,role,expires_at,revoked_at,created_by) VALUES
 (pg_temp.id(92),repeat('b',64),pg_temp.id(4),'CAMPUSD Operator','ev-4@example.invalid','operator',now()+interval '30 days',NULL,pg_temp.id(4));
CREATE FUNCTION pg_temp.seed(n integer, starts timestamptz DEFAULT date_trunc('second',now())+interval '3 days',
  ends timestamptz DEFAULT date_trunc('second',now())+interval '3 days 2 hours', count integer DEFAULT 1)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.community_events (id,source_type,source_key,organizer_name,title_en,starts_at,ends_at,
    occurrence_count,page_url,registration_mode,location)
  VALUES (pg_temp.id(n),'campus','3715/'||(90000000+n),'Synthetic calendar','Synthetic campus gathering '||n,
    starts,ends,count,'https://calendars.illinois.edu/detail/3715/'||(90000000+n),'calendar_page','Synthetic public hall')
$$;
CREATE FUNCTION pg_temp.caaci(n integer) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.community_events (id,source_type,source_key,title,starts_at,page_url,registration_mode,last_seen_at)
  VALUES (pg_temp.id(n),'caaci',pg_temp.id(9000+n)::text,'Synthetic CAACI night',now()+interval '3 days',
    'https://caaciorg.com/events/#ev-welcome-night','info_only',now())
$$;
CREATE FUNCTION pg_temp.row(starts timestamptz, ends timestamptz, extra jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('title_en','Synthetic campus gathering','starts_at',starts,'ends_at',ends,'all_day',false,
    'occurrence_count',1,'location','Synthetic public hall','source_updated_at',NULL,'content_hash',repeat('a',64),
    'review_flag',NULL) || extra
$$;
CREATE FUNCTION pg_temp.import(key text, payload jsonb, organizer text DEFAULT 'Synthetic calendar') RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE answer jsonb;
BEGIN
  SET LOCAL ROLE service_role;
  answer := public.import_campus_event(key, organizer, payload, pg_temp.id(4));
  RESET ROLE;
  RETURN answer;
END
$$;
CREATE FUNCTION pg_temp.begin(n integer) RETURNS text LANGUAGE plpgsql AS $$
DECLARE answer text;
BEGIN
  SET LOCAL ROLE service_role;
  answer := public.begin_campus_event_refresh(pg_temp.id(n));
  RESET ROLE;
  RETURN answer;
END
$$;
CREATE FUNCTION pg_temp.check(n integer, outcome text, payload jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE target uuid := pg_temp.id(n); answer jsonb;
BEGIN
  SET LOCAL ROLE service_role;
  answer := public.apply_campus_event_check(target, outcome, payload);
  RESET ROLE;
  RETURN answer;
END
$$;
CREATE FUNCTION pg_temp.read(target uuid) RETURNS text LANGUAGE plpgsql AS $$
DECLARE answer text;
BEGIN
  SET LOCAL ROLE anon;
  answer := coalesce((public.community_campus_event_checked_at(target) = now())::text, 'null');
  RESET ROLE;
  RETURN answer;
END
$$;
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
CREATE FUNCTION pg_temp.state(target uuid) RETURNS text LANGUAGE sql AS $$
  SELECT availability||':'||missing_checks FROM public.community_events WHERE id = target
$$;
CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'CAMPUSD scenario %: got %, wanted %',label,coalesce(actual,'NULL'),wanted;
  END IF;
END
$$;
CREATE FUNCTION pg_temp.fail(statement text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE statement;
  RETURN 'accepted';
EXCEPTION WHEN OTHERS THEN
  RESET ROLE;
  RETURN SQLSTATE||':'||SQLERRM;
END
$$;

CREATE TEMP TABLE campusd_cases(ord integer, name text, statement text);
INSERT INTO campusd_cases VALUES
(1,'import-new',$case$
  made := pg_temp.import('3715/90000001',pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours'));
  target := (made->>'event_id')::uuid;
  PERFORM pg_temp.expect('created',made->>'created','true');
  PERFORM pg_temp.expect('state',pg_temp.state(target),'visible:0');
  PERFORM pg_temp.expect('row',(SELECT source_type||'|'||page_url||'|'||registration_mode||'|'||organizer_name||'|'||
      (title IS NULL)::text||'|'||(summary IS NULL)::text||'|'||(created_by = pg_temp.id(4))::text||'|'||
      (first_seen_at = now() AND last_seen_at = now() AND last_checked_at = now())::text
    FROM public.community_events WHERE id = target),
    'campus|https://calendars.illinois.edu/detail/3715/90000001|calendar_page|Synthetic calendar|true|true|true|true');
  PERFORM pg_temp.expect('detail',pg_temp.read(target),'true');
$case$),
(2,'import-again',$case$
  made := pg_temp.import('3715/90000001',pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours'));
  target := (made->>'event_id')::uuid;
  made := pg_temp.import('3715/90000001',pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
    '{"title_en":"Synthetic renamed gathering"}'));
  PERFORM pg_temp.expect('again',(made->>'created')||'|'||((made->>'event_id')::uuid = target)::text||'|'||
    (SELECT title_en FROM public.community_events WHERE id = target),'false|true|Synthetic campus gathering');
  UPDATE public.community_events SET availability='hidden',hidden_reason='admin' WHERE id = target;
  made := pg_temp.import('3715/90000001',pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours'));
  PERFORM pg_temp.expect('hidden',(made->>'created')||'|'||(SELECT availability||':'||hidden_reason
    FROM public.community_events WHERE id = target),'false|hidden:admin');
$case$),
(3,'import-refusals',$case$
  walk := pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())-interval '3 hours',date_trunc('second',now())-interval '1 hour')))
    ||','||left(pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
        '{"title_en":"Synthetic campusmanualblockedmarker gathering"}'))),35)
    ||','||left(pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
        '{"location":"campusmanualblockedmarker hall"}'))),38)
    ||','||pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
        '{"starts_at":"not-a-time"}')))
    ||','||pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
        '{"organizer_name":"Synthetic organizer"}')))
    ||','||pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row('2027-01-15T05:00:00Z','2027-01-16T05:00:00Z','{"all_day":true}')))
    ||','||pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '2 days')))
    ||','||pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
        '{"starts_at":null}')))
    ||','||pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
        '{"ends_at":"infinity"}')))
    ||','||pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
        '{"occurrence_count":0}')))
    ||','||pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
        jsonb_build_object('location',repeat('L',161)))))
    ||','||left(pg_temp.fail(format('SELECT pg_temp.import(%L,%L::jsonb,%L)','3715/90000001',
      pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours'),'X')),5);
  PERFORM pg_temp.expect('refusals',walk,
    '22023:campus_import_ended,22023:moderation_block:event_title:,22023:moderation_block:event_location:,'||
    '22023:campus_import_invalid,22023:campus_import_invalid,22023:campus_import_invalid,22023:campus_import_invalid,'||
    '22023:campus_import_invalid,22023:campus_import_invalid,22023:campus_import_invalid,22023:campus_import_invalid,23514');
  PERFORM pg_temp.expect('rows',(SELECT count(*)::text FROM public.community_events WHERE source_type='campus'),'0');
$case$),
(4,'import-all-day-dst',$case$
  made := pg_temp.import('3715/90000001',pg_temp.row('2027-03-14T06:00:00Z','2027-03-15T05:00:00Z','{"all_day":true}'));
  PERFORM pg_temp.expect('created',(made->>'created')||'|'||(SELECT all_day::text FROM public.community_events
    WHERE id=(made->>'event_id')::uuid),'true|true');
$case$),
(5,'begin-refresh',$case$
  PERFORM pg_temp.seed(1);
  walk := pg_temp.begin(1);
  walk := walk||'|'||(SELECT (last_checked_at = now())::text FROM public.community_events WHERE id=pg_temp.id(1));
  walk := walk||'|'||pg_temp.fail('SELECT pg_temp.begin(1)');
  UPDATE public.community_events SET last_checked_at=now()-interval '59 seconds' WHERE id=pg_temp.id(1);
  walk := walk||'|'||pg_temp.fail('SELECT pg_temp.begin(1)');
  UPDATE public.community_events SET last_checked_at=now()-interval '61 seconds' WHERE id=pg_temp.id(1);
  walk := walk||'|'||pg_temp.begin(1);
  PERFORM pg_temp.seed(2,date_trunc('second',now())-interval '2 hours',date_trunc('second',now())-interval '1 minute');
  walk := walk||'|'||pg_temp.fail('SELECT pg_temp.begin(2)');
  PERFORM pg_temp.caaci(3);
  walk := walk||'|'||pg_temp.fail('SELECT pg_temp.begin(3)');
  PERFORM pg_temp.seed(4);
  UPDATE public.community_events SET availability='hidden',hidden_reason='admin' WHERE id=pg_temp.id(4);
  walk := walk||'|'||pg_temp.begin(4);
  PERFORM pg_temp.expect('begin',walk,'3715/90000001|true|55000:campus_refresh_too_soon|55000:campus_refresh_too_soon|'||
    '3715/90000001|55000:campus_refresh_ended|22023:campus_refresh_event_invalid|3715/90000004');
$case$),
(6,'not-found-no-hide',$case$
  PERFORM pg_temp.seed(1);
  made := pg_temp.check(1,'not_found');
  walk := pg_temp.state(pg_temp.id(1));
  before_row := to_jsonb((SELECT missing_since = now() FROM public.community_events WHERE id=pg_temp.id(1)));
  UPDATE public.community_events SET missing_since=now()-interval '13 hours' WHERE id=pg_temp.id(1);
  made := pg_temp.check(1,'not_found');
  walk := walk||','||pg_temp.state(pg_temp.id(1));
  before_row := before_row||to_jsonb((SELECT missing_since = now()-interval '13 hours' FROM public.community_events WHERE id=pg_temp.id(1)));
  UPDATE public.community_events SET missing_since=now()-interval '3 days' WHERE id=pg_temp.id(1);
  made := pg_temp.check(1,'not_found');
  walk := walk||','||pg_temp.state(pg_temp.id(1));
  before_row := before_row||to_jsonb((SELECT missing_since = now()-interval '3 days' FROM public.community_events WHERE id=pg_temp.id(1)));
  PERFORM pg_temp.expect('walk',walk,'visible:1,visible:1,visible:1');
  PERFORM pg_temp.expect('since',before_row::text,'[true, true, true]');
  PERFORM pg_temp.seed(2);
  UPDATE public.community_events SET availability='hidden',hidden_reason='admin' WHERE id=pg_temp.id(2);
  made := pg_temp.check(2,'not_found');
  PERFORM pg_temp.expect('hidden',(SELECT availability||':'||hidden_reason||':'||missing_checks
    FROM public.community_events WHERE id=pg_temp.id(2)),'hidden:admin:1');
$case$),
(7,'moderator-hide-after-404',$case$
  PERFORM pg_temp.seed(1);
  made := pg_temp.check(1,'not_found');
  UPDATE public.community_events SET missing_since=now()-interval '13 hours' WHERE id=pg_temp.id(1);
  made := pg_temp.check(1,'not_found');
  PERFORM pg_temp.expect('hide',pg_temp.mutate(repeat('b',64),701,'hide_event',
    jsonb_build_object('event_id',pg_temp.id(1),'reason','CAMPUSD scenario takedown')),'{"success": true}');
  PERFORM pg_temp.expect('hidden',(SELECT availability||':'||hidden_reason||':'||missing_checks
    FROM public.community_events WHERE id=pg_temp.id(1)),'hidden:admin:1');
  PERFORM pg_temp.expect('unhide',pg_temp.mutate(repeat('b',64),702,'unhide_event',
    jsonb_build_object('event_id',pg_temp.id(1),'reason','CAMPUSD scenario lift')),'{"success": true}');
  PERFORM pg_temp.expect('visible',pg_temp.state(pg_temp.id(1)),'visible:1');
$case$),
(8,'not-found-then-ok',$case$
  PERFORM pg_temp.seed(1);
  made := pg_temp.check(1,'not_found');
  made := pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours'));
  PERFORM pg_temp.expect('ok',(SELECT availability||':'||missing_checks||'|'||(missing_since IS NULL)::text||'|'||
    (last_seen_at = now())::text FROM public.community_events WHERE id=pg_temp.id(1)),'visible:0|true|true');
$case$),
(9,'series-roll-clears',$case$
  PERFORM pg_temp.seed(1,date_trunc('second',now())-interval '1 day',date_trunc('second',now())+interval '2 days',3);
  UPDATE public.community_events SET previous_starts_at=now()-interval '5 days',schedule_changed_at=now()-interval '4 days'
   WHERE id=pg_temp.id(1);
  turn := (SELECT revision FROM public.community_events WHERE id=pg_temp.id(1));
  made := pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now()),date_trunc('second',now())+interval '2 days','{"occurrence_count":3}'));
  PERFORM pg_temp.expect('series',(SELECT (previous_starts_at IS NULL)::text||':'||(schedule_changed_at IS NULL)::text||':'||
    coalesce(review_flag,'none')||':'||(revision = turn + 1)::text FROM public.community_events WHERE id=pg_temp.id(1)),
    'true:true:none:true');
$case$),
(10,'series-ended-keeps-start',$case$
  PERFORM pg_temp.seed(1,date_trunc('second',now())-interval '3 hours',date_trunc('second',now())-interval '1 hour',2);
  turn := (SELECT revision FROM public.community_events WHERE id=pg_temp.id(1));
  made := pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now())-interval '3 days',date_trunc('second',now())-interval '1 hour',
    '{"occurrence_count":2}'));
  PERFORM pg_temp.expect('kept',(SELECT (starts_at = date_trunc('second',now())-interval '3 hours')::text||':'||
    (previous_starts_at IS NULL)::text||':'||coalesce(review_flag,'none')||':'||(revision = turn)::text
    FROM public.community_events WHERE id=pg_temp.id(1)),'true:true:none:true');
$case$),
(11,'real-move-near-start',$case$
  PERFORM pg_temp.seed(1,date_trunc('second',now())+interval '5 days',date_trunc('second',now())+interval '5 days 2 hours');
  made := pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now())+interval '1 day',date_trunc('second',now())+interval '1 day 2 hours'));
  PERFORM pg_temp.expect('moved',(SELECT (previous_starts_at=date_trunc('second',now())+interval '5 days')::text||':'||review_flag
    FROM public.community_events WHERE id=pg_temp.id(1)),'true:source_time_changed_near_start');
$case$),
(12,'title-filtered',$case$
  PERFORM pg_temp.seed(1);
  made := pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
    '{"title_en":"Synthetic campusmanualblockedmarker gathering"}'));
  PERFORM pg_temp.expect('blocked',(made->>'rejected')||'|'||(SELECT title_en FROM public.community_events WHERE id=pg_temp.id(1)),
    'true|Synthetic campus gathering 1');
  made := pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
    '{"title_en":"Synthetic clean gathering"}'));
  PERFORM pg_temp.expect('clean',(made->>'rejected')||'|'||(SELECT title_en FROM public.community_events WHERE id=pg_temp.id(1)),
    'false|Synthetic clean gathering');
$case$),
(13,'refusal-keeps-last-seen',$case$
  PERFORM pg_temp.seed(1);
  UPDATE public.community_events SET last_seen_at=now()-interval '1 day',missing_checks=1,missing_since=now()-interval '2 hours'
   WHERE id=pg_temp.id(1);
  made := pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now())+interval '3 days',date_trunc('second',now())+interval '3 days 2 hours',
    '{"location":"campusmanualblockedmarker hall"}'));
  PERFORM pg_temp.expect('refused',(made->>'rejected')||'|'||(SELECT (last_seen_at = now()-interval '1 day')::text||'|'||
    (last_checked_at = now())::text||'|'||missing_checks||'|'||(missing_since IS NULL)::text
    FROM public.community_events WHERE id=pg_temp.id(1)),'true|true|true|0|true');
$case$),
(14,'bad-types-rejected',$case$
  PERFORM pg_temp.seed(1);
  before_row := (SELECT jsonb_build_object('t',title_en,'s',starts_at,'e',ends_at,'a',all_day,'c',occurrence_count,'l',location)
    FROM public.community_events WHERE id=pg_temp.id(1));
  walk := (pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now())+interval '4 days',date_trunc('second',now())+interval '4 days 2 hours',
        '{"starts_at":"not-a-time"}'))->>'rejected')
    ||','||(pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now())+interval '4 days',date_trunc('second',now())+interval '4 days 2 hours',
        '{"occurrence_count":1.5}'))->>'rejected')
    ||','||(pg_temp.check(1,'ok',pg_temp.row(date_trunc('second',now())+interval '4 days',date_trunc('second',now())+interval '4 days 2 hours',
        '{"all_day":"maybe"}'))->>'rejected')
    ||','||(pg_temp.check(1,'ok',pg_temp.row('2027-02-01T18:30:00Z','2027-02-01T20:00:00Z','{"all_day":true}'))->>'rejected');
  PERFORM pg_temp.expect('rejected',walk,'true,true,true,true');
  PERFORM pg_temp.expect('unchanged',((SELECT jsonb_build_object('t',title_en,'s',starts_at,'e',ends_at,'a',all_day,
    'c',occurrence_count,'l',location) FROM public.community_events WHERE id=pg_temp.id(1)) = before_row)::text,'true');
$case$),
(15,'detail-line',$case$
  PERFORM pg_temp.seed(1);
  PERFORM pg_temp.seed(2);
  PERFORM pg_temp.seed(3,date_trunc('second',now())-interval '181 days 2 hours',date_trunc('second',now())-interval '181 days');
  UPDATE public.community_events SET availability='hidden',hidden_reason='admin' WHERE id=pg_temp.id(2);
  UPDATE public.community_events SET last_seen_at=now() WHERE source_type='campus';
  PERFORM pg_temp.caaci(5);
  walk := pg_temp.read(pg_temp.id(1))||','||pg_temp.read(pg_temp.id(2))||','||pg_temp.read(pg_temp.id(3))||','||
    pg_temp.read(pg_temp.id(5))||','||pg_temp.read(pg_temp.id(99));
  PERFORM pg_temp.expect('detail',walk,'true,null,null,null,null');
$case$),
(16,'function-contract',$case$
  PERFORM pg_temp.expect('claim',(pg_catalog.to_regprocedure('public.claim_campus_event_checks(integer)') IS NULL)::text,'true');
  PERFORM pg_temp.expect('attributes',(SELECT count(*)::text FROM pg_catalog.pg_proc AS p
    WHERE p.oid IN (
      'public.import_campus_event(text,text,jsonb,uuid)'::regprocedure,
      'public.begin_campus_event_refresh(uuid)'::regprocedure,
      'public.apply_campus_event_check(uuid,text,jsonb)'::regprocedure,
      'public.community_campus_event_checked_at(uuid)'::regprocedure)
    AND p.prosecdef AND NOT p.proisstrict),'4');
  PERFORM pg_temp.expect('execute',(SELECT string_agg(roles.role_name||':'||routines.label,','
      ORDER BY roles.role_name,routines.label)
    FROM unnest(ARRAY['anon','authenticated','service_role']) AS roles(role_name)
    CROSS JOIN (VALUES ('import','public.import_campus_event(text,text,jsonb,uuid)'),
      ('begin','public.begin_campus_event_refresh(uuid)'),
      ('apply','public.apply_campus_event_check(uuid,text,jsonb)'),
      ('read','public.community_campus_event_checked_at(uuid)')) AS routines(label,signature)
    WHERE pg_catalog.has_function_privilege(roles.role_name,routines.signature,'EXECUTE')),
    'anon:read,authenticated:read,service_role:apply,service_role:begin,service_role:import');
$case$);

CREATE TEMP TABLE campusd_results(name text, passed boolean, detail text);
DO $run$
DECLARE c record; passed boolean; detail text;
BEGIN
  FOR c IN SELECT * FROM campusd_cases ORDER BY ord LOOP
    passed := false;
    detail := '';
    BEGIN
      DELETE FROM public.community_events WHERE source_type='campus';
      EXECUTE 'DO $one$ DECLARE made jsonb; before_row jsonb; walk text := ''''; target uuid; turn integer; BEGIN '
        ||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='campusd_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO campusd_results VALUES(c.name,passed,detail);
    RAISE NOTICE 'CAMPUSD_CASE|%|pass=%|%',c.name,CASE WHEN passed THEN 't' ELSE 'f' END,detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE total integer; passed integer;
BEGIN
  SELECT count(*),count(*) FILTER (WHERE r.passed) INTO total,passed FROM campusd_results AS r;
  RAISE NOTICE 'CAMPUSD_TOTAL|cases=%|pass=%|fail=%',total,passed,total-passed;
  IF total <> (SELECT count(*) FROM campusd_cases) OR passed <> total THEN
    RAISE EXCEPTION 'CAMPUSD regression failed: %/%',passed,total;
  END IF;
END
$summary$;
ROLLBACK;
