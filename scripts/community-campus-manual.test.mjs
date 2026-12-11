import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ADMIN, readMigration } from './fixtures/community-p3-database.mjs'
import { BLOCKED_WORD, EVENT_CAACI, PARTNER } from './fixtures/community-events-database.mjs'
import {
  id, readOps, SKIP, startCampusChecksDatabase, startCampusManualDatabase, startEventSyncCapDatabase,
} from './fixtures/community-member-events-database.mjs'
const originalFetch = globalThis.fetch
let realFetchCalls = 0
globalThis.fetch = () => { realFetchCalls++; throw new Error('Real network is forbidden') }
const { fetchCampusEvent } = await import('../api/_community-events-sync.js')
after(() => { globalThis.fetch = originalFetch; assert.equal(realFetchCalls, 0) })

const C = '20261127175345_community_campus_checks.sql'
const D = '20261207155104_community_campus_manual.sql'
const SYNC = [
  'public.claim_community_event_sync(text,interval)',
  'public.apply_caaci_event_snapshot(boolean,jsonb)',
  'public.finish_community_event_sync(text,text,text)',
]
const CHECKED_AT = 'public.community_campus_event_checked_at(uuid)'
const DISPATCHERS = [
  'public.admin_execute_mutation(text,uuid,text,text,jsonb)',
  'public.admin_execute_community_events(text,uuid,text,text,jsonb)',
]
const MANUAL = [
  'public.import_campus_event(text,text,jsonb,uuid)',
  'public.begin_campus_event_refresh(uuid)',
  'public.apply_campus_event_check(uuid,text,jsonb)',
  CHECKED_AT,
]
const CALENDARS = [{ id: '3715', name_en: 'Synthetic calendar' }]
const event = n => id(9700 + n)
const key = n => `3715/${90000000 + n}`
const literal = value => value === null ? 'NULL' : "'" + String(value).replaceAll("'", "''") + "'"
// Whole seconds, as ICS times are.
const at = hours => new Date(Math.floor(Date.now() / 1000) * 1000 + hours * 3_600_000).toISOString()
const iso = seconds => new Date(seconds * 1000).toISOString()
const row = (overrides = {}) => ({
  title_en: 'Synthetic campus gathering', starts_at: at(72), ends_at: at(74), all_day: false, occurrence_count: 1,
  location: 'Synthetic public hall', source_updated_at: null, content_hash: 'a'.repeat(64), review_flag: null, ...overrides,
})
const imports = (k, payload, organizer = 'Synthetic calendar') =>
  `public.import_campus_event(${literal(k)}, ${literal(organizer)}, ${literal(JSON.stringify(payload))}::jsonb, '${ADMIN}')`
const begin = target => `public.begin_campus_event_refresh('${target}')`
const check = (target, outcome, payload = null) => `public.apply_campus_event_check('${target}', '${outcome}', `
  + (payload === null ? 'NULL' : literal(JSON.stringify(payload)) + '::jsonb') + ')'

// Signature, arguments, result, security, strictness, volatility, settings, owner, grants, body,
// parallel safety, cost, kind and language.
function contract(db, names) {
  return db.sql(`SELECT string_agg(p.oid::regprocedure::text||'|'||pg_get_function_arguments(p.oid)||'|'||
    pg_get_function_result(p.oid)||'|'||p.prosecdef::text||'|'||p.proisstrict::text||'|'||p.provolatile::text||'|'||
    coalesce(p.proconfig::text,'')||'|'||p.proowner::regrole::text||'|'||coalesce(p.proacl::text,'')||'|'||md5(p.prosrc)||'|'||
    p.proparallel::text||'|'||p.procost::text||'|'||p.prokind::text||'|'||l.lanname,
    E'\\n' ORDER BY p.oid::regprocedure::text)
    FROM pg_proc AS p JOIN pg_language AS l ON l.oid = p.prolang
   WHERE p.oid = ANY (ARRAY[${names.map(name => `'${name}'::regprocedure`).join(',')}])`)
}

