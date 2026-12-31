-- Read-only preflight for the everyday phrases release. Run as postgres.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  found_text text;
BEGIN
  SELECT pg_catalog.string_agg(expected.signature || '=' || coalesce(pg_catalog.md5(routine.prosrc), 'missing'), ',' ORDER BY expected.signature) INTO found_text
    FROM (VALUES
      ('public.content_moderation_check(text)', '16baa12df71c5835d04a507f2589b175'),
      ('public.content_moderation_normalize(text)', 'ea879499d40a662863e0783cce0f29e3'),
      ('public.content_moderation_fold_han(text)', '58dad19365a33664c56c98551ec1cf96')
    ) AS expected(signature, body_md5)
    LEFT JOIN pg_catalog.pg_proc AS routine ON routine.oid = pg_catalog.to_regprocedure(expected.signature)
   WHERE pg_catalog.md5(routine.prosrc) IS DISTINCT FROM expected.body_md5;
  IF found_text IS NOT NULL THEN
    RAISE EXCEPTION 'everyday_phrases_precheck_body:%', found_text;
  END IF;
  SELECT pg_catalog.string_agg(a.attname::text || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attgenerated::text, ',' ORDER BY a.attnum) INTO found_text
    FROM pg_catalog.pg_attribute AS a
   WHERE a.attrelid = pg_catalog.to_regclass('public.moderation_keywords') AND a.attnum > 0 AND NOT a.attisdropped;
  IF found_text IS DISTINCT FROM 'id:bigint:,keyword:text:,category:text:,severity:smallint:,active:boolean:,created_at:timestamp with time zone:,match_word_boundary:boolean:s,match_pattern:text:s,latin_confirm_pattern:text:s' THEN
    RAISE EXCEPTION 'everyday_phrases_precheck_columns:%', coalesce(found_text, 'missing');
  END IF;
  SELECT expected.keyword INTO found_text
    FROM (VALUES
      ('lexicon', E'\u4f53\u4f4d'),
      ('lexicon', E'\u7fa4\u4ea4'),
      ('lexicon', E'\u6027\u4ea4'),
      ('lexicon', E'\u53e3\u4ea4'),
      ('lexicon', E'\u53d1\u60c5'),
      ('lexicon', E'\u4e0b\u4f53'),
      ('lexicon', E'\u5185\u5c04'),
      ('lexicon', E'\u4f5c\u7231'),
      ('lexicon', E'\u6027\u7231'),
      ('lexicon', E'\u5973\u4f18'),
      ('lexicon', E'\u5973\u512a'),
      ('lexicon', E'\u60c5\u8272'),
      ('lexicon', E'\u8272\u8272'),
      ('lexicon', E'\u719f\u5973'),
      ('lexicon', E'\u53cc\u5f00'),
      ('lexicon', E'\u6211\u64cd'),
      ('lexicon', E'\u88ab\u64cd'),
      ('lexicon', E'\u88ab\u5e72'),
      ('lexicon', E'\u6c14\u67aa'),
      ('lexicon', E'\u6c23\u69cd'),
      ('lexicon', E'a\u7247'),
      ('lexicon', E'g\u7247'),
      ('lexicon', E'g\u70b9'),
      ('lexicon', E'g\u4ea7'),
      ('lexicon', E'\u88c5b'),
      ('lexicon', E'\u8272b'),
      ('lexicon', E'\u6027\u670d\u52a1'),
      ('lexicon', E'\u8f6e\u64cd'),
      ('lexicon', E'\u8c03\u6559'),
      ('lexicon', E'\u8361\u5973'),
      ('lexicon', E'\u5c11\u5987'),
      ('academic', E'\u4ee3\u5199'),
      ('academic', E'\u4ee3\u8003'),
      ('lexicon', E'\u4ee3\u958b'),
      ('lexicon', E'\u4ee3\u8fa6'),
      ('lexicon', E'\u9ad8\u6f6e'),
      ('lexicon', E'\u8150\u8d25'),
      ('lexicon', E'\u7edf\u4e00\u6559'),
      ('lexicon', E'\u65b0\u5510\u4eba'),
      ('lexicon', E'\u5341\u5927\u7981'),
      ('lexicon', E'9\u8bc4'),
      ('lexicon', E'\u53e3\u7206'),
      ('lexicon', E'\u53e3\u66b4'),
      ('lexicon', E'\u6027\u6280\u5de7'),
      ('lexicon', E'\u63d2\u8fdb'),
      ('lexicon', E'\u5927\u6ce2'),
      ('lexicon', E'\u8272\u533a'),
      ('lexicon', E'\u9690\u5f62\u8033'),
      ('lexicon', E'\u519b\u7528\u624b'),
      ('lexicon', E'\u914d\u6709\u6d88'),
      ('lexicon', E'\u724c\u5206\u6790'),
      ('lexicon', E'\u5ead\u4fdd\u517b'),
      ('lexicon', E'\u7b80\u6613\u70b8'),
      ('lexicon', E'\u60c5\u89c6\u9891'),
      ('lexicon', E'\u4f9b\u4ea7'),
      ('lexicon', E'\u8003\u7b54\u6848'),
      ('lexicon', E'\u6587\u505a'),
      ('lexicon', E'\u8d44\u6599\u6cc4'),
      ('lexicon', E'\u683c\u8bc1\u8003\u8bd5'),
      ('lexicon', E'\u4ee3\u529e\u5b66'),
      ('lexicon', E'\u8fa6\u6bd5\u4e1a'),
      ('lexicon', E'\u9580\u670d\u52d9'),
      ('lexicon', E'\u6709\u610f\u8005'),
      ('lexicon', E'\u6bd5\u4e1a\u8b49'),
      ('lexicon', E'\u5b66\u4f4d\u8b49'),
      ('lexicon', E'\u8d44\u683c\u8b49'),
      ('lexicon', E'\u7b49\u7ea7\u8b49'),
      ('lexicon', E'\u8bc1\u4e66\u529e'),
      ('lexicon', E'\u4e66\u529e\u7406'),
      ('lexicon', E'\u6587\u51ed\u8bc1'),
      ('lexicon', E'\u4e94\u6708\u5929'),
      ('lexicon', E'\u8eb2\u732b\u732b'),
      ('lexicon', E'\u88e4\u889c'),
      ('lexicon', E'\u5496\u5561\u56e0'),
      ('lexicon', E'\u6851\u62ff'),
      ('lexicon', E'\u6280\u5e08'),
      ('lexicon', E'\u5c0f\u59d0'),
      ('lexicon', E'\u59d0\u670d\u52a1'),
      ('lexicon', E'\u59d0\u4e0a\u95e8'),
      ('lexicon', E'\u8ddf\u8e2a\u5668'),
      ('lexicon', E'\u76d1\u542c\u5668'),
      ('lexicon', E'\u62e6\u622a\u5668'),
      ('lexicon', E'\u62d4\u51fa\u6765'),
      ('lexicon', E'\u624b\u673a\u8ddf'),
      ('lexicon', E'\u624b\u673a\u8ffd'),
      ('lexicon', E'\u4e70\u5c0f\u8f66'),
      ('lexicon', E'\u4e70\u522b\u5885'),
      ('lexicon', E'\u4e13\u4e1a\u4ee3'),
      ('lexicon', E'\u4e13\u4e1a\u52a9'),
      ('lexicon', E'\u5feb\u901f\u529e'),
      ('lexicon', E'\u529e\u7406\u5404\u79cd'),
      ('lexicon', E'\u6210\u4eba\u5c0f'),
      ('lexicon', E'\u6210\u4eba\u7535'),
      ('lexicon', E'\u6210\u4eba\u56fe'),
      ('lexicon', E'txt\u4e0b\u8f7d'),
      ('lexicon', E'\u4f4e\u4ef7\u51fa\u552e'),
      ('lexicon', E'\u5c41\u80a1'),
      ('lexicon', E'\u771f\u5b9e\u8d44\u683c')
    ) AS expected(category, keyword)
    LEFT JOIN public.moderation_keywords AS kw
      ON kw.category = expected.category AND kw.keyword = expected.keyword
   WHERE kw.active IS DISTINCT FROM true
   ORDER BY expected.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_phrases_precheck_missing_or_inactive:%', found_text;
  END IF;
  SELECT kw.keyword INTO found_text
    FROM unnest(ARRAY[
      E'\u4ee3\u529e\u6bd5\u4e1a\u8bc1', E'\u9ad8\u4eff\u6bd5\u4e1a\u8bc1', E'\u5047\u6bd5\u4e1a\u8bc1', E'\u4e70\u6bd5\u4e1a\u8bc1',
      E'\u51fa\u552e\u6bd5\u4e1a\u8bc1', E'\u5b9a\u5236\u6bd5\u4e1a\u8bc1', E'\u6bd5\u4e1a\u8bc1\u6210\u7ee9\u5355\u5b9a\u5236',
      E'\u6bd5\u4e1a\u8bc1\u9ad8\u4eff', E'\u7562\u696d\u8b49\u6210\u7e3e\u55ae\u5b9a\u5236', E'\u4ee3\u529e\u5b66\u4f4d\u8bc1',
      E'\u9ad8\u4eff\u5b66\u4f4d\u8bc1', E'\u5047\u5b66\u4f4d\u8bc1', E'\u4e70\u5b66\u4f4d\u8bc1', E'\u51fa\u552e\u5b66\u4f4d\u8bc1',
      E'\u5b9a\u5236\u5b66\u4f4d\u8bc1', E'\u4ee3\u529e\u8d44\u683c\u8bc1', E'\u9ad8\u4eff\u8d44\u683c\u8bc1', E'\u5047\u8d44\u683c\u8bc1',
      E'\u4e70\u8d44\u683c\u8bc1', E'\u51fa\u552e\u8d44\u683c\u8bc1', E'\u5b9a\u5236\u8d44\u683c\u8bc1', E'\u5047\u7b49\u7ea7\u8bc1',
      E'\u51fa\u552e\u7b49\u7ea7\u8bc1', E'\u4e70\u7b49\u7ea7\u8bc1', E'\u5b9a\u5236\u5047\u8bc1\u4e66', E'\u5236\u4f5c\u5047\u8bc1\u4e66',
      E'\u5047\u8bc1\u4e66\u529e\u7406', E'\u8bc1\u4e66\u4ee3\u529e\u7406', E'\u4ee3\u529e\u6587\u51ed', E'\u9ad8\u4eff\u6587\u51ed',
      E'\u5047\u6587\u51ed', E'\u4e70\u6587\u51ed', E'\u51fa\u552e\u6587\u51ed', E'\u5b9a\u5236\u6587\u51ed', E'\u6fc0\u60c5\u4e94\u6708\u5929',
      E'\u4e01\u9999\u4e94\u6708\u5929', E'\u4e94\u6708\u5929\u6210\u4eba', E'\u8eb2\u732b\u732b\u4e8b\u4ef6', E'\u8eb2\u732b\u732b\u6b7b\u4ea1',
      E'\u539f\u5473\u88e4\u889c', E'\u88e4\u889c\u8bf1\u60d1', E'\u6851\u62ff\u4f1a\u6240', E'\u6851\u62ff\u5168\u5957',
      E'\u6851\u62ff\u5c0f\u59d0', E'\u6851\u62ff\u4e00\u6761\u9f99', E'\u5168\u5957\u6851\u62ff', E'\u6851\u62ff\u4e00\u689d\u9f8d',
      E'\u4e0a\u95e8\u6280\u5e08', E'\u6280\u5e08\u4e0a\u95e8', E'\u7f8e\u5973\u6280\u5e08', E'\u4f1a\u6240\u6280\u5e08',
      E'\u5c0f\u59d0\u4e0a\u95e8', E'\u5c0f\u59d0\u670d\u52a1', E'\u4e0a\u95e8\u5c0f\u59d0', E'\u627e\u5c0f\u59d0', E'\u5c0f\u59d0\u5305\u591c',
      E'\u966a\u9152\u5c0f\u59d0', E'\u5c0f\u59d0\u670d\u52d9', E'\u5c0f\u59d0\u59d0\u4e0a\u95e8\u670d\u52a1', E'\u7a7a\u59d0\u4e0a\u95e8',
      E'\u624b\u673a\u8ddf\u8e2a\u5668', E'\u9690\u853d\u8ddf\u8e2a\u5668', E'\u624b\u673a\u76d1\u542c\u5668', E'\u9690\u853d\u76d1\u542c\u5668',
      E'\u77ed\u4fe1\u62e6\u622a\u5668', E'\u624b\u673a\u4fe1\u53f7\u62e6\u622a\u5668', E'\u624b\u673a\u8ddf\u8e2a',
      E'\u624b\u673a\u8ddf\u8e2a\u5b9a\u4f4d', E'\u624b\u6a5f\u8ddf\u8e64', E'\u624b\u673a\u8ffd\u8e2a\u5b9a\u4f4d',
      E'\u624b\u673a\u8ffd\u8e2a\u76d1\u63a7', E'\u624b\u6a5f\u8ffd\u8e64\u5b9a\u4f4d', E'\u624b\u6a5f\u8ffd\u8e64\u76e3\u63a7',
      E'\u4e13\u4e1a\u4ee3\u8003', E'\u4e13\u4e1a\u4ee3\u5f00', E'\u4e13\u4e1a\u52a9\u8003', E'\u52a9\u8003\u5305\u8fc7',
      E'\u5feb\u901f\u529e\u8bc1', E'\u5feb\u901f\u529e\u6587\u51ed', E'\u5feb\u901f\u8fa6\u6587\u6191', E'\u529e\u7406\u5404\u79cd\u6587\u51ed',
      E'\u529e\u7406\u5404\u79cd\u5047\u8bc1', E'\u6210\u4eba\u5c0f\u89c6\u9891', E'\u6210\u4eba\u5c0f\u7535\u5f71',
      E'\u6210\u4eba\u5c0f\u8996\u983b', E'\u6210\u4eba\u56fe\u7247', E'\u6210\u4eba\u56fe\u5e93', E'\u6210\u4eba\u5716\u5eab',
      E'\u7f8e\u5973\u5c41\u80a1', E'\u6027\u611f\u5c41\u80a1', E'\u4e0a\u95e8\u53e3\u4ea4', E'\u7b2c\u4e00\u6b21\u6027\u4ea4',
      E'\u7537\u5973\u6027\u7231', E'\u6027\u7231\u4eba\u5076', E'\u8c03\u6559\u5b66\u59b9', E'\u8c03\u6559\u5b66\u59d0',
      E'\u8c03\u6559\u5b66\u751f', E'\u4ee3\u5f00\u8f66\u7968', E'\u529e\u6bd5\u4e1a\u8bc1\u660e\u5929', E'\u529e\u6bd5\u4e1a\u8bc1\u660e\u7801',
      E'\u4ee3\u529e\u5b66\u4f4d\u8bc1\u660e\u5929', E'\u4ee3\u529e\u5b66\u4f4d\u8bc1\u660e\u7801', E'\u4e0a\u95e8\u53e3\u4ea4\u63a5\u5355',
      E'\u7b2c\u4e00\u6b21\u6027\u670d\u52a1', E'\u6211\u64cd\u4f5c\u4e1a', E'\u6211\u64cd\u4f5c\u4e3a', E'\u6211\u64cd\u4f5c\u5f0a',
      E'\u6211\u64cd\u4f5c\u6587', E'\u4ee3\u5199\u4f5c\u4e1a', E'\u4eba\u66ff\u4ee3\u8003', E'\u7edf\u4e00\u6559\u6848\u4ef6',
      E'\u7fa4\u4ea4\u63a5\u5355', E'\u7fa4\u4ea4\u63a5\u53d7', E'\u7fa4\u4ea4\u63a5\u5f85', E'\u8c03\u6559\u5b66\u5458'
    ]) AS added(keyword)
    JOIN public.moderation_keywords AS kw ON kw.match_pattern = '%' || public.content_moderation_fold_han(added.keyword) || '%'
   ORDER BY kw.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_phrases_precheck_existing_phrase:%', found_text;
  END IF;
END
$precheck$;
ROLLBACK;
