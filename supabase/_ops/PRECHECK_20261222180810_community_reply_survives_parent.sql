-- Read-only preflight. Run as postgres after VERIFY_20261216144317 and before 20261222180810_community_reply_survives_parent.sql.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  listed text;
  others text;
  fired text;
BEGIN
  -- Every foreign key on post_comments.parent_comment_id, each as
  -- name:delete action:update action:match:validated:deferrable:same table:only that column:only id.
  SELECT pg_catalog.string_agg(pg_catalog.concat_ws(':', fk.conname, fk.confdeltype, fk.confupdtype, fk.confmatchtype,
           fk.convalidated, fk.condeferrable, fk.confrelid = fk.conrelid, fk.conkey = ARRAY[child.attnum],
           fk.confkey = ARRAY[parent.attnum]), ',' ORDER BY fk.conname::text COLLATE "C") INTO listed
    FROM pg_catalog.pg_constraint AS fk
    JOIN pg_catalog.pg_attribute AS child
      ON child.attrelid = fk.conrelid AND child.attname = 'parent_comment_id' AND NOT child.attisdropped
    LEFT JOIN pg_catalog.pg_attribute AS parent
      ON parent.attrelid = fk.confrelid AND parent.attname = 'id' AND NOT parent.attisdropped
   WHERE fk.conrelid = pg_catalog.to_regclass('public.post_comments') AND fk.contype = 'f'
     AND child.attnum = ANY (fk.conkey);
  -- 1. Migration G is already applied: the one key clears the column.
  IF listed = 'post_comments_parent_comment_id_fkey:n:a:s:t:f:t:t:t' THEN
    RAISE EXCEPTION 'community_reply_survives_parent_precheck_already_applied';
  END IF;
  -- 2. The key G replaces is the one it was written against: it cascades, and the rest is what G creates again.
  IF listed IS DISTINCT FROM 'post_comments_parent_comment_id_fkey:c:a:s:t:f:t:t:t' THEN
    RAISE EXCEPTION 'community_reply_survives_parent_precheck_drift:%', coalesce(listed, 'missing');
  END IF;
  -- 3. The index that finds the replies under a removed one is there; G leaves it alone.
  IF NOT EXISTS (
    SELECT 1
      FROM pg_catalog.pg_index AS idx
      JOIN pg_catalog.pg_class AS rel ON rel.oid = idx.indexrelid
      JOIN pg_catalog.pg_am AS am ON am.oid = rel.relam
      JOIN pg_catalog.pg_attribute AS child
        ON child.attrelid = idx.indrelid AND child.attname = 'parent_comment_id' AND NOT child.attisdropped
     WHERE idx.indrelid = pg_catalog.to_regclass('public.post_comments')
       AND idx.indisvalid AND idx.indisready AND idx.indislive AND idx.indpred IS NULL
       AND am.amname = 'btree' AND (idx.indkey::smallint[])[0] = child.attnum
  ) THEN
    RAISE EXCEPTION 'community_reply_survives_parent_precheck_drift:%', 'no index on parent_comment_id';
  END IF;
  -- 4. Every other foreign key from post_comments to post_comments, each as
  -- name:delete action:update action:match:validated:deferrable:only reply_to_comment_id:only id.
  -- There is one, and it clears its column too: an answer also stays when the reply it names is removed.
  SELECT pg_catalog.string_agg(pg_catalog.concat_ws(':', fk.conname, fk.confdeltype, fk.confupdtype, fk.confmatchtype,
           fk.convalidated, fk.condeferrable, fk.conkey = ARRAY[child.attnum], fk.confkey = ARRAY[parent.attnum]),
           ',' ORDER BY fk.conname::text COLLATE "C") INTO others
    FROM pg_catalog.pg_constraint AS fk
    LEFT JOIN pg_catalog.pg_attribute AS child
      ON child.attrelid = fk.conrelid AND child.attname = 'reply_to_comment_id' AND NOT child.attisdropped
    LEFT JOIN pg_catalog.pg_attribute AS parent
      ON parent.attrelid = fk.confrelid AND parent.attname = 'id' AND NOT parent.attisdropped
   WHERE fk.conrelid = pg_catalog.to_regclass('public.post_comments') AND fk.confrelid = fk.conrelid
     AND fk.contype = 'f' AND fk.conname <> 'post_comments_parent_comment_id_fkey';
  IF others IS DISTINCT FROM 'post_comments_reply_to_comment_id_fkey:n:a:s:t:f:t:t' THEN
    RAISE EXCEPTION 'community_reply_survives_parent_precheck_drift:other keys:%', coalesce(others, 'missing');
  END IF;
  -- 5. Clearing parent_comment_id is an UPDATE of that column alone. The enabled triggers it fires, the ones on
  -- UPDATE with no column list or with one naming parent_comment_id, each as name:type, are this one and no other.
  SELECT pg_catalog.string_agg(pg_catalog.concat_ws(':', tg.tgname, tg.tgtype), ',' ORDER BY tg.tgname::text COLLATE "C")
    INTO fired
    FROM pg_catalog.pg_trigger AS tg
    JOIN pg_catalog.pg_attribute AS child
      ON child.attrelid = tg.tgrelid AND child.attname = 'parent_comment_id' AND NOT child.attisdropped
   WHERE tg.tgrelid = pg_catalog.to_regclass('public.post_comments') AND NOT tg.tgisinternal
     AND tg.tgenabled <> 'D' AND (tg.tgtype & 16) <> 0
     AND (coalesce(pg_catalog.array_length(tg.tgattr::smallint[], 1), 0) = 0
       OR child.attnum = ANY (tg.tgattr::smallint[]));
  IF fired IS DISTINCT FROM 'authoritative_public_write_boundary:23' THEN
    RAISE EXCEPTION 'community_reply_survives_parent_precheck_drift:update triggers:%', coalesce(fired, 'missing');
  END IF;
END
$precheck$;
ROLLBACK;
