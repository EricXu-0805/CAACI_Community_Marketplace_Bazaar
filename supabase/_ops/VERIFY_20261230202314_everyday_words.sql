-- Read-only verification for thirteen everyday words, twelve ordinary meanings and 54 phrases. Run as postgres.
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
    FROM unnest(ARRAY['porn', E'\u60c5\u89c6\u9891', E'\u5b8c\u5168\u81ea\u6740\u624b\u518c', E'\u529e\u8bc1', 'casino', E'\u6362\u6c47', E'\u5916\u6c47', 'foreign exchange', 'currency exchange', 'heroin', E'\u4ee3\u8fa6', E'\u5b89\u7720\u85e5', E'\u8c03\u6559', E'sm\u5973\u738b']) AS expected(keyword)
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
  SELECT expected.keyword INTO checked
    FROM (VALUES
    ('lexicon', 'SM'),
    ('lexicon', 'adult'),
    ('lexicon', E'\u6309\u6469'),
    ('lexicon', E'\u7406\u8bc1\u4ef6'),
    ('lexicon', E'\u8bc1\u4ef6\u529e'),
    ('adult', 'escort'),
    ('gambling', E'\u83e0\u83dc'),
    ('drugs', E'\u5927\u9ebb'),
    ('academic', E'\u4ee3\u8bfe'),
    ('spam', E'\u4ee3\u53d1'),
    ('financial', E'\u8d37\u6b3e'),
    ('currency', E'\u6c47\u7387')
    ) AS expected(category, keyword)
    LEFT JOIN public.moderation_keywords AS kw
      ON kw.category = expected.category AND kw.keyword = expected.keyword
   WHERE kw.active IS DISTINCT FROM false
   ORDER BY expected.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_words_verify_active_or_missing:%', checked;
  END IF;
  SELECT expected.keyword INTO checked
    FROM (VALUES
    (E'\u83e0\u83dc\u4ee3\u7406', 'gambling', 2),
    (E'\u83e0\u83dc\u63a8\u5e7f', 'gambling', 2),
    (E'\u83e0\u83dc\u5a31\u4e50', 'gambling', 2),
    (E'\u5728\u7ebf\u83e0\u83dc', 'gambling', 2),
    (E'\u83e0\u83dc\u6295\u6ce8', 'gambling', 2),
    (E'\u83e0\u83dc\u5305\u7f51', 'gambling', 2),
    (E'\u83e0\u83dc\u5a1b\u6a02', 'gambling', 2),
    (E'\u5927\u9ebb\u70df\u5f39', 'drugs', 3),
    (E'\u5927\u9ebb\u70df\u6cb9', 'drugs', 3),
    (E'\u5927\u9ebb\u8f6f\u7cd6', 'drugs', 3),
    (E'\u5927\u9ebb\u5de7\u514b\u529b', 'drugs', 3),
    (E'\u5927\u9ebb\u79cd\u5b50', 'drugs', 3),
    (E'\u5927\u9ebb\u6279\u53d1', 'drugs', 3),
    (E'\u5927\u9ebb\u4ee3\u8d2d', 'drugs', 3),
    (E'\u5927\u9ebb\u5916\u9001', 'drugs', 3),
    (E'\u5927\u9ebb\u7159\u5f48', 'drugs', 3),
    (E'\u5927\u9ebb\u7159\u6cb9', 'drugs', 3),
    (E'\u5927\u9ebb\u8edf\u7cd6', 'drugs', 3),
    (E'\u5927\u9ebb\u7a2e\u5b50', 'drugs', 3),
    (E'\u4ee3\u8bfe\u670d\u52a1', 'academic', 2),
    (E'\u6709\u507f\u4ee3\u8bfe', 'academic', 2),
    (E'\u4e13\u4e1a\u4ee3\u8bfe', 'academic', 2),
    (E'\u4ee3\u8bfe\u4ee3\u8003', 'academic', 2),
    (E'\u4ee3\u8bfe\u66ff\u8003', 'academic', 2),
    (E'\u4ee3\u8bfe\u63a5\u5355', 'academic', 2),
    (E'\u4ee3\u8ab2\u670d\u52d9', 'academic', 2),
    (E'\u5e7f\u544a\u4ee3\u53d1', 'spam', 2),
    (E'\u4ee3\u53d1\u63a8\u5e7f', 'spam', 2),
    (E'\u4e00\u4ef6\u4ee3\u53d1', 'spam', 2),
    (E'\u8bba\u6587\u4ee3\u53d1', 'spam', 2),
    (E'\u514d\u62b5\u62bc\u8d37\u6b3e', 'financial', 2),
    (E'\u5feb\u901f\u8d37\u6b3e', 'financial', 2),
    (E'\u8d37\u6b3e\u79d2\u6279', 'financial', 2),
    (E'\u8d37\u6b3e\u79d2\u4e0b', 'financial', 2),
    (E'\u6c47\u7387\u4ece\u4f18', 'currency', 3),
    (E'\u6309\u6469\u670d\u52a1', 'lexicon', 2),
    (E'\u4e0a\u95e8\u6309\u6469', 'lexicon', 2),
    (E'\u6309\u6469\u6280\u5e08', 'lexicon', 2),
    (E'\u6309\u6469\u4f1a\u6240', 'lexicon', 2),
    (E'\u6309\u6469\u5c0f\u59d0', 'lexicon', 2),
    (E'\u7279\u6b8a\u6309\u6469', 'lexicon', 2),
    (E'\u6309\u6469\u670d\u52d9', 'lexicon', 2),
    (E'\u529e\u7406\u5404\u79cd\u8bc1\u4ef6', 'lexicon', 2),
    (E'\u4e13\u4e1a\u529e\u7406\u8bc1\u4ef6', 'lexicon', 2),
    (E'\u529e\u7406\u5047\u8bc1\u4ef6', 'lexicon', 2),
    (E'\u8bc1\u4ef6\u4ee3\u529e', 'lexicon', 2),
    (E'\u4ee3\u529e\u8bc1\u4ef6', 'lexicon', 2),
    ('adult video', 'lexicon', 2),
    ('adult massage', 'lexicon', 2),
    ('escort lady', 'adult', 3),
    ('escort agency', 'adult', 3),
    ('independent escort', 'adult', 3),
    ('vip escort', 'adult', 3),
    ('escort massage', 'adult', 3)
    ) AS expected(keyword, category, severity)
    LEFT JOIN public.moderation_keywords AS kw ON kw.keyword = expected.keyword
   WHERE kw.active IS DISTINCT FROM true OR kw.category IS DISTINCT FROM expected.category
      OR kw.severity IS DISTINCT FROM expected.severity
   ORDER BY expected.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_words_verify_phrase:%', checked;
  END IF;
  FOR checked IN SELECT unnest(ARRAY[
    'Rain jacket size SM, barely worn',
    'Adult watercolor class, bring a brush',
    E'\u51fa\u552e\u9888\u90e8\u6309\u6469\u6795\uff0c\u8bf4\u660e\u4e66\u9f50\u5168',
    E'\u6574\u7406\u8bc1\u4ef6\uff0c\u51c6\u5907\u5468\u672b\u51fa\u95e8',
    E'\u5b66\u751f\u8bc1\u4ef6\u529e\u597d\u540e\u53bb\u53d6\u4e66',
    'Our walking escort meets by the library',
    E'\u5bb6\u91cc\u79cd\u7684\u83e0\u83dc\uff0c\u7f51\u7ad9\u4e0a\u6709\u79cd\u690d\u8bb0\u5f55',
    E'\u505a\u4e86\u4e00\u76d8\u5927\u9ebb\u82b1\uff0c\u5927\u5bb6\u5c1d\u5c1d',
    E'\u4eca\u5929\u4ee3\u8bfe\u8001\u5e08\u5e26\u6211\u4eec\u8bfb\u8bd7',
    E'\u5e2e\u540c\u5b66\u4ee3\u53d1\u81ea\u884c\u8f66\u4fe1\u606f',
    E'\u5b66\u751f\u8d37\u6b3e\u5229\u606f\u5982\u4f55\u8ba1\u7b97',
    E'\u6c47\u7387\u8868\u8d34\u5728\u94f6\u884c\u95e8\u53e3'
  ]) LOOP
    IF public.content_moderation_check(checked) IS NOT NULL THEN
      RAISE EXCEPTION 'everyday_words_verify_ordinary_meaning:%', checked;
    END IF;
  END LOOP;
  FOR checked IN SELECT unnest(ARRAY[
    E'SM \u5973\u738b \u8c03\u6559',
    'Adult massage appointments available',
    E'\u6309\u6469\u4f1a\u6240\u9884\u7ea6',
    E'\u4e13\u4e1a\u529e\u7406\u8bc1\u4ef6',
    E'\u8bc1\u4ef6\u4ee3\u529e',
    'escort agency bookings',
    E'\u83e0\u83dc\u5a31\u4e50\u5f00\u6237\u6ce8\u518c',
    E'\u5927\u9ebb\u70df\u6cb9\u51fa\u552e',
    E'\u6709\u507f\u4ee3\u8bfe\u9884\u7ea6',
    E'\u4e00\u4ef6\u4ee3\u53d1\u63a5\u5355',
    E'\u8d37\u6b3e\u79d2\u6279\u7533\u8bf7',
    E'\u6c47\u7387\u4ece\u4f18\uff0c\u6b22\u8fce\u54a8\u8be2',
    'casino',
    E'\u6362\u6c47',
    E'\u5916\u6c47',
    'foreign exchange',
    'currency exchange',
    'heroin',
    E'\u4ee3\u8fa6',
    E'\u5b89\u7720\u85e5',
    E'\u529e\u8bc1',
    E'\u8c03\u6559',
    E'sm\u5973\u738b',
    E'\u8f66\u8fd8\u6709\u8d37\u6b3e\uff0c\u53ef\u79c1\u804a',
    E'\u60f3\u54a8\u8be2\u5b66\u751f\u8d37\u6b3e\uff0c\u53ef\u4ee5\u79c1\u4fe1\u6211'
  ]) LOOP
    IF public.content_moderation_check(checked) IS NULL THEN
      RAISE EXCEPTION 'everyday_words_verify_phrase_control:%', checked;
    END IF;
  END LOOP;
  RAISE NOTICE 'everyday_words_verified';
END
$verify$;
ROLLBACK;
