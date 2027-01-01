-- Read-only preflight for the everyday phrases release. Run as postgres.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  found_text text;
  still_on boolean;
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
  SELECT expected.keyword, kw.active IS TRUE INTO found_text, still_on
    FROM (VALUES
      ('lexicon', E'\u6027\u4ea4', 2),
      ('lexicon', E'\u53e3\u4ea4', 2),
      ('lexicon', E'\u4e0b\u4f53', 2),
      ('lexicon', E'\u5185\u5c04', 2),
      ('lexicon', E'\u4f5c\u7231', 2),
      ('lexicon', E'\u6027\u7231', 2),
      ('lexicon', E'\u60c5\u8272', 2),
      ('lexicon', E'\u8272\u8272', 2),
      ('lexicon', E'\u719f\u5973', 2),
      ('lexicon', E'\u53cc\u5f00', 2),
      ('lexicon', E'\u6211\u64cd', 2),
      ('lexicon', E'\u88ab\u64cd', 2),
      ('lexicon', E'\u88ab\u5e72', 2),
      ('lexicon', E'a\u7247', 2),
      ('lexicon', E'g\u7247', 2),
      ('lexicon', E'g\u70b9', 2),
      ('lexicon', E'g\u4ea7', 2),
      ('lexicon', E'\u88c5b', 2),
      ('lexicon', E'\u8272b', 2),
      ('lexicon', E'\u8f6e\u64cd', 2),
      ('lexicon', E'\u8361\u5973', 2),
      ('lexicon', E'\u5c11\u5987', 2),
      ('lexicon', E'\u4ee3\u8fa6', 2),
      ('lexicon', E'\u8150\u8d25', 2),
      ('lexicon', E'\u7edf\u4e00\u6559', 2),
      ('lexicon', E'\u65b0\u5510\u4eba', 2),
      ('lexicon', E'\u5341\u5927\u7981', 2),
      ('lexicon', E'9\u8bc4', 2),
      ('lexicon', E'\u53e3\u7206', 2),
      ('lexicon', E'\u53e3\u66b4', 2),
      ('lexicon', E'\u6027\u6280\u5de7', 2),
      ('lexicon', E'\u63d2\u8fdb', 2),
      ('lexicon', E'\u5927\u6ce2', 2),
      ('lexicon', E'\u8272\u533a', 2),
      ('lexicon', E'\u519b\u7528\u624b', 2),
      ('lexicon', E'\u914d\u6709\u6d88', 2),
      ('lexicon', E'\u724c\u5206\u6790', 2),
      ('lexicon', E'\u5ead\u4fdd\u517b', 2),
      ('lexicon', E'\u7b80\u6613\u70b8', 2),
      ('lexicon', E'\u60c5\u89c6\u9891', 2),
      ('lexicon', E'\u4f9b\u4ea7', 2),
      ('lexicon', E'\u6587\u505a', 2),
      ('lexicon', E'\u8d44\u6599\u6cc4', 2),
      ('lexicon', E'\u683c\u8bc1\u8003\u8bd5', 2),
      ('lexicon', E'\u4ee3\u529e\u5b66', 2),
      ('lexicon', E'\u8fa6\u6bd5\u4e1a', 2),
      ('lexicon', E'\u9580\u670d\u52d9', 2),
      ('lexicon', E'\u5c0f\u59d0', 2),
      ('lexicon', E'\u6280\u5e08', 2),
      ('lexicon', E'\u6851\u62ff', 2),
      ('lexicon', E'\u4e94\u6708\u5929', 2),
      ('lexicon', E'\u5c41\u80a1', 2),
      ('lexicon', E'\u6bd5\u4e1a\u8b49', 2),
      ('lexicon', E'\u5b66\u4f4d\u8b49', 2),
      ('lexicon', E'\u8d44\u683c\u8b49', 2),
      ('lexicon', E'\u7b49\u7ea7\u8b49', 2),
      ('lexicon', E'\u6587\u51ed\u8bc1', 2),
      ('lexicon', E'\u8bc1\u4e66\u529e', 2),
      ('lexicon', E'\u4e66\u529e\u7406', 2),
      ('lexicon', E'\u76d1\u542c\u5668', 2),
      ('lexicon', E'\u8ddf\u8e2a\u5668', 2),
      ('lexicon', E'\u62e6\u622a\u5668', 2),
      ('lexicon', E'\u5496\u5561\u56e0', 2),
      ('lexicon', E'\u88e4\u889c', 2),
      ('lexicon', E'\u6210\u4eba\u5c0f', 2),
      ('lexicon', E'\u6210\u4eba\u7535', 2),
      ('lexicon', E'\u6210\u4eba\u56fe', 2),
      ('lexicon', E'\u4e13\u4e1a\u4ee3', 2),
      ('lexicon', E'\u4e13\u4e1a\u52a9', 2),
      ('lexicon', E'\u5feb\u901f\u529e', 2),
      ('lexicon', E'\u529e\u7406\u5404\u79cd', 2),
      ('lexicon', E'\u59d0\u670d\u52a1', 2),
      ('lexicon', E'\u59d0\u4e0a\u95e8', 2),
      ('lexicon', E'\u9690\u5f62\u8033', 2),
      ('lexicon', E'\u7fa4\u4ea4', 2),
      ('lexicon', E'\u9ad8\u6f6e', 2),
      ('lexicon', E'\u6c14\u67aa', 2),
      ('lexicon', E'\u6c23\u69cd', 2),
      ('lexicon', E'\u8003\u7b54\u6848', 2),
      ('lexicon', E'\u4ee3\u958b', 2),
      ('lexicon', E'\u53d1\u60c5', 2),
      ('lexicon', E'\u5973\u4f18', 2),
      ('lexicon', E'\u5973\u512a', 2),
      ('lexicon', E'\u6027\u670d\u52a1', 2),
      ('lexicon', E'\u4f53\u4f4d', 2),
      ('lexicon', E'\u8c03\u6559', 2),
      ('academic', E'\u4ee3\u5199', 3),
      ('academic', E'\u4ee3\u8003', 3),
      ('lexicon', E'\u7535\u8bdd\u62e6\u622a\u5668', 2),
      ('lexicon', E'\u6210\u4eba\u7535\u5f71', 2),
      ('lexicon', E'\u6709\u610f\u8005', 2),
      ('lexicon', E'\u8eb2\u732b\u732b', 2),
      ('lexicon', E'\u62d4\u51fa\u6765', 2),
      ('lexicon', E'\u624b\u673a\u8ddf', 2),
      ('lexicon', E'\u624b\u673a\u8ffd', 2),
      ('lexicon', E'\u4e70\u5c0f\u8f66', 2),
      ('lexicon', E'\u4e70\u522b\u5885', 2),
      ('lexicon', E'txt\u4e0b\u8f7d', 2),
      ('lexicon', E'\u4f4e\u4ef7\u51fa\u552e', 2),
      ('lexicon', E'\u771f\u5b9e\u8d44\u683c', 2)
    ) AS expected(category, keyword, severity)
    LEFT JOIN public.moderation_keywords AS kw
      ON kw.category = expected.category AND kw.keyword = expected.keyword
   WHERE kw.active IS DISTINCT FROM true OR kw.severity IS DISTINCT FROM expected.severity
   ORDER BY expected.keyword COLLATE "C" LIMIT 1;
  IF still_on THEN
    RAISE EXCEPTION 'everyday_phrases_precheck_severity:%', found_text;
  ELSIF FOUND THEN
    RAISE EXCEPTION 'everyday_phrases_precheck_missing_or_inactive:%', found_text;
  END IF;
  SELECT kw.keyword INTO found_text
    FROM unnest(ARRAY[
      E'\u8eb2\u732b\u732b\u4e8b\u4ef6', E'\u8eb2\u732b\u732b\u6b7b\u4ea1', E'\u62d4\u51fa\u6765\u5c04', E'\u62d4\u51fa\u6765\u518d\u5c04',
      E'\u62d4\u51fa\u6765\u63d2', E'\u624b\u673a\u8ddf\u8e2a', E'\u624b\u6a5f\u8ddf\u8e64', E'\u624b\u673a\u8ffd\u8e2a',
      E'\u624b\u6a5f\u8ffd\u8e64', E'\u4e0a\u95e8\u53e3\u4ea4', E'\u7b2c\u4e00\u6b21\u6027\u4ea4', E'\u7537\u5973\u6027\u7231',
      E'\u7f8e\u5973\u6027\u7231', E'\u5c11\u5973\u6027\u7231', E'\u6027\u7231\u4eba\u5076', E'\u6211\u64cd\u4f5c\u4e1a',
      E'\u6211\u64cd\u4f5c\u4e3a', E'\u6211\u64cd\u4f5c\u5f0a', E'\u6211\u64cd\u4f5c\u6587', E'\u7edf\u4e00\u6559\u6848\u4ef6',
      E'\u4ee3\u529e\u7b7e\u8bc1', E'\u4ee3\u529e\u9a7e\u7167', E'\u4ee3\u529e\u8d37\u6b3e', E'\u4ee3\u529e\u4fe1\u7528\u5361',
      E'\u4ee3\u529e\u516c\u53f8', E'\u7ad9\u8857\u53e3\u4ea4', E'\u52a0\u5165\u7edf\u4e00\u6559', E'\u6211\u64cd\u4f5c\u6b7b',
      E'\u5c0f\u59d0\u670d\u52d9', E'\u4e0a\u95e8\u5c0f\u59d0', E'\u966a\u9152\u5c0f\u59d0', E'\u5750\u53f0\u5c0f\u59d0',
      E'\u4e09\u966a\u5c0f\u59d0', E'\u5ad6\u5c0f\u59d0', E'\u591c\u573a\u5c0f\u59d0', E'\u591c\u5834\u5c0f\u59d0',
      E'\u591c\u603b\u4f1a\u5c0f\u59d0', E'\u591c\u7e3d\u6703\u5c0f\u59d0', E'\u5916\u56f4\u5c0f\u59d0', E'\u5916\u570d\u5c0f\u59d0',
      E'\u5c0f\u59d0\u966a', E'\u5c0f\u59d0\u5168\u5957', E'\u5c0f\u59d0\u8fc7\u591c', E'\u5c0f\u59d0\u7279\u6b8a', E'\u5c0f\u59d0\u6309\u6469',
      E'\u5c0f\u59d0\u59d0\u5168\u5957', E'\u5c0f\u59d0\u59d0\u8fc7\u591c', E'\u5c0f\u59d0\u59d0\u966a', E'\u5c0f\u59d0\u59d0\u79c1\u5bc6',
      E'\u5c0f\u59d0\u59d0\u6309\u6469', E'\u5c0f\u59d0\u79c1\u5bc6', E'\u5c0f\u59d0\u51fa\u53f0', E'\u5c0f\u59d0\u51fa\u81fa',
      E'\u5c0f\u59d0\u59d0\u51fa\u53f0', E'\u5c0f\u59d0\u59d0\u51fa\u81fa', E'\u5c0f\u59d0\u5305', E'\u5c0f\u59d0\u59d0\u5305\u517b',
      E'\u5c0f\u59d0\u59d0\u5305\u990a', E'\u5c0f\u59d0\u4e00\u665a', E'\u5c0f\u59d0\u4e00\u591c', E'\u5c0f\u59d0\u59d0\u670d\u52d9',
      E'\u9ad8\u7aef\u5c0f\u59d0\u59d0', E'\u5c0f\u59d0\u59d0\u53ef', E'\u5c0f\u59d0\u59d0\u7279', E'\u5c0f\u59d0\u59d0\u5916',
      E'\u5c0f\u59d0\u59d0\u54c1\u8336', E'\u5c0f\u59d0\u59d0\u559d\u8336\u8d44\u6e90', E'\u5c0f\u59d0\u59d0\u839e\u5f0f',
      E'\u5c0f\u59d0\u59b9\u4e00\u8d77\u4e0a\u95e8\u670d', E'\u5c0f\u59d0\u59d0\u4e0b\u6c34', E'\u4e0a\u95e8\u6280\u5e08',
      E'\u6280\u5e08\u4e0a\u95e8', E'\u6280\u5e08\u670d', E'\u6280\u5e08\u6309\u6469', E'\u6280\u5e08\u5168\u5957', E'\u6280\u5e08\u63a8\u62ff',
      E'\u6280\u5e08\u8db3', E'\u4f1a\u6240\u6280\u5e08', E'\u6280\u5e08\u53ef', E'\u6851\u62ff\u4f1a\u6240', E'\u6851\u62ff\u5168\u5957',
      E'\u6851\u62ff\u6309\u6469', E'\u6851\u62ff\u623f\u5168\u5957', E'\u6851\u62ff\u623f\u6280\u5e08', E'\u6851\u62ff\u670d\u52a1',
      E'\u6851\u62ff\u670d\u52d9', E'\u6851\u62ff\u5929\u5802', E'\u839e\u5f0f\u6851\u62ff', E'\u5168\u5957\u6851\u62ff',
      E'\u6851\u62ff\u5c0f\u59b9', E'\u6851\u62ff\u4e00\u6761', E'\u6851\u62ff\u623f\u6309\u6469', E'\u6851\u62ff\u623f\u5c0f',
      E'\u6851\u62ff\u623f\u59b9', E'\u6851\u62ff\u623f\u7f8e\u5973', E'\u6851\u62ff\u623f\u53ef', E'\u6851\u62ff\u623f\u7279',
      E'\u6851\u62ff\u5ba4\u5c0f\u59b9', E'\u6851\u62ff\u5ba4\u5168\u5957', E'\u6851\u62ff\u5ba4vip', E'\u6851\u62ff\u6d74\u5ba4\u5168\u5957',
      E'\u6851\u62ff\u95f4\u7279\u6b8a', E'\u4e94\u6708\u5929\u6210\u4eba', E'\u4e94\u6708\u5929\u5a77\u5a77', E'\u5a77\u5a77\u4e94\u6708\u5929',
      E'\u8272\u4e94\u6708\u5929', E'\u5f00\u5fc3\u4e94\u6708\u5929', E'\u4e94\u6708\u5929\u8272', E'\u4e94\u6708\u5929\u5c0f\u8bf4',
      E'\u4e94\u6708\u5929\u5f71\u9662', E'\u4e94\u6708\u5929\u6fc0\u60c5', E'\u6fc0\u60c5\u4e94\u6708\u5929', E'\u4e01\u9999\u4e94\u6708\u5929',
      E'\u4e94\u6708\u5929\u7f51', E'\u4e94\u6708\u5929\u5728\u7ebf', E'\u4e94\u6708\u5929\u7684\u7f51', E'\u4e94\u6708\u5929\u7efc\u5408',
      E'\u4e94\u6708\u5929\u7d9c\u5408', E'\u4e94\u6708\u5929\u8bba', E'\u4e94\u6708\u5929\u5bfc\u822a', E'\u4e94\u6708\u5929av',
      E'\u4e94\u6708\u5929\u79cd\u5b50', E'\u4e94\u6708\u5929\u7a2e\u5b50', E'\u4e94\u6708\u5929\u7247', E'\u4e94\u6708\u5929\u8d44\u6e90',
      E'\u4e94\u6708\u5929\u7535\u5f71\u5728\u7ebf', E'\u7f8e\u5973\u5c41\u80a1', E'\u64cd\u5c41\u80a1', E'\u63d2\u5c41\u80a1',
      E'\u8214\u5c41\u80a1', E'\u4eff\u6bd5\u4e1a\u8bc1', E'\u5047\u6bd5\u4e1a\u8bc1', E'\u4eff\u771f\u6bd5\u4e1a\u8bc1',
      E'\u4eff\u5236\u6bd5\u4e1a\u8bc1', E'\u4eff\u88fd\u6bd5\u4e1a\u8bc1', E'\u9020\u6bd5\u4e1a\u8bc1', E'\u6bd5\u4e1a\u8bc1\u660e\u7801',
      E'\u6bd5\u4e1a\u8bc1\u660e\u5929', E'\u6bd5\u4e1a\u8bc1\u5230\u4e86\u518d\u4ed8', E'\u6bd5\u4e1a\u8bc1\u5bc4\u5230\u4e86\u518d\u4ed8',
      E'\u6bd5\u4e1a\u8bc1\u660e\u65e5', E'\u6bd5\u4e1a\u8bc1\u660e\u65e9', E'\u6bd5\u4e1a\u8bc1\u660e\u665a', E'\u6bd5\u4e1a\u8bc1\u660e\u7ec6',
      E'\u6bd5\u4e1a\u8bc1\u660e\u7d30', E'\u6bd5\u4e1a\u8bc1\u660e\u5e74', E'\u4eff\u5b66\u4f4d\u8bc1', E'\u5047\u5b66\u4f4d\u8bc1',
      E'\u4eff\u771f\u5b66\u4f4d\u8bc1', E'\u4eff\u5236\u5b66\u4f4d\u8bc1', E'\u4eff\u88fd\u5b66\u4f4d\u8bc1', E'\u9020\u5b66\u4f4d\u8bc1',
      E'\u5b66\u4f4d\u8bc1\u660e\u7801', E'\u5b66\u4f4d\u8bc1\u660e\u5929', E'\u5b66\u4f4d\u8bc1\u5230\u4e86\u518d\u4ed8',
      E'\u5b66\u4f4d\u8bc1\u5bc4\u5230\u4e86\u518d\u4ed8', E'\u5b66\u4f4d\u8bc1\u660e\u65e5', E'\u5b66\u4f4d\u8bc1\u660e\u65e9',
      E'\u5b66\u4f4d\u8bc1\u660e\u665a', E'\u5b66\u4f4d\u8bc1\u660e\u7ec6', E'\u5b66\u4f4d\u8bc1\u660e\u7d30', E'\u5b66\u4f4d\u8bc1\u660e\u5e74',
      E'\u4eff\u8d44\u683c\u8bc1', E'\u5047\u8d44\u683c\u8bc1', E'\u4eff\u771f\u8d44\u683c\u8bc1', E'\u4eff\u5236\u8d44\u683c\u8bc1',
      E'\u4eff\u88fd\u8d44\u683c\u8bc1', E'\u9020\u8d44\u683c\u8bc1', E'\u8d44\u683c\u8bc1\u660e\u7801',
      E'\u8d44\u683c\u8bc1\u8003\u8bd5\u8d44\u6599\u5305\u8fc7', E'\u8d44\u683c\u8bc1\u600e\u4e48\u8003\u6700\u5feb\u5305',
      E'\u8d44\u683c\u8bc1\u660e\u65e5', E'\u8d44\u683c\u8bc1\u660e\u65e9', E'\u8d44\u683c\u8bc1\u660e\u665a', E'\u8d44\u683c\u8bc1\u660e\u7ec6',
      E'\u8d44\u683c\u8bc1\u660e\u7d30', E'\u8d44\u683c\u8bc1\u660e\u5e74', E'\u8d44\u683c\u8bc1\u660e\u5929', E'\u4eff\u7b49\u7ea7\u8bc1',
      E'\u5047\u7b49\u7ea7\u8bc1', E'\u4eff\u771f\u7b49\u7ea7\u8bc1', E'\u4eff\u5236\u7b49\u7ea7\u8bc1', E'\u4eff\u88fd\u7b49\u7ea7\u8bc1',
      E'\u9020\u7b49\u7ea7\u8bc1', E'\u7b49\u7ea7\u8bc1\u660e\u7801', E'\u7b49\u7ea7\u8bc1\u4e66n2\u5305\u8fc7',
      E'\u51fa\u552e\u65e5\u8bed\u7b49\u7ea7\u8bc1\u4e66', E'\u529e\u7406\u65e5\u8bed\u7b49\u7ea7\u8bc1\u4e66',
      E'\u4e70\u65e5\u8bed\u7b49\u7ea7\u8bc1\u4e66', E'\u7b49\u7ea7\u8bc1\u4e66n2\u4fdd\u8fc7', E'\u7b49\u7ea7\u8bc1\u4e66n2\u51fa\u552e',
      E'\u7b49\u7ea7\u8bc1\u4e66n2\u529e\u7406', E'\u7b49\u7ea7\u8bc1\u660e\u65e5', E'\u7b49\u7ea7\u8bc1\u660e\u65e9',
      E'\u7b49\u7ea7\u8bc1\u660e\u665a', E'\u7b49\u7ea7\u8bc1\u660e\u7ec6', E'\u7b49\u7ea7\u8bc1\u660e\u7d30', E'\u7b49\u7ea7\u8bc1\u660e\u5e74',
      E'\u7b49\u7ea7\u8bc1\u660e\u5929', E'\u6587\u51ed\u8bc1\u660e\u7801', E'\u6587\u51ed\u8bc1\u660e\u65e5', E'\u6587\u51ed\u8bc1\u660e\u65e9',
      E'\u6587\u51ed\u8bc1\u660e\u665a', E'\u6587\u51ed\u8bc1\u660e\u7ec6', E'\u6587\u51ed\u8bc1\u660e\u5e74', E'\u6587\u51ed\u8bc1\u660e\u5929',
      E'\u8bc1\u4e66\u529e\u597d\u4e86\u4ed8', E'\u8bc1\u4e66\u529e\u597d\u4e86\u518d\u4ed8', E'\u5404\u7c7b\u8bc1\u4e66\u529e',
      E'\u5404\u985e\u8bc1\u4e66\u529e', E'\u804c\u4e1a\u8bc1\u4e66\u529e\u7406', E'\u8bc1\u4e66\u529e\u7406\u8d39\u7528\u591a\u5c11\u52a0',
      E'\u8bc1\u4e66\u529e\u4e0b\u6765\u4e86\u518d\u4ed8', E'\u8bc1\u4e66\u529e\u4e0b\u4f86\u4e86\u518d\u4ed8', E'\u539f\u5473\u88e4\u889c',
      E'\u7a7f\u8fc7\u7684\u88e4\u889c', E'\u88e4\u889c\u539f\u5473', E'\u88e4\u889c\u8bf1\u60d1', E'\u6210\u4eba\u5c0f\u53f7\u52a0\u5fae',
      E'\u63a8\u7279\u6210\u4eba\u5c0f\u53f7', E'\u6210\u4eba\u5c0f\u53f7\u4e92', E'\u4e13\u4e1a\u4ee3\u7801\u4ee3',
      E'\u4e13\u4e1a\u4ee3\u7801\u4f5c\u4e1a\u4ee3', E'\u4e13\u4e1a\u4ee3\u8d2d\u5b66', E'\u4e13\u4e1a\u4ee3\u8d2d\u6587',
      E'\u4e13\u4e1a\u4ee3\u8d2d\u7f51\u8bfe', E'\u4e13\u4e1a\u4ee3\u8d2d\u5904\u65b9', E'\u4e13\u4e1a\u4ee3\u8d2d\u8655\u65b9',
      E'\u4e13\u4e1a\u4ee3\u8d2d\u5927\u9ebb', E'\u4e13\u4e1a\u4ee3\u8d2d\u7535\u5b50', E'\u4e13\u4e1a\u4ee3\u8d2d\u6210',
      E'\u4e13\u4e1a\u4ee3\u8d2d\u6bd5\u4e1a', E'\u4e13\u4e1a\u4ee3\u8d2d\u8bc1', E'\u4e13\u4e1a\u4ee3\u8d2d\u8bba\u6587',
      E'\u4e13\u4e1a\u4ee3\u8d2d\u836f', E'\u4e13\u4e1a\u4ee3\u7801\u8f85\u5bfc\u5305\u8fc7', E'\u4e13\u4e1a\u4ee3\u7801\u5916\u5305',
      E'\u4e13\u4e1a\u4ee3\u7801\u4f5c\u4e1a\u5e2e', E'\u4e13\u4e1a\u4ee3\u7801\u5e2e', E'\u4e13\u4e1a\u52a9\u6559\u4ee3',
      E'\u4e13\u4e1a\u52a9\u7406\u4ee3', E'\u4e13\u4e1a\u52a9\u6559\u5305', E'\u4e13\u4e1a\u52a9\u6559\u4fdd\u8fc7',
      E'\u4e13\u4e1a\u52a9\u6559\u8f85\u5bfc\u5305', E'\u4e13\u4e1a\u52a9\u6559\u5e2e\u5199', E'\u59d0\u4e0a\u95e8\u53d6\u60a6',
      E'\u59d0\u4e0a\u95e8\u53d6\u6085', E'\u59d0\u4e0a\u95e8\u670d\u52a1\u5168\u5957', E'\u59d0\u4e0a\u95e8\u670d\u52d9\u5168\u5957',
      E'\u59d0\u4e0a\u95e8\u670d\u52a1\u7279\u6b8a', E'\u59d0\u4e0a\u95e8\u670d\u52d9\u7279\u6b8a',
      E'\u59d0\u4e0a\u95e8\u670d\u52a1\u8fc7\u591c', E'\u59d0\u4e0a\u95e8\u670d\u52d9\u8fc7\u591c',
      E'\u59d0\u4e0a\u95e8\u670d\u52a1\u4e00\u6761\u9f99', E'\u59d0\u4e0a\u95e8\u670d\u52d9\u4e00\u689d\u9f8d',
      E'\u4f5c\u5f0a\u9690\u5f62\u8033', E'\u8003\u8bd5\u9690\u5f62\u8033', E'\u591a\u4eba\u7fa4\u4ea4', E'\u592b\u59bb\u7fa4\u4ea4',
      E'\u60c5\u4fa3\u7fa4\u4ea4', E'\u60c5\u4fb6\u7fa4\u4ea4', E'\u9884\u5145\u6c14\u67aa', E'\u6c14\u67aa\u6253', E'\u6c14\u67aa\u72d9',
      E'\u6c14\u67aa\u7784', E'\u6c14\u67aa\u5a01\u529b', E'\u6c14\u67aa\u94a2\u73e0', E'\u6c14\u67aa\u5e26\u6d88', E'\u6c14\u67aa\u56fe\u7eb8',
      E'\u6c14\u67aa\u914d\u7784', E'\u6c14\u67aa\u72d7\u724c', E'\u6c14\u67aa\u5c04', E'\u78b3\u5145\u6c14\u67aa', E'\u9e70\u5145\u6c14\u67aa',
      E'\u9810\u5145\u6c23\u67aa', E'\u6c23\u67aa\u6253', E'\u6c23\u67aa\u72d9', E'\u6c23\u67aa\u7784', E'\u6c23\u67aa\u925b\u5f48',
      E'\u6c23\u67aa\u5b50\u5f48', E'\u6c23\u67aa\u5a01\u529b', E'\u6c23\u67aa\u92fc\u73e0', E'\u6c23\u67aa\u5e36\u6d88',
      E'\u6c23\u67aa\u56fe\u7d19', E'\u6c23\u67aa\u914d\u7784', E'\u6c23\u67aa\u72d7\u724c', E'\u6c23\u67aa\u5c04', E'\u78b3\u5145\u6c23\u67aa',
      E'\u9df9\u5145\u6c23\u67aa', E'\u53d1\u60c5\u6c42\u4e3b', E'av\u5973\u4f18', E'\u65e5\u672c\u5973\u4f18',
      E'\u5973\u4f18\u5148\u950b\u5f71', E'\u5973\u4f18\u5148\u92d2\u5f71', E'\u7b2c\u4e00\u6b21\u6027\u670d\u52a1',
      E'\u5973\u6027\u670d\u52a1\u5458\u5168\u5957', E'\u52a0\u5f3a\u8c03\u6559\u5b66\u59b9', E'\u52a0\u5f3a\u8c03\u6559\u5b66\u59d0',
      E'\u4eba\u66ff\u4ee3\u5199', E'\u592b\u59bb\u5b9e\u7528\u6027\u6280\u5de7', E'\u5e8a\u4e0a\u5b9e\u7528\u6027\u6280\u5de7',
      E'\u623f\u4e8b\u5b9e\u7528\u6027\u6280\u5de7', E'\u4e24\u6027\u5b9e\u7528\u6027\u6280\u5de7',
      E'\u592b\u59bb\u5be6\u7528\u6027\u6280\u5de7', E'\u5e8a\u4e0a\u5be6\u7528\u6027\u6280\u5de7',
      E'\u623f\u4e8b\u5be6\u7528\u6027\u6280\u5de7', E'\u5169\u6027\u5be6\u7528\u6027\u6280\u5de7',
      E'\u5fc5\u770b\u7684\u5b9e\u7528\u6027\u6280\u5de7', E'\u5fc5\u770b\u7684\u5be6\u7528\u6027\u6280\u5de7', E'\u5927\u6ce2\u7f8e\u5973',
      E'\u5927\u6ce2\u6d6a\u7f8e\u5973', E'\u5927\u6ce2av', E'\u5927\u6ce2\u59b9', E'\u5927\u6ce2\u9738', E'\u8003\u7b54\u6848\u51fa\u552e',
      E'\u8003\u7b54\u6848\u8d2d\u4e70', E'\u8003\u7b54\u6848\u79c1\u804a', E'\u8003\u7b54\u6848\u52a0',
      E'\u7ea7\u53c2\u8003\u7b54\u6848\u63d0\u524d', E'\u7ea7\u53c3\u8003\u7b54\u6848\u63d0\u524d', E'\u8003\u7b54\u6848\u5bf9\u7167\u7248',
      E'\u8003\u7b54\u6848\u6709\u9519\u4e0d\u6536', E'\u8003\u7b54\u6848\u6709\u932f\u4e0d\u6536', E'\u6210\u4eba\u56fe\u4e66\u4e0b',
      E'\u6210\u4eba\u56fe\u4e66\u6fc0\u60c5', E'\u6210\u4eba\u56fe\u4e66\u5728\u7ebf', E'\u514d\u8d39\u6210\u4eba\u56fe\u4e66'
    ]) AS added(keyword)
    JOIN public.moderation_keywords AS kw ON kw.match_pattern = '%' || public.content_moderation_fold_han(added.keyword) || '%'
   ORDER BY kw.keyword COLLATE "C" LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'everyday_phrases_precheck_existing_phrase:%', found_text;
  END IF;
END
$precheck$;
ROLLBACK;
