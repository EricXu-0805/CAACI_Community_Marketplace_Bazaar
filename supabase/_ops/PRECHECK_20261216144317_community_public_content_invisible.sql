-- Read-only preflight. Run as postgres after VERIFY_20261216021530 and before 20261216144317_community_public_content_invisible.sql.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  expected record;
  stored text;
  listed text;
  owner_name text;
  acl aclitem[];
BEGIN
  -- 1. Migration F is already applied.
  IF pg_catalog.to_regprocedure('private.assert_public_content_visible(text,text)') IS NOT NULL THEN
    RAISE EXCEPTION 'community_public_content_invisible_precheck_already_applied';
  END IF;
  -- 2. Migration E is applied: the member guard has E's body (root RUNBOOK, E section).
  SELECT pg_catalog.md5(routine.prosrc) INTO stored
    FROM pg_catalog.pg_proc AS routine
   WHERE routine.oid = pg_catalog.to_regprocedure('private.community_events_member_guard()');
  IF stored IS DISTINCT FROM 'f4fcfd7002295422bf9895f220dd540f' THEN
    RAISE EXCEPTION 'community_public_content_invisible_precheck_missing_e';
  END IF;
  -- 3. The five bodies F replaces are the ones it was written against.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'd0607f0d35176cd831e2232c0eacd0ca'),
    (2, 'private.enforce_public_write_payload_boundary()', '80e215b51325ed9ea44c847d3cfc48ac'),
    (3, 'private.validate_post_topic()', 'e639a99441841a7d79080db62b304ad1'),
    (4, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', '2885a193ffa7627795fdf208f32a7ea1'),
    (5, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'fb3cf54efcc8aab134530585286dda29')
    ) AS known(ord, signature, body_md5) ORDER BY ord
  LOOP
    stored := NULL;
    SELECT pg_catalog.md5(routine.prosrc) INTO stored
      FROM pg_catalog.pg_proc AS routine
     WHERE routine.oid = pg_catalog.to_regprocedure(expected.signature);
    IF pg_catalog.to_regprocedure(expected.signature) IS NULL OR stored IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'community_public_content_invisible_precheck_drift:%', expected.signature;
    END IF;
  END LOOP;
  -- 4. The triggers F's functions run in are there and enabled.
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'public.posts', 'authoritative_public_write_boundary'),
    (2, 'public.post_comments', 'authoritative_public_write_boundary'),
    (3, 'public.items', 'authoritative_public_write_boundary'),
    (4, 'public.posts', 'validate_post_topic')
    ) AS wanted(ord, relation, name) ORDER BY ord
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_trigger AS t
       WHERE t.tgrelid = pg_catalog.to_regclass(expected.relation) AND t.tgname = expected.name
         AND NOT t.tgisinternal AND t.tgenabled <> 'D'
    ) THEN
      RAISE EXCEPTION 'community_public_content_invisible_precheck_drift:%', expected.name;
    END IF;
  END LOOP;
  -- 5. Every trigger on the three tables, by name and kind, is what the reviewed tree has.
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
      RAISE EXCEPTION 'community_public_content_invisible_precheck_drift:triggers:%', expected.relation;
    END IF;
  END LOOP;
  -- 6. Owner and the API roles that may execute each of the five ('internal': not PUBLIC, anon or authenticated).
  FOR expected IN
    SELECT * FROM (VALUES
    (1, 'private.assert_i18n_payload(jsonb,text,integer,integer,integer)', 'internal'),
    (2, 'private.enforce_public_write_payload_boundary()', 'internal'),
    (3, 'private.validate_post_topic()', 'internal'),
    (4, 'public.finish_public_content_translation(text,uuid,bigint,uuid,text,text,text)', 'service_role'),
    (5, 'public.finish_listing_translation(uuid,bigint,uuid,text,text,text,text,text)', 'service_role')
    ) AS wanted(ord, signature, api_roles) ORDER BY ord
  LOOP
    SELECT pg_catalog.pg_get_userbyid(routine.proowner)::text, routine.proacl INTO owner_name, acl
      FROM pg_catalog.pg_proc AS routine
     WHERE routine.oid = pg_catalog.to_regprocedure(expected.signature);
    listed := coalesce((SELECT pg_catalog.string_agg(api.grantee, ',' ORDER BY api.grantee COLLATE "C") FROM (SELECT CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END AS grantee FROM pg_catalog.aclexplode(acl) AS acl WHERE acl.privilege_type = 'EXECUTE' AND (acl.grantee = 0 OR pg_catalog.pg_get_userbyid(acl.grantee)::text IN ('anon', 'authenticated', 'service_role'))) AS api), '');
    IF owner_name IS DISTINCT FROM 'postgres' OR acl IS NULL
       OR (expected.api_roles = 'internal' AND listed NOT IN ('', 'service_role'))
       OR (expected.api_roles <> 'internal' AND listed IS DISTINCT FROM expected.api_roles) THEN
      RAISE EXCEPTION 'community_public_content_invisible_precheck_drift:grants:%', expected.signature;
    END IF;
  END LOOP;
END
$precheck$;
ROLLBACK;
