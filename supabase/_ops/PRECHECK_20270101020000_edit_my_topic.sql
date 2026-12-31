-- Read-only preflight. Run as postgres right before 20270101020000_edit_my_topic.sql.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  expected record;
  listed text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
     WHERE attrelid = pg_catalog.to_regclass('public.posts')
       AND attname = 'edited_at' AND NOT attisdropped
  ) OR EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc
     WHERE pronamespace = pg_catalog.to_regnamespace('public')
       AND proname = 'edit_my_topic'
  ) THEN
    RAISE EXCEPTION 'edit_my_topic_precheck_already_applied';
  END IF;
  -- What an edit leaves to the triggers on posts, and the rule for a member event's description.
  FOR expected IN
    SELECT * FROM (VALUES
    ('private.enforce_restricted_account_write()', 'a24e049ab3c5926bbb8b80979b00728d'),
    ('private.enforce_public_write_payload_boundary()', '71a374b62c22e38b47394f8db7f4c86f'),
    ('public.trg_moderate_posts()', 'c7f7ea8293e83d4fdcfeb4eca73884e2'),
    ('translation_private.invalidate_post_english()', 'd5016f2f9b98870dbc0cee1df92521af'),
    ('translation_private.sync_public_content_job()', '391ec56d5e76bb5dff0a9f2bf51f8cb0'),
    ('private.validate_post_topic()', 'f818db45b6dc7136989852c116f47719'),
    ('private.community_events_member_guard()', 'f4fcfd7002295422bf9895f220dd540f')
    ) AS known(signature, body_md5)
  LOOP
    SELECT pg_catalog.md5(p.prosrc) INTO listed
      FROM pg_catalog.pg_proc AS p
     WHERE p.oid = pg_catalog.to_regprocedure(expected.signature);
    IF listed IS DISTINCT FROM expected.body_md5 THEN
      RAISE EXCEPTION 'edit_my_topic_precheck_function_body:%:%', expected.signature, coalesce(listed, 'missing');
    END IF;
  END LOOP;
END
$precheck$;
ROLLBACK;
