-- Disposable PostgreSQL regression for 20261223172052_write_limits_and_moderation.sql.
-- Run against a local replay as the fixture owner. Every section rolls its fixtures back.
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

\echo N_REGRESSION_SECTION_1
-- Disposable local replay only. Each case is rolled back.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('d7100000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'N12 %: got %, wanted %', label, coalesce(actual,'NULL'), wanted;
  END IF;
END $$;
CREATE FUNCTION pg_temp.member(member integer, statement text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE answer text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',pg_temp.id(member)::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.id(member),'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  EXECUTE statement INTO answer;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims','{}',true);
  RETURN 'ok:' || coalesce(answer,'<null>');
EXCEPTION WHEN OTHERS THEN
  RESET ROLE;
  RETURN SQLSTATE || ':' || SQLERRM;
END $$;
CREATE FUNCTION pg_temp.offer(price numeric, note text DEFAULT NULL, conv integer DEFAULT 20) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT to_jsonb(r)::text FROM public.make_offer(pg_temp.id(%s),%L::numeric,auth.uid(),%L::text) r',conv,price,note) $$;
CREATE FUNCTION pg_temp.answer(offer uuid, action text, note text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT to_jsonb(r)::text FROM public.respond_to_offer(%L::uuid,%L,auth.uid(),45::numeric,%L::text) r',offer,action,note) $$;
CREATE FUNCTION pg_temp.meetup(entry text, spot text, note text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
SELECT CASE entry
  WHEN 'propose' THEN format('SELECT to_jsonb(r)::text FROM public.propose_meetup(pg_temp.id(20),%L,now()+interval ''2 days'',auth.uid(),%L) r',spot,note)
  WHEN 'reschedule' THEN format('SELECT to_jsonb(r)::text FROM public.respond_to_meetup(pg_temp.id(50),''reschedule'',auth.uid(),%L,now()+interval ''2 days'',%L) r',spot,note)
  WHEN 'accepted' THEN format('SELECT to_jsonb(r)::text FROM public.reschedule_accepted_meetup(pg_temp.id(50),%L,now()+interval ''2 days'',auth.uid(),%L) r',spot,note)
END $$;
CREATE FUNCTION pg_temp.snapshot() RETURNS text LANGUAGE sql AS $$
SELECT jsonb_build_object(
  'offers',(SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY o.id),'[]') FROM public.offers o WHERE o.item_id=pg_temp.id(10)),
  'meetups',(SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.id),'[]') FROM public.meetups m WHERE m.item_id=pg_temp.id(10)),
  'notices',(SELECT coalesce(jsonb_agg(to_jsonb(n) ORDER BY n.id),'[]') FROM public.notifications n WHERE n.item_id=pg_temp.id(10)),
  'conversations',(SELECT jsonb_agg(to_jsonb(c)||jsonb_build_object('ctid',c.ctid::text) ORDER BY c.id) FROM public.conversations c WHERE c.item_id=pg_temp.id(10))
)::text $$;
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'n12-'||n||'@example.invalid','authenticated','authenticated',
  jsonb_build_object('nickname','N12 member '||n) FROM generate_series(1,3) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'N12 member '||n,'n12-'||n||'@example.invalid' FROM generate_series(1,3) n
ON CONFLICT(id) DO UPDATE SET nickname=excluded.nickname;
INSERT INTO public.items(id,user_id,title,price,negotiable,status)
VALUES(pg_temp.id(10),pg_temp.id(1),'N12 desk',50,true,'active');
INSERT INTO public.conversations(id,item_id,buyer_id,seller_id) VALUES
(pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1)),
(pg_temp.id(21),pg_temp.id(10),pg_temp.id(3),pg_temp.id(1));
DO $callable$
DECLARE signature text;
BEGIN
  FOREACH signature IN ARRAY ARRAY[
    'public.make_offer(uuid,numeric,uuid,text)',
    'public.respond_to_offer(uuid,text,uuid,numeric,text)',
    'public.propose_meetup(uuid,text,timestamptz,uuid,text)',
    'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)',
    'public.reschedule_accepted_meetup(uuid,text,timestamptz,uuid,text)'
  ] LOOP
    IF NOT has_function_privilege('authenticated',signature,'EXECUTE') THEN
      RAISE EXCEPTION 'N12 fixture function unavailable: %',signature;
    END IF;
  END LOOP;
  IF public.content_moderation_check('casino') IS DISTINCT FROM 'sensitive_word' THEN
    RAISE EXCEPTION 'N12 moderation fixture mismatch';
  END IF;
END $callable$;
CREATE TEMP TABLE n12_cases(name text, statement text);
INSERT INTO n12_cases VALUES
('s1-fourth-offer',$case$
FOR n IN 1..3 LOOP
  PERFORM pg_temp.expect('offer',left(pg_temp.member(2,pg_temp.offer(n*10)),3),'ok:');
END LOOP;
was := pg_temp.snapshot();
PERFORM pg_temp.expect('fourth offer',pg_temp.member(2,pg_temp.offer(40)),'55000:offer_pending_limit');
PERFORM pg_temp.expect('unchanged',pg_temp.snapshot(),was);
$case$),
('s1-same-offer-at-limit',$case$
got := pg_temp.member(2,pg_temp.offer(10,'same'));
FOR n IN 2..3 LOOP PERFORM pg_temp.member(2,pg_temp.offer(n*10)); END LOOP;
was := pg_temp.snapshot();
PERFORM pg_temp.expect('same row',pg_temp.member(2,pg_temp.offer(10,' same ')),got);
PERFORM pg_temp.expect('unchanged',pg_temp.snapshot(),was);
$case$),
('s1-resend-retains-offer',$case$
PERFORM pg_temp.expect('initial note',coalesce(public.content_moderation_check('violetnotefixture'),'<none>'),'<none>');
got := pg_temp.member(2,pg_temp.offer(10,'violetnotefixture'));
PERFORM pg_temp.expect('offer created',left(got,3),'ok:');
INSERT INTO public.moderation_keywords(keyword,category,severity,active)
VALUES('violetnotefixture','generic',2,true);
PERFORM pg_temp.expect('current note',public.content_moderation_check('violetnotefixture'),'sensitive_word');
was := pg_temp.snapshot();
PERFORM pg_temp.expect('same row',pg_temp.member(2,pg_temp.offer(10,'violetnotefixture')),got);
PERFORM pg_temp.expect('unchanged',pg_temp.snapshot(),was);
$case$),
('s1-answered-offer',$case$
FOR n IN 1..3 LOOP PERFORM pg_temp.member(2,pg_temp.offer(n*10)); END LOOP;
PERFORM pg_temp.member(1,pg_temp.answer((SELECT id FROM public.offers WHERE price=10),'decline'));
PERFORM pg_temp.expect('available slot',left(pg_temp.member(2,pg_temp.offer(40)),3),'ok:');
$case$),
('s1-expired-offer',$case$
FOR n IN 1..3 LOOP PERFORM pg_temp.member(2,pg_temp.offer(n*10)); END LOOP;
UPDATE public.offers SET expires_at=now()-interval '1 second' WHERE price=10;
PERFORM pg_temp.expect('available slot',left(pg_temp.member(2,pg_temp.offer(40)),3),'ok:');
$case$),
('s1-other-sender',$case$
FOR n IN 1..3 LOOP
  PERFORM pg_temp.expect('seller offer',left(pg_temp.member(1,pg_temp.offer(n*10)),3),'ok:');
  PERFORM pg_temp.expect('buyer offer',left(pg_temp.member(2,pg_temp.offer(n*10)),3),'ok:');
END LOOP;
PERFORM pg_temp.expect('six offers',(SELECT count(*)::text FROM public.offers),'6');
$case$),
('s1-hourly-offer',$case$
INSERT INTO public.offers(conversation_id,item_id,from_user,to_user,price,status)
SELECT pg_temp.id(20),pg_temp.id(10),pg_temp.id(1),pg_temp.id(2),series.n,'declined' FROM generate_series(1,29)series(n);
PERFORM pg_temp.expect('thirtieth',left(pg_temp.member(1,pg_temp.offer(40,NULL,21)),3),'ok:');
was := pg_temp.snapshot();
PERFORM pg_temp.expect('thirty-first',pg_temp.member(1,pg_temp.offer(41,NULL,21)),'55000:rate_limit_offers_hour');
PERFORM pg_temp.expect('unchanged',pg_temp.snapshot(),was);
$case$),
('s1-hourly-window',$case$
INSERT INTO public.offers(conversation_id,item_id,from_user,to_user,price,status,created_at)
SELECT pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),series.n,'declined',now()-interval '1 hour'-interval '1 microsecond'
FROM generate_series(1,30)series(n);
PERFORM pg_temp.expect('older offers',left(pg_temp.member(2,pg_temp.offer(40)),3),'ok:');
$case$),
('s1-counters-not-hourly',$case$
INSERT INTO public.offers(id,conversation_id,item_id,from_user,to_user,price,status)
VALUES(pg_temp.id(40),pg_temp.id(20),pg_temp.id(10),pg_temp.id(1),pg_temp.id(2),10,'countered');
INSERT INTO public.offers(conversation_id,item_id,from_user,to_user,price,status,parent_offer_id)
SELECT pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),series.n,'declined',pg_temp.id(40) FROM generate_series(1,30)series(n);
PERFORM pg_temp.expect('new offer',left(pg_temp.member(2,pg_temp.offer(40)),3),'ok:');
$case$),
('s1-counter-allowed',$case$
INSERT INTO public.offers(conversation_id,item_id,from_user,to_user,price,status)
SELECT pg_temp.id(20),pg_temp.id(10),pg_temp.id(1),pg_temp.id(2),series.n,CASE WHEN series.n<=3 THEN 'pending' ELSE 'declined' END
FROM generate_series(1,30)series(n);
got := pg_temp.member(2,pg_temp.offer(40));
PERFORM pg_temp.expect('counter',left(pg_temp.member(1,pg_temp.answer((substr(got,4)::jsonb->>'id')::uuid,'counter')),3),'ok:');
$case$),
('s2-make-note',$case$
was := pg_temp.snapshot();
PERFORM pg_temp.expect('note',pg_temp.member(2,pg_temp.offer(10,'casino')),'22023:moderation_block:offer_note:sensitive_word');
PERFORM pg_temp.expect('unchanged',pg_temp.snapshot(),was);
$case$),
('s2-counter-note',$case$
got := pg_temp.member(2,pg_temp.offer(10));
was := pg_temp.snapshot();
PERFORM pg_temp.expect('note',pg_temp.member(1,pg_temp.answer((substr(got,4)::jsonb->>'id')::uuid,'counter','casino')),
  '22023:moderation_block:offer_note:sensitive_word');
PERFORM pg_temp.expect('unchanged',pg_temp.snapshot(),was);
$case$);
INSERT INTO n12_cases
SELECT 's2-'||entry||'-'||field,
  CASE WHEN entry='propose' THEN '' ELSE format(
    'INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),''Library'',now()+interval ''1 day'',%L);',
    CASE WHEN entry='accepted' THEN 'accepted' ELSE 'pending' END) END ||
  format('was := pg_temp.snapshot(); PERFORM pg_temp.expect(''field'',pg_temp.member(%s,pg_temp.meetup(%L,%L,%L)),%L); PERFORM pg_temp.expect(''unchanged'',pg_temp.snapshot(),was);',
    CASE WHEN entry='propose' THEN 2 ELSE 1 END,entry,
    CASE WHEN field='spot' THEN 'casino' ELSE 'Library' END,
    CASE WHEN field='note' THEN 'casino' ELSE NULL END,
    '22023:moderation_block:meetup_'||field||':sensitive_word')
FROM unnest(ARRAY['propose','reschedule','accepted'])entry CROSS JOIN unnest(ARRAY['spot','note'])field;
CREATE TEMP TABLE n12_results(name text, passed boolean, detail text);
DO $run$
DECLARE c record; passed boolean; detail text;
BEGIN
  FOR c IN SELECT * FROM n12_cases ORDER BY name LOOP
    passed := false; detail := '';
    BEGIN
      EXECUTE 'DO $one$ DECLARE got text; was text; n integer; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='n12_case_complete';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN passed := true;
    WHEN OTHERS THEN detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO n12_results VALUES(c.name,passed,detail);
    RAISE NOTICE 'N12_CASE|%|pass=%|%',c.name,CASE WHEN passed THEN 't' ELSE 'f' END,detail;
  END LOOP;
