-- Read-only verification for 20261224165903_email_reminder_switch.sql. Run as postgres.
\set ON_ERROR_STOP on
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
DO $verify$
DECLARE
  routine record;
  grants text;
  signatures integer;
BEGIN
  SELECT pg_catalog.md5(p.prosrc) AS body_md5, p.prosecdef, p.provolatile,
         pg_catalog.pg_get_userbyid(p.proowner)::text AS owner,
         p.proconfig, p.proacl, p.proargnames, p.proargtypes, p.proargmodes,
         p.pronargs, p.pronargdefaults, p.prorettype,
         p.prokind, p.proretset, p.proisstrict, p.proleakproof, p.proparallel,
         l.lanname::text AS language
    INTO routine FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_language l ON l.oid=p.prolang
   WHERE p.oid=pg_catalog.to_regprocedure('public.set_my_email_reminders(boolean)');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'email_reminder_switch_function_missing';
  END IF;
  IF routine.body_md5 IS DISTINCT FROM 'd9121bfca2009cfa8f308ec5d725e926' THEN
    RAISE EXCEPTION 'email_reminder_switch_function_body:public.set_my_email_reminders(boolean):%',routine.body_md5;
  END IF;
  IF routine.owner IS DISTINCT FROM 'postgres' OR routine.prosecdef IS DISTINCT FROM true
     OR routine.provolatile <> 'v' OR routine.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog']::text[]
     OR routine.language IS DISTINCT FROM 'plpgsql' OR routine.prorettype <> pg_catalog.to_regtype('pg_catalog.void')
     OR routine.proargnames IS DISTINCT FROM ARRAY['p_on']::text[]
     OR routine.proargtypes::text IS DISTINCT FROM '16' OR routine.proargmodes IS NOT NULL
     OR routine.pronargs <> 1 OR routine.pronargdefaults <> 0
     OR routine.prokind <> 'f' OR routine.proretset OR routine.proisstrict
     OR routine.proleakproof OR routine.proparallel <> 'u' THEN
    RAISE EXCEPTION 'email_reminder_switch_function_attributes';
  END IF;
  SELECT pg_catalog.string_agg(
    CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(a.grantee)::text END,
    ',' ORDER BY CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(a.grantee)::text END COLLATE "C")
    INTO grants FROM pg_catalog.aclexplode(routine.proacl) a
   WHERE a.privilege_type='EXECUTE';
  IF routine.proacl IS NULL OR grants IS DISTINCT FROM 'authenticated,postgres'
     OR pg_catalog.has_function_privilege('anon','public.set_my_email_reminders(boolean)','EXECUTE')
     OR pg_catalog.has_function_privilege('service_role','public.set_my_email_reminders(boolean)','EXECUTE')
     OR NOT pg_catalog.has_function_privilege('authenticated','public.set_my_email_reminders(boolean)','EXECUTE')
     OR EXISTS(SELECT 1 FROM pg_catalog.aclexplode(routine.proacl) a
       WHERE pg_catalog.pg_get_userbyid(a.grantee)='authenticated' AND a.is_grantable) THEN
    RAISE EXCEPTION 'email_reminder_switch_function_grants:%',grants;
  END IF;
  SELECT pg_catalog.count(*) INTO signatures FROM pg_catalog.pg_proc
   WHERE pronamespace=pg_catalog.to_regnamespace('public') AND proname='set_my_email_reminders';
  IF signatures <> 1 THEN
    RAISE EXCEPTION 'email_reminder_switch_function_count:%',signatures;
  END IF;
  RAISE NOTICE 'email_reminder_switch_verified';
END
$verify$;
ROLLBACK;
