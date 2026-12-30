-- Allow thirteen everyday words while retaining their related phrase checks.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $precheck$
DECLARE
  missing text;
BEGIN
  SELECT expected.keyword INTO missing
    FROM unnest(ARRAY['BT', 'JS', 'LY', 'gcd', 'amateur', 'hardcore', 'adrenaline', E'\u6fc0\u60c5', E'\u514d\u8d39\u4f7f\u7528', E'\u514d\u8d39\u7d22\u53d6', E'\u7f51\u7edc\u5de5\u4f5c', 'suicide', E'\u81ea\u6740']) AS expected(keyword)
    LEFT JOIN public.moderation_keywords AS kw
      ON kw.keyword = expected.keyword AND kw.category = 'lexicon'
   WHERE kw.active IS DISTINCT FROM true
   ORDER BY expected.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_words_precheck_missing_or_inactive:%', missing;
  END IF;
END
$precheck$;

UPDATE public.moderation_keywords
SET active = false
WHERE active AND category = 'lexicon'
  AND keyword IN ('BT', 'JS', 'LY', 'gcd', 'amateur', 'hardcore', 'adrenaline', E'\u6fc0\u60c5', E'\u514d\u8d39\u4f7f\u7528', E'\u514d\u8d39\u7d22\u53d6', E'\u7f51\u7edc\u5de5\u4f5c', 'suicide', E'\u81ea\u6740');

COMMIT;