function seed(db, n, { set = '', count = 1,
  starts = "date_trunc('second', now()) + interval '3 days'", ends = "date_trunc('second', now()) + interval '3 days 2 hours'" } = {}) {
  db.sql(`INSERT INTO public.community_events (id, source_type, source_key, organizer_name, title_en, starts_at, ends_at,
      occurrence_count, page_url, registration_mode, location)
    VALUES ('${event(n)}', 'campus', '${key(n)}', 'Synthetic calendar', 'Synthetic campus gathering ${n}',
      ${starts}, ${ends}, ${count}, 'https://calendars.illinois.edu/detail/${key(n)}', 'calendar_page', 'Synthetic public hall')`)
  if (set) db.sql(`UPDATE public.community_events SET ${set} WHERE id = '${event(n)}'`)
}
const reset = db => db.sql("DELETE FROM public.community_events WHERE source_type = 'campus'")
const state = (db, target, columns = "availability||':'||missing_checks") =>
  db.sql(`SELECT ${columns} FROM public.community_events WHERE id = '${target}'`)
const epoch = (db, target, column) =>
  Number(db.sql(`SELECT extract(epoch FROM ${column})::bigint FROM public.community_events WHERE id = '${target}'`))
// One service call in one transaction: setup runs as postgres first and `then` reads afterwards,
// so all three share now(). A refusal answers 'refused:<message>'.
function service(db, statement, { setup = '', then = '' } = {}) {
  try {
    return db.sql(`BEGIN; ${setup} SET LOCAL ROLE service_role; SELECT ${statement}; RESET ROLE; ${then} COMMIT;`)
  } catch (error) {
    return 'refused:' + (/ERROR:\s+(.*)/.exec(String(error.stderr))?.[1] ?? String(error))
  }
}
// The client directive is psql's; the server sees the rest, as through the hosted endpoint.
const ops = name => readOps(name).split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n')
const refusal = (db, sql) => {
  try { db.sql(sql); return 'passed' } catch (error) { return /ERROR:\s+(.*)/.exec(String(error.stderr))?.[1] ?? String(error) }
}
// One function of D between its markers, taken as the post-replay hook takes it.
const fn = name => execFileSync('awk', [`/^-- d62:fn:${name}:end$/{f=0} f; /^-- d62:fn:${name}:begin$/{f=1}`,
  fileURLToPath(new URL(`../supabase/migrations/${D}`, import.meta.url))], { encoding: 'utf8' })

// PostgreSQL has no notification for a lock wait, so a connection asks the server, as PostgreSQL's
// own isolation tester does, until the lock state it waits for holds; it gives up after ten seconds.
const until = (condition, label) => `DO $wait$ BEGIN
  WHILE NOT (${condition}) LOOP
    IF pg_catalog.clock_timestamp() > pg_catalog.statement_timestamp() + interval '10 seconds' THEN
      RAISE EXCEPTION 'd62_lock_state_never_reached:${label}';
    END IF;
    PERFORM pg_catalog.pg_sleep(0.01);
  END LOOP;
END $wait$`
const advisory = (gate, granted) => `EXISTS (SELECT 1 FROM pg_catalog.pg_locks
  WHERE locktype = 'advisory' AND objid = ${gate} AND ${granted ? '' : 'NOT '}granted)`
const rowWait = "EXISTS (SELECT 1 FROM pg_catalog.pg_locks WHERE locktype <> 'advisory' AND NOT granted)"
// Three connections at once. The gate holds an advisory lock; the first runs its statement and then
// queues on the gate, holding its row open; the second starts only once the first is queued, so it
// meets that open row; the gate lets go only when both are waiting.
const race = (db, gate, firstStatement, secondStatement) => db.together([
  `SELECT pg_advisory_lock(${gate}); ${until(`${advisory(gate, false)} AND ${rowWait}`, 'both_waiting')};
    SELECT pg_advisory_unlock(${gate})`,
  `${until(advisory(gate, true), 'gate_held')}; SELECT ${firstStatement}; SELECT pg_advisory_xact_lock_shared(${gate})`,
  `${until(advisory(gate, false), 'first_queued')}; SELECT ${secondStatement}`,
], { role: 'service_role' })

