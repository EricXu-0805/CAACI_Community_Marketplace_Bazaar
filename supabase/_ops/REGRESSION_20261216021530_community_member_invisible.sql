-- Disposable L-SQL only: never run this write regression on a hosted database.
-- Every case, including a success, rolls back its own subtransaction.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '900s';
SET LOCAL search_path = pg_catalog, public;

-- Migration E (20261216021530): member events drop every Default_Ignorable code point but U+FEFF.
-- A new code point must take the path U+200B, a code point of the old class, takes.
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1216-2026-4000-8000-' || lpad(n::text,12,'0'))::uuid $$;

-- One statement as a signed-in member; returns its single value as text.
CREATE FUNCTION pg_temp.as_member(member integer, statement text) RETURNS text LANGUAGE plpgsql AS $$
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
  RETURN answer;
END
$$;
CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'EINV scenario %: got %, wanted %', label, coalesce(actual, 'NULL'), wanted;
  END IF;
END
$$;
CREATE FUNCTION pg_temp.create_sql(n integer, place text DEFAULT 'ARC', title text DEFAULT 'EINV badminton',
  details text DEFAULT 'EINV event details')
RETURNS text LANGUAGE sql AS $$
  SELECT format($q$SELECT public.create_member_event(%L,%L,%L,
    jsonb_build_object('starts_at',now()+interval '2 days','location',%L))$q$,
    pg_temp.id(n),title,details,place)
