-- Read-only verification for 20261223014705_moderation_latin_word_start.sql. Run as postgres.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $verify$
DECLARE
  -- What a pattern allows between two letters of a word, and where the keyword has a space or in its spaced spelling.
  seps constant text := E'[-._,\u3002\uff0c\u3001]*';
  gaps constant text := E'[-._,\u3002\uff0c\u3001[:space:]]*';
  expected record;
  routine record;
  checked record;
  listed text;
BEGIN
  -- The body I issues (1) and the two functions it calls, which I leaves alone (2, 3): stored body first.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.content_moderation_check(text)', '16baa12df71c5835d04a507f2589b175', true, 's', 'search_path=public', 'plpgsql'),
    (2, 'public.content_moderation_normalize(text)', 'ea879499d40a662863e0783cce0f29e3', false, 'i', 'search_path=pg_catalog', 'sql'),
    (3, 'public.content_moderation_fold_han(text)', '58dad19365a33664c56c98551ec1cf96', false, 'i', '', 'sql')
    ) AS known(ord, signature, body_md5, definer, volatility, settings, language) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5 INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'moderation_latin_word_start_function_body:%:%', expected.signature, coalesce(routine.body_md5, 'missing');
    END IF;
  END LOOP;
  -- Then owner and attributes, and for the keyword filter the API roles that may execute it: no client role.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.content_moderation_check(text)', '16baa12df71c5835d04a507f2589b175', true, 's', 'search_path=public', 'plpgsql'),
    (2, 'public.content_moderation_normalize(text)', 'ea879499d40a662863e0783cce0f29e3', false, 'i', 'search_path=pg_catalog', 'sql'),
    (3, 'public.content_moderation_fold_han(text)', '58dad19365a33664c56c98551ec1cf96', false, 'i', '', 'sql')
    ) AS known(ord, signature, body_md5, definer, volatility, settings, language) ORDER BY ord
  LOOP
    SELECT pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef, p.provolatile::text AS volatility,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings,
           pg_catalog.format_type(p.prorettype, NULL) AS result_type, l.lanname::text AS language, p.proacl INTO routine
      FROM pg_catalog.pg_proc AS p
      JOIN pg_catalog.pg_language AS l ON l.oid = p.prolang
     WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM expected.volatility
       OR routine.settings IS DISTINCT FROM expected.settings
       OR routine.result_type IS DISTINCT FROM 'text'
       OR routine.language IS DISTINCT FROM expected.language THEN
      RAISE EXCEPTION 'moderation_latin_word_start_function_settings:%:%|%|%|%|%|%', expected.signature,
        routine.owner, routine.prosecdef, routine.volatility, routine.settings, routine.result_type, routine.language;
    END IF;
    IF expected.ord = 1 THEN
      listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
      IF routine.proacl IS NULL OR listed NOT IN ('', 'service_role') THEN
        RAISE EXCEPTION 'moderation_latin_word_start_function_grants:%:%', expected.signature, listed;
      END IF;
    END IF;
  END LOOP;
  -- Every column of the keyword table, in order, as name:type:generated: I adds the last one and changes no other.
  SELECT pg_catalog.string_agg(a.attname::text || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attgenerated::text, ',' ORDER BY a.attnum) INTO listed
    FROM pg_catalog.pg_attribute AS a
   WHERE a.attrelid = pg_catalog.to_regclass('public.moderation_keywords') AND a.attnum > 0 AND NOT a.attisdropped;
  IF listed IS DISTINCT FROM 'id:bigint:,keyword:text:,category:text:,severity:smallint:,active:boolean:,created_at:timestamp with time zone:,match_word_boundary:boolean:s,match_pattern:text:s,latin_confirm_pattern:text:s' THEN
    RAISE EXCEPTION 'moderation_latin_word_start_columns:%', coalesce(listed, 'missing');
  END IF;
  -- The pattern of every keyword row is what the reviewed expression gives for its keyword, and that expression
  -- gives these patterns: ~ stands for seps and # for gaps. A keyword that is not five or more letters and digits
  -- gets none; heroin and forex get the first spelling only.
  FOR checked IN
    SELECT s.source, s.keyword
      FROM (
        SELECT 'row'::text AS source, kw.keyword, kw.latin_confirm_pattern AS stored
          FROM public.moderation_keywords AS kw
        UNION ALL
        SELECT 'probe', probe.keyword, pg_catalog.replace(pg_catalog.replace(probe.template, '~', seps), '#', gaps)
          FROM (VALUES
            ('casino', '(?:^|[^a-z0-9])(?:c~a~s~i~n~o|c#a#s#i#n#o(?:[^a-z0-9]|$))'),
            ('Fake  ID', '(?:^|[^a-z0-9])(?:f~a~k~e#i~d|f#a#k#e#i#d(?:[^a-z0-9]|$))'),
            (' kill yourself ', '(?:^|[^a-z0-9])(?:k~i~l~l#y~o~u~r~s~e~l~f|k#i#l#l#y#o#u#r#s#e#l#f(?:[^a-z0-9]|$))'),
            ('xiao77', '(?:^|[^a-z0-9])(?:x~i~a~o~7~7|x#i#a#o#7#7(?:[^a-z0-9]|$))'),
            ('heroin', '(?:^|[^a-z0-9])(?:h~e~r~o~i~n)'),
            ('Forex', '(?:^|[^a-z0-9])(?:f~o~r~e~x)'),
            ('meth', NULL),
            ('a b c d', NULL),
            ('fake_id', NULL),
            ('qa%pattern', NULL),
            (E'\u4ee3\u5199', NULL),
            (E'\u6362rmb', NULL),
            (E'\uff43\uff41\uff53\uff49\uff4e\uff4f', NULL)
          ) AS probe(keyword, template)
      ) AS s
     WHERE s.stored IS DISTINCT FROM (
    CASE
      WHEN pg_catalog.lower(public.content_moderation_fold_han(keyword)) ~ '^[a-z0-9 ]+$'
       AND pg_catalog.length(pg_catalog.replace(pg_catalog.lower(public.content_moderation_fold_han(keyword)), ' ', '')) >= 5
      THEN '(?:^|[^a-z0-9])(?:'
        || pg_catalog.regexp_replace(
             pg_catalog.regexp_replace(
               pg_catalog.btrim(pg_catalog.lower(public.content_moderation_fold_han(keyword)), ' '),
               '([a-z0-9])(?=[a-z0-9])', E'\\1[-._,\u3002\uff0c\u3001]*', 'g'),
             ' +', E'[-._,\u3002\uff0c\u3001[:space:]]*', 'g')
        || CASE
             WHEN pg_catalog.replace(pg_catalog.lower(public.content_moderation_fold_han(keyword)), ' ', '') IN ('heroin', 'forex')
             THEN ''
             ELSE '|'
               || pg_catalog.regexp_replace(
                    pg_catalog.replace(pg_catalog.lower(public.content_moderation_fold_han(keyword)), ' ', ''),
                    '([a-z0-9])(?=[a-z0-9])', E'\\1[-._,\u3002\uff0c\u3001[:space:]]*', 'g')
               || '(?:[^a-z0-9]|$)'
           END
        || ')'
    END)
     ORDER BY s.source COLLATE "C", s.keyword COLLATE "C"
     LIMIT 1
  LOOP
    RAISE EXCEPTION 'moderation_latin_word_start_pattern:%:%', checked.source, checked.keyword;
  END LOOP;
  RAISE NOTICE 'moderation_latin_word_start_verified';
END
$verify$;
ROLLBACK;
