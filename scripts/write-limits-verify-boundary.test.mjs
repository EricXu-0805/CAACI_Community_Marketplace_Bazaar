import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const verify = readFileSync(new URL('../supabase/_ops/VERIFY_20261223172052_write_limits_and_moderation.sql', import.meta.url), 'utf8')
const firstBlock = verify.slice(verify.indexOf('DO $verify$'), verify.indexOf('$verify$;', verify.indexOf('DO $verify$')) + '$verify$;'.length)

test('N verification checks nickname behavior in its read-only transaction', () => {
  assert.match(verify, /BEGIN;\s+SET TRANSACTION READ ONLY;/)
  assert.match(firstBlock, /IF private\.is_reserved_nickname\('admin'\) IS DISTINCT FROM true\s+OR private\.is_reserved_nickname\('CornfieldKid'\) IS DISTINCT FROM false THEN\s+RAISE EXCEPTION 'write_limits_and_moderation_nickname_behavior';\s+END IF;/)
})