test('the manual migration leaves what it does not own alone and grants exactly the designed roles', { skip: SKIP }, () => {
  const before = startCampusChecksDatabase()
  try {
    const after = startCampusManualDatabase()
    try {
      const triggers = db => db.sql(`SELECT string_agg(tgfoid::regprocedure::text, ',' ORDER BY tgname)
        FROM pg_trigger WHERE tgrelid = 'public.community_events'::regclass AND NOT tgisinternal`).split(',')
      assert.equal(triggers(before).length, 5)
      assert.deepEqual(triggers(after), triggers(before))
      const kept = [...SYNC, CHECKED_AT, ...triggers(before), ...DISPATCHERS]
      assert.equal(contract(after, kept), contract(before, kept))
      assert.equal(after.sql("SELECT (to_regprocedure('public.claim_campus_event_checks(integer)') IS NULL)::text"), 'true')
      assert.deepEqual(after.grants(MANUAL), [
        'public.apply_campus_event_check(uuid,text,jsonb):service_role',
        'public.begin_campus_event_refresh(uuid):service_role',
        'public.community_campus_event_checked_at(uuid):anon,authenticated',
        'public.import_campus_event(text,text,jsonb,uuid):service_role',
      ])
    } finally {
      after.stop()
    }
  } finally {
    before.stop()
  }
})

test('the manual migration refuses a second run, an existing campus row and a database without C', { skip: SKIP }, () => {
  const migrated = startCampusManualDatabase()
  try {
    assert.equal(refusal(migrated, readMigration(D)), 'community_campus_manual_precondition:already_applied')
  } finally {
    migrated.stop()
  }
  const withRow = startCampusChecksDatabase()
  try {
    assert.equal(refusal(withRow, readMigration(D)), 'community_campus_manual_precondition:campus_rows:1')
  } finally {
    withRow.stop()
  }
  const withoutC = startEventSyncCapDatabase()
  try {
    assert.equal(refusal(withoutC, readMigration(D)),
      'community_campus_manual_precondition:function:public.claim_campus_event_checks(integer):missing')
  } finally {
    withoutC.stop()
  }
})

test('the manual preflight and verification hold on stock PostgreSQL', { skip: SKIP }, () => {
  const precheck = ops(`PRECHECK_${D}`)
  const verify = ops(`VERIFY_${D}`)
  const db = startCampusChecksDatabase()
  try {
    assert.match(refusal(db, precheck), /^community_campus_manual_precheck_campus_rows/)
    reset(db)
    assert.equal(refusal(db, precheck), 'passed')
    db.sql(readMigration(D))
    assert.match(refusal(db, precheck), /^community_campus_manual_precheck_already_applied/)
    assert.equal(refusal(db, verify), 'passed')
    const apply = fn('apply_campus_event_check')
    const note = '-- D-62: a 404 cannot tell a withdrawn event from a wrong link (2026-11-28). Record it; a moderator decides.'
    assert.equal(apply.split(note).length, 2)
    const claim = readMigration(C).split('\n').slice(53, 94).join('\n')
    assert.ok(claim.startsWith('CREATE FUNCTION public.claim_campus_event_checks(limit_in integer)'))
    assert.ok(claim.endsWith('GRANT EXECUTE ON FUNCTION public.claim_campus_event_checks(integer) TO service_role;'))
    for (const [change, prefix, restore] of [
      [apply.replace(note, note + '.'), 'community_campus_manual_function_body:public.apply_campus_event_check(uuid,text,jsonb)', apply],
      ['GRANT EXECUTE ON FUNCTION public.import_campus_event(text,text,jsonb,uuid) TO anon',
        'community_campus_manual_function_grants', 'REVOKE EXECUTE ON FUNCTION public.import_campus_event(text,text,jsonb,uuid) FROM anon'],
      ['ALTER FUNCTION public.apply_campus_event_check(uuid,text,jsonb) STABLE',
        'community_campus_manual_function_attributes', 'ALTER FUNCTION public.apply_campus_event_check(uuid,text,jsonb) VOLATILE'],
      [claim, 'community_campus_manual_claim_present', 'DROP FUNCTION public.claim_campus_event_checks(integer)'],
    ]) {
      db.sql(change)
      assert.ok(refusal(db, verify).startsWith(prefix), prefix)
      db.sql(restore)
      assert.equal(refusal(db, verify), 'passed')
    }
    assert.equal(refusal(db, ops(`VERIFY_${C}`)), 'community_campus_checks_function_missing:public.claim_campus_event_checks(integer)')
    assert.equal(refusal(db, ops(`PRECHECK_${C}`)), 'community_campus_checks_precheck_already_applied')
  } finally {
    db.stop()
  }
})