$$;
-- 'stored:' and what the member's statement returned, or the error.
CREATE FUNCTION pg_temp.member_value(statement text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN 'stored:' || coalesce(pg_temp.as_member(1, statement), '<null>');
EXCEPTION WHEN OTHERS THEN
  RESET ROLE;
  RETURN SQLSTATE||':'||SQLERRM;
END
$$;
CREATE FUNCTION pg_temp.constraint_error(statement text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  constraint_name text;
BEGIN
  EXECUTE statement;
  RETURN 'accepted';
EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS constraint_name = CONSTRAINT_NAME;
  RETURN SQLSTATE||':'||constraint_name;
END
$$;
-- One write of value by member 1, then rolled back: the error, or 'stored:' and what was stored.
-- kind: title (create_member_event's title_in, which is also the topic title the guard checks),
-- location, note (a status note on a fresh event) or details (the topic body).
CREATE FUNCTION pg_temp.outcome(kind text, value text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  made jsonb;
  answer text;
BEGIN
  BEGIN
    IF kind = 'note' THEN
      made := pg_temp.as_member(1, pg_temp.create_sql(301))::jsonb;
      answer := pg_temp.member_value(format('UPDATE public.community_events SET status_note=%L WHERE id=%L RETURNING status_note',
        value, made->>'event_id'));
    ELSE
      answer := pg_temp.member_value(CASE kind
        WHEN 'title' THEN pg_temp.create_sql(301, 'ARC', value)
        WHEN 'location' THEN pg_temp.create_sql(301, value)
        WHEN 'details' THEN pg_temp.create_sql(301, 'ARC', 'EINV badminton', value)
      END);
      IF answer LIKE 'stored:%' THEN
        answer := 'stored:' || coalesce(CASE kind
          WHEN 'title' THEN (SELECT post.title FROM public.posts AS post WHERE post.id = pg_temp.id(301))
          WHEN 'location' THEN (SELECT event.location FROM public.community_events AS event
                                 WHERE event.source_type = 'member' AND event.discussion_post_id = pg_temp.id(301))
          WHEN 'details' THEN (SELECT post.content FROM public.posts AS post WHERE post.id = pg_temp.id(301))
        END, '<null>');
      END IF;
    END IF;
    RAISE EXCEPTION USING ERRCODE = 'ZX002', MESSAGE = answer;
  EXCEPTION WHEN SQLSTATE 'ZX002' THEN
    RETURN SQLERRM;
  END;
END
$$;
-- Each code point, written between prefix and suffix into each kind, takes the path U+200B takes:
-- the same error, or the same stored value with the code point where U+200B stood.
CREATE FUNCTION pg_temp.same_path(label text, codes integer[], probes text[]) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  i integer;
  code integer;
  wanted text;
BEGIN
  FOR i IN 1 .. pg_catalog.array_length(probes, 1) LOOP
    wanted := pg_temp.outcome(probes[i][1], probes[i][2] || chr(8203) || probes[i][3]);
    FOREACH code IN ARRAY codes LOOP
      PERFORM pg_temp.expect(format('%s %s %s U+%s', label, probes[i][1], probes[i][2], upper(to_hex(code))),
        translate(pg_temp.outcome(probes[i][1], probes[i][2] || chr(code) || probes[i][3]), chr(code), chr(8203)), wanted);
    END LOOP;
  END LOOP;
END
$$;

INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data) VALUES
 (pg_temp.id(1),'einv-member@example.invalid','authenticated','authenticated',jsonb_build_object('nickname','EINV member'));
INSERT INTO public.profiles(id,nickname,email) VALUES (pg_temp.id(1),'EINV member','einv-member@example.invalid')
ON CONFLICT (id) DO UPDATE SET nickname=excluded.nickname,email=excluded.email;
UPDATE public.profiles SET is_illini_verified=true WHERE id=pg_temp.id(1);

CREATE TEMP TABLE einv_cases(ord integer, name text, statement text);
INSERT INTO einv_cases VALUES
(1,'new-034F',$case$PERFORM pg_temp.same_path('new-034F', ARRAY[847], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(2,'new-061C',$case$PERFORM pg_temp.same_path('new-061C', ARRAY[1564], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(3,'new-115F',$case$PERFORM pg_temp.same_path('new-115F', ARRAY[4447,4448], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(4,'new-17B4',$case$PERFORM pg_temp.same_path('new-17B4', ARRAY[6068,6069], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(5,'new-180B',$case$PERFORM pg_temp.same_path('new-180B', ARRAY[6155,6157], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(6,'new-180F',$case$PERFORM pg_temp.same_path('new-180F', ARRAY[6159], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(7,'new-2065',$case$PERFORM pg_temp.same_path('new-2065', ARRAY[8293], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(8,'new-206A',$case$PERFORM pg_temp.same_path('new-206A', ARRAY[8298,8303], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(9,'new-3164',$case$PERFORM pg_temp.same_path('new-3164', ARRAY[12644], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(10,'new-FE00',$case$PERFORM pg_temp.same_path('new-FE00', ARRAY[65024,65039], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(11,'new-FFA0',$case$PERFORM pg_temp.same_path('new-FFA0', ARRAY[65440], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(12,'new-FFF0',$case$PERFORM pg_temp.same_path('new-FFF0', ARRAY[65520,65528], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(13,'new-1BCA0',$case$PERFORM pg_temp.same_path('new-1BCA0', ARRAY[113824,113827], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(14,'new-1D173',$case$PERFORM pg_temp.same_path('new-1D173', ARRAY[119155,119162], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(15,'new-E0000',$case$PERFORM pg_temp.same_path('new-E0000', ARRAY[917504,921599], ARRAY[['title','',''],['location','',''],['note','',''],['details','','']]);$case$),
(16,'new-split-wording',$case$PERFORM pg_temp.same_path('new-split-wording', ARRAY[847,1564,4447,4448,6068,6069,6155,6157,6159,8293,8298,8303,12644,65024,65039,65440,65520,65528,113824,113827,119155,119162,917504,921599], ARRAY[['location','hos','ted by'],['title','hos','ted by'],['title','官','方'],['note','hos','ted by'],['details','htt','ps://example.test']]);$case$),
(17,'neighbours-kept',$case$FOREACH cp IN ARRAY ARRAY[6154,8304,65040,65441,65529,113828,119154,119163,921600] LOOP
  PERFORM pg_temp.expect('kept U+'||upper(to_hex(cp)), pg_temp.outcome('location', 'A'||chr(cp)||'B'), 'stored:A'||chr(cp)||'B');
END LOOP;$case$),
(18,'feff-is-space',$case$PERFORM pg_temp.expect('U+FEFF is whitespace', pg_temp.outcome('location', 'A'||chr(65279)||'B'), 'stored:A B');$case$),
(19,'old-21',$case$PERFORM pg_temp.same_path('old-21', ARRAY[173,6158,8203,8204,8205,8206,8207,8234,8235,8236,8237,8238,8288,8289,8290,8291,8292,8294,8295,8296,8297], ARRAY[['location','',''],['location','A','B'],['title','',''],['note','','']]);
PERFORM pg_temp.expect('Z between letters', pg_temp.outcome('location', 'A'||chr(173)||'B'), 'stored:AB');$case$),
(20,'non-member-rows',$case$INSERT INTO public.community_event_partners(id,slug,name_zh,name_en,consent_ref,consent_recorded_on,contact_role,allowed_link_hosts) VALUES
 (pg_temp.id(41),'einv-club','EINV 社团','EINV Club','EINV-CONSENT-001','2026-11-01','President',ARRAY['club.example.test']);
INSERT INTO public.community_events(id,source_type,source_key,title,starts_at,page_url,registration_mode,location) VALUES
 (pg_temp.id(51),'caaci',pg_temp.id(9001)::text,'EINV night',now()+interval '3 days','https://caaciorg.com/events/#einv-night','info_only','ARC'||chr(847));
INSERT INTO public.community_events(id,source_type,source_key,partner_id,consent_ref,title,summary,starts_at,page_url,registration_mode,location) VALUES
 (pg_temp.id(52),'partner','einv-club|https://club.example.test/meet',pg_temp.id(41),'EINV-CONSENT-001','EINV 聚会','EINV meetup.',
  now()+interval '3 days','https://club.example.test/meet','info_only','ARC'||chr(917504));
INSERT INTO public.community_events(id,source_type,source_key,organizer_name,title_en,starts_at,ends_at,occurrence_count,page_url,registration_mode,location) VALUES
 (pg_temp.id(53),'campus','3715/90000053','Synthetic calendar','Synthetic campus gathering',now()+interval '3 days',now()+interval '3 days 2 hours',1,
  'https://calendars.illinois.edu/detail/3715/90000053','calendar_page','Hall'||chr(65024));
PERFORM pg_temp.expect('caaci place', (SELECT location FROM public.community_events WHERE id=pg_temp.id(51)), 'ARC'||chr(847));
PERFORM pg_temp.expect('partner place', (SELECT location FROM public.community_events WHERE id=pg_temp.id(52)), 'ARC'||chr(917504));
PERFORM pg_temp.expect('campus place', (SELECT location FROM public.community_events WHERE id=pg_temp.id(53)), 'Hall'||chr(65024));$case$),
(21,'constraint-direct',$case$ALTER TABLE public.community_events DISABLE TRIGGER community_events_member_guard;
PERFORM pg_temp.expect('independent member shape', pg_temp.constraint_error(format($q$INSERT INTO public.community_events(source_type,source_key,organizer_user_id,starts_at,location,status_note,registration_mode)
 VALUES('member',%L,%L,now()+interval '1 day',chr(917569)||'ARC',NULL,'discussion')$q$,pg_temp.id(306)::text,pg_temp.id(1))), '23514:community_events_member_shape');$case$);
CREATE TEMP TABLE einv_results(name text, passed boolean, detail text);
DO $run$
DECLARE
  c record;
  passed boolean;
  detail text;
BEGIN
  FOR c IN SELECT * FROM einv_cases ORDER BY ord LOOP
    passed := false;
    detail := '';
    BEGIN
      UPDATE private.community_member_event_config SET enabled=true WHERE singleton;
      EXECUTE 'DO $one$ DECLARE cp integer; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='einv_rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      passed := true;
    WHEN OTHERS THEN
      detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO einv_results VALUES(c.name,passed,detail);
    RAISE NOTICE 'EINV_CASE|%|pass=%|%', c.name, CASE WHEN passed THEN 't' ELSE 'f' END, detail;
  END LOOP;
END
$run$;
DO $summary$
DECLARE
  passed integer;
  total integer;
BEGIN
  SELECT count(*) FILTER (WHERE r.passed),count(*) INTO passed,total FROM einv_results AS r;
  RAISE NOTICE 'EINV_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF (SELECT enabled FROM private.community_member_event_config WHERE singleton) THEN
    RAISE EXCEPTION 'EINV regression leaked switch state';
  END IF;
  IF total <> 21 OR passed <> total THEN
    RAISE EXCEPTION 'EINV regression failed';
  END IF;
END
$summary$;
ROLLBACK;
