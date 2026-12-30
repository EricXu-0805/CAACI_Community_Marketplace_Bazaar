-- Allow thirteen everyday words and twelve words with ordinary meanings; retain 54 specific phrases.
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
  SELECT expected.keyword INTO missing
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
   WHERE kw.active IS DISTINCT FROM true
   ORDER BY expected.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_words_precheck_missing_or_inactive:%', missing;
  END IF;
  SELECT kw.keyword INTO missing
    FROM public.moderation_keywords AS kw
   WHERE lower(kw.keyword) IN (E'\u83e0\u83dc\u4ee3\u7406', E'\u83e0\u83dc\u63a8\u5e7f', E'\u83e0\u83dc\u5a31\u4e50', E'\u5728\u7ebf\u83e0\u83dc', E'\u83e0\u83dc\u6295\u6ce8', E'\u83e0\u83dc\u5305\u7f51', E'\u83e0\u83dc\u5a1b\u6a02', E'\u5927\u9ebb\u70df\u5f39', E'\u5927\u9ebb\u70df\u6cb9', E'\u5927\u9ebb\u8f6f\u7cd6', E'\u5927\u9ebb\u5de7\u514b\u529b', E'\u5927\u9ebb\u79cd\u5b50', E'\u5927\u9ebb\u6279\u53d1', E'\u5927\u9ebb\u4ee3\u8d2d', E'\u5927\u9ebb\u5916\u9001', E'\u5927\u9ebb\u7159\u5f48', E'\u5927\u9ebb\u7159\u6cb9', E'\u5927\u9ebb\u8edf\u7cd6', E'\u5927\u9ebb\u7a2e\u5b50', E'\u4ee3\u8bfe\u670d\u52a1', E'\u6709\u507f\u4ee3\u8bfe', E'\u4e13\u4e1a\u4ee3\u8bfe', E'\u4ee3\u8bfe\u4ee3\u8003', E'\u4ee3\u8bfe\u66ff\u8003', E'\u4ee3\u8bfe\u63a5\u5355', E'\u4ee3\u8ab2\u670d\u52d9', E'\u5e7f\u544a\u4ee3\u53d1', E'\u4ee3\u53d1\u63a8\u5e7f', E'\u4e00\u4ef6\u4ee3\u53d1', E'\u8bba\u6587\u4ee3\u53d1', E'\u514d\u62b5\u62bc\u8d37\u6b3e', E'\u5feb\u901f\u8d37\u6b3e', E'\u8d37\u6b3e\u79d2\u6279', E'\u8d37\u6b3e\u79d2\u4e0b', E'\u6c47\u7387\u4ece\u4f18', E'\u6309\u6469\u670d\u52a1', E'\u4e0a\u95e8\u6309\u6469', E'\u6309\u6469\u6280\u5e08', E'\u6309\u6469\u4f1a\u6240', E'\u6309\u6469\u5c0f\u59d0', E'\u7279\u6b8a\u6309\u6469', E'\u6309\u6469\u670d\u52d9', E'\u529e\u7406\u5404\u79cd\u8bc1\u4ef6', E'\u4e13\u4e1a\u529e\u7406\u8bc1\u4ef6', E'\u529e\u7406\u5047\u8bc1\u4ef6', E'\u8bc1\u4ef6\u4ee3\u529e', E'\u4ee3\u529e\u8bc1\u4ef6', 'adult video', 'adult massage', 'escort lady', 'escort agency', 'independent escort', 'vip escort', 'escort massage')
   ORDER BY kw.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_words_precheck_existing_phrase:%', missing;
  END IF;
END
$precheck$;

UPDATE public.moderation_keywords
SET active = false
WHERE active AND category = 'lexicon'
  AND keyword IN ('BT', 'JS', 'LY', 'gcd', 'amateur', 'hardcore', 'adrenaline', E'\u6fc0\u60c5', E'\u514d\u8d39\u4f7f\u7528', E'\u514d\u8d39\u7d22\u53d6', E'\u7f51\u7edc\u5de5\u4f5c', 'suicide', E'\u81ea\u6740');

UPDATE public.moderation_keywords
SET active = false
WHERE active AND (category, keyword) IN (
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
);

INSERT INTO public.moderation_keywords (keyword, category, severity)
VALUES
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
    ('escort massage', 'adult', 3);

COMMIT;
