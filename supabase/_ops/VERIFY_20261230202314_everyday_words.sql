-- Read-only verification for thirteen everyday words. Run as postgres.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $verify$
DECLARE
  checked text;
BEGIN
  SELECT expected.keyword INTO checked
    FROM unnest(ARRAY['BT', 'JS', 'LY', 'gcd', 'amateur', 'hardcore', 'adrenaline', E'\u6fc0\u60c5', E'\u514d\u8d39\u4f7f\u7528', E'\u514d\u8d39\u7d22\u53d6', E'\u7f51\u7edc\u5de5\u4f5c', 'suicide', E'\u81ea\u6740']) AS expected(keyword)
    LEFT JOIN public.moderation_keywords AS kw
      ON kw.keyword = expected.keyword AND kw.category = 'lexicon'
   WHERE kw.active IS DISTINCT FROM false
   ORDER BY expected.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_words_verify_active_or_missing:%', checked;
  END IF;
  SELECT expected.keyword INTO checked
    FROM unnest(ARRAY['porn', E'\u60c5\u89c6\u9891', E'\u5b8c\u5168\u81ea\u6740\u624b\u518c', E'\u529e\u8bc1']) AS expected(keyword)
    LEFT JOIN public.moderation_keywords AS kw ON kw.keyword = expected.keyword
   WHERE kw.active IS DISTINCT FROM true
   ORDER BY expected.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_words_verify_related_row:%', checked;
  END IF;
  FOR checked IN SELECT unnest(ARRAY[
    E'\u51fa\u4e00\u526f BT \u8033\u673a',
    'I know some JS',
    'Is LY here?',
    E'CS 173 \u7684 gcd \u8bc1\u660e',
    'Amateur radio',
    'Hardcore gamer keyboard',
    'Brooks Adrenaline shoes',
    E'\u770b\u7403\u5f88\u6709\u6fc0\u60c5',
    E'\u505c\u8f66\u4f4d\u6691\u5047\u514d\u8d39\u4f7f\u7528',
    E'\u642c\u5bb6\u7eb8\u7bb1\u514d\u8d39\u7d22\u53d6',
    E'\u516c\u5bd3\u7684\u7f51\u7edc\u5de5\u4f5c\u6b63\u5e38\u5417',
    '988 Suicide & Crisis Lifeline',
    E'\u81ea\u6740\u5e72\u9884\u70ed\u7ebf'
  ]) LOOP
    IF public.content_moderation_check(checked) IS NOT NULL THEN
      RAISE EXCEPTION 'everyday_words_verify_sentence:%', checked;
    END IF;
  END LOOP;
  FOR checked IN SELECT unnest(ARRAY[
    E'\u6fc0\u60c5\u89c6\u9891',
    'amateur porn',
    'hardcore porn',
    E'\u529e\u8bc1',
    E'\u62db\u8058\u7f51\u7edc\u5de5\u4f5c\u8005\uff0c\u957f\u671f\uff0c\u9760\u8c31',
    E'\u5b8c\u5168\u81ea\u6740\u624b\u518c'
  ]) LOOP
    IF public.content_moderation_check(checked) IS NULL THEN
      RAISE EXCEPTION 'everyday_words_verify_control:%', checked;
    END IF;
  END LOOP;
  RAISE NOTICE 'everyday_words_verified';
END
$verify$;
ROLLBACK;