test('two connections importing one link make one row', { skip: SKIP }, async () => {
  const db = startCampusManualDatabase()
  try {
    const [gate, first, second] = await race(db, 6204, imports(key(1), row()), imports(key(1), row()))
    assert.doesNotMatch(gate.answer, /^refused:/)
    const answers = [first, second].map(connection => JSON.parse(connection.answer))
    assert.deepEqual(answers.map(answer => answer.created), [true, false])
    assert.equal(answers[1].event_id, answers[0].event_id)
    assert.equal(db.sql(`SELECT count(*) FROM public.community_events WHERE source_key = '${key(1)}'`), '1')
  } finally {
    db.stop()
  }
})

test('two connections beginning one refresh let exactly one through', { skip: SKIP }, async () => {
  const db = startCampusManualDatabase()
  try {
    const made = JSON.parse(service(db, imports(key(1), row())))
    // The import wrote last_checked_at, so the one-minute rule would refuse both connections.
    db.sql(`UPDATE public.community_events SET last_checked_at = now() - interval '2 minutes' WHERE id = '${made.event_id}'`)
    const [gate, first, second] = await race(db, 6205, begin(made.event_id), begin(made.event_id))
    assert.doesNotMatch(gate.answer, /^refused:/)
    assert.deepEqual([first.answer, second.answer], [key(1), 'refused:campus_refresh_too_soon'])
  } finally {
    db.stop()
  }
})