END $run$;
SELECT 'N12_TOTAL|cases='||count(*)||'|pass='||count(*)FILTER(WHERE passed)||'|fail='||count(*)FILTER(WHERE NOT passed) FROM n12_results;
DO $assert$
BEGIN
  IF (SELECT count(*) FROM n12_results) <> 18
     OR EXISTS (SELECT 1 FROM n12_results WHERE passed IS DISTINCT FROM true) THEN
    RAISE EXCEPTION 'write_limits_and_moderation_regression:sections1-and-2';
  END IF;
END
$assert$;
ROLLBACK;

\echo N_REGRESSION_SECTION_2
-- Disposable local replay only. Each case is rolled back.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('d7100000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION pg_temp.expect(label text, actual text, wanted text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM wanted THEN
    RAISE EXCEPTION 'N12 %: got %, wanted %', label, coalesce(actual,'NULL'), wanted;
  END IF;
END $$;
CREATE FUNCTION pg_temp.member(member integer, statement text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE answer text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',pg_temp.id(member)::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.id(member),'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  EXECUTE statement INTO answer;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims','{}',true);
  RETURN 'ok:' || coalesce(answer,'<null>');
EXCEPTION WHEN OTHERS THEN
  RESET ROLE;
  RETURN SQLSTATE || ':' || SQLERRM;
END $$;
CREATE FUNCTION pg_temp.offer(price numeric, note text DEFAULT NULL, conv integer DEFAULT 20) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT to_jsonb(r)::text FROM public.make_offer(pg_temp.id(%s),%L::numeric,auth.uid(),%L::text) r',conv,price,note) $$;
CREATE FUNCTION pg_temp.answer(offer uuid, action text, note text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT format('SELECT to_jsonb(r)::text FROM public.respond_to_offer(%L::uuid,%L,auth.uid(),45::numeric,%L::text) r',offer,action,note) $$;
CREATE FUNCTION pg_temp.meetup(entry text, spot text, note text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
SELECT CASE entry
  WHEN 'propose' THEN format('SELECT to_jsonb(r)::text FROM public.propose_meetup(pg_temp.id(20),%L,now()+interval ''2 days'',auth.uid(),%L) r',spot,note)
  WHEN 'reschedule' THEN format('SELECT to_jsonb(r)::text FROM public.respond_to_meetup(pg_temp.id(50),''reschedule'',auth.uid(),%L,now()+interval ''2 days'',%L) r',spot,note)
  WHEN 'accepted' THEN format('SELECT to_jsonb(r)::text FROM public.reschedule_accepted_meetup(pg_temp.id(50),%L,now()+interval ''2 days'',auth.uid(),%L) r',spot,note)
END $$;
CREATE FUNCTION pg_temp.snapshot() RETURNS text LANGUAGE sql AS $$
SELECT jsonb_build_object(
  'offers',(SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY o.id),'[]') FROM public.offers o WHERE o.item_id=pg_temp.id(10)),
  'meetups',(SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.id),'[]') FROM public.meetups m WHERE m.item_id=pg_temp.id(10)),
  'notices',(SELECT coalesce(jsonb_agg(to_jsonb(n) ORDER BY n.id),'[]') FROM public.notifications n WHERE n.item_id=pg_temp.id(10)),
  'conversations',(SELECT jsonb_agg(to_jsonb(c)||jsonb_build_object('ctid',c.ctid::text) ORDER BY c.id) FROM public.conversations c WHERE c.item_id=pg_temp.id(10))
)::text $$;
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'n12-'||n||'@example.invalid','authenticated','authenticated',
  jsonb_build_object('nickname','N12 member '||n) FROM generate_series(1,3) n;
INSERT INTO public.profiles(id,nickname,email)
SELECT pg_temp.id(n),'N12 member '||n,'n12-'||n||'@example.invalid' FROM generate_series(1,3) n
ON CONFLICT(id) DO UPDATE SET nickname=excluded.nickname;
INSERT INTO public.items(id,user_id,title,price,negotiable,status)
VALUES(pg_temp.id(10),pg_temp.id(1),'N12 desk',50,true,'active');
INSERT INTO public.conversations(id,item_id,buyer_id,seller_id) VALUES
(pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1)),
(pg_temp.id(21),pg_temp.id(10),pg_temp.id(3),pg_temp.id(1));
DO $callable$
DECLARE signature text;
BEGIN
  FOREACH signature IN ARRAY ARRAY[
    'public.make_offer(uuid,numeric,uuid,text)',
    'public.respond_to_offer(uuid,text,uuid,numeric,text)',
    'public.propose_meetup(uuid,text,timestamptz,uuid,text)',
    'public.respond_to_meetup(uuid,text,uuid,text,timestamptz,text)',
    'public.reschedule_accepted_meetup(uuid,text,timestamptz,uuid,text)'
  ] LOOP
    IF NOT has_function_privilege('authenticated',signature,'EXECUTE') THEN
      RAISE EXCEPTION 'N12 fixture function unavailable: %',signature;
    END IF;
  END LOOP;
  IF public.content_moderation_check('casino') IS DISTINCT FROM 'sensitive_word' THEN
    RAISE EXCEPTION 'N12 moderation fixture mismatch';
  END IF;
