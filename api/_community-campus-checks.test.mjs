// Offline coverage of the campus refresh module; every request goes to the injected fixture fetch.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { readFileSync } from 'node:fs'

const originalFetch = globalThis.fetch
let realFetchCalls = 0
globalThis.fetch = () => { realFetchCalls++; throw new Error('Real network is forbidden') }
const { fetchCampusEvent } = await import('./_community-events-sync.js')
const fixtureRoot = new URL('./__fixtures__/community-events/', import.meta.url)
const text = name => readFileSync(new URL(name, fixtureRoot), 'utf8')
const sample = text('campus-sample.ics')
const CAMPUS_UA = 'Cornfield/1 (+https://www.illinimarket.com; ' + /const SUPPORT_EMAIL_FROM = '([^']+)'/.exec(readFileSync(new URL('./admin/index.js', import.meta.url), 'utf8'))[1] + ')'
const CALENDARS = [{ id: '3715', name_en: 'Synthetic calendar' }]
function fixtureFetch(body = sample, status = 200) {
  const requests = []
  const fetch = async (url, init) => {
    requests.push({ url: String(url), init })
    return new Response(body, { status, headers: { 'content-type': status === 404 ? 'text/html' : 'text/calendar' } })
  }
  return { fetch, requests }
}
after(() => { globalThis.fetch = originalFetch; assert.equal(realFetchCalls, 0) })

const NINE = ['all_day', 'content_hash', 'ends_at', 'location', 'occurrence_count',
  'review_flag', 'source_updated_at', 'starts_at', 'title_en']

test('one fixed, unauthenticated, bounded request per row and only nine columns cross', async () => {
  const { fetch, requests } = fixtureFetch()
  const checked = await fetchCampusEvent(fetch, '3715/90000001', 5000, '2026-11-13T18:00:00Z', CALENDARS)
  assert.equal(requests.length, 1)
  const [{ url, init }] = requests
  assert.equal(url, 'https://calendars.illinois.edu/icalGmail/3715/90000001.ics?hourOffset=0&timeZone=America%2FChicago')
  assert.equal(init.method, 'GET')
  assert.equal(init.redirect, 'manual')
  assert.deepEqual(Object.keys(init.headers).sort(), ['accept', 'user-agent'])
  assert.equal(init.headers.accept, 'text/calendar')
  assert.equal(init.headers['user-agent'], CAMPUS_UA)
  assert.deepEqual(Object.keys(checked.row).sort(), NINE)
  assert.equal(checked.row.title_en, 'Synthetic campus gathering')
  assert.equal(checked.row.starts_at, '2026-11-20T17:30:00.000Z')
  assert.match(checked.row.content_hash, /^[0-9a-f]{64}$/)
  assert.equal(checked.row.source_updated_at, null)
  assert.equal(checked.skipped, 0)
  const sent = JSON.stringify(checked)
  for (const leak of ['organizer@example.test', 'Synthetic description.', 'key=synthetic', 'allowed_link_hosts',
    'comment_count', 'organizer_name']) assert.equal(sent.includes(leak), false, leak)
})

test('a 404 is not_found, a 503 is http_503 and a mismatched UID is an error', async () => {
  const missing = fixtureFetch(text('campus-404.html'), 404)
  assert.deepEqual(await fetchCampusEvent(missing.fetch, '3715/90000001', 5000, '2026-11-13T18:00:00Z', CALENDARS),
    { not_found: true })
  const busy = fixtureFetch('', 503)
  assert.deepEqual(await fetchCampusEvent(busy.fetch, '3715/90000001', 5000, '2026-11-13T18:00:00Z', CALENDARS),
    { error: 'http_503' })
  const mismatched = fixtureFetch()
  assert.deepEqual(await fetchCampusEvent(mismatched.fetch, '3715/90000003', 5000, '2026-11-13T18:00:00Z', CALENDARS),
    { error: 'campus_uid_mismatch' })
})

test('the campus bound accepts a 300 KiB file and refuses a 600 KiB file with the attributed UA', async () => {
  for (const kib of [300, 600]) {
    const body = sample.replace('END:VEVENT', 'DESCRIPTION:' + 'x'.repeat(kib * 1024) + '\nEND:VEVENT')
    const fixture = fixtureFetch(body)
    const result = await fetchCampusEvent(fixture.fetch, '3715/90000001', 5000, '2026-11-13T18:00:00Z', CALENDARS)
    assert.equal(fixture.requests.length, 1)
    assert.equal(fixture.requests[0].init.headers['user-agent'], CAMPUS_UA)
    if (kib === 300) assert.equal(result.row.title_en, 'Synthetic campus gathering')
    else assert.deepEqual(result, { error: 'too_large' })
  }
})

test('a manual fetch exposes the skipped session count alongside the good projection', async () => {
  const body = text('campus-series-3.ics')
    .replace('DTSTART;VALUE=DATE-TIME:20261120T113000', 'DTSTART;VALUE=DATE:20261120')
    .replace('DTEND;VALUE=DATE-TIME:20261120T133000', 'DTEND;VALUE=DATE-TIME:20261119T190000')
  const fixture = fixtureFetch(body)
  const result = await fetchCampusEvent(fixture.fetch, '3715/90000002', 5000, '2026-11-13T18:00:00Z', CALENDARS)
  assert.equal(result.skipped, 1)
  assert.equal(result.row.occurrence_count, 2)
  assert.equal(fixture.requests.length, 1)
})