test('import and refresh walk through on stock PostgreSQL', { skip: SKIP }, () => {
  const db = startCampusManualDatabase()
  const missing = interval => `UPDATE public.community_events SET missing_since = now() - interval '${interval}' WHERE id = '${event(1)}';`
  try {
    // import-new
    const made = JSON.parse(service(db, imports(key(1), row())))
    assert.equal(made.created, true)
    assert.equal(state(db, made.event_id), 'visible:0')
    assert.equal(state(db, made.event_id, `source_type||'|'||page_url||'|'||registration_mode||'|'||organizer_name||'|'||
      (title IS NULL)::text||'|'||(summary IS NULL)::text||'|'||(created_by = '${ADMIN}')::text||'|'||
      (first_seen_at = last_seen_at AND last_seen_at = last_checked_at AND last_checked_at > now() - interval '1 minute')::text`),
    'campus|https://calendars.illinois.edu/detail/3715/90000001|calendar_page|Synthetic calendar|true|true|true|true')
    assert.equal(db.as(`SELECT public.community_campus_event_checked_at('${made.event_id}')::text`, 'anon'),
      state(db, made.event_id, 'last_seen_at::text'))

    // import-again
    assert.deepEqual(JSON.parse(service(db, imports(key(1), row({ title_en: 'Synthetic renamed gathering' })))),
      { event_id: made.event_id, created: false })
    assert.equal(state(db, made.event_id, 'title_en'), 'Synthetic campus gathering')
    db.sql(`UPDATE public.community_events SET availability = 'hidden', hidden_reason = 'admin' WHERE id = '${made.event_id}'`)
    assert.deepEqual(JSON.parse(service(db, imports(key(1), row()))), { event_id: made.event_id, created: false })
    assert.equal(state(db, made.event_id, "availability||':'||hidden_reason"), 'hidden:admin')

    // import-refusals
    reset(db)
    const refused = (payload, organizer) => db.attempt(`SELECT ${imports(key(1), payload, organizer)}`, { role: 'service_role' })
    assert.deepEqual([
      refused(row({ starts_at: at(-3), ends_at: at(-1) })),
      refused(row({ title_en: `Synthetic ${BLOCKED_WORD} gathering` })).slice(0, 35),
      refused(row({ location: `${BLOCKED_WORD} hall` })).slice(0, 38),
      refused(row({ starts_at: 'not-a-time' })),
      refused({ ...row(), organizer_name: 'Synthetic organizer' }),
      refused(row({ all_day: true, starts_at: '2027-01-15T05:00:00Z', ends_at: '2027-01-16T05:00:00Z' })),
      refused(row({ ends_at: at(48) })),
      refused(row({ starts_at: null })),
      refused(row({ ends_at: 'infinity' })),
      refused(row({ occurrence_count: 0 })),
      refused(row({ location: 'L'.repeat(161) })),
      refused(row(), 'X').slice(0, 5),
    ], [
      '22023:campus_import_ended', '22023:moderation_block:event_title:', '22023:moderation_block:event_location:',
      ...Array(8).fill('22023:campus_import_invalid'), '23514',
    ])
    assert.equal(db.sql("SELECT count(*) FROM public.community_events WHERE source_type = 'campus'"), '0')

    // import-all-day-dst
    const dst = JSON.parse(service(db, imports(key(2), row({ all_day: true, starts_at: '2027-03-14T06:00:00Z', ends_at: '2027-03-15T05:00:00Z' }))))
    assert.equal(dst.created, true)
    assert.equal(state(db, dst.event_id, 'all_day::text'), 'true')

    // begin-refresh
    reset(db)
    seed(db, 1)
    const due = interval => `UPDATE public.community_events SET last_checked_at = now() - interval '${interval}' WHERE id = '${event(1)}';`
    assert.equal(service(db, begin(event(1)), {
      then: `SELECT (last_checked_at = now())::text FROM public.community_events WHERE id = '${event(1)}';`,
    }), `${key(1)}\ntrue`)
    assert.equal(service(db, `${begin(event(1))}; SELECT ${begin(event(1))}`, { setup: due('2 minutes') }), 'refused:campus_refresh_too_soon')
    assert.equal(service(db, begin(event(1)), { setup: due('59 seconds') }), 'refused:campus_refresh_too_soon')
    assert.equal(service(db, begin(event(1)), { setup: due('61 seconds') }), key(1))
    seed(db, 2, { starts: "now() - interval '2 hours'", ends: "now() - interval '1 minute'" })
    assert.equal(service(db, begin(event(2))), 'refused:campus_refresh_ended')
    assert.equal(service(db, begin(EVENT_CAACI)), 'refused:campus_refresh_event_invalid')
    seed(db, 4, { set: "availability = 'hidden', hidden_reason = 'admin'" })
    assert.equal(service(db, begin(event(4))), key(4))

    // not-found-no-hide: a 404 records missing_since once and never withdraws the row.
    reset(db)
    seed(db, 1)
    const notFound = interval => service(db, check(event(1), 'not_found'), {
      setup: interval ? missing(interval) : '',
      then: `SELECT availability||':'||missing_checks||':'||(missing_since = now() - interval '${interval || '0 seconds'}')::text
        FROM public.community_events WHERE id = '${event(1)}';`,
    }).split('\n')[1]
    assert.deepEqual([notFound(''), notFound('13 hours'), notFound('3 days')], ['visible:1:true', 'visible:1:true', 'visible:1:true'])
    seed(db, 2, { set: "availability = 'hidden', hidden_reason = 'admin'" })
    service(db, check(event(2), 'not_found'))
    assert.equal(state(db, event(2), "availability||':'||hidden_reason||':'||missing_checks"), 'hidden:admin:1')

    // moderator-hide-after-404
    reset(db)
    seed(db, 1)
    service(db, check(event(1), 'not_found'))
    service(db, check(event(1), 'not_found'), { setup: missing('13 hours') })
    assert.deepEqual(db.mutate('operator', 'hide_event', { event_id: event(1), reason: 'Source page missing for this synthetic walk.' }),
      { success: true })
    assert.equal(state(db, event(1), "availability||':'||hidden_reason||':'||missing_checks"), 'hidden:admin:1')
    assert.deepEqual(db.mutate('operator', 'unhide_event', { event_id: event(1), reason: 'Source details rechecked for this synthetic walk.' }),
      { success: true })
    assert.equal(state(db, event(1)), 'visible:1')

    // not-found-then-ok
    reset(db)
    seed(db, 1)
    service(db, check(event(1), 'not_found'))
    assert.equal(service(db, check(event(1), 'ok', row()), {
      then: `SELECT availability||':'||missing_checks||'|'||(missing_since IS NULL)::text||'|'||(last_seen_at = now())::text
        FROM public.community_events WHERE id = '${event(1)}';`,
    }).split('\n')[1], 'visible:0|true|true')

    // series-roll-clears (m1)
    reset(db)
    seed(db, 1, { count: 3, starts: "date_trunc('second', now()) - interval '1 day'", ends: "date_trunc('second', now()) + interval '2 days'",
      set: "previous_starts_at = now() - interval '5 days', schedule_changed_at = now() - interval '4 days'" })
    let revision = Number(state(db, event(1), 'revision'))
    service(db, check(event(1), 'ok', row({ starts_at: iso(epoch(db, event(1), 'starts_at') + 86400),
      ends_at: iso(epoch(db, event(1), 'ends_at')), occurrence_count: 3 })))
    assert.equal(state(db, event(1), `(previous_starts_at IS NULL)::text||':'||(schedule_changed_at IS NULL)::text||':'||
      coalesce(review_flag, 'none')||':'||(revision = ${revision + 1})::text`), 'true:true:none:true')

    // series-ended-keeps-start (m2)
    reset(db)
    seed(db, 1, { count: 2, starts: "date_trunc('second', now()) - interval '3 hours'", ends: "date_trunc('second', now()) - interval '1 hour'" })
    revision = Number(state(db, event(1), 'revision'))
    const starts = epoch(db, event(1), 'starts_at')
    service(db, check(event(1), 'ok', row({ starts_at: iso(starts - 3 * 86400), ends_at: iso(epoch(db, event(1), 'ends_at')), occurrence_count: 2 })))
    assert.equal(state(db, event(1), `(extract(epoch FROM starts_at)::bigint = ${starts})::text||':'||(previous_starts_at IS NULL)::text||':'||
      coalesce(review_flag, 'none')||':'||(revision = ${revision})::text`), 'true:true:none:true')

    // real-move-near-start
    reset(db)
    seed(db, 1, { starts: "date_trunc('second', now()) + interval '5 days'", ends: "date_trunc('second', now()) + interval '5 days 2 hours'" })
    const planned = epoch(db, event(1), 'starts_at')
    service(db, check(event(1), 'ok', row({ starts_at: at(24), ends_at: at(26) })))
    assert.equal(state(db, event(1), `(extract(epoch FROM previous_starts_at)::bigint = ${planned})::text||':'||review_flag`),
      'true:source_time_changed_near_start')

    // title-filtered (m6)
    reset(db)
    seed(db, 1)
    assert.equal(JSON.parse(service(db, check(event(1), 'ok', row({ title_en: `Synthetic ${BLOCKED_WORD} gathering` })))).rejected, true)
    assert.equal(state(db, event(1), 'title_en'), 'Synthetic campus gathering 1')
    assert.equal(JSON.parse(service(db, check(event(1), 'ok', row({ title_en: 'Synthetic clean gathering' })))).rejected, false)
    assert.equal(state(db, event(1), 'title_en'), 'Synthetic clean gathering')

    // refusal-keeps-last-seen (m7)
    reset(db)
    seed(db, 1, { set: "last_seen_at = now() - interval '1 day', missing_checks = 1, missing_since = now() - interval '2 hours'" })
    const seen = state(db, event(1), 'last_seen_at::text')
    const [refusedAnswer, refusedRow] = service(db, check(event(1), 'ok', row({ location: `${BLOCKED_WORD} hall` })), {
      then: `SELECT last_seen_at::text||'|'||(last_checked_at = now())::text||'|'||missing_checks||'|'||(missing_since IS NULL)::text
        FROM public.community_events WHERE id = '${event(1)}';`,
    }).split('\n')
    assert.equal(JSON.parse(refusedAnswer).rejected, true)
    assert.equal(refusedRow, `${seen}|true|0|true`)

    // bad-types-rejected (m8)
    reset(db)
    seed(db, 1)
    const six = () => state(db, event(1),
      "jsonb_build_object('t', title_en, 's', starts_at, 'e', ends_at, 'a', all_day, 'c', occurrence_count, 'l', location)::text")
    const unchanged = six()
    assert.deepEqual([
      row({ starts_at: 'not-a-time' }),
      row({ occurrence_count: 1.5 }),
      row({ all_day: 'maybe' }),
      row({ all_day: true, starts_at: '2027-02-01T18:30:00Z', ends_at: '2027-02-01T20:00:00Z' }),
    ].map(payload => JSON.parse(service(db, check(event(1), 'ok', payload))).rejected), [true, true, true, true])
    assert.equal(six(), unchanged)
  } finally {
    db.stop()
  }
})

