-- Read-only preflight. Run as postgres after VERIFY of N and before O.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc
     WHERE pronamespace = pg_catalog.to_regnamespace('public')
       AND proname = 'set_my_email_reminders'
  ) THEN
    RAISE EXCEPTION 'email_reminder_switch_precheck_already_applied';
  END IF;
  IF (SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc
       WHERE oid = pg_catalog.to_regprocedure('public.requeue_notification_email_delivery(uuid,text)'))
       IS DISTINCT FROM '4d9af2f97f72f6bfa8b93e4710842f53'
     OR (SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc
       WHERE oid = pg_catalog.to_regprocedure('private.is_reserved_nickname(text)'))
       IS DISTINCT FROM '84442918ef0f2f4dd71e9f1920669cfc' THEN
    RAISE EXCEPTION 'email_reminder_switch_precheck_missing_n';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
     WHERE attrelid = pg_catalog.to_regclass('public.profiles')
       AND attname = 'email_digest_opt_out' AND NOT attisdropped
       AND atttypid = pg_catalog.to_regtype('pg_catalog.bool') AND attnotnull
  ) THEN
    RAISE EXCEPTION 'email_reminder_switch_precheck_column';
  END IF;
END
$precheck$;
ROLLBACK;
