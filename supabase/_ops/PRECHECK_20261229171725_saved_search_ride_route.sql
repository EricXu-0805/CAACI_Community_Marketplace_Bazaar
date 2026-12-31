-- Read-only preflight. Run as postgres after VERIFY of O and before Q.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $precheck$
DECLARE
  listed text;
BEGIN
  SELECT pg_catalog.md5(p.prosrc) INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.oid = pg_catalog.to_regprocedure('public.process_listing_notification_job(integer)');
  IF listed = 'bb876fd95b7a0a0384ab18202a15e787' THEN
    RAISE EXCEPTION 'saved_search_ride_route_precheck_already_applied';
  END IF;
  IF listed IS DISTINCT FROM '7e862ef80da2ac688dc2034bcf92e969' THEN
    RAISE EXCEPTION 'saved_search_ride_route_precheck_drift:%', coalesce(listed, 'missing');
  END IF;
  IF (SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc
       WHERE oid = pg_catalog.to_regprocedure('public.requeue_notification_email_delivery(uuid,text)'))
       IS DISTINCT FROM '4d9af2f97f72f6bfa8b93e4710842f53' THEN
    RAISE EXCEPTION 'saved_search_ride_route_precheck_missing_n';
  END IF;
  IF (SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc
       WHERE oid = pg_catalog.to_regprocedure('public.set_my_email_reminders(boolean)'))
       IS DISTINCT FROM 'd9121bfca2009cfa8f308ec5d725e926' THEN
    RAISE EXCEPTION 'saved_search_ride_route_precheck_missing_o';
  END IF;
  SELECT pg_catalog.md5(p.prosrc) INTO listed
    FROM pg_catalog.pg_proc AS p
   WHERE p.oid = pg_catalog.to_regprocedure('private.enforce_public_write_payload_boundary()');
  IF listed IS DISTINCT FROM '4dcb398473a5b2a2afa69433b9e53f38' THEN
    RAISE EXCEPTION 'saved_search_ride_route_precheck_drift:private.enforce_public_write_payload_boundary():%', coalesce(listed, 'missing');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
     WHERE attrelid = pg_catalog.to_regclass('public.items')
       AND attname = 'listing_details' AND NOT attisdropped
       AND atttypid = pg_catalog.to_regtype('pg_catalog.jsonb')
  ) THEN
    RAISE EXCEPTION 'saved_search_ride_route_precheck_column';
  END IF;
END
$precheck$;
ROLLBACK;
