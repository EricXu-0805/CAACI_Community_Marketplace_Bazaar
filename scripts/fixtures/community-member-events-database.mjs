import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { bin, functionSql, readMigration } from './community-p3-database.mjs'
import { MEMBER_A, startEventsDatabase } from './community-events-database.mjs'

export const MIGRATION = '20261122035253_community_member_events.sql'
export const VERIFY = 'VERIFY_20261122035253_community_member_events.sql'
export const PRECHECK = 'PRECHECK_20261122035253_community_member_events.sql'
export { MEMBER_A, MEMBER_B, SKIP, id, pinned, readOps } from './community-events-database.mjs'

// Keep the old fixture's closed-channel contract intact. This fixture applies
// the next migration and never borrows the old helpers' temporary grants.
export function startMemberEventsDatabase() {
  const db = startEventsDatabase()
  try {
    db.sql(readMigration(MIGRATION))
    // Use the real posting limit for these cases, over the fixture's posts.
    db.sql(functionSql(readMigration('044_rate_limit_window_buffer.sql'), 'public.rl_posts_before_insert'))
    db.sql(`DROP TRIGGER trg_rl_posts_before_insert ON public.posts;
      CREATE TRIGGER trg_rl_posts_before_insert BEFORE INSERT ON public.posts
        FOR EACH ROW EXECUTE FUNCTION public.rl_posts_before_insert();`)
  } catch (error) {
    db.stop()
    throw error
  }
  const as = (statement, role = 'authenticated', uid = MEMBER_A) =>
    db.as(statement, role, uid, { channel: false })
  const attempt = (statement, options = {}) => db.attempt(statement, { ...options, channel: false })
  const connection = db.sql("SELECT current_setting('unix_socket_directories') || ' ' || current_setting('port')").split(' ')
  const run = promisify(execFile)
  // Each statement gets a real connection. No GRANT or REVOKE is issued.
  const together = async (statements, { role = 'authenticated', uid = MEMBER_A } = {}) =>
    Promise.all(statements.map(statement => run(join(bin, 'psql'),
      ['-X', '-h', connection[0], '-p', connection[1], '-U', 'postgres', '-d', 'postgres',
        '-v', 'ON_ERROR_STOP=1', '-qtA', '-c',
        `SELECT pg_backend_pid(); BEGIN; SET LOCAL ROLE ${role}; SET LOCAL request.jwt.claim.sub = '${uid}'; ${statement}; COMMIT;`])
      .then(result => {
        const lines = result.stdout.trim().split('\n')
        return { pid: Number(lines[0]), answer: lines.at(-1) }
      }, error => ({
        pid: Number(String(error.stdout).trim().split('\n')[0]),
        answer: `refused:${/ERROR:\s+(.*)/.exec(String(error.stderr))?.[1] || 'unknown'}`,
      }))))
  const assertGrants = () => {
    assert.equal(db.sql(`SELECT
      has_function_privilege('authenticated', 'public.create_member_event(uuid,text,text,jsonb)', 'EXECUTE')::text || ':' ||
      (SELECT count(*) FROM unnest(ARRAY['source_type','source_key','organizer_user_id','discussion_post_id','starts_at','ends_at','location','registration_mode']) AS c
        WHERE has_column_privilege('authenticated', 'public.community_events', c, 'INSERT')) || ':' ||
      (SELECT count(*) FROM unnest(ARRAY['cancelled_at','status_note']) AS c
        WHERE has_column_privilege('authenticated', 'public.community_events', c, 'UPDATE'))`), 'true:8:2')
  }
  const stop = () => {
    try { assertGrants() } finally { db.stop() }
  }
  return { ...db, as, attempt, together, assertGrants, stop }
}

// The sync tests inherit the real member migration and its unchanged grants.
export function startEventSyncDatabase() {
  const db = startMemberEventsDatabase()
  try {
    db.sql(readMigration('20261123201501_community_event_sync.sql'))
    return db
  } catch (error) {
    db.stop()
    throw error
  }
}

// Keep the A-only fixture available for the overflow control.
export function startEventSyncCapDatabase() {
  const db = startEventSyncDatabase()
  try {
    db.sql(readMigration('20261125004742_community_event_sync_cap.sql'))
    return db
  } catch (error) {
    db.stop()
    throw error
  }
}

// The campus checks build on the capped sync functions they leave as they are.
export function startCampusChecksDatabase() {
  const db = startEventSyncCapDatabase()
  try {
    db.sql(readMigration('20261127175345_community_campus_checks.sql'))
    return db
  } catch (error) {
    db.stop()
    throw error
  }
}

// The manual campus functions replace the scheduled checks in the same release.
export function startCampusManualDatabase() {
  const db = startCampusChecksDatabase()
  try {
    // The fixture's EVENT_CAMPUS '7/123456' (scripts/fixtures/community-events-database.mjs:90-92)
    // would trip D's campus_rows guard.
    db.sql("DELETE FROM public.community_events WHERE source_type = 'campus'")
    db.sql(readMigration('20261207155104_community_campus_manual.sql'))
    return db
  } catch (error) {
    db.stop()
    throw error
  }
}

export const MIGRATION_E = '20261216021530_community_member_invisible.sql'
export const PRECHECK_E = `PRECHECK_${MIGRATION_E}`
export const VERIFY_E = `VERIFY_${MIGRATION_E}`
export const REGRESSION_E = `REGRESSION_${MIGRATION_E}`

// Migration E widens the member invisible class on top of D, as released.
export function startMemberInvisibleDatabase() {
  const db = startCampusManualDatabase()
  try {
    db.sql(readMigration(MIGRATION_E))
    return db
  } catch (error) {
    db.stop()
    throw error
  }
}

export const MIGRATION_F = '20261216144317_community_public_content_invisible.sql'
export const PRECHECK_F = `PRECHECK_${MIGRATION_F}`
export const VERIFY_F = `VERIFY_${MIGRATION_F}`
export const REGRESSION_F = `REGRESSION_${MIGRATION_F}`

// Migration F's two new functions and their REVOKE on top of E. The stand-in has none of the five
// functions F redefines, so the rest of F cannot be created here.
export function startPublicContentInvisibleDatabase() {
  const db = startMemberInvisibleDatabase()
  try {
    const source = readMigration(MIGRATION_F)
    const marked = name => source.split(`-- d64:fn:${name}:begin\n`)[1].split(`-- d64:fn:${name}:end\n`)[0]
    const revoke = source.split('\n').find(line => line.startsWith('REVOKE ALL ON FUNCTION private.public_content_judgment(text)'))
    db.sql(marked('public_content_judgment') + marked('assert_public_content_visible') + revoke)
    return db
  } catch (error) {
    db.stop()
    throw error
  }
}
