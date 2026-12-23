-- D-68, migration G: a reply stays when the reply above it is removed. It changes only the delete action of
-- post_comments_parent_comment_id_fkey, from CASCADE to SET NULL: the same name, column and referenced key, validated
-- here. The index on parent_comment_id stays. No function, trigger, policy or grant changes, and no row is written
-- here. VERIFY_20261222180810_community_reply_survives_parent.sql checks the result.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $guard$
DECLARE
  listed text;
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
  IF listed = 'post_comments_parent_comment_id_fkey:n:a:s:t:f:t:t:t' THEN
    RAISE EXCEPTION 'community_reply_survives_parent_precondition:already_applied';
  END IF;
  -- The key is dropped and created again below, so everything about it but the delete action must already be
  -- what the new one states.
  IF listed IS DISTINCT FROM 'post_comments_parent_comment_id_fkey:c:a:s:t:f:t:t:t' THEN
    RAISE EXCEPTION 'community_reply_survives_parent_precondition:constraint:%', coalesce(listed, 'missing');
  END IF;
END
$guard$;

ALTER TABLE public.post_comments DROP CONSTRAINT post_comments_parent_comment_id_fkey;
ALTER TABLE public.post_comments
  ADD CONSTRAINT post_comments_parent_comment_id_fkey
  FOREIGN KEY (parent_comment_id) REFERENCES public.post_comments(id) ON DELETE SET NULL;
COMMIT;