END $callable$;
CREATE TEMP TABLE n12_cases(name text, statement text);
INSERT INTO n12_cases VALUES
('place-propose-1',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Illini Union','after class'));
PERFORM pg_temp.expect('place 1',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Illini Union');
$case$),
('place-propose-2',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'\u4f0a\u5229\u5c3c\u5b66\u751f\u4e2d\u5fc3','after class'));
PERFORM pg_temp.expect('place 2',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u4f0a\u5229\u5c3c\u5b66\u751f\u4e2d\u5fc3');
$case$),
('place-propose-3',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Grainger Library','after class'));
PERFORM pg_temp.expect('place 3',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger Library');
$case$),
('place-propose-4',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Grainger \u56fe\u4e66\u9986','after class'));
PERFORM pg_temp.expect('place 4',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger \u56fe\u4e66\u9986');
$case$),
('place-propose-5',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Main Library','after class'));
PERFORM pg_temp.expect('place 5',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Main Library');
$case$),
('place-propose-6',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'\u4e3b\u56fe\u4e66\u9986','after class'));
PERFORM pg_temp.expect('place 6',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u4e3b\u56fe\u4e66\u9986');
$case$),
('place-propose-7',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Siebel Center','after class'));
PERFORM pg_temp.expect('place 7',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Siebel Center');
$case$),
('place-propose-8',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Siebel CS \u697c','after class'));
PERFORM pg_temp.expect('place 8',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Siebel CS \u697c');
$case$),
('place-propose-9',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Green Street','after class'));
PERFORM pg_temp.expect('place 9',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Green Street');
$case$),
('place-propose-10',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'\u7eff\u8857','after class'));
PERFORM pg_temp.expect('place 10',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u7eff\u8857');
$case$),
('place-propose-11',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'ARC Gym','after class'));
PERFORM pg_temp.expect('place 11',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ARC Gym');
$case$),
('place-propose-12',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'ARC \u5065\u8eab\u623f','after class'));
PERFORM pg_temp.expect('place 12',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ARC \u5065\u8eab\u623f');
$case$),
('place-propose-13',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Lincoln Hall','after class'));
PERFORM pg_temp.expect('place 13',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Lincoln Hall');
$case$),
('place-propose-14',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'\u6797\u80af\u5802','after class'));
PERFORM pg_temp.expect('place 14',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u6797\u80af\u5802');
$case$),
('place-propose-15',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Foellinger Aud.','after class'));
PERFORM pg_temp.expect('place 15',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Foellinger Aud.');
$case$),
('place-propose-16',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Foellinger \u793c\u5802','after class'));
PERFORM pg_temp.expect('place 16',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Foellinger \u793c\u5802');
$case$),
('place-propose-17',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Ikenberry Commons','after class'));
PERFORM pg_temp.expect('place 17',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Ikenberry Commons');
$case$),
('place-propose-18',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'\u4f0a\u80af\u8d1d\u91cc\u516c\u5171\u533a','after class'));
PERFORM pg_temp.expect('place 18',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u4f0a\u80af\u8d1d\u91cc\u516c\u5171\u533a');
$case$),
('place-propose-19',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Grainger second floor','after class'));
PERFORM pg_temp.expect('place 19',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger second floor');
$case$),
('place-propose-20',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Grainger 2nd floor','after class'));
PERFORM pg_temp.expect('place 20',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger 2nd floor');
$case$),
('place-propose-21',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Grainger \u4e8c\u697c','after class'));
PERFORM pg_temp.expect('place 21',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger \u4e8c\u697c');
$case$),
('place-propose-22',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'ISR entrance','after class'));
PERFORM pg_temp.expect('place 22',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ISR entrance');
$case$),
('place-propose-23',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'ISR \u95e8\u53e3','after class'));
PERFORM pg_temp.expect('place 23',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ISR \u95e8\u53e3');
$case$),
('place-propose-24',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'County Market parking lot','after class'));
PERFORM pg_temp.expect('place 24',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'County Market parking lot');
$case$),
('place-propose-25',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'County Market \u505c\u8f66\u573a','after class'));
PERFORM pg_temp.expect('place 25',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'County Market \u505c\u8f66\u573a');
$case$),
('place-propose-26',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Illini Union north entrance','after class'));
PERFORM pg_temp.expect('place 26',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Illini Union north entrance');
$case$),
('place-propose-27',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Union basement','after class'));
PERFORM pg_temp.expect('place 27',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Union basement');
$case$),
('place-propose-28',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Main Quad','after class'));
PERFORM pg_temp.expect('place 28',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Main Quad');
$case$),
('place-propose-29',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Main Library front steps','after class'));
PERFORM pg_temp.expect('place 29',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Main Library front steps');
$case$),
('place-propose-30',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Siebel lobby','after class'));
PERFORM pg_temp.expect('place 30',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Siebel lobby');
$case$),
('place-propose-31',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'ARC front desk','after class'));
PERFORM pg_temp.expect('place 31',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ARC front desk');
$case$),
('place-propose-32',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'CRCE entrance','after class'));
PERFORM pg_temp.expect('place 32',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'CRCE entrance');
$case$),
('place-propose-33',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'ECEB lobby','after class'));
PERFORM pg_temp.expect('place 33',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ECEB lobby');
$case$),
('place-propose-34',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Engineering Quad','after class'));
PERFORM pg_temp.expect('place 34',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Engineering Quad');
$case$),
('place-propose-35',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Green Street bus stop','after class'));
PERFORM pg_temp.expect('place 35',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Green Street bus stop');
$case$),
('place-propose-36',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Target entrance','after class'));
PERFORM pg_temp.expect('place 36',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Target entrance');
$case$),
('place-propose-37',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Ikenberry dining hall','after class'));
PERFORM pg_temp.expect('place 37',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Ikenberry dining hall');
$case$),
('place-propose-38',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'Foellinger front steps','after class'));
PERFORM pg_temp.expect('place 38',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Foellinger front steps');
$case$),
('place-propose-39',$case$
got := pg_temp.member(2,pg_temp.meetup('propose',E'https://maps.app.goo.gl/AbCdEf12345','after class'));
PERFORM pg_temp.expect('place 39',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'https://maps.app.goo.gl/AbCdEf12345');
$case$),
('place-reschedule-1',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Illini Union','after class'));
PERFORM pg_temp.expect('place 1',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Illini Union');
$case$),
('place-reschedule-2',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'\u4f0a\u5229\u5c3c\u5b66\u751f\u4e2d\u5fc3','after class'));
PERFORM pg_temp.expect('place 2',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u4f0a\u5229\u5c3c\u5b66\u751f\u4e2d\u5fc3');
$case$),
('place-reschedule-3',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Grainger Library','after class'));
PERFORM pg_temp.expect('place 3',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger Library');
$case$),
('place-reschedule-4',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Grainger \u56fe\u4e66\u9986','after class'));
PERFORM pg_temp.expect('place 4',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger \u56fe\u4e66\u9986');
$case$),
('place-reschedule-5',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Main Library','after class'));
PERFORM pg_temp.expect('place 5',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Main Library');
$case$),
('place-reschedule-6',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'\u4e3b\u56fe\u4e66\u9986','after class'));
PERFORM pg_temp.expect('place 6',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u4e3b\u56fe\u4e66\u9986');
$case$),
('place-reschedule-7',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Siebel Center','after class'));
PERFORM pg_temp.expect('place 7',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Siebel Center');
$case$),
('place-reschedule-8',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Siebel CS \u697c','after class'));
PERFORM pg_temp.expect('place 8',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Siebel CS \u697c');
$case$),
('place-reschedule-9',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Green Street','after class'));
PERFORM pg_temp.expect('place 9',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Green Street');
$case$),
('place-reschedule-10',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'\u7eff\u8857','after class'));
PERFORM pg_temp.expect('place 10',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u7eff\u8857');
$case$),
('place-reschedule-11',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'ARC Gym','after class'));
PERFORM pg_temp.expect('place 11',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ARC Gym');
$case$),
('place-reschedule-12',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'ARC \u5065\u8eab\u623f','after class'));
PERFORM pg_temp.expect('place 12',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ARC \u5065\u8eab\u623f');
$case$),
('place-reschedule-13',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Lincoln Hall','after class'));
PERFORM pg_temp.expect('place 13',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Lincoln Hall');
$case$),
('place-reschedule-14',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'\u6797\u80af\u5802','after class'));
PERFORM pg_temp.expect('place 14',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u6797\u80af\u5802');
$case$),
('place-reschedule-15',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Foellinger Aud.','after class'));
PERFORM pg_temp.expect('place 15',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Foellinger Aud.');
$case$),
('place-reschedule-16',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Foellinger \u793c\u5802','after class'));
PERFORM pg_temp.expect('place 16',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Foellinger \u793c\u5802');
$case$),
('place-reschedule-17',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Ikenberry Commons','after class'));
PERFORM pg_temp.expect('place 17',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Ikenberry Commons');
$case$),
('place-reschedule-18',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'\u4f0a\u80af\u8d1d\u91cc\u516c\u5171\u533a','after class'));
PERFORM pg_temp.expect('place 18',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u4f0a\u80af\u8d1d\u91cc\u516c\u5171\u533a');
$case$),
('place-reschedule-19',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Grainger second floor','after class'));
PERFORM pg_temp.expect('place 19',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger second floor');
$case$),
('place-reschedule-20',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Grainger 2nd floor','after class'));
PERFORM pg_temp.expect('place 20',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger 2nd floor');
$case$),
('place-reschedule-21',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Grainger \u4e8c\u697c','after class'));
PERFORM pg_temp.expect('place 21',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger \u4e8c\u697c');
$case$),
('place-reschedule-22',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'ISR entrance','after class'));
PERFORM pg_temp.expect('place 22',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ISR entrance');
$case$),
('place-reschedule-23',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'ISR \u95e8\u53e3','after class'));
PERFORM pg_temp.expect('place 23',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ISR \u95e8\u53e3');
$case$),
('place-reschedule-24',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'County Market parking lot','after class'));
PERFORM pg_temp.expect('place 24',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'County Market parking lot');
$case$),
('place-reschedule-25',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'County Market \u505c\u8f66\u573a','after class'));
PERFORM pg_temp.expect('place 25',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'County Market \u505c\u8f66\u573a');
$case$),
('place-reschedule-26',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Illini Union north entrance','after class'));
PERFORM pg_temp.expect('place 26',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Illini Union north entrance');
$case$),
('place-reschedule-27',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Union basement','after class'));
PERFORM pg_temp.expect('place 27',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Union basement');
$case$),
('place-reschedule-28',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Main Quad','after class'));
PERFORM pg_temp.expect('place 28',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Main Quad');
$case$),
('place-reschedule-29',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Main Library front steps','after class'));
PERFORM pg_temp.expect('place 29',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Main Library front steps');
$case$),
('place-reschedule-30',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Siebel lobby','after class'));
PERFORM pg_temp.expect('place 30',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Siebel lobby');
$case$),
('place-reschedule-31',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'ARC front desk','after class'));
PERFORM pg_temp.expect('place 31',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ARC front desk');
$case$),
('place-reschedule-32',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'CRCE entrance','after class'));
PERFORM pg_temp.expect('place 32',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'CRCE entrance');
$case$),
('place-reschedule-33',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'ECEB lobby','after class'));
PERFORM pg_temp.expect('place 33',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ECEB lobby');
$case$),
('place-reschedule-34',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Engineering Quad','after class'));
PERFORM pg_temp.expect('place 34',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Engineering Quad');
$case$),
('place-reschedule-35',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Green Street bus stop','after class'));
PERFORM pg_temp.expect('place 35',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Green Street bus stop');
$case$),
('place-reschedule-36',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Target entrance','after class'));
PERFORM pg_temp.expect('place 36',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Target entrance');
$case$),
('place-reschedule-37',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Ikenberry dining hall','after class'));
PERFORM pg_temp.expect('place 37',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Ikenberry dining hall');
$case$),
('place-reschedule-38',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'Foellinger front steps','after class'));
PERFORM pg_temp.expect('place 38',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Foellinger front steps');
$case$),
('place-reschedule-39',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule',E'https://maps.app.goo.gl/AbCdEf12345','after class'));
PERFORM pg_temp.expect('place 39',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'https://maps.app.goo.gl/AbCdEf12345');
$case$),
('place-accepted-1',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Illini Union','after class'));
PERFORM pg_temp.expect('place 1',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Illini Union');
$case$),
('place-accepted-2',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'\u4f0a\u5229\u5c3c\u5b66\u751f\u4e2d\u5fc3','after class'));
PERFORM pg_temp.expect('place 2',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u4f0a\u5229\u5c3c\u5b66\u751f\u4e2d\u5fc3');
$case$),
('place-accepted-3',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Grainger Library','after class'));
PERFORM pg_temp.expect('place 3',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger Library');
$case$),
('place-accepted-4',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Grainger \u56fe\u4e66\u9986','after class'));
PERFORM pg_temp.expect('place 4',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger \u56fe\u4e66\u9986');
$case$),
('place-accepted-5',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Main Library','after class'));
PERFORM pg_temp.expect('place 5',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Main Library');
$case$),
('place-accepted-6',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'\u4e3b\u56fe\u4e66\u9986','after class'));
PERFORM pg_temp.expect('place 6',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u4e3b\u56fe\u4e66\u9986');
$case$),
('place-accepted-7',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Siebel Center','after class'));
PERFORM pg_temp.expect('place 7',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Siebel Center');
$case$),
('place-accepted-8',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Siebel CS \u697c','after class'));
PERFORM pg_temp.expect('place 8',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Siebel CS \u697c');
$case$),
('place-accepted-9',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Green Street','after class'));
PERFORM pg_temp.expect('place 9',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Green Street');
$case$),
('place-accepted-10',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'\u7eff\u8857','after class'));
PERFORM pg_temp.expect('place 10',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u7eff\u8857');
$case$),
('place-accepted-11',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'ARC Gym','after class'));
PERFORM pg_temp.expect('place 11',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ARC Gym');
$case$),
('place-accepted-12',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'ARC \u5065\u8eab\u623f','after class'));
PERFORM pg_temp.expect('place 12',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ARC \u5065\u8eab\u623f');
$case$),
('place-accepted-13',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Lincoln Hall','after class'));
PERFORM pg_temp.expect('place 13',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Lincoln Hall');
$case$),
('place-accepted-14',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'\u6797\u80af\u5802','after class'));
PERFORM pg_temp.expect('place 14',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u6797\u80af\u5802');
$case$),
('place-accepted-15',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Foellinger Aud.','after class'));
PERFORM pg_temp.expect('place 15',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Foellinger Aud.');
$case$),
('place-accepted-16',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Foellinger \u793c\u5802','after class'));
PERFORM pg_temp.expect('place 16',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Foellinger \u793c\u5802');
$case$),
('place-accepted-17',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Ikenberry Commons','after class'));
PERFORM pg_temp.expect('place 17',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Ikenberry Commons');
$case$),
('place-accepted-18',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'\u4f0a\u80af\u8d1d\u91cc\u516c\u5171\u533a','after class'));
PERFORM pg_temp.expect('place 18',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'\u4f0a\u80af\u8d1d\u91cc\u516c\u5171\u533a');
$case$),
('place-accepted-19',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Grainger second floor','after class'));
PERFORM pg_temp.expect('place 19',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger second floor');
$case$),
('place-accepted-20',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Grainger 2nd floor','after class'));
PERFORM pg_temp.expect('place 20',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger 2nd floor');
$case$),
('place-accepted-21',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Grainger \u4e8c\u697c','after class'));
PERFORM pg_temp.expect('place 21',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Grainger \u4e8c\u697c');
$case$),
('place-accepted-22',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'ISR entrance','after class'));
PERFORM pg_temp.expect('place 22',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ISR entrance');
$case$),
('place-accepted-23',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'ISR \u95e8\u53e3','after class'));
PERFORM pg_temp.expect('place 23',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ISR \u95e8\u53e3');
$case$),
('place-accepted-24',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'County Market parking lot','after class'));
PERFORM pg_temp.expect('place 24',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'County Market parking lot');
$case$),
('place-accepted-25',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'County Market \u505c\u8f66\u573a','after class'));
PERFORM pg_temp.expect('place 25',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'County Market \u505c\u8f66\u573a');
$case$),
('place-accepted-26',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Illini Union north entrance','after class'));
PERFORM pg_temp.expect('place 26',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Illini Union north entrance');
$case$),
('place-accepted-27',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Union basement','after class'));
PERFORM pg_temp.expect('place 27',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Union basement');
$case$),
('place-accepted-28',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Main Quad','after class'));
PERFORM pg_temp.expect('place 28',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Main Quad');
$case$),
('place-accepted-29',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Main Library front steps','after class'));
PERFORM pg_temp.expect('place 29',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Main Library front steps');
$case$),
('place-accepted-30',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Siebel lobby','after class'));
PERFORM pg_temp.expect('place 30',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Siebel lobby');
$case$),
('place-accepted-31',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'ARC front desk','after class'));
PERFORM pg_temp.expect('place 31',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ARC front desk');
$case$),
('place-accepted-32',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'CRCE entrance','after class'));
PERFORM pg_temp.expect('place 32',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'CRCE entrance');
$case$),
('place-accepted-33',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'ECEB lobby','after class'));
PERFORM pg_temp.expect('place 33',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'ECEB lobby');
$case$),
('place-accepted-34',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Engineering Quad','after class'));
PERFORM pg_temp.expect('place 34',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Engineering Quad');
$case$),
('place-accepted-35',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Green Street bus stop','after class'));
PERFORM pg_temp.expect('place 35',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Green Street bus stop');
$case$),
('place-accepted-36',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Target entrance','after class'));
PERFORM pg_temp.expect('place 36',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Target entrance');
$case$),
('place-accepted-37',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Ikenberry dining hall','after class'));
PERFORM pg_temp.expect('place 37',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Ikenberry dining hall');
$case$),
('place-accepted-38',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'Foellinger front steps','after class'));
PERFORM pg_temp.expect('place 38',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'Foellinger front steps');
$case$),
('place-accepted-39',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted',E'https://maps.app.goo.gl/AbCdEf12345','after class'));
PERFORM pg_temp.expect('place 39',left(got,3),'ok:');
PERFORM pg_temp.expect('stored place',substr(got,4)::jsonb->>'spot',E'https://maps.app.goo.gl/AbCdEf12345');
$case$),
('note-make-phone',$case$
got := pg_temp.member(2,pg_temp.offer(10,E'217-555-0199'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'217-555-0199',''));
$case$),
('note-make-wechat',$case$
got := pg_temp.member(2,pg_temp.offer(10,E'WeChat: campus_pickup'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'WeChat: campus_pickup',''));
$case$),
('note-make-empty',$case$
got := pg_temp.member(2,pg_temp.offer(10,E''));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'',''));
$case$),
('note-make-link',$case$
got := pg_temp.member(2,pg_temp.offer(10,E'https://maps.app.goo.gl/AbCdEf12345'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'https://maps.app.goo.gl/AbCdEf12345',''));
$case$),
('note-counter-phone',$case$
got := pg_temp.member(2,pg_temp.offer(10));
got := pg_temp.member(1,pg_temp.answer((substr(got,4)::jsonb->>'id')::uuid,'counter',E'217-555-0199'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'217-555-0199',''));
$case$),
('note-counter-wechat',$case$
got := pg_temp.member(2,pg_temp.offer(10));
got := pg_temp.member(1,pg_temp.answer((substr(got,4)::jsonb->>'id')::uuid,'counter',E'WeChat: campus_pickup'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'WeChat: campus_pickup',''));
$case$),
('note-counter-empty',$case$
got := pg_temp.member(2,pg_temp.offer(10));
got := pg_temp.member(1,pg_temp.answer((substr(got,4)::jsonb->>'id')::uuid,'counter',E''));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'',''));
$case$),
('note-counter-link',$case$
got := pg_temp.member(2,pg_temp.offer(10));
got := pg_temp.member(1,pg_temp.answer((substr(got,4)::jsonb->>'id')::uuid,'counter',E'https://maps.app.goo.gl/AbCdEf12345'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'https://maps.app.goo.gl/AbCdEf12345',''));
$case$),
('note-propose-phone',$case$
got := pg_temp.member(2,pg_temp.meetup('propose','Library',E'217-555-0199'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'217-555-0199',''));
$case$),
('note-propose-wechat',$case$
got := pg_temp.member(2,pg_temp.meetup('propose','Library',E'WeChat: campus_pickup'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'WeChat: campus_pickup',''));
$case$),
('note-propose-empty',$case$
got := pg_temp.member(2,pg_temp.meetup('propose','Library',E''));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'',''));
$case$),
('note-propose-link',$case$
got := pg_temp.member(2,pg_temp.meetup('propose','Library',E'https://maps.app.goo.gl/AbCdEf12345'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'https://maps.app.goo.gl/AbCdEf12345',''));
$case$),
('note-reschedule-phone',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule','Library',E'217-555-0199'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'217-555-0199',''));
$case$),
('note-reschedule-wechat',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule','Library',E'WeChat: campus_pickup'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'WeChat: campus_pickup',''));
$case$),
('note-reschedule-empty',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule','Library',E''));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'',''));
$case$),
('note-reschedule-link',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','pending');
got := pg_temp.member(1,pg_temp.meetup('reschedule','Library',E'https://maps.app.goo.gl/AbCdEf12345'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'https://maps.app.goo.gl/AbCdEf12345',''));
$case$),
('note-accepted-phone',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted','Library',E'217-555-0199'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'217-555-0199',''));
$case$),
('note-accepted-wechat',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted','Library',E'WeChat: campus_pickup'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'WeChat: campus_pickup',''));
$case$),
('note-accepted-empty',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted','Library',E''));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'',''));
$case$),
('note-accepted-link',$case$
INSERT INTO public.meetups(id,conversation_id,item_id,from_user,to_user,spot,meet_at,status) VALUES(pg_temp.id(50),pg_temp.id(20),pg_temp.id(10),pg_temp.id(2),pg_temp.id(1),'Library',now()+interval '1 day','accepted');
got := pg_temp.member(1,pg_temp.meetup('accepted','Library',E'https://maps.app.goo.gl/AbCdEf12345'));
PERFORM pg_temp.expect('note',left(got,3),'ok:');
PERFORM pg_temp.expect('stored note',substr(got,4)::jsonb->>'note',NULLIF(E'https://maps.app.goo.gl/AbCdEf12345',''));
$case$);
CREATE TEMP TABLE n12_results(name text, passed boolean, detail text);
DO $run$
DECLARE c record; passed boolean; detail text;
BEGIN
  FOR c IN SELECT * FROM n12_cases ORDER BY name LOOP
    passed := false; detail := '';
    BEGIN
      EXECUTE 'DO $one$ DECLARE got text; was text; n integer; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='n12_case_complete';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN passed := true;
    WHEN OTHERS THEN detail := SQLSTATE||':'||SQLERRM;
    END;
    INSERT INTO n12_results VALUES(c.name,passed,detail);
    RAISE NOTICE 'N12_CASE|%|pass=%|%',c.name,CASE WHEN passed THEN 't' ELSE 'f' END,detail;
  END LOOP;
END $run$;
SELECT 'N12_TOTAL|cases='||count(*)||'|pass='||count(*)FILTER(WHERE passed)||'|fail='||count(*)FILTER(WHERE NOT passed) FROM n12_results;
DO $assert$
BEGIN
  IF (SELECT count(*) FROM n12_results) <> 137
     OR EXISTS (SELECT 1 FROM n12_results WHERE passed IS DISTINCT FROM true) THEN
    RAISE EXCEPTION 'write_limits_and_moderation_regression:section2-controls';
  END IF;
END
$assert$;
ROLLBACK;

\echo N_REGRESSION_SECTION_3
-- Disposable PostgreSQL replay. All cases roll back.
BEGIN;
SET LOCAL statement_timeout = '60s';
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = pg_catalog, public;
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1223-2026-4000-8071-' || lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION pg_temp.expect(label text, actual boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM true THEN RAISE EXCEPTION 'N assertion %', label; END IF;
END $$;
CREATE FUNCTION pg_temp.member(n integer, statement text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', pg_temp.id(n)::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub',pg_temp.id(n),'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE statement;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '{}', true);
END $$;
CREATE FUNCTION pg_temp.claim() RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE j jsonb;
BEGIN
  PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
  SET LOCAL ROLE service_role;
  j := public.claim_listing_translation();
  RESET ROLE;
  PERFORM set_config('request.jwt.claims','{}',true);
  RETURN j;
END $$;
CREATE FUNCTION pg_temp.finish(j jsonb, title text, description text) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE accepted boolean;
BEGIN
  PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
  SET LOCAL ROLE service_role;
  accepted := public.finish_listing_translation(
    (j->>'id')::uuid,(j->>'revision')::bigint,(j->>'lease')::uuid,
    j->>'title',j->>'description',title,description,NULL);
  RESET ROLE;
  PERFORM set_config('request.jwt.claims','{}',true);
  RETURN accepted;
END $$;
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
VALUES(pg_temp.id(31),'n31@example.invalid','authenticated','authenticated','{"nickname":"Listing member"}');
DO $acl$
BEGIN
  PERFORM pg_temp.expect('worker claim grant',has_function_privilege('service_role','public.claim_listing_translation()','EXECUTE'));
  PERFORM pg_temp.expect('worker finish grant',has_function_privilege('service_role','public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)','EXECUTE'));
END $acl$;
CREATE TEMP TABLE n_cases(name text, statement text);
INSERT INTO n_cases VALUES
('title-only',$case$
  PERFORM pg_temp.member(31,format('INSERT INTO public.items(id,user_id,title,description,price,title_i18n) VALUES(%L,%L,%L,%L,12,%L)',
    pg_temp.id(301),pg_temp.id(31),E'\u4e66\u684c','',jsonb_build_object('zh',E'\u4e66\u684c')));
  j := pg_temp.claim();
  PERFORM pg_temp.expect('title worker flags',j->>'title_needed'='true' AND j->>'description_needed'='false');
  PERFORM pg_temp.expect('title finish accepted',pg_temp.finish(j,'Desk',NULL));
  PERFORM pg_temp.expect('title stored with untouched empty description',(
    SELECT title_i18n=jsonb_build_object('zh',E'\u4e66\u684c','en','Desk') AND description_i18n IS NULL
    FROM public.items WHERE id=pg_temp.id(301)));
  PERFORM pg_temp.expect('title job removed',NOT EXISTS(SELECT 1 FROM translation_private.listing_jobs WHERE item_id=pg_temp.id(301)));
$case$),
('description-only',$case$
  PERFORM pg_temp.member(31,format('INSERT INTO public.items(id,user_id,title,description,price,description_i18n) VALUES(%L,%L,%L,%L,12,%L)',
    pg_temp.id(302),pg_temp.id(31),'Desk',E'\u6728\u5236',jsonb_build_object('zh',E'\u6728\u5236')));
  j := pg_temp.claim();
  PERFORM pg_temp.expect('description worker flags',j->>'title_needed'='false' AND j->>'description_needed'='true');
  PERFORM pg_temp.expect('description finish accepted',pg_temp.finish(j,NULL,'Wooden'));
  PERFORM pg_temp.expect('description stored with untouched empty title',(
    SELECT title_i18n IS NULL AND description_i18n=jsonb_build_object('zh',E'\u6728\u5236','en','Wooden')
    FROM public.items WHERE id=pg_temp.id(302)));
  PERFORM pg_temp.expect('description job removed',NOT EXISTS(SELECT 1 FROM translation_private.listing_jobs WHERE item_id=pg_temp.id(302)));
$case$),
('both-fields',$case$
  PERFORM pg_temp.member(31,format('INSERT INTO public.items(id,user_id,title,description,price) VALUES(%L,%L,%L,%L,12)',
    pg_temp.id(303),pg_temp.id(31),E'\u4e66\u684c',E'\u6728\u5236'));
  j := pg_temp.claim();
  PERFORM pg_temp.expect('both worker flags',j->>'title_needed'='true' AND j->>'description_needed'='true');
  PERFORM pg_temp.expect('both finish accepted',pg_temp.finish(j,'Desk','Wooden'));
  PERFORM pg_temp.expect('both stored',(
    SELECT title_i18n='{"en":"Desk"}'::jsonb AND description_i18n='{"en":"Wooden"}'::jsonb
    FROM public.items WHERE id=pg_temp.id(303)));
  PERFORM pg_temp.expect('both job removed',NOT EXISTS(SELECT 1 FROM translation_private.listing_jobs WHERE item_id=pg_temp.id(303)));
$case$),
('existing-counterpart',$case$
  PERFORM pg_temp.member(31,format('INSERT INTO public.items(id,user_id,title,description,price,description_i18n) VALUES(%L,%L,%L,%L,12,%L)',
    pg_temp.id(304),pg_temp.id(31),E'\u4e66\u684c','Wooden','{"en":"Wooden","zh":"Wooden"}'));
  j := pg_temp.claim();
  PERFORM pg_temp.expect('existing finish accepted',pg_temp.finish(j,'Desk',NULL));
  PERFORM pg_temp.expect('existing description retained',(
    SELECT title_i18n->>'en'='Desk' AND description_i18n='{"en":"Wooden","zh":"Wooden"}'::jsonb
    FROM public.items WHERE id=pg_temp.id(304)));
$case$),
('late-result',$case$
  PERFORM pg_temp.member(31,format('INSERT INTO public.items(id,user_id,title,price) VALUES(%L,%L,%L,12)',
    pg_temp.id(305),pg_temp.id(31),E'\u4e66\u684c'));
  j := pg_temp.claim();
  PERFORM pg_temp.member(31,format('UPDATE public.items SET title=%L WHERE id=%L',E'\u6728\u684c',pg_temp.id(305)));
  PERFORM pg_temp.expect('late result declined',NOT pg_temp.finish(j,'Old desk',NULL));
  PERFORM pg_temp.expect('edited title retained',(
    SELECT title=E'\u6728\u684c' AND title_i18n IS NULL FROM public.items WHERE id=pg_temp.id(305)));
  PERFORM pg_temp.expect('new job retained',EXISTS(SELECT 1 FROM translation_private.listing_jobs
    WHERE item_id=pg_temp.id(305) AND revision>(j->>'revision')::bigint));
$case$);
DO $run$
DECLARE c record; passed boolean; detail text; total integer:=0; good integer:=0;
BEGIN
  FOR c IN SELECT * FROM n_cases ORDER BY name LOOP
    total:=total+1; passed:=false; detail:='';
    BEGIN
      EXECUTE 'DO $one$ DECLARE j jsonb; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN passed:=true;
    WHEN OTHERS THEN detail:=SQLSTATE||':'||SQLERRM;
    END;
    IF passed THEN good:=good+1; END IF;
    RAISE NOTICE 'N_CASE|%|pass=%|%',c.name,CASE WHEN passed THEN 't' ELSE 'f' END,detail;
  END LOOP;
  RAISE NOTICE 'N_TOTAL|cases=%|pass=%|fail=%',total,good,total-good;
  IF total <> 5 OR good <> total THEN
    RAISE EXCEPTION 'write_limits_and_moderation_regression:section3:%/%',good,total;
  END IF;
END $run$;
ROLLBACK;

\echo N_REGRESSION_SECTION_4
BEGIN;
SET LOCAL statement_timeout = '10s';
INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES ('f7100000-0000-4000-8000-000000000001', 'delivery@example.test', '{}'::jsonb);
INSERT INTO public.notifications (id, user_id, type, title, body)
SELECT ('f7110000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,
  'f7100000-0000-4000-8000-000000000001'::uuid, 'meetup', 'Delivery fixture', ''
FROM generate_series(1,5) n;

CREATE TEMP TABLE section4_results (name text PRIMARY KEY, ok boolean NOT NULL);
GRANT ALL ON pg_temp.section4_results TO service_role;
SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
DO $cases$
DECLARE
  c record;
  d record;
  released integer;
  reset_fn text := CASE WHEN to_regprocedure('public.requeue_notification_email_delivery(uuid,text)') IS NULL
    THEN 'public.release_notification_email_delivery' ELSE 'public.requeue_notification_email_delivery' END;
  empty_row boolean;
BEGIN
  SELECT * INTO c FROM public.claim_notification_email_delivery(
    ARRAY['f7110000-0000-4000-8000-000000000001'::uuid], 'immediate', 120);
  PERFORM public.begin_notification_email_delivery(c.claim_token, c.delivery_key, 600);
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING c.claim_token, c.delivery_key;
  SELECT email_delivery_kind IS NULL AND email_delivery_key IS NULL
    AND email_claim_token IS NULL AND email_claimed_at IS NULL
    AND email_claim_expires_at IS NULL AND email_provider_attempted_at IS NULL
    AND emailed_at IS NULL INTO empty_row FROM public.notifications
    WHERE id='f7110000-0000-4000-8000-000000000001';
  INSERT INTO pg_temp.section4_results VALUES ('explicit_refusal_pool_state', released=1 AND empty_row);
  SELECT * INTO d FROM public.claim_notification_email_delivery(
    ARRAY['f7110000-0000-4000-8000-000000000001'::uuid], 'digest', 120);
  INSERT INTO pg_temp.section4_results VALUES ('digest_claim_after_refusal', d.claim_token IS NOT NULL);
  IF d.claim_token IS NOT NULL THEN
    PERFORM public.begin_notification_email_delivery(d.claim_token,d.delivery_key,600);
    released := public.complete_notification_email_delivery(d.claim_token,d.delivery_key);
    INSERT INTO pg_temp.section4_results VALUES ('digest_completion',released=1);
    EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING d.claim_token,d.delivery_key;
    INSERT INTO pg_temp.section4_results VALUES ('completed_row_unchanged',released=0);
  END IF;

  SELECT * INTO c FROM public.claim_notification_email_delivery(
    ARRAY['f7110000-0000-4000-8000-000000000002'::uuid], 'immediate', 120);
  PERFORM public.begin_notification_email_delivery(c.claim_token,c.delivery_key,600);
  PERFORM public.release_notification_email_delivery(c.claim_token,c.delivery_key);
  SELECT * INTO d FROM public.claim_notification_email_delivery(
    ARRAY['f7110000-0000-4000-8000-000000000002'::uuid], 'digest', 120);
  INSERT INTO pg_temp.section4_results VALUES ('ambiguous_retains_immediate',d.claim_token IS NULL);

  SELECT * INTO c FROM public.claim_notification_email_delivery(
    ARRAY['f7110000-0000-4000-8000-000000000003'::uuid], 'immediate', 120);
  PERFORM public.begin_notification_email_delivery(c.claim_token,c.delivery_key,600);
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING NULL::uuid,c.delivery_key;
  INSERT INTO pg_temp.section4_results VALUES ('null_token', released=0);
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING c.claim_token,NULL::text;
  INSERT INTO pg_temp.section4_results VALUES ('null_key', released=0);
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING c.claim_token,repeat('x',97);
  INSERT INTO pg_temp.section4_results VALUES ('long_key', released=0);
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING gen_random_uuid(),c.delivery_key;
  INSERT INTO pg_temp.section4_results VALUES ('other_token', released=0);
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING c.claim_token,'immediate/other';
  INSERT INTO pg_temp.section4_results VALUES ('other_key', released=0);

  SELECT * INTO d FROM public.claim_notification_email_delivery(
    ARRAY['f7110000-0000-4000-8000-000000000003'::uuid], 'digest', 120);
  INSERT INTO pg_temp.section4_results VALUES ('active_claim_unchanged',d.claim_token IS NULL);
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING c.claim_token,c.delivery_key;
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING c.claim_token,c.delivery_key;
  INSERT INTO pg_temp.section4_results VALUES ('release_replay',released=0);

  SELECT * INTO c FROM public.claim_notification_email_delivery(
    ARRAY['f7110000-0000-4000-8000-000000000004'::uuid], 'immediate', 120);
  PERFORM public.begin_notification_email_delivery(c.claim_token,c.delivery_key,600);
  PERFORM public.release_notification_email_delivery(c.claim_token,c.delivery_key);
  SELECT * INTO d FROM public.claim_notification_email_delivery(
    ARRAY['f7110000-0000-4000-8000-000000000004'::uuid], 'immediate', 120);
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING c.claim_token,c.delivery_key;
  INSERT INTO pg_temp.section4_results VALUES ('previous_claim_token', released=0 AND d.claim_token<>c.claim_token);

  SELECT * INTO c FROM public.claim_notification_email_delivery(
    ARRAY['f7110000-0000-4000-8000-000000000005'::uuid], 'immediate', 120);
  PERFORM public.begin_notification_email_delivery(c.claim_token,c.delivery_key,600);
  PERFORM public.complete_notification_email_delivery(c.claim_token,c.delivery_key);
  EXECUTE format('SELECT %s($1,$2)', reset_fn) INTO released USING c.claim_token,c.delivery_key;
  INSERT INTO pg_temp.section4_results VALUES ('sent_immediate_unchanged', released=0);
END
$cases$;
RESET ROLE;
DO $acl$
DECLARE f oid := coalesce(to_regprocedure('public.requeue_notification_email_delivery(uuid,text)'),
  to_regprocedure('public.release_notification_email_delivery(uuid,text)'));
BEGIN
  IF f IS NOT NULL THEN
    INSERT INTO pg_temp.section4_results
      SELECT 'service_role_only', NOT has_function_privilege('anon',f,'EXECUTE')
        AND NOT has_function_privilege('authenticated',f,'EXECUTE')
        AND has_function_privilege('service_role',f,'EXECUTE');
    INSERT INTO pg_temp.section4_results
      SELECT 'function_contract', p.prosecdef
        AND p.proconfig = ARRAY['search_path=pg_catalog']::text[]
        AND p.proowner='postgres'::regrole AND p.prorettype='integer'::regtype
        AND p.provolatile='v' AND NOT p.proisstrict
        AND p.proargnames=ARRAY['claim_token_in','delivery_key_in']::text[]
      FROM pg_proc p WHERE p.oid=f;
  END IF;
END
$acl$;
TABLE pg_temp.section4_results;
DO $assert$
DECLARE failures text;
BEGIN
  SELECT string_agg(name,',' ORDER BY name) INTO failures FROM pg_temp.section4_results WHERE NOT ok;
  IF failures IS NOT NULL THEN RAISE EXCEPTION 'section4: %',failures; END IF;
END
$assert$;
DO $assert$
BEGIN
  IF (SELECT count(*) FROM pg_temp.section4_results) <> 16
     OR EXISTS (SELECT 1 FROM pg_temp.section4_results WHERE ok IS DISTINCT FROM true) THEN
    RAISE EXCEPTION 'write_limits_and_moderation_regression:section4';
  END IF;
END
$assert$;
SELECT 'N4_TOTAL|cases=' || count(*) || '|pass=' || count(*) FILTER (WHERE ok) FROM pg_temp.section4_results;
ROLLBACK;

\echo N_REGRESSION_SECTION_5
-- Disposable PostgreSQL replay. All cases roll back.
BEGIN;
CREATE TEMP TABLE snapshot_baseline_sql(definition text);
INSERT INTO snapshot_baseline_sql VALUES ($baseline$CREATE OR REPLACE FUNCTION public.capture_report_target_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  caller_id uuid := auth.uid();
  reported_target record;
BEGIN
  -- Invoker rights deliberately keep RLS and column grants in force. Explicit
  -- predicates below mirror the product's current reportable states and make
  -- the contract reviewable even if an RLS policy is later broadened.
  IF caller_id IS NOT NULL AND caller_id <> NEW.reporter_id THEN
    RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
  END IF;

  IF NEW.target_type = 'message' THEN
    SELECT
      message.id,
      message.conversation_id,
      message.sender_id,
      message.content,
      message.message_type,
      message.created_at,
      conversation.buyer_id,
      conversation.seller_id,
      target_profile.nickname AS target_user_nickname
    INTO reported_target
    FROM public.messages AS message
    INNER JOIN public.conversations AS conversation
      ON conversation.id = message.conversation_id
    INNER JOIN public.profiles AS target_profile
      ON target_profile.id = message.sender_id
    WHERE message.id = NEW.target_id
      AND NEW.reporter_id IN (
        conversation.buyer_id,
        conversation.seller_id
      )
      AND NEW.reporter_id <> message.sender_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    -- Coordinate with the symmetric block migration. Rechecking blocks after
    -- the shared pair lock closes the report-vs-block race without revealing
    -- who blocked whom.
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(
        LEAST(
          reported_target.buyer_id::text,
          reported_target.seller_id::text
        ) || ':' || GREATEST(
          reported_target.buyer_id::text,
          reported_target.seller_id::text
        ),
        0
      )
    );

    IF (
      caller_id IS NOT NULL
      AND NOT private.current_user_can_access_pair(
        reported_target.buyer_id,
        reported_target.seller_id
      )
    ) OR (
      caller_id IS NULL
      AND EXISTS (
        SELECT 1
        FROM public.blocks AS block_relation
        WHERE (
          block_relation.blocker_id = reported_target.buyer_id
          AND block_relation.blocked_id = reported_target.seller_id
        ) OR (
          block_relation.blocker_id = reported_target.seller_id
          AND block_relation.blocked_id = reported_target.buyer_id
        )
      )
    ) THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'message',
      'target_id', reported_target.id,
      'target_user_id', reported_target.sender_id,
      'target_user_nickname', reported_target.target_user_nickname,
      'message_id', reported_target.id,
      'conversation_id', reported_target.conversation_id,
      'sender_id', reported_target.sender_id,
      'content', reported_target.content,
      'message_type', reported_target.message_type,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
  ELSIF NEW.target_type = 'item' THEN
    SELECT
      item.id,
      item.user_id,
      item.title,
      item.description,
      item.images,
      item.created_at,
      target_profile.nickname AS target_user_nickname
    INTO reported_target
    FROM public.items AS item
    INNER JOIN public.profiles AS target_profile
      ON target_profile.id = item.user_id
    WHERE item.id = NEW.target_id
      AND item.status <> 'deleted'::public.item_status
      AND item.user_id <> NEW.reporter_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'item',
      'target_id', reported_target.id,
      'target_user_id', reported_target.user_id,
      'target_user_nickname', reported_target.target_user_nickname,
      'title', reported_target.title,
      'description', reported_target.description,
      'images', reported_target.images,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
  ELSIF NEW.target_type = 'post' THEN
    SELECT
      post.id,
      post.user_id,
      post.title,
      post.category,
      post.content,
      post.images,
      post.created_at,
      target_profile.nickname AS target_user_nickname
    INTO reported_target
    FROM public.posts AS post
    INNER JOIN public.profiles AS target_profile
      ON target_profile.id = post.user_id
    WHERE post.id = NEW.target_id
      AND post.status = 'active'
      AND post.user_id <> NEW.reporter_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'post',
      'target_id', reported_target.id,
      'target_user_id', reported_target.user_id,
      'target_user_nickname', reported_target.target_user_nickname,
      'title', reported_target.title,
      'category', reported_target.category,
      'content', reported_target.content,
      'images', reported_target.images,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
  ELSIF NEW.target_type = 'comment' THEN
    SELECT
      comment.id,
      comment.post_id,
      comment.user_id,
      comment.content,
      comment.created_at,
      target_profile.nickname AS target_user_nickname
    INTO reported_target
    FROM public.post_comments AS comment
    INNER JOIN public.posts AS parent_post
      ON parent_post.id = comment.post_id
    INNER JOIN public.profiles AS target_profile
      ON target_profile.id = comment.user_id
    WHERE comment.id = NEW.target_id
      AND comment.status = 'active'
      AND parent_post.status = 'active'
      AND comment.user_id <> NEW.reporter_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'comment',
      'target_id', reported_target.id,
      'target_user_id', reported_target.user_id,
      'target_user_nickname', reported_target.target_user_nickname,
      'post_id', reported_target.post_id,
      'content', reported_target.content,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
  ELSIF NEW.target_type = 'user' THEN
    SELECT
      target_profile.id,
      target_profile.nickname,
      target_profile.avatar_url,
      target_profile.bio,
      target_profile.status_text,
      target_profile.status_emoji,
      target_profile.created_at
    INTO reported_target
    FROM public.profiles AS target_profile
    WHERE target_profile.id = NEW.target_id
      AND target_profile.id <> NEW.reporter_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
    END IF;

    NEW.target_snapshot := pg_catalog.jsonb_build_object(
      'target_type', 'user',
      'target_id', reported_target.id,
      'target_user_id', reported_target.id,
      'target_user_nickname', reported_target.nickname,
      'avatar_url', reported_target.avatar_url,
      'bio', reported_target.bio,
      'status_text', reported_target.status_text,
      'status_emoji', reported_target.status_emoji,
      'created_at', reported_target.created_at,
      'captured_at', pg_catalog.statement_timestamp()
    );
  ELSE
    RAISE EXCEPTION 'report_target_unavailable' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END
$function$;$baseline$);
SET LOCAL statement_timeout='60s';
SET LOCAL lock_timeout='5s';
SET LOCAL search_path=pg_catalog,public;
CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS
$$ SELECT ('caac1223-2026-4000-8071-'||lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION pg_temp.expect(label text, actual boolean) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM true THEN RAISE EXCEPTION 'N assertion %',label; END IF;
END $$;
CREATE FUNCTION pg_temp.member(n integer, statement text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub',pg_temp.id(n)::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.id(n),'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  EXECUTE statement;
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims','{}',true);
END $$;
INSERT INTO auth.users(id,email,aud,role,raw_user_meta_data)
SELECT pg_temp.id(n),'n'||n||'@example.invalid','authenticated','authenticated',
  jsonb_build_object('nickname','Report member '||n) FROM unnest(ARRAY[51,52,53]) n;
CREATE TEMP TABLE n_cases(name text,statement text);
INSERT INTO n_cases VALUES
('bilingual-snapshot',$case$
  title_map:=jsonb_build_object('zh',E'\u4e66\u684c','en','Original desk');
  description_map:=jsonb_build_object('zh',E'\u6728\u5236','en','Original wooden desk');
  PERFORM pg_temp.member(51,format(
    'INSERT INTO public.items(id,user_id,title,description,price,title_i18n,description_i18n) VALUES(%L,%L,%L,%L,12,%L,%L)',
    pg_temp.id(501),pg_temp.id(51),E'\u4e66\u684c',E'\u6728\u5236',title_map,description_map));
  PERFORM pg_temp.member(52,format(
    'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,''item'',%L,''other'')',
    pg_temp.id(52),pg_temp.id(501)));
  SELECT target_snapshot INTO snapshot FROM public.reports WHERE target_id=pg_temp.id(501);
  PERFORM pg_temp.expect('both snapshot maps match',snapshot->'title_i18n'=title_map AND snapshot->'description_i18n'=description_map);
  PERFORM pg_temp.member(51,format(
    'UPDATE public.items SET title=%L,description=%L,title_i18n=%L,description_i18n=%L WHERE id=%L',
    'Edited desk','Edited description','{"en":"Edited desk"}','{"en":"Edited description"}',pg_temp.id(501)));
  PERFORM pg_temp.expect('report remains unchanged after author edit',
    (SELECT target_snapshot=snapshot FROM public.reports WHERE target_id=pg_temp.id(501)));
  PERFORM pg_temp.expect('original text retained',snapshot->>'title'=E'\u4e66\u684c' AND snapshot->>'description'=E'\u6728\u5236');
$case$),
('full-maps',$case$
  title_map:=jsonb_build_object('en',repeat('A',200),'zh',repeat('B',200),'ja',repeat('C',200),'ko',repeat('D',200),'zh-Hant',repeat('E',200));
  description_map:=jsonb_build_object('en',repeat('F',2000),'zh',repeat('G',2000),'ja',repeat('H',2000),'ko',repeat('I',2000),'zh-Hant',repeat('J',2000));
  PERFORM pg_temp.member(51,format(
    'INSERT INTO public.items(id,user_id,title,description,price,title_i18n,description_i18n) VALUES(%L,%L,%L,%L,12,%L,%L)',
    pg_temp.id(502),pg_temp.id(51),'Full maps','Full description',title_map,description_map));
  PERFORM pg_temp.member(52,format(
    'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,''item'',%L,''other'')',
    pg_temp.id(52),pg_temp.id(502)));
  SELECT target_snapshot INTO snapshot FROM public.reports WHERE target_id=pg_temp.id(502);
  PERFORM pg_temp.expect('all map values retained',snapshot->'title_i18n'=title_map AND snapshot->'description_i18n'=description_map);
$case$),
('five-kind-contracts',$case$
  INSERT INTO public.items(id,user_id,title,description,price)
    VALUES(pg_temp.id(503),pg_temp.id(51),'Plain desk','Plain description',12);
  INSERT INTO public.posts(id,user_id,content)
    VALUES(pg_temp.id(504),pg_temp.id(51),'Report topic body');
  INSERT INTO public.post_comments(id,post_id,user_id,content)
    VALUES(pg_temp.id(505),pg_temp.id(504),pg_temp.id(51),'Report reply body');
  INSERT INTO public.conversations(id,item_id,buyer_id,seller_id)
    VALUES(pg_temp.id(506),pg_temp.id(503),pg_temp.id(52),pg_temp.id(51));
  INSERT INTO public.messages(id,conversation_id,sender_id,content,message_type)
    VALUES(pg_temp.id(507),pg_temp.id(506),pg_temp.id(51),'Report message body','text');
  FOR kind,target IN SELECT * FROM (VALUES('item',503),('post',504),('comment',505),('message',507),('user',51)) AS v(k,n) LOOP
    PERFORM pg_temp.member(52,format(
      'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,%L,%L,''other'')',
      pg_temp.id(52),kind,pg_temp.id(target)));
    SELECT target_snapshot INTO snapshot FROM public.reports WHERE target_type=kind AND target_id=pg_temp.id(target);
    expected:=jsonb_build_object('target_type',kind,'target_id',pg_temp.id(target),'target_user_id',pg_temp.id(51),
      'target_user_nickname','Report member 51','captured_at',statement_timestamp());
    IF kind='item' THEN
      SELECT expected||jsonb_build_object('title',title,'description',description,'images',images,'created_at',created_at)
        INTO expected FROM public.items WHERE id=pg_temp.id(target);
    ELSIF kind='post' THEN
      SELECT expected||jsonb_build_object('title',title,'category',category,'content',content,'images',images,'created_at',created_at)
        INTO expected FROM public.posts WHERE id=pg_temp.id(target);
    ELSIF kind='comment' THEN
      SELECT expected||jsonb_build_object('post_id',post_id,'content',content,'created_at',created_at)
        INTO expected FROM public.post_comments WHERE id=pg_temp.id(target);
    ELSIF kind='message' THEN
      SELECT expected||jsonb_build_object('message_id',id,'conversation_id',conversation_id,'sender_id',sender_id,
        'content',content,'message_type',message_type,'created_at',created_at)
        INTO expected FROM public.messages WHERE id=pg_temp.id(target);
    ELSE
      SELECT expected||jsonb_build_object('avatar_url',avatar_url,'bio',bio,'status_text',status_text,'status_emoji',status_emoji,'created_at',created_at)
        INTO expected FROM public.profiles WHERE id=pg_temp.id(target);
    END IF;
    PERFORM pg_temp.expect(kind||' complete snapshot equality',snapshot=expected);
  END LOOP;
$case$),
('mapless-baseline',$case$
  PERFORM pg_temp.member(51,format(
    'INSERT INTO public.items(id,user_id,title,description,price) VALUES(%L,%L,%L,%L,12)',
    pg_temp.id(508),pg_temp.id(51),'Plain original title',NULL));
  PERFORM pg_temp.member(52,format(
    'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,''item'',%L,''other'')',
    pg_temp.id(52),pg_temp.id(508)));
  SELECT target_snapshot INTO snapshot FROM public.reports
    WHERE target_id=pg_temp.id(508) AND reporter_id=pg_temp.id(52);
  EXECUTE (SELECT definition FROM pg_temp.snapshot_baseline_sql);
  PERFORM pg_temp.member(53,format(
    'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,''item'',%L,''other'')',
    pg_temp.id(53),pg_temp.id(508)));
  SELECT target_snapshot INTO expected FROM public.reports
    WHERE target_id=pg_temp.id(508) AND reporter_id=pg_temp.id(53);
  PERFORM pg_temp.expect('mapless snapshot equals baseline output',snapshot=expected);
$case$),
('title-map-only',$case$
  title_map:=jsonb_build_object('zh',E'\u4e66\u684c','en','Original desk');
  PERFORM pg_temp.member(51,format(
    'INSERT INTO public.items(id,user_id,title,description,price,title_i18n) VALUES(%L,%L,%L,%L,12,%L)',
    pg_temp.id(509),pg_temp.id(51),E'\u4e66\u684c','Plain description',title_map));
  PERFORM pg_temp.member(52,format(
    'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,''item'',%L,''other'')',
    pg_temp.id(52),pg_temp.id(509)));
  SELECT target_snapshot INTO snapshot FROM public.reports WHERE target_id=pg_temp.id(509);
  PERFORM pg_temp.expect('only title map is captured',
    snapshot->'title_i18n'=title_map AND NOT snapshot ? 'description_i18n');
$case$),
('description-map-only',$case$
  description_map:=jsonb_build_object('zh',E'\u6728\u5236','en','Original wooden desk');
  PERFORM pg_temp.member(51,format(
    'INSERT INTO public.items(id,user_id,title,description,price,description_i18n) VALUES(%L,%L,%L,%L,12,%L)',
    pg_temp.id(510),pg_temp.id(51),'Plain title',E'\u6728\u5236',description_map));
  PERFORM pg_temp.member(52,format(
    'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,''item'',%L,''other'')',
    pg_temp.id(52),pg_temp.id(510)));
  SELECT target_snapshot INTO snapshot FROM public.reports WHERE target_id=pg_temp.id(510);
  PERFORM pg_temp.expect('only description map is captured',
    snapshot->'description_i18n'=description_map AND NOT snapshot ? 'title_i18n');
$case$),
('empty-maps',$case$
  INSERT INTO public.items(id,user_id,title,description,price)
    VALUES(pg_temp.id(511),pg_temp.id(51),'Legacy plain title','Legacy plain description',12);
  -- Construct a historical empty-map row, then restore the current boundary.
  ALTER TABLE public.items DISABLE TRIGGER authoritative_public_write_boundary;
  UPDATE public.items SET title_i18n='{}',description_i18n='{}' WHERE id=pg_temp.id(511);
  ALTER TABLE public.items ENABLE TRIGGER authoritative_public_write_boundary;
  PERFORM pg_temp.member(52,format(
    'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,''item'',%L,''other'')',
    pg_temp.id(52),pg_temp.id(511)));
  SELECT target_snapshot INTO snapshot FROM public.reports
    WHERE target_id=pg_temp.id(511) AND reporter_id=pg_temp.id(52);
  EXECUTE (SELECT definition FROM pg_temp.snapshot_baseline_sql);
  PERFORM pg_temp.member(53,format(
    'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,''item'',%L,''other'')',
    pg_temp.id(53),pg_temp.id(511)));
  SELECT target_snapshot INTO expected FROM public.reports
    WHERE target_id=pg_temp.id(511) AND reporter_id=pg_temp.id(53);
  PERFORM pg_temp.expect('empty-map snapshot equals baseline output',snapshot=expected);
$case$),
('mixed-empty-map',$case$
  title_map:=jsonb_build_object('en','Original desk');
  INSERT INTO public.items(id,user_id,title,description,price,title_i18n)
    VALUES(pg_temp.id(512),pg_temp.id(51),'Original desk','Original description',12,title_map);
  ALTER TABLE public.items DISABLE TRIGGER authoritative_public_write_boundary;
  UPDATE public.items SET description_i18n='{}' WHERE id=pg_temp.id(512);
  ALTER TABLE public.items ENABLE TRIGGER authoritative_public_write_boundary;
  PERFORM pg_temp.member(52,format(
    'INSERT INTO public.reports(reporter_id,target_type,target_id,reason) VALUES(%L,''item'',%L,''other'')',
    pg_temp.id(52),pg_temp.id(512)));
  SELECT target_snapshot INTO snapshot FROM public.reports WHERE target_id=pg_temp.id(512);
  PERFORM pg_temp.expect('the present map is retained and the empty map omitted',
    snapshot->'title_i18n'=title_map AND NOT snapshot ? 'description_i18n');
$case$),
('snapshot-read-boundary',$case$
  PERFORM pg_temp.expect('member column privilege',NOT has_column_privilege('authenticated','public.reports','target_snapshot','SELECT'));
  PERFORM pg_temp.expect('anonymous column privilege',NOT has_column_privilege('anon','public.reports','target_snapshot','SELECT'));
  PERFORM pg_temp.expect('service column privilege',has_column_privilege('service_role','public.reports','target_snapshot','SELECT'));
  BEGIN
    PERFORM pg_temp.member(52,'SELECT target_snapshot FROM public.reports');
    RAISE EXCEPTION 'member read returned';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    SET LOCAL ROLE anon;
    PERFORM target_snapshot FROM public.reports;
    RAISE EXCEPTION 'anonymous read returned';
  EXCEPTION WHEN insufficient_privilege THEN RESET ROLE;
  END;
$case$);
DO $run$
DECLARE c record; passed boolean; detail text; total integer:=0; good integer:=0;
BEGIN
  FOR c IN SELECT * FROM n_cases ORDER BY name LOOP
    total:=total+1; passed:=false; detail:='';
    BEGIN
      EXECUTE 'DO $one$ DECLARE snapshot jsonb; expected jsonb; title_map jsonb; description_map jsonb; kind text; target integer; BEGIN '||c.statement||' END $one$;';
      RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='rollback_success';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN passed:=true;
    WHEN OTHERS THEN detail:=SQLSTATE||':'||SQLERRM;
    END;
    IF passed THEN good:=good+1; END IF;
    RAISE NOTICE 'N_CASE|%|pass=%|%',c.name,CASE WHEN passed THEN 't' ELSE 'f' END,detail;
  END LOOP;
  RAISE NOTICE 'N_TOTAL|cases=%|pass=%|fail=%',total,good,total-good;
  IF total <> 9 OR good <> total THEN
    RAISE EXCEPTION 'write_limits_and_moderation_regression:section5:%/%',good,total;
  END IF;
END $run$;
ROLLBACK;

\echo N_REGRESSION_SECTION_6
BEGIN;
SET LOCAL statement_timeout = '90s';
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = pg_catalog, public;
SELECT set_config('request.jwt.claims', '{}', true);
SELECT set_config('request.jwt.claim.sub', '', true);

CREATE FUNCTION pg_temp.id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
  SELECT ('caac0071-0006-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;
CREATE TEMP TABLE nickname_results(label text, expected text, observed text, ok boolean, baseline_gap boolean);
CREATE TEMP TABLE nickname_cases(ord integer, nickname text);

CREATE FUNCTION pg_temp.check_name(
  label_in text, actor text, member integer, statement text,
  probe text, wanted text, baseline_gap_in boolean DEFAULT false
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  observed text;
  value text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', CASE WHEN actor = 'authenticated' THEN pg_temp.id(member)::text ELSE '' END, true);
  PERFORM set_config('request.jwt.claims', CASE
    WHEN actor = 'authenticated' THEN jsonb_build_object('role', actor, 'sub', pg_temp.id(member))::text
    WHEN actor = 'service_role' THEN '{"role":"service_role"}'
    ELSE '{}' END, true);
  BEGIN
    IF actor = 'authenticated' THEN
      SET LOCAL ROLE authenticated;
    ELSIF actor = 'service_role' THEN
      SET LOCAL ROLE service_role;
    END IF;
    EXECUTE statement;
    EXECUTE probe INTO value;
    observed := 'ok:' || coalesce(value, '<null>');
    RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'case_complete';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN
    NULL;
  WHEN OTHERS THEN
    observed := SQLSTATE || ':' || SQLERRM;
  END;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '{}', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  INSERT INTO nickname_results VALUES (label_in, wanted, observed, observed = wanted, baseline_gap_in);
END
$$;

INSERT INTO auth.users(id, email, aud, role, raw_user_meta_data)
SELECT pg_temp.id(n), 'nickname-fixture-' || n || '@example.test', 'authenticated', 'authenticated',
  jsonb_build_object('nickname', 'Member ' || n) FROM generate_series(1, 3) n;
UPDATE public.profiles SET is_illini_verified = true WHERE id IN (SELECT pg_temp.id(n) FROM generate_series(1, 3) n);
DELETE FROM public.profiles WHERE id = pg_temp.id(2);
UPDATE public.profiles SET nickname = 'admin' WHERE id = pg_temp.id(3);

INSERT INTO nickname_cases VALUES
  (1, E'\u7ad9\u52a1'),
  (2, E'\u7ad9 \u52a1'),
  (3, E'!\u7ad9\u52a1!'),
  (4, E'\u7ad9\u00b7\u52a1'),
  (5, E'\u7ad9\u52d9'),
  (6, E'\u7ad9 \u52d9'),
  (7, E'!\u7ad9\u52d9!'),
  (8, E'\u7ad9\u00b7\u52d9'),
  (9, E'\u5b98\u65b9'),
  (10, E'\u5b98 \u65b9'),
  (11, E'!\u5b98\u65b9!'),
  (12, E'\u5b98\u00b7\u65b9'),
  (13, E'\u7ba1\u7406\u5458'),
  (14, E'\u7ba1 \u7406 \u5458'),
  (15, E'!\u7ba1\u7406\u5458!'),
  (16, E'\u7ba1\u00b7\u7406\u00b7\u5458'),
  (17, E'\u7ba1\u7406\u54e1'),
  (18, E'\u7ba1 \u7406 \u54e1'),
  (19, E'!\u7ba1\u7406\u54e1!'),
  (20, E'\u7ba1\u00b7\u7406\u00b7\u54e1'),
  (21, E'\u5ba2\u670d'),
  (22, E'\u5ba2 \u670d'),
  (23, E'!\u5ba2\u670d!'),
  (24, E'\u5ba2\u00b7\u670d'),
  (25, E'caaci'),
  (26, E'c a a c i'),
  (27, E'\uff43\uff41\uff41\uff43\uff49'),
  (28, E'CAACI'),
  (29, E'!caaci!'),
  (30, E'c\u00b7a\u00b7a\u00b7c\u00b7i'),
  (31, E'\u0441aaci'),
  (32, E'cornfieldteam'),
  (33, E'c o r n f i e l d t e a m'),
  (34, E'\uff43\uff4f\uff52\uff4e\uff46\uff49\uff45\uff4c\uff44\uff54\uff45\uff41\uff4d'),
  (35, E'CORNFIELDTEAM'),
  (36, E'!cornfieldteam!'),
  (37, E'c\u00b7o\u00b7r\u00b7n\u00b7f\u00b7i\u00b7e\u00b7l\u00b7d\u00b7t\u00b7e\u00b7a\u00b7m'),
  (38, E'\u0441ornfieldteam'),
  (39, E'cornfieldofficial'),
  (40, E'c o r n f i e l d o f f i c i a l'),
  (41, E'\uff43\uff4f\uff52\uff4e\uff46\uff49\uff45\uff4c\uff44\uff4f\uff46\uff46\uff49\uff43\uff49\uff41\uff4c'),
  (42, E'CORNFIELDOFFICIAL'),
  (43, E'!cornfieldofficial!'),
  (44, E'c\u00b7o\u00b7r\u00b7n\u00b7f\u00b7i\u00b7e\u00b7l\u00b7d\u00b7o\u00b7f\u00b7f\u00b7i\u00b7c\u00b7i\u00b7a\u00b7l'),
  (45, E'\u0441ornfieldofficial'),
  (46, E'illinimarket'),
  (47, E'i l l i n i m a r k e t'),
  (48, E'\uff49\uff4c\uff4c\uff49\uff4e\uff49\uff4d\uff41\uff52\uff4b\uff45\uff54'),
  (49, E'ILLINIMARKET'),
  (50, E'!illinimarket!'),
  (51, E'i\u00b7l\u00b7l\u00b7i\u00b7n\u00b7i\u00b7m\u00b7a\u00b7r\u00b7k\u00b7e\u00b7t'),
  (52, E'\u0456llinimarket'),
  (53, E'\u7389\u7c73\u5730'),
  (54, E'\u7389 \u7c73 \u5730'),
  (55, E'!\u7389\u7c73\u5730!'),
  (56, E'\u7389\u00b7\u7c73\u00b7\u5730'),
  (57, E'cornfield'),
  (58, E'c o r n f i e l d'),
  (59, E'\uff43\uff4f\uff52\uff4e\uff46\uff49\uff45\uff4c\uff44'),
  (60, E'CORNFIELD'),
  (61, E'!cornfield!'),
  (62, E'c\u00b7o\u00b7r\u00b7n\u00b7f\u00b7i\u00b7e\u00b7l\u00b7d'),
  (63, E'\u0441ornfield'),
  (64, E'admin'),
  (65, E'a d m i n'),
  (66, E'\uff41\uff44\uff4d\uff49\uff4e'),
  (67, E'ADMIN'),
  (68, E'!admin!'),
  (69, E'a\u00b7d\u00b7m\u00b7i\u00b7n'),
  (70, E'\u0430dmin'),
  (71, E'administrator'),
  (72, E'a d m i n i s t r a t o r'),
  (73, E'\uff41\uff44\uff4d\uff49\uff4e\uff49\uff53\uff54\uff52\uff41\uff54\uff4f\uff52'),
  (74, E'ADMINISTRATOR'),
  (75, E'!administrator!'),
  (76, E'a\u00b7d\u00b7m\u00b7i\u00b7n\u00b7i\u00b7s\u00b7t\u00b7r\u00b7a\u00b7t\u00b7o\u00b7r'),
  (77, E'\u0430dministrator'),
  (78, E'moderator'),
  (79, E'm o d e r a t o r'),
  (80, E'\uff4d\uff4f\uff44\uff45\uff52\uff41\uff54\uff4f\uff52'),
  (81, E'MODERATOR'),
  (82, E'!moderator!'),
  (83, E'm\u00b7o\u00b7d\u00b7e\u00b7r\u00b7a\u00b7t\u00b7o\u00b7r'),
  (84, E'm\u03bfderator'),
  (85, E'official'),
  (86, E'o f f i c i a l'),
  (87, E'\uff4f\uff46\uff46\uff49\uff43\uff49\uff41\uff4c'),
  (88, E'OFFICIAL'),
  (89, E'!official!'),
  (90, E'o\u00b7f\u00b7f\u00b7i\u00b7c\u00b7i\u00b7a\u00b7l'),
  (91, E'\u03bffficial'),
  (92, E'support'),
  (93, E's u p p o r t'),
  (94, E'\uff53\uff55\uff50\uff50\uff4f\uff52\uff54'),
  (95, E'SUPPORT'),
  (96, E'!support!'),
  (97, E's\u00b7u\u00b7p\u00b7p\u00b7o\u00b7r\u00b7t'),
  (98, E'\u0455upport'),
  (99, E'staff'),
  (100, E's t a f f'),
  (101, E'\uff53\uff54\uff41\uff46\uff46'),
  (102, E'STAFF'),
  (103, E'!staff!'),
  (104, E's\u00b7t\u00b7a\u00b7f\u00b7f'),
  (105, E'\u0455taff'),
  (106, E'\u00c1dmin'),
  (107, E'\u04d3dmin'),
  (108, E'SUPP0RT'),
  (109, E'adm1n'),
  (110, E'admln'),
  (111, E'c\u03bfrnfield'),
  (112, E'cafe-caaci'),
  (113, E'the cornfield team'),
  (114, E'ILLINI-MARKET');

INSERT INTO nickname_cases VALUES
  (115, E'su\u03c1\u03c1ort'), (116, E's\u03c5pport'), (117, E'a\u03b4min'),
  (118, E'\u03f2ornfield'), (119, E'\u03f9ornfield'),
  (120, E'ADMI\u039d'), (121, E'COR\u039dFIELD');

DO $cases$
DECLARE
  c record;
  member_probe text := format('SELECT nickname FROM public.profiles WHERE id = %L', pg_temp.id(1));
  insert_probe text := format('SELECT nickname FROM public.profiles WHERE id = %L', pg_temp.id(2));
  user_probe text := format('SELECT nickname FROM public.profiles WHERE id = %L', pg_temp.id(101));
BEGIN
  FOR c IN SELECT * FROM nickname_cases ORDER BY ord LOOP
    PERFORM pg_temp.check_name('rename-' || c.ord, 'authenticated', 1,
      format('UPDATE public.profiles SET nickname = %L WHERE id = %L', c.nickname, pg_temp.id(1)),
      member_probe, '22023:nickname_reserved', true);
    PERFORM pg_temp.check_name('onboarding-' || c.ord, 'authenticated', 1,
      format('SELECT public.mark_onboarded(%L, %L, %L::uuid, NULL::text)', c.nickname, 'uiuc', pg_temp.id(1)),
      member_probe, '22023:nickname_reserved', true);
    PERFORM pg_temp.check_name('service-' || c.ord, 'service_role', 1,
      format('UPDATE public.profiles SET nickname = %L WHERE id = %L', c.nickname, pg_temp.id(1)),
      member_probe, '22023:nickname_reserved', true);
    PERFORM pg_temp.check_name('insert-member-' || c.ord, 'authenticated', 2,
      format('INSERT INTO public.profiles(id, nickname) VALUES (%L, %L)', pg_temp.id(2), c.nickname),
      insert_probe, '22023:nickname_reserved', true);
    PERFORM pg_temp.check_name('insert-service-' || c.ord, 'service_role', 2,
      format('INSERT INTO public.profiles(id, nickname) VALUES (%L, %L)', pg_temp.id(2), c.nickname),
      insert_probe, '22023:nickname_reserved', true);
    PERFORM pg_temp.check_name('owner-' || c.ord, 'owner', 1,
      format('UPDATE public.profiles SET nickname = %L WHERE id = %L', c.nickname, pg_temp.id(1)),
      member_probe, 'ok:' || c.nickname);
    PERFORM pg_temp.check_name('signup-' || c.ord, 'owner', 101,
      format('INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES (%L, %L, %L::jsonb)',
        pg_temp.id(101), 'nickname-signup@example.test', jsonb_build_object('nickname', c.nickname)),
      user_probe, CASE WHEN c.ord IN (40, 44) THEN 'ok:' || left(c.nickname, 30) ELSE 'ok:Illini User' END,
      c.ord NOT IN (40, 44));
    PERFORM pg_temp.check_name('wechat-' || c.ord, 'owner', 101,
      format('INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES (%L, %L, %L::jsonb)',
        pg_temp.id(101), 'nickname-wechat@example.test', jsonb_build_object('nickname', c.nickname, 'provider', 'wechat')),
      user_probe, CASE WHEN c.ord IN (40, 44) THEN 'ok:' || left(c.nickname, 30) ELSE 'ok:Illini User' END,
      c.ord NOT IN (40, 44));
  END LOOP;
  FOR c IN SELECT * FROM (VALUES ('CornfieldKid'), ('Adminton'), (E'\u7389\u7c73\u5730\u7684\u732b')) AS allowed(nickname) LOOP
    PERFORM pg_temp.check_name('allowed-rename-' || c.nickname, 'authenticated', 1,
      format('UPDATE public.profiles SET nickname = %L WHERE id = %L', c.nickname, pg_temp.id(1)),
      member_probe, 'ok:' || c.nickname);
    PERFORM pg_temp.check_name('allowed-onboarding-' || c.nickname, 'authenticated', 1,
      format('SELECT public.mark_onboarded(%L, %L, %L::uuid, NULL::text)', c.nickname, 'uiuc', pg_temp.id(1)),
      member_probe, 'ok:' || c.nickname);
    PERFORM pg_temp.check_name('allowed-service-' || c.nickname, 'service_role', 1,
      format('UPDATE public.profiles SET nickname = %L WHERE id = %L', c.nickname, pg_temp.id(1)),
      member_probe, 'ok:' || c.nickname);
  END LOOP;
  PERFORM pg_temp.check_name('existing-bio', 'authenticated', 3,
    format('UPDATE public.profiles SET bio = %L WHERE id = %L', 'A short bio', pg_temp.id(3)),
    format('SELECT nickname || %L || bio FROM public.profiles WHERE id = %L', ':', pg_temp.id(3)),
    'ok:admin:A short bio');
  PERFORM pg_temp.check_name('existing-rename', 'authenticated', 3,
    format('UPDATE public.profiles SET nickname = %L WHERE id = %L', 'support', pg_temp.id(3)),
    format('SELECT nickname FROM public.profiles WHERE id = %L', pg_temp.id(3)),
    '22023:nickname_reserved', true);
  PERFORM pg_temp.check_name('signup-full-name', 'owner', 101,
    format('INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES (%L, %L, %L::jsonb)',
      pg_temp.id(101), 'nickname-signup@example.test', '{"full_name":"admin"}'),
    user_probe, 'ok:Illini User', true);
  PERFORM pg_temp.check_name('signup-name', 'owner', 101,
    format('INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES (%L, %L, %L::jsonb)',
      pg_temp.id(101), 'nickname-signup@example.test', '{"name":"support"}'),
    user_probe, 'ok:Illini User', true);
  PERFORM pg_temp.check_name('signup-email-default', 'owner', 101,
    format('INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES (%L, %L, %L::jsonb)',
      pg_temp.id(101), 'staff@example.test', '{}'),
    user_probe, 'ok:Illini User', true);
  PERFORM pg_temp.check_name('signup-metadata-priority', 'owner', 101,
    format('INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES (%L, %L, %L::jsonb)',
      pg_temp.id(101), 'nickname-signup@example.test', '{"nickname":"CornfieldKid","full_name":"admin"}'),
    user_probe, 'ok:CornfieldKid');
END
$cases$;

SELECT 'CASE|' || label || '|ok=' || ok || '|expected=' || expected || '|observed=' || observed FROM nickname_results ORDER BY label;
SELECT 'SUMMARY|total=' || count(*) || '|passed=' || count(*) FILTER (WHERE ok)
  || '|failed=' || count(*) FILTER (WHERE NOT ok)
  || '|unexpected=' || count(*) FILTER (WHERE NOT ok AND NOT baseline_gap)
  || '|gap_passed=' || count(*) FILTER (WHERE baseline_gap AND ok)
  FROM nickname_results;
DO $assert$
BEGIN
  IF (SELECT count(*) FROM nickname_results) <> 983
     OR EXISTS (SELECT 1 FROM nickname_results WHERE ok IS DISTINCT FROM true) THEN
    RAISE EXCEPTION 'write_limits_and_moderation_regression:section6';
  END IF;
END
$assert$;
ROLLBACK;

\echo N_REGRESSION_SECTION_6_MARKS
BEGIN;
SET LOCAL statement_timeout = '60s';
SET LOCAL lock_timeout = '5s';
SELECT set_config('request.jwt.claims', '{}', true);
SELECT set_config('request.jwt.claim.sub', '', true);
INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
  ('caac0071-0006-4000-8000-000000001001', 'nickname-marks@example.test', '{"nickname":"Member"}');
UPDATE public.profiles SET is_illini_verified = true WHERE id = 'caac0071-0006-4000-8000-000000001001';
CREATE TEMP TABLE mark_cases(id integer, nickname text);
INSERT INTO mark_cases VALUES
  (1, E'ad\u093emin'), (2, E'ad\u0670min'), (3, E'ad\u0b3emin'),
  (4, E'ad\U0001d165min'), (5, E'ad\u064bmin'), (6, E'ad\u0301min');
CREATE TEMP TABLE mark_results(id integer, path text, observed text, ok boolean);
DO $cases$
DECLARE
  c record;
  actor text;
  observed text;
  stored text;
BEGIN
  FOR c IN SELECT * FROM mark_cases ORDER BY id LOOP
    FOREACH actor IN ARRAY ARRAY['authenticated', 'service_role'] LOOP
      PERFORM set_config('request.jwt.claim.sub', CASE WHEN actor = 'authenticated'
        THEN 'caac0071-0006-4000-8000-000000001001' ELSE '' END, true);
      PERFORM set_config('request.jwt.claims', jsonb_build_object(
        'role', actor, 'sub', CASE WHEN actor = 'authenticated'
          THEN 'caac0071-0006-4000-8000-000000001001' ELSE NULL END)::text, true);
      BEGIN
        IF actor = 'authenticated' THEN SET LOCAL ROLE authenticated;
        ELSE SET LOCAL ROLE service_role; END IF;
        UPDATE public.profiles SET nickname = c.nickname WHERE id = 'caac0071-0006-4000-8000-000000001001';
        SELECT nickname INTO stored FROM public.profiles WHERE id = 'caac0071-0006-4000-8000-000000001001';
        observed := CASE WHEN stored = c.nickname THEN 'accepted' ELSE 'stored_mismatch' END;
        RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'case_complete';
      EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
      WHEN OTHERS THEN observed := SQLSTATE || ':' || SQLERRM;
      END;
      RESET ROLE;
      INSERT INTO mark_results VALUES(c.id, actor, observed, observed = '22023:nickname_reserved');
    END LOOP;
  END LOOP;
END
$cases$;
SELECT 'MARK|' || id || '|' || path || '|observed=' || observed || '|ok=' || ok FROM mark_results ORDER BY id, path;
SELECT 'MARK_SUMMARY|total=' || count(*) || '|pass=' || count(*) FILTER (WHERE ok)
  || '|fail=' || count(*) FILTER (WHERE NOT ok)
  || '|unexpected=' || count(*) FILTER (WHERE observed NOT IN ('accepted', '22023:nickname_reserved'))
FROM mark_results;
DO $assert$
BEGIN
  IF (SELECT count(*) FROM mark_results) <> 12
     OR EXISTS (SELECT 1 FROM mark_results WHERE ok IS DISTINCT FROM true) THEN
    RAISE EXCEPTION 'write_limits_and_moderation_regression:section6-marks';
  END IF;
END
$assert$;
ROLLBACK;

\echo N_REGRESSION_SECTION_6_STORED
-- Sign-up checks use the nickname that is stored.
BEGIN;
SET LOCAL statement_timeout = '60s';
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = pg_catalog, public;
SELECT set_config('request.jwt.claims', '{}', true);
SELECT set_config('request.jwt.claim.sub', '', true);
CREATE TEMP TABLE stored_signup_cases(ord integer, nickname text, expected text);
INSERT INTO stored_signup_cases VALUES
  (1, 'admin' || repeat(' ', 30) || 'x', 'Illini User'),
  (2, 'official' || repeat('.', 40) || 'fan', 'Illini User'),
  (3, 'support' || repeat(E'\u200B', 30) || 'zz', 'Illini User'),
  (4, 'Regular member nickname sample' || 'cornfieldteam', 'Regular member nickname sample');
CREATE TEMP TABLE stored_signup_results(ord integer, passed boolean, observed text, expected text, error_state text);
DO $cases$
DECLARE
  c record;
  member_id uuid;
  stored text;
  matched boolean;
  error_code text;
BEGIN
  FOR c IN SELECT * FROM stored_signup_cases ORDER BY ord LOOP
    member_id := ('caac0071-0007-4000-8000-' || lpad(c.ord::text, 12, '0'))::uuid;
    stored := NULL;
    matched := false;
    error_code := NULL;
    BEGIN
      INSERT INTO auth.users(id, email, aud, role, raw_user_meta_data)
      VALUES (member_id, 'signup-stored-' || c.ord || '@example.test', 'authenticated', 'authenticated',
        jsonb_build_object('nickname', c.nickname));
      SELECT nickname INTO stored FROM public.profiles WHERE id = member_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'stored_signup_profile_missing';
      END IF;
      matched := stored IS NOT DISTINCT FROM c.expected;
      RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'case_complete';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
    WHEN OTHERS THEN
      stored := SQLERRM;
      error_code := SQLSTATE;
      matched := false;
    END;
    INSERT INTO stored_signup_results VALUES(c.ord, matched, stored, c.expected, error_code);
    RAISE NOTICE 'N_SIGNUP_CASE|signup-stored-%|pass=%|sqlstate=%',
      c.ord, CASE WHEN matched THEN 't' ELSE 'f' END, coalesce(error_code, '00000');
  END LOOP;
END
$cases$;
SELECT 'N_SIGNUP_TOTAL|cases=' || count(*) || '|pass=' || count(*) FILTER (WHERE passed)
  || '|fail=' || count(*) FILTER (WHERE NOT passed) || '|errors=' || count(error_state)
FROM stored_signup_results;
DO $assert$
BEGIN
  IF (SELECT count(*) FROM stored_signup_results) <> 4
     OR EXISTS (SELECT 1 FROM stored_signup_results WHERE passed IS DISTINCT FROM true OR error_state IS NOT NULL) THEN
    RAISE EXCEPTION 'write_limits_and_moderation_regression:stored_signup';
  END IF;
END
$assert$;
SELECT 'N_REGRESSION_PASS|cases=1184';
ROLLBACK;
