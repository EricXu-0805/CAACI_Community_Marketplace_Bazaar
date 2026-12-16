import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { postgresBinDir } from './_postgres-bin.mjs'
import { readMigration } from './fixtures/community-p3-database.mjs'
import {
  MIGRATION_E, MIGRATION_F, PRECHECK_F, SKIP, VERIFY_E, VERIFY_F, readOps,
  startMemberInvisibleDatabase, startPublicContentInvisibleDatabase,
} from './fixtures/community-member-events-database.mjs'

const F = readMigration(MIGRATION_F)
const marked = (source, name) => source.split(`-- d64:fn:${name}:begin\n`)[1]?.split(`-- d64:fn:${name}:end\n`)[0]
const NAMES = ['public_content_judgment', 'assert_public_content_visible', 'assert_i18n_payload',
  'enforce_public_write_payload_boundary', 'validate_post_topic', 'finish_public_content_translation', 'finish_listing_translation']
const REVOKE = 'REVOKE ALL ON FUNCTION private.public_content_judgment(text), private.assert_public_content_visible(text,text) FROM PUBLIC, anon, authenticated, service_role'

// The five redefined bodies are copies of these lines with only the changes below.
const SOURCES = {
  assert_i18n_payload: ['20260718230000_authoritative_public_write_resource_boundaries.sql', 257, 311],
  enforce_public_write_payload_boundary: ['20260718230000_authoritative_public_write_resource_boundaries.sql', 664, 844],
  validate_post_topic: ['20261112120000_community_post_topics.sql', 38, 52],
  finish_public_content_translation: ['20260917034051_public_content_english.sql', 85, 116],
  finish_listing_translation: ['20260916202229_durable_listing_english.sql', 71, 107],
}
const visible = (value, field) => `PERFORM private.assert_public_content_visible(${value}, '${field}');`
const judged = (value, field) => `PERFORM private.assert_moderated_text(private.public_content_judgment(${value}), '${field}');`
const handler = (table, key) => [
  " EXCEPTION WHEN SQLSTATE '22023' THEN",
  "  IF SQLERRM LIKE 'public_write_boundary:%'",
  "     OR SQLERRM LIKE 'moderation_block:%' THEN",
  `   UPDATE translation_private.${table} SET lease=NULL,lease_until=NULL,last_failure='invalid_translation',`,
  `    available_at=now()+make_interval(secs=>least(21600,60*power(3,j.attempts)::integer)) WHERE ${key};`,
  '   RETURN true;',
  '  END IF;',
  '  RAISE;',
  ' END;',
]
// [source line, 'replace' | 'after' | 'or-replace', ...lines]
const CHANGES = {
  assert_i18n_payload: [
    [304, 'after', "    IF field_name <> 'item_description_i18n' THEN",
      "      PERFORM private.assert_public_content_visible(entry.value #>> '{}', field_name || '_' || entry.key);", '    END IF;'],
    [306, 'replace', "      private.public_content_judgment(entry.value #>> '{}'),"],
  ],
  enforce_public_write_payload_boundary: [
    [729, 'after', '      ' + visible('NEW.title', 'item_title')],
    [730, 'replace', '      ' + judged('NEW.title', 'item_title')],
    [736, 'replace', '      ' + judged('NEW.description', 'item_description')],
    [772, 'after', '        ' + visible('NEW.content', 'post_content')],
    [773, 'replace', '        ' + judged('NEW.content', 'post_content')],
    [819, 'after', '      ' + visible('NEW.content', 'comment_content')],
    [820, 'replace', '      ' + judged('NEW.content', 'comment_content')],
    [821, 'after', "    IF TG_OP = 'INSERT' OR NEW.content_i18n IS DISTINCT FROM OLD.content_i18n THEN",
      "      PERFORM private.assert_i18n_payload(NEW.content_i18n, 'comment_content_i18n', 8000, 32000, 65536);", '    END IF;'],
  ],
  validate_post_topic: [
    [38, 'or-replace'],
    [49, 'after', "  IF TG_OP = 'INSERT' OR NEW.title IS DISTINCT FROM OLD.title THEN",
      '    ' + visible('NEW.title', 'post_title'), '    ' + judged('NEW.title', 'post_title'), '  END IF;'],
  ],
  finish_public_content_translation: [
    [85, 'or-replace'],
    [111, 'after', ' BEGIN'],
    [113, 'after', ...handler('public_content_jobs', 'kind=kind_in AND content_id=id_in')],
  ],
  finish_listing_translation: [
    [102, 'after', ' BEGIN'],
    [103, 'after', ...handler('listing_jobs', 'item_id=id_in')],
  ],
}
const expected = name => {
  const [file, from, to] = SOURCES[name]
  const source = readMigration(file).split('\n')
  const changes = new Map(CHANGES[name].map(([line, ...change]) => [line, change]))
  const out = []
  for (let line = from; line <= to; line++) {
    const [kind, ...added] = changes.get(line) ?? []
    if (kind === 'replace') out.push(...added)
    else if (kind === 'or-replace') out.push(source[line - 1].replace(/^CREATE FUNCTION /, 'CREATE OR REPLACE FUNCTION '))
    else out.push(source[line - 1])
    if (kind === 'after') out.push(...added)
  }
  return out.join('\n') + '\n'
}
// A bracketed class of \uXXXX and \UXXXXXXXX code points and ranges, as a set.
const expand = value => {
  const codes = new Set()
  const rest = value.slice(1, -1).replace(/\\(?:u([0-9A-F]{4})|U([0-9A-F]{8}))(?:-\\(?:u([0-9A-F]{4})|U([0-9A-F]{8})))?/g, (_, a, b, c, d) => {
    const first = parseInt(a ?? b, 16), last = c ?? d ? parseInt(c ?? d, 16) : first
    for (let code = first; code <= last; code++) codes.add(code)
    return ''
  })
  assert.equal(rest, '', `unparsed class text in ${value}`)
  return codes
}

