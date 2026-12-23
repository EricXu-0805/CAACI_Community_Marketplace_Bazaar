-- Read-only regression for 20261223014705_moderation_latin_word_start.sql. It calls the keyword filter on fixed
-- sentences and on every active long Latin keyword, and writes nothing: besides the disposable L-SQL replay it can
-- be sent to a hosted database as postgres. A sentence that must be refused names the keyword or intent rule it
-- relies on and is not judged while that row is switched off. What needs the database as it was before the
-- migration (each sentence on both sides, the two policy corpora, applying it twice, putting the earlier body back)
-- is in scripts/moderation-latin-word-boundary.test.mjs.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '300s';
SET LOCAL search_path = pg_catalog;
DO $regression$
DECLARE
  c record;
  total integer := 0;
  passed integer := 0;
  failing text := '';
BEGIN
  FOR c IN
    WITH long_keyword AS MATERIALIZED (
      -- Every active keyword made of five or more letters and digits, as written and with its spaces removed.
      SELECT pg_catalog.lower(kw.keyword) AS word,
             pg_catalog.replace(pg_catalog.lower(kw.keyword), ' ', '') AS letters
        FROM public.moderation_keywords AS kw
       WHERE kw.active AND pg_catalog.lower(kw.keyword) ~ '^[a-z0-9 ]+$'
         AND pg_catalog.length(pg_catalog.replace(pg_catalog.lower(kw.keyword), ' ', '')) >= 5
    ), sentence(ord, name, wanted, needs_keyword, needs_rule, body) AS (
      SELECT * FROM (VALUES
        -- Two ordinary words that close up into a keyword, or hold one in the middle of a word.
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'Sublease for ex-roommate'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'Good for exercise'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'Please come by after 5pm'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'These computers still work'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'The house comes with a parking spot'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'For example, the desk is 120cm'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'Available since start of semester'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'The hero in this movie'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'Jack assembled the desk'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'Tables and rosters'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'Cheaper than any competitor'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'Thanks to everyone who replied'),
        (1, 'everyday-sentences-allowed', 'allowed', NULL, NULL, 'Looking for someone who rents near Green St'),
        -- The words around a keyword in cases 5 to 9, with a word that is no keyword.
        (2, 'sentence-frames-allowed', 'allowed', NULL, NULL, 'lantern'),
        (2, 'sentence-frames-allowed', 'allowed', NULL, NULL, 'lantern was written on the wall'),
        (2, 'sentence-frames-allowed', 'allowed', NULL, NULL, 'they wrote lantern on the wall'),
        (2, 'sentence-frames-allowed', 'allowed', NULL, NULL, E'\u627elantern'),
        (2, 'sentence-frames-allowed', 'allowed', NULL, NULL, 'l a n t e r n'),
        -- A keyword spelled with spaces, separators, an invisible character or full-width letters.
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'daixie', NULL, 'dai xie lun wen'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'daikao', NULL, 'dai kao'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'onlyfans', NULL, 'only fans'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'ghostwriter', NULL, 'hire a ghost writer for essay'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'whore', NULL, 'w h o r e'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'whore', NULL, 'w.h.o.r.e'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'whore', NULL, 'w-h-o-r-e'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'whore', NULL, 'w_h_o_r_e'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'casino', NULL, E'cas\u200bino'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'casino', NULL, E'\uff43\uff41\uff53\uff49\uff4e\uff4f'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'fake id', NULL, 'FAKE  ID'),
        (3, 'spaced-and-separated-spellings-refused', 'sensitive_word', 'fake id', NULL, 'fakeid'),
        -- A keyword joined to the word before it by a separator.
        (4, 'keyword-after-a-separator-refused', 'sensitive_word', 'cocaine', NULL, 'buy-cocaine now'),
        (4, 'keyword-after-a-separator-refused', 'sensitive_word', 'casino', NULL, 'online_casino tonight'),
        (4, 'keyword-after-a-separator-refused', 'sensitive_word', 'heroin', NULL, 'get.heroin here'),
        (4, 'keyword-after-a-separator-refused', 'sensitive_word', 'cocaine', NULL, 'cheap,cocaine'),
        (4, 'keyword-after-a-separator-refused', 'sensitive_word', 'whore', NULL, 'u.r.a.whore'),
        (4, 'keyword-after-a-separator-refused', 'sensitive_word', 'kill yourself', NULL, 'go_kill yourself'),
        (4, 'keyword-after-a-separator-refused', 'sensitive_word', 'cocaine', NULL, E'\uff22\uff55\uff59\uff0d\uff43\uff4f\uff43\uff41\uff49\uff4e\uff45'),
        -- What the migration gives up: a keyword right after a letter or digit, and a spaced spelling followed at
        -- once by a letter or digit.
        (10, 'accepted-losses-allowed', 'allowed', NULL, NULL, 'cryptocasino'),
        (10, 'accepted-losses-allowed', 'allowed', NULL, NULL, '100casino'),
        (10, 'accepted-losses-allowed', 'allowed', NULL, NULL, 'ghost writers'),
        (10, 'accepted-losses-allowed', 'allowed', NULL, NULL, 'dai xie2024'),
        -- Ordinary text that is refused as it was before the migration.
        (11, 'known-false-positives-still-refused', 'sensitive_word', 'heroin', NULL, 'hero-in'),
        (11, 'known-false-positives-still-refused', 'sensitive_word', 'heroin', NULL, 'heroine'),
        (11, 'known-false-positives-still-refused', 'sensitive_word', 'fake id', NULL, 'fake ideas'),
        (11, 'known-false-positives-still-refused', 'sensitive_word', 'whore', NULL, 'who re-sells'),
        -- Short keywords, Chinese keywords and the intent rules, which the migration leaves alone.
        (12, 'short-chinese-and-intent-rules-unchanged', 'sensitive_word', 'kys', NULL, 'just kys already'),
        (12, 'short-chinese-and-intent-rules-unchanged', 'allowed', NULL, NULL, 'two skyscrapers'),
        (12, 'short-chinese-and-intent-rules-unchanged', 'allowed', NULL, NULL, 'Selling my TV, Xbox and a desk'),
        (12, 'short-chinese-and-intent-rules-unchanged', 'sensitive_word', E'\u4ee3\u5199', NULL, E'\u627e\u4eba\u4ee3\u5199\u4f5c\u4e1a'),
        (12, 'short-chinese-and-intent-rules-unchanged', 'sensitive_word', E'\u4ee3\u5199', NULL, E'\u4ee3-\u5199 \u4f5c\u4e1a'),
        (12, 'short-chinese-and-intent-rules-unchanged', 'sensitive_word', E'\u6362rmb', NULL, E'\u60f3\u6362rmb'),
        (12, 'short-chinese-and-intent-rules-unchanged', 'sensitive_word', NULL, E'\u4ee3\u8d2d', E'\u4e13\u4e1a\u4ee3\u8d2d \u9700\u8981\u7684\u79c1\u4fe1'),
        (12, 'short-chinese-and-intent-rules-unchanged', 'allowed', NULL, NULL, E'\u5e2e\u5fd9\u4ee3\u8d2d\u7684\u5305\uff0c\u95f2\u7f6e\u8f6c\u8ba9')
      ) AS fixed
      UNION ALL
      -- Every long keyword: alone, at the start of a sentence, inside one, right after a Chinese character, and
      -- with one space between its letters. Only heroin and forex are allowed in that last spelling.
      SELECT form.ord, form.name,
             CASE WHEN form.ord = 9 AND k.letters IN ('heroin', 'forex') THEN 'allowed' ELSE 'sensitive_word' END,
             NULL, NULL, form.body
        FROM long_keyword AS k
       CROSS JOIN LATERAL (VALUES
         (5, 'every-long-keyword-alone', k.word),
         (6, 'every-long-keyword-at-sentence-start', k.word || ' was written on the wall'),
         (7, 'every-long-keyword-mid-sentence', 'they wrote ' || k.word || ' on the wall'),
         (8, 'every-long-keyword-after-a-han-character', E'\u627e' || k.word),
         (9, 'every-long-keyword-letters-spaced', pg_catalog.regexp_replace(k.letters, '(.)(?=.)', E'\\1 ', 'g'))
       ) AS form(ord, name, body)
    ), answered AS (
      SELECT s.ord, s.name, s.wanted, s.needs_keyword, s.needs_rule, s.body,
             coalesce(public.content_moderation_check(s.body), 'allowed') AS got
        FROM sentence AS s
    ), judged AS (
      -- Right when the answer is the wanted one, or when the row a refusal relies on is switched off.
      SELECT a.ord, a.name, a.body, a.got,
             a.got = a.wanted
             OR (a.wanted = 'sensitive_word' AND a.got = 'allowed' AND a.needs_keyword IS NOT NULL AND NOT EXISTS (
                   SELECT 1 FROM public.moderation_keywords AS kw
                    WHERE kw.active AND pg_catalog.lower(kw.keyword) = a.needs_keyword))
             OR (a.wanted = 'sensitive_word' AND a.got = 'allowed' AND a.needs_rule IS NOT NULL AND NOT EXISTS (
                   SELECT 1 FROM public.moderation_intent_rules AS rule
                    WHERE rule.active AND rule.noun = a.needs_rule)) AS ok
        FROM answered AS a
    )
    SELECT j.ord, j.name,
           pg_catalog.string_agg(j.body || ' => ' || j.got, '; ' ORDER BY j.body COLLATE "C") FILTER (WHERE NOT j.ok) AS failed
      FROM judged AS j
     GROUP BY j.ord, j.name
     ORDER BY j.ord
  LOOP
    total := total + 1;
    IF c.failed IS NULL THEN
      passed := passed + 1;
    ELSE
      failing := failing || ' ' || c.name;
    END IF;
    RAISE NOTICE 'LATINWS_CASE|%|pass=%|%', c.name, CASE WHEN c.failed IS NULL THEN 't' ELSE 'f' END, coalesce(c.failed, '');
  END LOOP;
  RAISE NOTICE 'LATINWS_TOTAL|cases=%|pass=%|fail=%', total, passed, total - passed;
  IF total <> 12 OR passed <> total THEN
    RAISE EXCEPTION 'LATINWS regression failed:%', failing;
  END IF;
END
$regression$;
ROLLBACK;
