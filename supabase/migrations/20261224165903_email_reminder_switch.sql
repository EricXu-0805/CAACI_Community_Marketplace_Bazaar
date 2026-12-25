-- D-72, migration O: members choose their own email reminders.
-- This adds one function. Existing tables, rows, functions and triggers stay unchanged.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $precheck$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc
     WHERE pronamespace = pg_catalog.to_regnamespace('public')
       AND proname = 'set_my_email_reminders'
  ) THEN
    RAISE EXCEPTION 'email_reminder_switch_already_applied';
  END IF;
  IF (SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc
       WHERE oid = pg_catalog.to_regprocedure('public.requeue_notification_email_delivery(uuid,text)'))
       IS DISTINCT FROM '4d9af2f97f72f6bfa8b93e4710842f53'
     OR (SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc
       WHERE oid = pg_catalog.to_regprocedure('private.is_reserved_nickname(text)'))
       IS DISTINCT FROM '84442918ef0f2f4dd71e9f1920669cfc' THEN
    RAISE EXCEPTION 'email_reminder_switch_missing_n';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
     WHERE attrelid = pg_catalog.to_regclass('public.profiles')
       AND attname = 'email_digest_opt_out' AND NOT attisdropped
       AND atttypid = pg_catalog.to_regtype('pg_catalog.bool') AND attnotnull
  ) THEN
    RAISE EXCEPTION 'email_reminder_switch_column';
  END IF;
END
$precheck$;

CREATE FUNCTION public.set_my_email_reminders(p_on boolean) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'invalid_email_reminder_choice' USING ERRCODE = '22023';
  END IF;
  UPDATE public.profiles
     SET email_digest_opt_out = NOT p_on
   WHERE id = v_uid
     AND email_digest_opt_out IS DISTINCT FROM (NOT p_on);
END
$function$;

REVOKE ALL ON FUNCTION public.set_my_email_reminders(boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_my_email_reminders(boolean) FROM anon;
REVOKE ALL ON FUNCTION public.set_my_email_reminders(boolean) FROM authenticated;
REVOKE ALL ON FUNCTION public.set_my_email_reminders(boolean) FROM service_role;
GRANT EXECUTE ON FUNCTION public.set_my_email_reminders(boolean) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