test('migration F holds the nine parts and nothing else', () => {
  const code = F.split('\n').filter(line => !line.startsWith('--')).join('\n')
  const outside = code.replace(/AS (\$[A-Za-z_]*\$)[\s\S]*?\1/g, 'AS <body>')
  const statements = outside.split(';').map(statement => statement.trim()).filter(Boolean)
  const allowed = [/^BEGIN$/, /^SET LOCAL lock_timeout = '5s'$/, /^SET LOCAL statement_timeout = '60s'$/,
    /^CREATE (OR REPLACE )?FUNCTION [^;]*\sAS <body>$/, /^COMMIT$/]
  for (const statement of statements) {
    assert.ok(statement === REVOKE || allowed.some(pattern => pattern.test(statement)), `statement outside the nine parts: ${statement}`)
  }
  assert.equal(statements.filter(statement => /^CREATE OR REPLACE FUNCTION /.test(statement)).length, 5)
  assert.equal(statements.filter(statement => /^CREATE FUNCTION /.test(statement)).length, 2)
  assert.equal(statements.filter(statement => statement === REVOKE).length, 1)
  assert.doesNotMatch(outside, /\b(DROP|GRANT|ALTER TABLE|CREATE TRIGGER|INSERT|UPDATE|DELETE)\b/i)
  for (const name of NAMES) assert.ok(marked(F, name), `marked section ${name}`)
  for (const name of Object.keys(SOURCES)) assert.equal(marked(F, name), expected(name), `${name} differs from its source only as written`)
  const [zE] = [...readMigration(MIGRATION_E).matchAll(/'(\[\\u00AD[^']+\])'/g)].map(match => match[1])
  assert.equal(Buffer.byteLength(zE), 199)
  assert.equal(F.split(zE).length - 1, 1, 'Z_E written once')
  assert.ok(marked(F, 'public_content_judgment').includes(zE), 'Z_E sits in public_content_judgment')
  const [classF] = /'(\[[^']+\])', '', 'g'/.exec(marked(F, 'public_content_judgment')).slice(1)
  assert.equal(expand(classF).size, 4173)
  assert.deepEqual([...expand(classF)].sort((a, b) => a - b), [...expand(zE)].sort((a, b) => a - b))
  assert.ok(marked(F, 'assert_public_content_visible').includes('private.public_content_judgment('))
})

// The client directive is psql's; the server sees the rest, as through the hosted endpoint.
const ops = name => readOps(name).split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n')
const refusal = (db, sql) => {
  try { db.sql(sql); return 'passed' } catch (error) { return /ERROR:\s+(.*)/.exec(String(error.stderr))?.[1] ?? String(error) }
}
const RECHECKS = [VERIFY_E, 'VERIFY_20261207155104_community_campus_manual.sql', 'VERIFY_20261125004742_community_event_sync_cap.sql',
  'VERIFY_reply_notice_switch.sql']

