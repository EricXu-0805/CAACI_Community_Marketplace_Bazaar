-- D-64, migration F: topics, comments and listings judge a copy of the text with every default-ignorable code point
-- removed (the same 4173 as migration E); the stored value is never changed. Global moderation, chat, nicknames
-- and reports keep their rules. No trigger is added or dropped, nothing is granted, and no row is written here.
-- VERIFY_20261216144317_community_public_content_invisible.sql checks the result.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- d64:fn:public_content_judgment:begin
CREATE FUNCTION private.public_content_judgment(candidate text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RETURN pg_catalog.regexp_replace(candidate, '[\u00AD\u034F\u061C\u115F-\u1160\u17B4-\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFFA0\uFFF0-\uFFF8\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]', '', 'g');
END
$function$;
-- d64:fn:public_content_judgment:end

-- d64:fn:assert_public_content_visible:begin
CREATE FUNCTION private.assert_public_content_visible(candidate text, field_name text)
RETURNS void
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF candidate IS NULL THEN RETURN; END IF;
  IF pg_catalog.regexp_replace(private.public_content_judgment(candidate), '[\u0009-\u000D \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]', '', 'g') = '' THEN
    RAISE EXCEPTION 'public_write_boundary:%_invisible', field_name USING ERRCODE = '22023';
  END IF;
END
$function$;
-- d64:fn:assert_public_content_visible:end

REVOKE ALL ON FUNCTION private.public_content_judgment(text), private.assert_public_content_visible(text,text) FROM PUBLIC, anon, authenticated, service_role;

-- d64:fn:assert_i18n_payload:begin
CREATE OR REPLACE FUNCTION private.assert_i18n_payload(
  payload jsonb,
  field_name text,
  maximum_value_chars integer,
  maximum_value_bytes integer,
  maximum_total_bytes integer
)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  entry record;
  entry_count integer;
BEGIN
  IF payload IS NULL THEN RETURN; END IF;
  IF pg_catalog.jsonb_typeof(payload) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'public_write_boundary:%_shape', field_name
      USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.octet_length(payload::text) > maximum_total_bytes THEN
    RAISE EXCEPTION 'public_write_boundary:%_total_size', field_name
      USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.count(*)::integer INTO entry_count
  FROM pg_catalog.jsonb_each(payload);
  IF entry_count < 1 OR entry_count > 5 THEN
    RAISE EXCEPTION 'public_write_boundary:%_language_count', field_name
      USING ERRCODE = '22023';
  END IF;

  FOR entry IN SELECT key, value FROM pg_catalog.jsonb_each(payload) LOOP
    IF entry.key NOT IN ('zh', 'en', 'ja', 'ko', 'zh-Hant')
       OR pg_catalog.jsonb_typeof(entry.value) IS DISTINCT FROM 'string' THEN
      RAISE EXCEPTION 'public_write_boundary:%_language_shape', field_name
        USING ERRCODE = '22023';
    END IF;
    PERFORM private.assert_text_boundary(
      entry.value #>> '{}',
      field_name || '_' || entry.key,
      1,
      maximum_value_chars,
      maximum_value_bytes,
      false
    );
    IF field_name <> 'item_description_i18n' THEN
      PERFORM private.assert_public_content_visible(entry.value #>> '{}', field_name || '_' || entry.key);
    END IF;
    PERFORM private.assert_moderated_text(
      private.public_content_judgment(entry.value #>> '{}'),
      field_name || '_' || entry.key
    );
  END LOOP;
END
$function$;
-- d64:fn:assert_i18n_payload:end

-- d64:fn:enforce_public_write_payload_boundary:begin
CREATE OR REPLACE FUNCTION private.enforce_public_write_payload_boundary()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  request_origin text := private.public_write_request_origin();
  exact_stickers constant text[] := ARRAY[
    '[sticker:smile]',
    '[sticker:laugh]',
    '[sticker:love]',
    '[sticker:thumbs-up]',
    '[sticker:thumbs-down]',
    '[sticker:clap]',
    '[sticker:pray]',
    '[sticker:cry]',
    '[sticker:surprise]',
    '[sticker:sparkle]',
    '[sticker:fire]',
    '[sticker:question]',
    '[sticker:obo]',
    '[sticker:verified-pickup]',
    '[sticker:study-group]'
  ];
BEGIN
  IF TG_TABLE_NAME = 'profiles' THEN
    IF TG_OP = 'INSERT' OR NEW.nickname IS DISTINCT FROM OLD.nickname THEN
      PERFORM private.assert_text_boundary(
        NEW.nickname, 'profile_nickname', 1, 40, 160, false
      );
      PERFORM private.assert_moderated_text(NEW.nickname, 'profile_nickname');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.avatar_url IS DISTINCT FROM OLD.avatar_url THEN
      PERFORM private.assert_text_boundary(
        NEW.avatar_url, 'profile_avatar', 0, 500, 500, true
      );
      PERFORM private.assert_local_avatar(
        NEW.avatar_url, NEW.id, request_origin, false
      );
    END IF;
    IF TG_OP = 'INSERT' OR NEW.bio IS DISTINCT FROM OLD.bio THEN
      PERFORM private.assert_text_boundary(NEW.bio, 'profile_bio', 0, 200, 800, true);
      PERFORM private.assert_moderated_text(NEW.bio, 'profile_bio');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.location IS DISTINCT FROM OLD.location THEN
      PERFORM private.assert_text_boundary(
        NEW.location, 'profile_location', 0, 80, 320, true
      );
      PERFORM private.assert_moderated_text(NEW.location, 'profile_location');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.status_text IS DISTINCT FROM OLD.status_text THEN
      PERFORM private.assert_text_boundary(
        NEW.status_text, 'profile_status', 0, 60, 240, true
      );
      PERFORM private.assert_moderated_text(NEW.status_text, 'profile_status');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.status_emoji IS DISTINCT FROM OLD.status_emoji THEN
      PERFORM private.assert_text_boundary(
        NEW.status_emoji, 'profile_status_emoji', 0, 8, 64, true
      );
    END IF;

  ELSIF TG_TABLE_NAME = 'items' THEN
    IF TG_OP = 'INSERT' OR NEW.title IS DISTINCT FROM OLD.title THEN
      PERFORM private.assert_text_boundary(NEW.title, 'item_title', 1, 200, 800, false);
      PERFORM private.assert_public_content_visible(NEW.title, 'item_title');
      PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.title), 'item_title');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.description IS DISTINCT FROM OLD.description THEN
      PERFORM private.assert_text_boundary(
        NEW.description, 'item_description', 0, 2000, 8000, true
      );
      PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.description), 'item_description');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.location IS DISTINCT FROM OLD.location THEN
      PERFORM private.assert_text_boundary(NEW.location, 'item_location', 0, 80, 320, true);
      PERFORM private.assert_moderated_text(NEW.location, 'item_location');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.images IS DISTINCT FROM OLD.images THEN
      PERFORM private.assert_local_media_array(
        NEW.images, NEW.user_id, 9, request_origin, false, 'item_images'
      );
    END IF;
    IF TG_OP = 'INSERT'
       OR NEW.images IS DISTINCT FROM OLD.images
       OR NEW.image_dimensions IS DISTINCT FROM OLD.image_dimensions THEN
      PERFORM private.assert_image_dimensions(
        NEW.image_dimensions, pg_catalog.cardinality(NEW.images), 9,
        'item_image_dimensions'
      );
    END IF;
    IF TG_OP = 'INSERT' OR NEW.title_i18n IS DISTINCT FROM OLD.title_i18n THEN
      PERFORM private.assert_i18n_payload(
        NEW.title_i18n, 'item_title_i18n', 200, 800, 16384
      );
    END IF;
    IF TG_OP = 'INSERT'
       OR NEW.description_i18n IS DISTINCT FROM OLD.description_i18n THEN
      PERFORM private.assert_i18n_payload(
        NEW.description_i18n, 'item_description_i18n', 2000, 8000, 65536
      );
    END IF;

  ELSIF TG_TABLE_NAME = 'posts' THEN
    IF TG_OP = 'INSERT' OR NEW.content IS DISTINCT FROM OLD.content THEN
      -- The existing post-items flow uses exactly one ASCII space as its
      -- durable placeholder for image-only / attached-item-only posts.
      IF NEW.content IS DISTINCT FROM ' ' THEN
        PERFORM private.assert_text_boundary(NEW.content, 'post_content', 1, 2000, 8000, false);
        PERFORM private.assert_public_content_visible(NEW.content, 'post_content');
        PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.content), 'post_content');
      END IF;
    END IF;
    IF TG_OP = 'INSERT' OR NEW.images IS DISTINCT FROM OLD.images THEN
      PERFORM private.assert_local_media_array(
        NEW.images, NEW.user_id, 4, request_origin, false, 'post_images'
      );
    END IF;
    IF TG_OP = 'INSERT'
       OR NEW.images IS DISTINCT FROM OLD.images
       OR NEW.image_dimensions IS DISTINCT FROM OLD.image_dimensions THEN
      PERFORM private.assert_image_dimensions(
        NEW.image_dimensions, pg_catalog.cardinality(NEW.images), 4,
        'post_image_dimensions'
      );
    END IF;
    IF TG_OP = 'INSERT' OR NEW.content_i18n IS DISTINCT FROM OLD.content_i18n THEN
      PERFORM private.assert_i18n_payload(
        NEW.content_i18n, 'post_content_i18n', 2000, 8000, 65536
      );
    END IF;

  ELSIF TG_TABLE_NAME = 'messages' THEN
    IF TG_OP = 'INSERT'
       OR NEW.content IS DISTINCT FROM OLD.content
       OR NEW.message_type IS DISTINCT FROM OLD.message_type THEN
      PERFORM private.assert_text_boundary(
        NEW.content, 'message_content', 1, 2000, 8000, false
      );
      IF NEW.message_type <> 'text' THEN
        RAISE EXCEPTION 'chat_media_private_storage_required'
          USING ERRCODE = '22023';
      ELSIF NEW.content = ANY (exact_stickers) THEN
        NULL;
      ELSIF NEW.content ~ '^\[sticker:[a-z-]+\]$' THEN
        RAISE EXCEPTION 'public_write_boundary:invalid_sticker'
          USING ERRCODE = '22023';
      ELSE
        PERFORM private.assert_moderated_text(NEW.content, 'message_content');
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'post_comments' THEN
    IF TG_OP = 'INSERT' OR NEW.content IS DISTINCT FROM OLD.content THEN
      PERFORM private.assert_text_boundary(
        NEW.content, 'comment_content', 1, 1000, 4000, false
      );
      PERFORM private.assert_public_content_visible(NEW.content, 'comment_content');
      PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.content), 'comment_content');
    END IF;
    IF TG_OP = 'INSERT' OR NEW.content_i18n IS DISTINCT FROM OLD.content_i18n THEN
      PERFORM private.assert_i18n_payload(NEW.content_i18n, 'comment_content_i18n', 8000, 32000, 65536);
    END IF;

  ELSIF TG_TABLE_NAME = 'reports' THEN
    IF TG_OP = 'INSERT' OR NEW.reason IS DISTINCT FROM OLD.reason THEN
      PERFORM private.assert_text_boundary(NEW.reason, 'report_reason', 1, 50, 200, false);
    END IF;
    IF TG_OP = 'INSERT' OR NEW.note IS DISTINCT FROM OLD.note THEN
      -- Report notes may quote the abuse being reported; size is authoritative,
      -- but content moderation must not erase evidence or prevent reporting.
      PERFORM private.assert_text_boundary(NEW.note, 'report_note', 0, 500, 2000, true);
    END IF;

  ELSIF TG_TABLE_NAME = 'ratings' THEN
    IF TG_OP = 'INSERT' OR NEW.comment IS DISTINCT FROM OLD.comment THEN
      PERFORM private.assert_text_boundary(
        NEW.comment, 'rating_comment', 0, 500, 2000, true
      );
      PERFORM private.assert_moderated_text(NEW.comment, 'rating_comment');
    END IF;
  END IF;

  RETURN NEW;