test('the detail line reads nothing for a row that is not a campus row', { skip: SKIP }, () => {
  const db = startCampusManualDatabase()
  try {
    db.sql(`UPDATE public.community_events SET last_seen_at = now() WHERE id = '${EVENT_CAACI}'`)
    for (const role of ['anon', 'authenticated']) {
      assert.equal(db.as(`SELECT coalesce(public.community_campus_event_checked_at('${EVENT_CAACI}')::text, 'null')`, role), 'null')
    }
  } finally {
    db.stop()
  }
})

test('the runbook takedown SQL deletes the named campus rows and nothing else', { skip: SKIP }, () => {
  const runbook = readFileSync(new URL('../RUNBOOK.md', import.meta.url), 'utf8')
  const section = runbook.slice(runbook.indexOf('## Campus events checks\n'), runbook.indexOf('\n## Member events switch\n'))
  const removal = section.slice(section.indexOf('#### Removing rows on request\n'))
  const blocks = [...removal.matchAll(/```sql\n([\s\S]*?)```/g)]
    .map(match => match[1].replaceAll('<calendar>', '3715').replaceAll('<event>', '90000001'))
  assert.equal(blocks.length, 2)
  const db = startCampusManualDatabase()
  try {
    seed(db, 1)
    seed(db, 2)
    db.sql(`INSERT INTO public.community_events (id, source_type, source_key, organizer_name, title_en, starts_at, page_url,
        registration_mode, location)
      VALUES ('${event(3)}', 'campus', '7/90000003', 'Synthetic library', 'Synthetic campus gathering 3', now() + interval '3 days',
        'https://calendars.illinois.edu/detail/7/90000003', 'calendar_page', 'Synthetic public hall')`)
    // A partner row whose key looks like a campus key; CAACI and member keys must be UUID-shaped.
    db.sql(`INSERT INTO public.community_events (id, source_type, source_key, partner_id, consent_ref, title, summary, starts_at,
        page_url, registration_mode, location)
      VALUES ('${event(9)}', 'partner', '3715/90000009', '${PARTNER}', 'CONSENT-001', '诱饵活动', 'Decoy meetup.',
        now() + interval '3 days', 'https://chess.example.test/open', 'info_only', 'ARC')`)
    const total = Number(db.sql('SELECT count(*) FROM public.community_events'))
    const left = () => db.sql(`SELECT string_agg(source_type || ':' || source_key, ',' ORDER BY source_key)
      FROM public.community_events WHERE source_key IN ('3715/90000001', '3715/90000002', '7/90000003', '3715/90000009')`)
      + '|' + db.sql(`SELECT ${total} - count(*) FROM public.community_events`)
      + '|' + db.sql(`SELECT count(*) FROM public.community_events WHERE id = '${EVENT_CAACI}'`)
    db.sql(blocks[0])
    assert.equal(left(), 'campus:3715/90000002,partner:3715/90000009,campus:7/90000003|1|1')
    db.sql(blocks[1])
    assert.equal(left(), 'partner:3715/90000009,campus:7/90000003|2|1')
  } finally {
    db.stop()
  }
})

