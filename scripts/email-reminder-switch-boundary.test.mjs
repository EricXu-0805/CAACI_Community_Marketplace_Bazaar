import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const read = rel => readFile(new URL(rel, root), 'utf8')

test('the caller reminder choice has one authenticated RPC', async () => {
  const files = await readdir(new URL('supabase/migrations/', root))
  const file = files.find(name => name.endsWith('_email_reminder_switch.sql'))
  assert.ok(file, 'the reminder choice has a migration')
  const sql = await read('supabase/migrations/' + file)
  assert.equal((sql.match(/CREATE FUNCTION /g) || []).length, 1)
  assert.match(sql, /public\.set_my_email_reminders\(p_on boolean\)/)
  assert.match(sql, /RETURNS void/)
  assert.match(sql, /SECURITY DEFINER\nSET search_path = pg_catalog/)
  assert.match(sql, /v_uid uuid := auth\.uid\(\)/)
  assert.match(sql, /ERRCODE = '42501'/)
  assert.match(sql, /ERRCODE = '22023'/)
  assert.match(sql, /SET email_digest_opt_out = NOT p_on/)
  assert.match(sql, /WHERE id = v_uid\s+AND email_digest_opt_out IS DISTINCT FROM \(NOT p_on\)/)
  for (const role of ['PUBLIC', 'anon', 'authenticated', 'service_role']) {
    assert.ok(sql.includes(`REVOKE ALL ON FUNCTION public.set_my_email_reminders(boolean) FROM ${role};`))
  }
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.set_my_email_reminders\(boolean\) TO authenticated;/)
  assert.match(sql, /NOTIFY pgrst, 'reload schema';/)
})

test('settings stores a successful choice only for its current account', async () => {
  const settings = await read('app/src/pages/settings/index.vue')
  const match = settings.match(/async function onToggleEmailReminders\(\) \{[\s\S]*?\n\}/)
  assert.ok(match, 'settings has a reminder choice handler')
  const body = match[0]
  assert.match(body, /emailRemindersSaving\.value/)
  assert.match(body, /flowStillCurrent/)
  assert.match(body, /supabase\.rpc\('set_my_email_reminders', \{ p_on: nextOn \}\)/)
  assert.ok(body.indexOf('if (error) throw error') < body.indexOf('currentUser.value.email_digest_opt_out = !nextOn'))
  assert.doesNotMatch(body, /refreshProfile|showModal/)
  assert.match(body, /friendlyErrorMessage/)
  assert.match(body, /t\('error.actionFailed'\)/)
  assert.match(await read('app/src/types/index.ts'), /email_digest_opt_out\??: boolean/)
})

test('the mail preference does not change sign-up or password mail paths', async () => {
  for (const file of [
    'app/src/composables/useAuth.ts',
    'app/src/pages/login/index.vue',
    'app/src/pages/reset-password/index.vue',
    'api/auth/send-illini-code.js',
    'api/auth/verify-illini-code.js',
  ]) assert.doesNotMatch(await read(file), /email_digest_opt_out/, file)
  const settings = await read('app/src/pages/settings/index.vue')
  const password = settings.slice(settings.indexOf('async function onChangePassword'), settings.indexOf('\nfunction onDeleteAccount'))
  assert.doesNotMatch(password, /email_digest_opt_out/)
  assert.match(password, /supabase\.auth\.resetPasswordForEmail/)
})

test('one pending choice stays with its account and changes only after success', async () => {
  const settings = await read('app/src/pages/settings/index.vue')
  const match = settings.match(/async function onToggleEmailReminders\(\) \{[\s\S]*?\n\}/)
  assert.ok(match, 'settings has a reminder choice handler')
  const body = match[0].replaceAll(" as 'en' | 'zh'", '')
  const profile = { id: 'current', email_digest_opt_out: false }
  const currentUser = { value: profile }
  const emailRemindersSaving = { value: false }
  const requests = []
  const toasts = []
  let active = true
  let settle
  const supabase = { rpc: (name, args) => {
    requests.push({ name, args })
    return new Promise(resolve => { settle = resolve })
  } }
  const toggle = new Function('currentUser', 'emailRemindersSaving', 'supabase',
    'captureActiveAccountRequest', 'isAccountRequestCurrent', 'uni',
    `const canRecoverByEmail = { value: true };
     const emailRemindersOn = { get value() { return !currentUser.value.email_digest_opt_out } };
     const settingsAccountEpoch = 0;
     const settingsMounted = true;
     const lang = { value: 'en' };
     const friendlyErrorMessage = () => '';
     const t = key => key;
     ${body}
     return onToggleEmailReminders;`
  )(currentUser, emailRemindersSaving, supabase, () => ({ userId: 'current' }),
    () => active, { showToast: toast => toasts.push(toast) })
  const first = toggle()
  await toggle()
  assert.equal(requests.length, 1)
  assert.equal(profile.email_digest_opt_out, false)
  assert.equal(emailRemindersSaving.value, true)
  settle({ error: null })
  await first
  assert.equal(currentUser.value, profile)
  assert.equal(profile.email_digest_opt_out, true)
  assert.equal(emailRemindersSaving.value, false)
  const failed = toggle()
  settle({ error: new Error('unavailable') })
  await failed
  assert.equal(profile.email_digest_opt_out, true)
  assert.equal(toasts.length, 1)
  assert.equal(toasts[0].title, 'error.actionFailed')
  const stale = toggle()
  active = false
  currentUser.value = { id: 'next', email_digest_opt_out: true }
  settle({ error: null })
  await stale
  assert.equal(currentUser.value.email_digest_opt_out, true)
  assert.equal(toasts.length, 1)
})
