-- D-69, migration I: a long Latin keyword is confirmed at a word start. A keyword made of five or more letters and
-- digits (a phrase such as "fake id" included) was matched only as a substring of the text with every space and
-- separator removed, so two ordinary words closed up into one: "Please come" holds secom, "The hero in" holds heroin.
-- That match stays as the first test. When it holds, the keyword must also be found in a copy of the text that keeps
-- its spaces and separators, starting at the start of the text or right after a character that is not a-z or 0-9.
-- This removes matches and adds none. Keywords of one to four characters, Chinese keywords, the intent rules and
-- content_moderation_normalize are unchanged; no keyword row is added, removed, switched off or edited; the function
-- keeps its signature, attributes, owner and grants. VERIFY_20261223014705_moderation_latin_word_start.sql checks it.
--
-- No longer refused, and accepted: a keyword right after another letter or digit (cryptocasino, 100casino); a keyword
-- spelled with spaces and followed at once by a letter or digit (ghost writers, dai xie2024); heroin and forex
-- spelled with spaces (h e r o i n, for ex). Still refused although ordinary, as before this migration: hero-in,
-- heroine, fake ideas, who re-sells.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- The body replaced below must be the one this migration was written against (20260916222000), on the keyword table
-- as that migration left it. A database that already holds this migration is left as it is: sending the file again
-- changes nothing.
DO $precheck$
DECLARE
  stored text;
  listed text;
BEGIN
  SELECT pg_catalog.md5(routine.prosrc) INTO stored
    FROM pg_catalog.pg_proc AS routine
   WHERE routine.oid = pg_catalog.to_regprocedure('public.content_moderation_check(text)');
  -- Every column of the keyword table, in order, as name:type:generated.
  SELECT pg_catalog.string_agg(a.attname::text || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attgenerated::text, ',' ORDER BY a.attnum) INTO listed
    FROM pg_catalog.pg_attribute AS a
   WHERE a.attrelid = pg_catalog.to_regclass('public.moderation_keywords') AND a.attnum > 0 AND NOT a.attisdropped;
  IF stored = '16baa12df71c5835d04a507f2589b175'
     AND listed = 'id:bigint:,keyword:text:,category:text:,severity:smallint:,active:boolean:,created_at:timestamp with time zone:,match_word_boundary:boolean:s,match_pattern:text:s,latin_confirm_pattern:text:s' THEN
    RETURN;
  END IF;
  IF stored IS DISTINCT FROM '7aa807339ff5f62844bcc42f150c70a8' THEN
    RAISE EXCEPTION 'moderation_latin_word_start_precondition:function_body:%', coalesce(stored, 'missing');
  END IF;
  IF listed IS DISTINCT FROM 'id:bigint:,keyword:text:,category:text:,severity:smallint:,active:boolean:,created_at:timestamp with time zone:,match_word_boundary:boolean:s,match_pattern:text:s' THEN
    RAISE EXCEPTION 'moderation_latin_word_start_precondition:columns:%', coalesce(listed, 'missing');
  END IF;
END
$precheck$;

-- The pattern a long Latin keyword is confirmed with, prepared once per keyword like match_pattern. It is null for
-- every other keyword. After the word start it accepts either spelling:
--   (1) the letters with nothing but separators (- . _ , and the three Chinese ones) between them, and spaces or
--       separators where the keyword itself has a space; nothing is asked of what follows, so casinos and fakeid match;
--   (2) the letters with spaces or separators between them, followed by the end of the text or a character that is
--       not a-z or 0-9, so "dai xie", "only fans" and "w h o r e" match.
-- heroin and forex get (1) only: spelled with a space they are everyday words ("the hero in this movie",
-- "for ex-roommate").
-- d69:column:latin_confirm_pattern:begin
ALTER TABLE public.moderation_keywords
  ADD COLUMN IF NOT EXISTS latin_confirm_pattern text GENERATED ALWAYS AS (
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
    END) STORED;
-- d69:column:latin_confirm_pattern:end

-- d69:fn:content_moderation_check:begin
CREATE OR REPLACE FUNCTION public.content_moderation_check(raw text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  norm   text;
  folded text;
  confirm text;
BEGIN
  IF raw IS NULL OR length(raw) = 0 THEN
    RETURN NULL;
  END IF;
  norm   := public.content_moderation_normalize(raw);
  folded := LOWER(normalize(COALESCE(raw, ''), NFKC));
  -- The copy a long Latin keyword is confirmed in: folded and lowercased like norm, without the invisible characters
  -- norm drops, but with its spaces and separators kept.
  confirm := regexp_replace(
    public.content_moderation_fold_han(folded),
    E'[\\u00AD\\u034F\\u061C\\u180E\\u200B-\\u200F\\u2060-\\u2064\\u206A-\\u206F\\uFEFF\\uFE00-\\uFE0F]', '', 'g');
  IF EXISTS (
    SELECT 1 FROM public.moderation_keywords kw
    WHERE kw.active = true
      AND CASE WHEN kw.match_word_boundary
        THEN folded ~ kw.match_pattern
        -- The pattern is tried only for a keyword whose substring match held.
        ELSE CASE WHEN norm LIKE kw.match_pattern
          THEN kw.latin_confirm_pattern IS NULL OR confirm ~ kw.latin_confirm_pattern
          ELSE false END END
  ) THEN
    RETURN 'sensitive_word';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.moderation_intent_rules rule
    WHERE rule.active = true
      AND norm LIKE '%' || public.content_moderation_normalize(rule.noun) || '%'
      AND (
        SELECT pg_catalog.count(DISTINCT signal)
        FROM unnest(rule.signals) AS signal
        WHERE norm LIKE '%' || public.content_moderation_normalize(signal) || '%'
      ) >= 2
  ) THEN
    RETURN 'sensitive_word';
  END IF;
  RETURN NULL;
END;
$function$;
-- d69:fn:content_moderation_check:end

NOTIFY pgrst, 'reload schema';

COMMIT;