END
$function$;
-- d64:fn:enforce_public_write_payload_boundary:end

-- d64:fn:validate_post_topic:begin
CREATE OR REPLACE FUNCTION private.validate_post_topic()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF NEW.title IS NOT NULL AND btrim(coalesce(NEW.content, '')) = '' THEN
    RAISE EXCEPTION 'post_topic_body_required' USING ERRCODE = '23514';
  END IF;
  PERFORM private.assert_text_boundary(NEW.title, 'post_title', 1, 120, 480, true);
  PERFORM private.assert_moderated_text(NEW.title, 'post_title');
  IF TG_OP = 'INSERT' OR NEW.title IS DISTINCT FROM OLD.title THEN
    PERFORM private.assert_public_content_visible(NEW.title, 'post_title');
    PERFORM private.assert_moderated_text(private.public_content_judgment(NEW.title), 'post_title');
  END IF;
  RETURN NEW;
END
$function$;
-- d64:fn:validate_post_topic:end

-- d64:fn:finish_public_content_translation:begin
CREATE OR REPLACE FUNCTION public.finish_public_content_translation(kind_in text,id_in uuid,revision_in bigint,lease_in uuid,source_in text,english_in text DEFAULT NULL,failure_in text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE j translation_private.public_content_jobs; source_text text; visible boolean;
BEGIN
 -- Content -> job lock order matches the edit trigger. A late translation
 -- cannot overwrite an edited, removed or newly moderated public resource.
 IF kind_in='post' THEN
  SELECT content,status='active' AND moderation_private.profile_content_visible(user_id) INTO source_text,visible
  FROM public.posts WHERE id=id_in FOR UPDATE;
 ELSIF kind_in='comment' THEN
  SELECT c.content,c.status='active' AND p.status='active' AND moderation_private.profile_content_visible(c.user_id)
    AND moderation_private.profile_content_visible(p.user_id) INTO source_text,visible
  FROM public.post_comments c JOIN public.posts p ON p.id=c.post_id WHERE c.id=id_in FOR UPDATE OF c;
 ELSE RETURN false; END IF;
 SELECT * INTO j FROM translation_private.public_content_jobs WHERE kind=kind_in AND content_id=id_in FOR UPDATE;
 IF NOT FOUND OR j.revision<>revision_in OR j.lease IS DISTINCT FROM lease_in OR j.lease_until<now() THEN RETURN false; END IF;
 IF visible IS DISTINCT FROM true OR source_text IS DISTINCT FROM source_in THEN
  DELETE FROM translation_private.public_content_jobs WHERE kind=kind_in AND content_id=id_in; RETURN false;
 END IF;
 IF failure_in IS NOT NULL THEN
  IF failure_in NOT IN ('provider_unavailable','invalid_translation') THEN RAISE EXCEPTION 'invalid_translation_failure'; END IF;
  UPDATE translation_private.public_content_jobs SET lease=NULL,lease_until=NULL,last_failure=failure_in,
   available_at=now()+make_interval(secs=>least(21600,60*power(3,j.attempts)::integer)) WHERE kind=kind_in AND content_id=id_in;
  RETURN true;
 END IF;
 IF coalesce(btrim(english_in),'')='' OR length(english_in)>8000 OR octet_length(english_in)>32000 OR english_in~'[㐀-鿿ぁ-ヿ가-힣]'
 THEN RAISE EXCEPTION 'invalid_english_content'; END IF;
 BEGIN
 IF kind_in='post' THEN UPDATE public.posts SET content_i18n=jsonb_set(coalesce(content_i18n,'{}'::jsonb),'{en}',to_jsonb(btrim(english_in))) WHERE id=id_in;
 ELSE UPDATE public.post_comments SET content_i18n=jsonb_build_object('en',btrim(english_in)) WHERE id=id_in; END IF;
 EXCEPTION WHEN SQLSTATE '22023' THEN
  IF SQLERRM LIKE 'public_write_boundary:%'
     OR SQLERRM LIKE 'moderation_block:%' THEN
   UPDATE translation_private.public_content_jobs SET lease=NULL,lease_until=NULL,last_failure='invalid_translation',
    available_at=now()+make_interval(secs=>least(21600,60*power(3,j.attempts)::integer)) WHERE kind=kind_in AND content_id=id_in;
   RETURN true;
  END IF;
  RAISE;
 END;
 DELETE FROM translation_private.public_content_jobs WHERE kind=kind_in AND content_id=id_in;
 RETURN true;
END $$;
-- d64:fn:finish_public_content_translation:end

-- d64:fn:finish_listing_translation:begin
CREATE OR REPLACE FUNCTION public.finish_listing_translation(
 id_in uuid,revision_in bigint,lease_in uuid,source_title_in text,source_description_in text,
 title_in text DEFAULT NULL,description_in text DEFAULT NULL,failure_in text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE j translation_private.listing_jobs; i public.items; new_title jsonb; new_description jsonb;
BEGIN
 -- Same item -> job lock order as the write trigger; edits cannot be overwritten
 -- by a translation of an earlier revision, even when a provider returns late.
 SELECT * INTO i FROM public.items WHERE id=id_in FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO j FROM translation_private.listing_jobs WHERE item_id=id_in FOR UPDATE;
 IF NOT FOUND OR j.revision<>revision_in OR j.lease IS DISTINCT FROM lease_in OR j.lease_until<now() THEN RETURN false; END IF;
 IF i.status<>'active' OR NOT moderation_private.profile_content_visible(i.user_id)
 OR i.title IS DISTINCT FROM source_title_in OR coalesce(i.description,'') IS DISTINCT FROM source_description_in THEN
   DELETE FROM translation_private.listing_jobs WHERE item_id=id_in; RETURN false;
 END IF;
 IF failure_in IS NOT NULL THEN
   IF failure_in NOT IN ('provider_unavailable','invalid_translation') THEN RAISE EXCEPTION 'invalid_translation_failure'; END IF;
   UPDATE translation_private.listing_jobs SET lease=NULL,lease_until=NULL,last_failure=failure_in,
    available_at=now()+make_interval(secs=>least(21600,60*power(3,j.attempts)::integer)) WHERE item_id=id_in;
   RETURN true;
 END IF;
 IF translation_private.needs_english(i.title,i.title_i18n) AND (
   coalesce(btrim(title_in),'')='' OR length(title_in)>200 OR octet_length(title_in)>800 OR title_in ~ '[㐀-鿿ぁ-ヿ가-힣]'
 ) THEN RAISE EXCEPTION 'invalid_english_title'; END IF;
 IF translation_private.needs_english(i.description,i.description_i18n) AND (
   coalesce(btrim(description_in),'')='' OR length(description_in)>3000 OR octet_length(description_in)>12000 OR description_in ~ '[㐀-鿿ぁ-ヿ가-힣]'
 ) THEN RAISE EXCEPTION 'invalid_english_description'; END IF;
 new_title:=coalesce(i.title_i18n,'{}'::jsonb);
 new_description:=coalesce(i.description_i18n,'{}'::jsonb);
 IF translation_private.needs_english(i.title,i.title_i18n) THEN new_title:=jsonb_set(new_title,'{en}',to_jsonb(btrim(title_in))); END IF;
 IF translation_private.needs_english(i.description,i.description_i18n) THEN new_description:=jsonb_set(new_description,'{en}',to_jsonb(btrim(description_in))); END IF;
 BEGIN
 UPDATE public.items SET title_i18n=new_title,description_i18n=new_description WHERE id=id_in;
 EXCEPTION WHEN SQLSTATE '22023' THEN
  IF SQLERRM LIKE 'public_write_boundary:%'
     OR SQLERRM LIKE 'moderation_block:%' THEN
   UPDATE translation_private.listing_jobs SET lease=NULL,lease_until=NULL,last_failure='invalid_translation',
    available_at=now()+make_interval(secs=>least(21600,60*power(3,j.attempts)::integer)) WHERE item_id=id_in;
   RETURN true;
  END IF;
  RAISE;
 END;
 -- Successful update's AFTER trigger also removes the now-complete job.
 DELETE FROM translation_private.listing_jobs WHERE item_id=id_in;
 RETURN true;
END $$;
-- d64:fn:finish_listing_translation:end

COMMIT;
