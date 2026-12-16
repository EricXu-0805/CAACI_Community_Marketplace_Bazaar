-- Read-only verification for 20261216144317_community_public_content_invisible.sql. Run as postgres.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $verify$
DECLARE
  expected record;
  routine record;
  listed text;
  raised boolean;
BEGIN
  -- The seven functions F issues: stored body, then owner and attributes, then the API roles that may execute them.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.public_content_judgment(text)', '0c6d97722697f0d736bdb12bf9f597ed', false, 'i', 'search_path=pg_catalog', ''),
    (2, 'private.assert_public_content_visible(text,text)', '7c41edd50114c890c790aac126104162', false, 'i', 'search_path=pg_catalog', ''),
    (3, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'f4a6618df1ec3103f289b73d087ef5a4', true, 's', 'search_path=pg_catalog', 'internal'),
    (4, 'private.enforce_public_write_payload_boundary()', '69c9510d4a9a8d0d4ec7f90d549b9e7a', true, 'v', 'search_path=pg_catalog', 'internal'),
    (5, 'private.validate_post_topic()', 'f818db45b6dc7136989852c116f47719', true, 'v', 'search_path=pg_catalog', 'internal'),
    (6, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', '9e0ac3855972dc1e4272552b831bee51', false, 'v', 'search_path=""', 'service_role'),
    (7, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fc9a21ef09f6d6bbaa292d72a79a3ddd', false, 'v', 'search_path=pg_catalog', 'service_role')
    ) AS known(ord, signature, body_md5, definer, volatility, settings, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.md5(p.prosrc) AS body_md5 INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF NOT FOUND OR routine.body_md5 IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'community_public_content_invisible_function_body:%:%', expected.signature, coalesce(routine.body_md5, 'missing');
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.public_content_judgment(text)', '0c6d97722697f0d736bdb12bf9f597ed', false, 'i', 'search_path=pg_catalog', ''),
    (2, 'private.assert_public_content_visible(text,text)', '7c41edd50114c890c790aac126104162', false, 'i', 'search_path=pg_catalog', ''),
    (3, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'f4a6618df1ec3103f289b73d087ef5a4', true, 's', 'search_path=pg_catalog', 'internal'),
    (4, 'private.enforce_public_write_payload_boundary()', '69c9510d4a9a8d0d4ec7f90d549b9e7a', true, 'v', 'search_path=pg_catalog', 'internal'),
    (5, 'private.validate_post_topic()', 'f818db45b6dc7136989852c116f47719', true, 'v', 'search_path=pg_catalog', 'internal'),
    (6, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', '9e0ac3855972dc1e4272552b831bee51', false, 'v', 'search_path=""', 'service_role'),
    (7, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fc9a21ef09f6d6bbaa292d72a79a3ddd', false, 'v', 'search_path=pg_catalog', 'service_role')
    ) AS known(ord, signature, body_md5, definer, volatility, settings, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.pg_get_userbyid(p.proowner)::text AS owner, p.prosecdef, p.provolatile::text AS volatility,
           coalesce(pg_catalog.array_to_string(p.proconfig, '|'), '') AS settings INTO routine
      FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM expected.definer
       OR routine.volatility IS DISTINCT FROM expected.volatility OR routine.settings IS DISTINCT FROM expected.settings THEN
      RAISE EXCEPTION 'community_public_content_invisible_function_settings:%:%|%|%|%', expected.signature,
        routine.owner, routine.prosecdef, routine.volatility, routine.settings;
    END IF;
  END LOOP;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.public_content_judgment(text)', '0c6d97722697f0d736bdb12bf9f597ed', false, 'i', 'search_path=pg_catalog', ''),
    (2, 'private.assert_public_content_visible(text,text)', '7c41edd50114c890c790aac126104162', false, 'i', 'search_path=pg_catalog', ''),
    (3, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'f4a6618df1ec3103f289b73d087ef5a4', true, 's', 'search_path=pg_catalog', 'internal'),
    (4, 'private.enforce_public_write_payload_boundary()', '69c9510d4a9a8d0d4ec7f90d549b9e7a', true, 'v', 'search_path=pg_catalog', 'internal'),
    (5, 'private.validate_post_topic()', 'f818db45b6dc7136989852c116f47719', true, 'v', 'search_path=pg_catalog', 'internal'),
    (6, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', '9e0ac3855972dc1e4272552b831bee51', false, 'v', 'search_path=""', 'service_role'),
    (7, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fc9a21ef09f6d6bbaa292d72a79a3ddd', false, 'v', 'search_path=pg_catalog', 'service_role')
    ) AS known(ord, signature, body_md5, definer, volatility, settings, api_roles) ORDER BY ord
  LOOP
    SELECT p.proacl INTO routine FROM pg_catalog.pg_proc AS p WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(routine.proacl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF routine.proacl IS NULL
       OR (expected.api_roles = 'internal' AND listed NOT IN ('', 'service_role'))
       OR (expected.api_roles <> 'internal' AND listed IS DISTINCT FROM expected.api_roles) THEN
      RAISE EXCEPTION 'community_public_content_invisible_function_grants:%:%', expected.signature, listed;
    END IF;
  END LOOP;
  -- Every trigger on the three tables, by name and kind: F adds and drops none.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.posts', 'aa_restricted_account_write:19,authoritative_public_write_boundary:23,community_events_follow_topic:17,enforce_actor_posts:7,enqueue_moderation_media_cleanup:21,guard_moderation_status:19,invalidate_post_english:19,moderate_posts:23,queue_public_post_english:29,serialize_public_write_actor:7,set_posts_updated_at:19,trg_rl_posts_before_insert:7,validate_post_topic:23'),
    (2, 'public.post_comments', 'aa_restricted_account_write:19,authoritative_public_write_boundary:23,enforce_actor_post_comments:7,enforce_locked_post_reply:7,enforce_reply_target:7,invalidate_comment_english:19,moderate_post_comments:23,queue_public_comment_english:29,serialize_public_write_actor:7,trg_notify_post_comment:5,trg_notify_topic_reply:5,trg_post_comments_count:13,trg_rl_post_comments_before_insert:7'),
    (3, 'public.items', 'aa_restricted_account_write:19,apply_street_location_check:23,authoritative_public_write_boundary:23,enforce_actor_items:7,enqueue_moderation_media_cleanup:21,guard_listing_details:23,guard_moderation_status:19,item_deal_attribution_guard:19,item_lifecycle_guard_delete:11,item_lifecycle_guard_update:19,moderate_items:23,on_item_price_drop:17,on_item_sold:17,queue_listing_english_insert:5,queue_listing_english_update:17,serialize_public_write_actor:7,set_items_updated_at:19,sync_listing_search_insert:5,sync_listing_search_update:17,trg_block_currency_exchange:23,trg_notify_deal_buyer_on_sold:17,trg_notify_followers_on_new_item:5,trg_notify_saved_search_matches:5,trg_rl_items_before_insert:7')
    ) AS wanted(ord, relation, triggers) ORDER BY ord
  LOOP
    SELECT pg_catalog.string_agg(t.tgname::text || ':' || t.tgtype::text, ',' ORDER BY t.tgname::text COLLATE "C") INTO listed
      FROM pg_catalog.pg_trigger AS t
     WHERE t.tgrelid = pg_catalog.to_regclass(expected.relation) AND NOT t.tgisinternal;
    IF listed IS DISTINCT FROM expected.triggers THEN
      RAISE EXCEPTION 'community_public_content_invisible_triggers:%:%', expected.relation, coalesce(listed, 'none');
    END IF;
  END LOOP;
  -- What the two new functions answer: a judgment copy loses U+200D; the ends of Z_E's sixteen ranges, U+FEFF
  -- and U+3164 with a space read as invisible; a full stop, a letter and the code points next to the ranges do not.
  IF private.public_content_judgment(E'a\u200Db') IS DISTINCT FROM 'ab' THEN
    RAISE EXCEPTION 'community_public_content_invisible_probe:%', 'judgment a U+200D b';
  END IF;
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'U+200B', E'\u200B', true),
    (2, 'U+E0041', U&'\+0E0041', true),
    (3, 'U+FEFF', E'\uFEFF', true),
    (4, 'U+3164 and a space', E'\u3164 ', true),
    (5, 'full stop', '.', false),
    (6, 'U+180A', U&'\+00180A', false),
    (7, 'letter a', 'a', false),
    (8, 'U+AD', pg_catalog.chr(173), true),
    (9, 'U+34F', pg_catalog.chr(847), true),
    (10, 'U+61C', pg_catalog.chr(1564), true),
    (11, 'U+115F', pg_catalog.chr(4447), true),
    (12, 'U+1160', pg_catalog.chr(4448), true),
    (13, 'U+17B4', pg_catalog.chr(6068), true),
    (14, 'U+17B5', pg_catalog.chr(6069), true),
    (15, 'U+180B', pg_catalog.chr(6155), true),
    (16, 'U+180F', pg_catalog.chr(6159), true),
    (17, 'U+200B', pg_catalog.chr(8203), true),
    (18, 'U+200F', pg_catalog.chr(8207), true),
    (19, 'U+202A', pg_catalog.chr(8234), true),
    (20, 'U+202E', pg_catalog.chr(8238), true),
    (21, 'U+2060', pg_catalog.chr(8288), true),
    (22, 'U+206F', pg_catalog.chr(8303), true),
    (23, 'U+3164', pg_catalog.chr(12644), true),
    (24, 'U+FE00', pg_catalog.chr(65024), true),
    (25, 'U+FE0F', pg_catalog.chr(65039), true),
    (26, 'U+FFA0', pg_catalog.chr(65440), true),
    (27, 'U+FFF0', pg_catalog.chr(65520), true),
    (28, 'U+FFF8', pg_catalog.chr(65528), true),
    (29, 'U+1BCA0', pg_catalog.chr(113824), true),
    (30, 'U+1BCA3', pg_catalog.chr(113827), true),
    (31, 'U+1D173', pg_catalog.chr(119155), true),
    (32, 'U+1D17A', pg_catalog.chr(119162), true),
    (33, 'U+E0000', pg_catalog.chr(917504), true),
    (34, 'U+E0FFF', pg_catalog.chr(921599), true),
    (35, 'U+180A', pg_catalog.chr(6154), false),
    (36, 'U+2070', pg_catalog.chr(8304), false),
    (37, 'U+FE10', pg_catalog.chr(65040), false),
    (38, 'U+FFA1', pg_catalog.chr(65441), false),
    (39, 'U+FFF9', pg_catalog.chr(65529), false),
    (40, 'U+1BCA4', pg_catalog.chr(113828), false),
    (41, 'U+1D172', pg_catalog.chr(119154), false),
    (42, 'U+1D17B', pg_catalog.chr(119163), false),
    (43, 'U+E1000', pg_catalog.chr(921600), false)
    ) AS probe(ord, label, input, invisible) ORDER BY ord
  LOOP
    BEGIN
      PERFORM private.assert_public_content_visible(expected.input, 'probe');
      raised := false;
    EXCEPTION WHEN SQLSTATE '22023' THEN
      raised := SQLERRM = 'public_write_boundary:probe_invisible';
    END;
    IF raised IS DISTINCT FROM expected.invisible THEN
      RAISE EXCEPTION 'community_public_content_invisible_probe:%', expected.label;
    END IF;
  END LOOP;
  RAISE NOTICE 'community_public_content_invisible_verified';
END
$verify$;
ROLLBACK;