test('a fetched campus projection is imported and refreshed by the real service functions', { skip: SKIP }, async () => {
  const db = startCampusManualDatabase()
  try {
    // The fixture's only event, moved three days ahead; nothing else in it changes.
    const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '')
    const ics = readFileSync(new URL('../api/__fixtures__/community-events/campus-sample.ics', import.meta.url), 'utf8')
      .replaceAll('20261120T', day + 'T')
    let requests = 0
    const fixtureFetch = async () => { requests++; return new Response(ics, { headers: { 'content-type': 'text/calendar' } }) }
    const fetched = await fetchCampusEvent(fixtureFetch, key(1), 5000, new Date().toISOString(), CALENDARS)
    assert.ok(fetched.row)
    const made = JSON.parse(service(db, imports(key(1), fetched.row, CALENDARS[0].name_en)))
    assert.equal(made.created, true)
    const seconds = value => value === null ? 'null' : String(Date.parse(value) / 1000)
    const projection = fetched.row
    assert.equal(state(db, made.event_id, `title_en||'|'||extract(epoch FROM starts_at)::bigint||'|'||
      coalesce(extract(epoch FROM ends_at)::bigint::text, 'null')||'|'||all_day::text||'|'||occurrence_count||'|'||
      coalesce(location, 'null')||'|'||coalesce(extract(epoch FROM source_updated_at)::bigint::text, 'null')||'|'||
      content_hash||'|'||coalesce(review_flag, 'null')`),
    [projection.title_en, seconds(projection.starts_at), seconds(projection.ends_at), String(projection.all_day),
      projection.occurrence_count, projection.location ?? 'null', seconds(projection.source_updated_at),
      projection.content_hash, projection.review_flag ?? 'null'].join('|'))
    // The import wrote last_checked_at, so begin would refuse a refresh in the same minute.
    db.sql(`UPDATE public.community_events SET last_checked_at = now() - interval '2 minutes' WHERE id = '${made.event_id}'`)
    assert.equal(service(db, begin(made.event_id)), key(1))
    const refreshed = await fetchCampusEvent(fixtureFetch, key(1), 5000, new Date().toISOString(), CALENDARS)
    assert.equal(JSON.parse(service(db, check(made.event_id, 'ok', refreshed.row))).rejected, false)
    assert.equal(requests, 2)
  } finally {
    db.stop()
  }
})
