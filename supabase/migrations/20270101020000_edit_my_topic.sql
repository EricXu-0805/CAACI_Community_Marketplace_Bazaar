-- An author edits the text and the board of a topic.
-- This adds one column and one function. Existing rows, functions, triggers and policies stay unchanged.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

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
    RAISE EXCEPTION 'edit_my_topic_already_applied';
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
      RAISE EXCEPTION 'edit_my_topic_function_body:%:%', expected.signature, coalesce(listed, 'missing');
    END IF;
  END LOOP;
END
$precheck$;

ALTER TABLE public.posts ADD COLUMN edited_at timestamptz;
COMMENT ON COLUMN public.posts.edited_at IS
  'When the author last changed the text or the board. updated_at also moves with likes, replies and translations.';
GRANT SELECT (edited_at) ON public.posts TO anon, authenticated;

CREATE FUNCTION public.edit_my_topic(
  post_id_in uuid,
  content_in text,
  category_in text,
  source_lang_in text,
  edited_at_in timestamptz,
  expected_user_id_in uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  caller_id uuid := auth.uid();
  topic public.posts;
  event_source text;
  new_text boolean;
  new_board boolean;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF expected_user_id_in IS DISTINCT FROM caller_id THEN
    RAISE EXCEPTION 'account_changed' USING ERRCODE = '42501';
  END IF;

  -- The author is part of the search, so nobody locks another member's topic.
  SELECT * INTO topic
    FROM public.posts AS post
   WHERE post.id = post_id_in
     AND post.user_id = caller_id
     FOR NO KEY UPDATE;
  -- Read with the row locked: a moderator's decision that came first counts.
  SELECT event.source_type INTO event_source
    FROM public.community_events AS event
   WHERE event.discussion_post_id = topic.id;

  -- One answer for all of these; it does not tell whether another member's topic exists.
  IF topic.id IS NULL
     OR topic.title IS NULL
     OR topic.status <> 'active'
     OR topic.locked_at IS NOT NULL
     OR (topic.is_pinned AND NOT topic.is_official)
     OR coalesce(event_source, 'member') <> 'member' THEN
    RAISE EXCEPTION 'topic_not_editable' USING ERRCODE = '42501';
  END IF;

  new_text := content_in IS DISTINCT FROM topic.content;
  -- NULL means the author left the board alone.
  new_board := category_in IS NOT NULL AND category_in <> topic.category;

  -- A response-lost retry finds its text and board stored and returns that row.
  IF new_text OR new_board THEN
    IF topic.edited_at IS DISTINCT FROM edited_at_in THEN
      RAISE EXCEPTION 'topic_edit_conflict' USING ERRCODE = 'P0001';
    END IF;
    -- An event's topic stays with the events, and a board a moderator chose stays chosen.
    IF new_board AND (
      event_source IS NOT NULL
      OR EXISTS (
        SELECT 1
          FROM public.admin_audit_log AS audit
         WHERE audit.event_kind = 'post_category_changed'
           AND audit.details ->> 'post_id' = topic.id::text
      )
    ) THEN
      RAISE EXCEPTION 'topic_board_fixed' USING ERRCODE = '23514';
    END IF;
    -- community_events_member_guard() reads the description only when the event is made.
    IF new_text AND event_source = 'member'
       AND pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.regexp_replace(content_in, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g'), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+', ' ', 'g'), ' ')
         ~* '(https?://|www[.]|[a-z0-9-]+[.](com|net|org|edu|cn|io|me|ly|link)\y)' THEN
      RAISE EXCEPTION 'member_event_link_not_allowed' USING ERRCODE = '23514';
    END IF;

    -- The triggers on posts go by the columns a statement names. The text brings a new translation, the board
    -- alone keeps the one there is; the board has the title checked again, the text alone does not.
    IF new_text THEN
      UPDATE public.posts AS post
         SET content = content_in,
             source_lang = source_lang_in,
             edited_at = pg_catalog.clock_timestamp()
       WHERE post.id = topic.id
      RETURNING * INTO topic;
    END IF;
    IF new_board THEN
      UPDATE public.posts AS post
         SET category = category_in,
             edited_at = pg_catalog.clock_timestamp()
       WHERE post.id = topic.id
      RETURNING * INTO topic;
    END IF;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'content', topic.content,
    'category', topic.category,
    'source_lang', topic.source_lang,
    'edited_at', topic.edited_at
  );
END
$function$;

REVOKE ALL ON FUNCTION public.edit_my_topic(uuid, text, text, text, timestamptz, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.edit_my_topic(uuid, text, text, text, timestamptz, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.edit_my_topic(uuid, text, text, text, timestamptz, uuid) FROM authenticated;
REVOKE ALL ON FUNCTION public.edit_my_topic(uuid, text, text, text, timestamptz, uuid) FROM service_role;
GRANT EXECUTE ON FUNCTION public.edit_my_topic(uuid, text, text, text, timestamptz, uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