test('the public-content preflight and the two new functions on the stand-in schema', { skip: SKIP }, () => {
  const before = startMemberInvisibleDatabase()
  let rechecked
  try {
    // ① and ② pass, and ③ meets assert_i18n_payload first: the stand-in has none of the five.
    assert.equal(refusal(before, ops(PRECHECK_F)),
      'community_public_content_invisible_precheck_drift:private.assert_i18n_payload(jsonb,text,integer,integer,integer)')
    rechecked = RECHECKS.map(name => refusal(before, ops(name)))
  } finally {
    before.stop()
  }
  const db = startPublicContentInvisibleDatabase()
  try {
    assert.deepEqual(RECHECKS.map(name => refusal(db, ops(name))), rechecked, 'the four rechecks answer as before F')
    const verify = ops(VERIFY_F)
    const probes = verify.slice(verify.indexOf("  IF private.public_content_judgment(E'a"), verify.indexOf("  RAISE NOTICE 'community_public_content_invisible_verified';"))
    assert.ok(probes.includes('pg_catalog.chr(921599)'), 'the probe group of VERIFY_F')
    assert.equal(refusal(db, `DO $probe$ DECLARE expected record; raised boolean; BEGIN\n${probes}END $probe$;`), 'passed')
    assert.equal(db.sql(`SELECT coalesce(string_agg(r || ':' || f, ','), '') FROM unnest(ARRAY['public', 'anon', 'authenticated', 'service_role']) AS r,
      unnest(ARRAY['private.public_content_judgment(text)', 'private.assert_public_content_visible(text,text)']) AS f
      WHERE has_function_privilege(r, f, 'EXECUTE')`), '', 'no API role executes the new functions')
  } finally {
    db.stop()
  }
})

const bin = postgresBinDir()
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the two finishers park a translation the write boundary refuses and pass any other error on', { skip: !bin && 'PostgreSQL17 unavailable' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'public-content-finishers-')), data = join(dir, 'data'), port = String(50000 + Math.floor(Math.random() * 10000))
  const run = (name, args, input) => execFileSync(join(bin, name), args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], timeout: 60000 })
  const sql = statement => run('psql', ['-X', '-h', dir, '-p', port, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA'], statement).trim()
  let started = false
  try {
    run('initdb', ['-D', data, '-A', 'trust', '-U', 'postgres', '--locale=en_US.UTF-8', '-E', 'UTF8'])
    run('pg_ctl', ['-D', data, '-o', `-p ${port} -k ${dir} -c listen_addresses=''`, '-l', join(dir, 'log'), '-w', 'start']); started = true
    sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
     CREATE SCHEMA auth; CREATE SCHEMA private; CREATE SCHEMA moderation_private;
     CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
     CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;
     GRANT USAGE ON SCHEMA auth,public TO anon,authenticated,service_role;
     CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb,deleted_at timestamptz,banned_until timestamptz);
     CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid REFERENCES auth.users,created_at timestamptz,updated_at timestamptz,not_after timestamptz);
     CREATE TABLE public.profiles(id uuid PRIMARY KEY,nickname text,suspension_level int DEFAULT 0,suspended_until timestamptz);
     CREATE TABLE public.account_deletion_jobs(user_id uuid);
     CREATE TABLE public.items(id uuid PRIMARY KEY,user_id uuid,title text,description text,title_i18n jsonb,description_i18n jsonb,price numeric,category text,condition text,location text,status text DEFAULT 'active',location_verified boolean DEFAULT false);
     ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
     CREATE POLICY read_item ON public.items FOR SELECT USING(status='active');
     CREATE POLICY own_item ON public.items FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
     GRANT SELECT ON public.items TO anon,authenticated;
     GRANT INSERT(id,user_id,title,description,price,category,condition,location),UPDATE(title,description,location) ON public.items TO authenticated;
     CREATE TABLE public.posts(id uuid PRIMARY KEY,user_id uuid,content text,content_i18n jsonb,status text DEFAULT 'active');
     CREATE TABLE public.post_comments(id uuid PRIMARY KEY,post_id uuid REFERENCES public.posts ON DELETE CASCADE,user_id uuid,content text,status text DEFAULT 'active');
     GRANT SELECT ON public.posts,public.post_comments TO anon,authenticated;
     GRANT SELECT,UPDATE ON public.items,public.posts,public.post_comments TO service_role;
     GRANT USAGE ON SCHEMA moderation_private TO service_role;
     CREATE FUNCTION moderation_private.profile_content_visible(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT $1 <> '22222222-2222-4222-8222-222222222222'::uuid $$;
    `)
    sql('BEGIN;' + read('../supabase/migrations/20260916202229_durable_listing_english.sql') + 'COMMIT;')
    sql(read('../supabase/migrations/20260917033744_street_location_checks.sql'))
    sql(read('../supabase/migrations/20260917034051_public_content_english.sql'))
    sql(read('../supabase/_ops/REGRESSION_20260917_street_location_checks.sql'))
    sql(read('../supabase/_ops/REGRESSION_20260917_public_content_english.sql'))
    // F's two finishers, as the post-replay hook takes them.
    sql(['finish_public_content_translation', 'finish_listing_translation']
      .map(name => marked(F, name).replace(/^CREATE FUNCTION /, 'CREATE OR REPLACE FUNCTION ')).join(''))
    // Stands in for the write boundary: refuses every update of a row with the message in test.reject.
    sql(`CREATE FUNCTION public.test_reject() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION '%', current_setting('test.reject') USING ERRCODE = '22023'; END $$;
     CREATE TRIGGER test_reject BEFORE UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.test_reject();
     CREATE TRIGGER test_reject BEFORE UPDATE ON public.post_comments FOR EACH ROW EXECUTE FUNCTION public.test_reject();
     CREATE TRIGGER test_reject BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION public.test_reject();
     INSERT INTO public.posts(id,user_id,content) VALUES
      ('33333333-3333-4333-8333-333333333301','11111111-1111-4111-8111-111111111111','\u5468\u4e94\u53d6\u8d27'),
      ('33333333-3333-4333-8333-333333333302','11111111-1111-4111-8111-111111111111','Parent of a reply');
     INSERT INTO public.post_comments(id,post_id,user_id,content) VALUES
      ('33333333-3333-4333-8333-333333333303','33333333-3333-4333-8333-333333333302','11111111-1111-4111-8111-111111111111','\u53ef\u4ee5\u5417');
     INSERT INTO public.items(id,user_id,title,status) VALUES
      ('33333333-3333-4333-8333-333333333304','11111111-1111-4111-8111-111111111111','\u53f0\u706f','active');`)
    const kinds = [
      { id: '33333333-3333-4333-8333-333333333301', table: 'public.posts', column: 'content_i18n', jobs: 'translation_private.public_content_jobs', key: 'content_id',
        claim: 'public.claim_public_content_translation()',
        finish: job => `public.finish_public_content_translation('post','${job.id}',${job.revision},'${job.lease}',$s$${job.content}$s$,'Pickup on Friday')` },
      { id: '33333333-3333-4333-8333-333333333303', table: 'public.post_comments', column: 'content_i18n', jobs: 'translation_private.public_content_jobs', key: 'content_id',
        claim: 'public.claim_public_content_translation()',
        finish: job => `public.finish_public_content_translation('comment','${job.id}',${job.revision},'${job.lease}',$s$${job.content}$s$,'Is that all right')` },
      { id: '33333333-3333-4333-8333-333333333304', table: 'public.items', column: 'title_i18n', jobs: 'translation_private.listing_jobs', key: 'item_id',
        claim: 'public.claim_listing_translation()',
        finish: job => `public.finish_listing_translation('${job.id}',${job.revision},'${job.lease}',$s$${job.title}$s$,$s$${job.description}$s$,'Desk lamp')` },
    ]
    for (const kind of kinds) {
      for (const message of ['public_write_boundary:x', 'moderation_block:x:y', 'other_boundary:x']) {
        sql(`UPDATE translation_private.public_content_jobs SET available_at = now() + interval '1 day', lease = NULL, lease_until = NULL;
          UPDATE translation_private.listing_jobs SET available_at = now() + interval '1 day', lease = NULL, lease_until = NULL;
          UPDATE ${kind.jobs} SET available_at = now() - interval '1 minute', attempts = 0, last_failure = NULL WHERE ${kind.key} = '${kind.id}'`)
        const job = JSON.parse(sql(`SET ROLE service_role; SELECT ${kind.claim}`))
        assert.equal(job.id, kind.id, `${kind.table} claimed`)
        const state = () => sql(`SELECT coalesce(last_failure, '-') || '|' || (lease IS NULL)::text || '|' || (available_at > now())::text || '|' || attempts
          FROM ${kind.jobs} WHERE ${kind.key} = '${kind.id}'`)
        const row = () => sql(`SELECT coalesce(${kind.column}::text, '<null>') FROM ${kind.table} WHERE id = '${kind.id}'`)
        const finish = `SET test.reject = '${message}'; SET ROLE service_role; SELECT ${kind.finish(job)}`
        if (message === 'other_boundary:x') {
          assert.throws(() => sql(finish), /ERROR:\s+other_boundary:x/, `${kind.table}: another 22023 is passed on`)
          assert.equal(state(), '-|false|false|1', `${kind.table}: the job keeps its lease`)
        } else {
          assert.equal(sql(finish), 't', `${kind.table} ${message}: the finisher answers true`)
          assert.equal(state(), 'invalid_translation|true|true|1', `${kind.table} ${message}: parked with backoff`)
        }
        assert.equal(row(), '<null>', `${kind.table} ${message}: the row is unchanged`)
      }
    }
  } finally {
    try { if (started) run('pg_ctl', ['-D', data, '-m', 'immediate', '-w', 'stop']) } finally { rmSync(dir, { recursive: true, force: true }) }
  }
})
