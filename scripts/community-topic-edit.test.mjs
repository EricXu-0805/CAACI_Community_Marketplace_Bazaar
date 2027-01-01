import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { postgresBinDir } from './_postgres-bin.mjs'

/*
 * An author edits the text and the board of a topic. One throwaway PostgreSQL 17 replays the whole
 * migration chain, so the grants, the policies, the moderator channel and every trigger on posts
 * are the stored ones; only the Auth platform below is a stand-in.
 */
const bin = postgresBinDir()
const supabase = new URL('../supabase/', import.meta.url)
const PLATFORM = `CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
  CREATE SCHEMA auth; CREATE SCHEMA extensions;
  GRANT USAGE ON SCHEMA public, auth, extensions TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
  CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
  CREATE EXTENSION "uuid-ossp" WITH SCHEMA extensions;
  CREATE EXTENSION pg_trgm WITH SCHEMA extensions;
  CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb);
  CREATE TABLE auth.refresh_tokens(id bigserial PRIMARY KEY, session_id uuid);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
    $$ SELECT (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS
    $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role' $$;
  CREATE PUBLICATION supabase_realtime;`

// The chain as one psql input: every file in a session of its own, named in the output before it runs.
function migrationChain() {
  const read = path => readFileSync(new URL(path, supabase), 'utf8').replace(/^\s*\\.*$/gm, '')
  const bootstrap = file => read(`_ops/LOCAL_BOOTSTRAP_${file}`)
  const ops = readdirSync(new URL('_ops/', supabase))
  const steps = [['platform', PLATFORM], ['base',
    `SET caaci.local_bootstrap = '20260722-disposable-pg17'; ${bootstrap('20260722_full_clean_supabase_base.sql')}`]]
  const replayed = []
  let ledger = false
  let managed = false
  const record = rows => `INSERT INTO supabase_migrations.schema_migrations(version, name) VALUES ${rows.map(([version, name]) => `('${version}', '${name}')`).join(', ')}`
  for (const file of readdirSync(new URL('migrations/', supabase)).filter(name => name.endsWith('.sql')).sort()) {
    const [, version, name] = /^(\d+)_(.+)\.sql$/.exec(file)
    if (!managed && version.length === 14) {
      managed = true
      steps.push(['release platform', bootstrap('20260719_full_release_platform.sql')])
    }
    if (version === '20260718240000') steps.push(['realtime', bootstrap('20260718_private_conversation_realtime.sql')])
    for (const extra of ops.filter(entry => entry.startsWith(`LOCAL_BOOTSTRAP_${version}_`))) {
      const source = read(`_ops/${extra}`)
      if (!source.includes("IS DISTINCT FROM 'lsql-replay'")) continue
      steps.push([extra, `SET caaci.local_bootstrap = 'lsql-replay'; ${source}`])
      if (extra.endsWith('_cli_migration_ledger.sql')) {
        ledger = true
        steps.push(['ledger', record(replayed)])
      }
    }
    const source = read(`migrations/${file}`)
    steps.push([file, /^BEGIN;/m.test(source) ? source : `BEGIN;\n${source}\n;COMMIT;`])
    if (ledger) steps.push([`ledger ${version}`, record([[version, name]])])
    replayed.push([version, name])
  }
  return steps.map(([label, source]) => `DISCARD ALL; SET client_min_messages = error;
SET search_path = "$user", public, extensions;
\\echo ${label}
${source}
;`).join('\n')
}

function startReplayedDatabase() {
  const dir = mkdtempSync(join(tmpdir(), 'topic-edit-'))
  const data = join(dir, 'data')
  const connect = ['-X', '-h', dir, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-qtA']
  const run = (name, args, input) => execFileSync(join(bin, name), args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1 << 28 })
  const sql = input => run('psql', connect, input).trim()
  const sessions = []
  const stop = () => {
    for (const child of sessions) child.kill()
    try { run('pg_ctl', ['-D', data, '-m', 'immediate', '-w', 'stop']) } catch {}
    rmSync(dir, { recursive: true, force: true })
  }
  try {
    run('initdb', ['-D', data, '-A', 'trust', '-U', 'postgres', '--locale=en_US.UTF-8', '-E', 'UTF8'])
    run('pg_ctl', ['-D', data, '-o', `-p 5432 -k ${dir} -c listen_addresses='' -c fsync=off`, '-l', join(dir, 'pg.log'), '-w', 'start'])
    try {
      sql(migrationChain())
    } catch (error) {
      throw new Error(`the replay stopped at ${String(error.stdout).trim().split('\n').at(-1)}: ${error.stderr}`)
    }
  } catch (error) {
    stop()
    throw error
  }
  const session = () => {
    const child = spawn(join(bin, 'psql'), connect, { stdio: ['pipe', 'pipe', 'pipe'] })
    const opened = { child, out: '', closed: new Promise(resolve => child.on('close', resolve)) }
    child.stdout.on('data', chunk => { opened.out += chunk })
    child.stderr.on('data', chunk => { opened.out += chunk })
    sessions.push(child)
    return opened
  }
  // A session that keeps its transaction open until `after` lets it commit.
  const hold = async statement => {
    const first = session()
    first.child.stdin.write(`BEGIN; ${statement};\n\\echo statement done\n`)
    while (!first.out.includes('statement done')) {
      assert.equal(first.child.exitCode, null, first.out)
      await once(first.child.stdout, 'data')
    }
    return first
  }
  // Another session's answer, asked while the first one is held and given once that one has committed.
  const after = async (first, statement) => {
    const second = session()
    second.child.stdin.end(`BEGIN; ${statement}; COMMIT;\n`)
    const deadline = Date.now() + 10_000
    while (sql('SELECT count(*) FROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid)) > 0') !== '1') {
      assert.ok(Date.now() < deadline && second.child.exitCode === null, `the second session never waited: ${second.out}`)
      await delay(20)
    }
    first.child.stdin.end('COMMIT;\n')
    await first.closed
    await second.closed
    return outcome(second.out)
  }
  return { sql, stop, hold, after }
}

// What a statement answered: its value, or '<SQLSTATE>: <message>'.
const outcome = text => {
  const refused = /ERROR:\s+([0-9A-Z]{5}): (.*)/.exec(text)
  return refused ? `${refused[1]}: ${refused[2]}` : text.trim()
}
const quote = value => (value === null ? 'NULL' : `'${String(value).replaceAll("'", "''")}'`)
const NOT_EDITABLE = '42501: topic_not_editable'
const LINK = '23514: member_event_link_not_allowed'
const TOKEN = 'a'.repeat(64)

test('authors edit their topics', { skip: !bin && 'local PostgreSQL unavailable', timeout: 120_000 }, async t => {
  const db = startReplayedDatabase()
  try {
    let last = 0
    const id = () => `e0170101-0000-4000-8000-${String(++last).padStart(12, '0')}`
    const claims = (uid, role) => `SET LOCAL ROLE ${role}; SET LOCAL request.jwt.claims = '${JSON.stringify({ sub: uid, role })}'`
    const commit = (statement, uid, role = 'authenticated') => {
      try {
        return db.sql(`BEGIN; ${claims(uid, role)}; ${statement}; COMMIT;`)
      } catch (error) {
        return outcome(String(error.stderr))
      }
    }
    const member = () => {
      const uid = id()
      db.sql(`INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES ('${uid}', 'member-${last}@example.test', '{"nickname":"Member ${last}"}')`)
      return uid
    }
    // A topic as its author publishes it; `flags` is what a moderator set on it since.
    const topic = (author, { title = 'A desk for the new flat', text = `Where do you buy a desk? ${last}`, lang = 'en', flags = '' } = {}) => {
      const post = id()
      assert.equal(commit(`INSERT INTO public.posts(id, user_id, title, content, category, source_lang)
        VALUES ('${post}', '${author}', ${quote(title)}, ${quote(text)}, 'settling-market', '${lang}')`, author), '')
      if (flags) db.sql(`UPDATE public.posts SET ${flags} WHERE id = '${post}'`)
      return post
    }
    // What the author typed (`text`), the board only if it was changed by hand, and the edit the page last knew.
    const call = (post, author, { text, board = null, lang = 'en', seen = null }) =>
      `SELECT public.edit_my_topic('${post}', ${quote(text)}, ${quote(board)}, ${quote(lang)}, ${quote(seen)}, '${author}')`
    const read = answer => (answer.startsWith('{') ? JSON.parse(answer) : answer)
    const edit = (post, author, fields, uid = author) => read(commit(call(post, author, fields), uid))
    // The stored row with its place on disk: a rewritten row has another one.
    const stored = post => JSON.parse(db.sql(`SELECT to_jsonb(post) || jsonb_build_object('ctid', post.ctid) FROM public.posts AS post WHERE id = '${post}'`))
    const job = post => db.sql(`SELECT revision || ':' || attempts FROM translation_private.public_content_jobs WHERE kind = 'post' AND content_id = '${post}'`)
    // A claimed translation job for this topic, and the answer that comes back for it.
    const claim = post => {
      db.sql(`UPDATE translation_private.public_content_jobs SET available_at = CASE WHEN content_id = '${post}' THEN now() - interval '1 day' ELSE now() + interval '1 day' END`)
      const claimed = JSON.parse(commit('SELECT public.claim_public_content_translation()', null, 'service_role'))
      assert.equal(claimed.id, post)
      return `SELECT public.finish_public_content_translation('post', '${post}', ${claimed.revision}, '${claimed.lease}', ${quote(claimed.content)}, 'The first text in English.')`
    }
    const admin = member()
    db.sql(`INSERT INTO public.admin_tokens(token_hash, admin_id, admin_name, admin_email, role) VALUES ('${TOKEN}', '${admin}', 'Moderator', 'moderator@example.test', 'owner')`)
    const moderatorCall = (action, payload) =>
      `SELECT public.admin_execute_mutation('${TOKEN}', '${id()}', '${'b'.repeat(64)}', '${action}', ${quote(JSON.stringify({ reason: 'A moderator looked at this topic', ...payload }))})`
    const moderate = (action, payload) => JSON.parse(commit(moderatorCall(action, payload), null, 'service_role'))
    const memberEvent = (organizer, text) => {
      const post = id()
      db.sql(`UPDATE private.community_member_event_config SET enabled = true; UPDATE public.profiles SET is_illini_verified = true WHERE id = '${organizer}'`)
      const event = { location: 'Main Quad', starts_at: new Date(Date.now() + 86_400_000).toISOString() }
      assert.match(commit(`SELECT public.create_member_event('${post}', 'Board games on the quad', ${quote(text)}, ${quote(JSON.stringify(event))})`, organizer), /event_id/)
      return post
    }

    await t.test('a new text takes the place of the old one and nothing else moves', () => {
      const author = member()
      const reader = member()
      const post = topic(author, { text: '哪里可以买到便宜的书桌？', lang: 'zh' })
      commit(`INSERT INTO public.post_follows(user_id, post_id) VALUES ('${reader}', '${post}')`, reader)
      commit(`INSERT INTO public.post_likes(user_id, post_id) VALUES ('${reader}', '${post}')`, reader)
      commit(`INSERT INTO public.post_comments(post_id, user_id, content) VALUES ('${post}', '${reader}', 'Try the thrift shop.')`, reader)
      assert.equal(commit(`INSERT INTO public.reports(reporter_id, target_type, target_id, reason) VALUES ('${reader}', 'post', '${post}', 'spam')`, reader), '')
      const before = stored(post)
      assert.deepEqual([before.like_count, before.comment_count, before.edited_at], [1, 1, null])
      assert.equal(job(post), '1:0')
      const noticesBefore = db.sql('SELECT count(*) FROM public.notifications')

      const answer = edit(post, author, { text: 'The thrift shop on Green has desks.', lang: 'en' })
      const now = stored(post)
      assert.deepEqual(answer, { content: 'The thrift shop on Green has desks.', category: 'settling-market', source_lang: 'en', edited_at: now.edited_at })
      assert.ok(Date.parse(now.edited_at) > Date.parse(before.created_at))
      const { content, source_lang, edited_at, updated_at, ctid, ...rest } = before
      assert.deepEqual({ ...now, content, source_lang, edited_at, updated_at, ctid }, before, 'only the text, its language and the two times changed')
      assert.ok(Object.keys(rest).includes('last_activity_at'))
      assert.equal(db.sql('SELECT count(*) FROM public.notifications'), noticesBefore)
      assert.equal(db.sql(`SELECT target_snapshot ->> 'content' FROM public.reports WHERE target_id = '${post}'`), '哪里可以买到便宜的书桌？', 'the report keeps the reported text')
    })

    await t.test('the old translation goes with the old text, also one that arrives late', () => {
      const author = member()
      const post = topic(author, { text: '哪里可以买到便宜的书桌？', lang: 'zh' })
      const late = claim(post)
      assert.equal(job(post), '1:1')
      edit(post, author, { text: '绿街的二手店有书桌。', lang: 'zh' })
      assert.equal(job(post), '2:0', 'the new text is a new job')
      assert.equal(commit(late, null, 'service_role'), 'f')
      assert.equal(stored(post).content_i18n, null)

      const current = claim(post)
      const { content, edited_at: seen } = stored(post)
      const moved = edit(post, author, { text: content, board: 'campus-life', lang: 'en', seen })
      assert.deepEqual([moved.content, moved.category, moved.source_lang], [content, 'campus-life', 'zh'])
      assert.ok(Date.parse(moved.edited_at) >= Date.parse(seen) && moved.edited_at !== seen)
      assert.equal(job(post), '2:1', 'a new board is no new job')
      assert.equal(commit(current, null, 'service_role'), 't')
      assert.deepEqual(stored(post).content_i18n, { en: 'The first text in English.' })
      const again = edit(post, author, { text: content, board: 'local-deals', seen: moved.edited_at })
      assert.deepEqual(stored(post).content_i18n, { en: 'The first text in English.' })
      assert.equal(job(post), '')

      edit(post, author, { text: '二手店搬走了。', lang: 'zh', seen: again.edited_at })
      assert.equal(stored(post).content_i18n, null)
      assert.equal(job(post), '1:0')
    })

    await t.test('text and board change together, and a board of their own', () => {
      const author = member()
      const post = topic(author)
      const both = edit(post, author, { text: 'The desk is found, thank you.', board: 'campus-life' })
      assert.deepEqual([both.content, both.category], ['The desk is found, thank you.', 'campus-life'])
      assert.deepEqual([stored(post).content, stored(post).category], [both.content, both.category])
      assert.equal(edit(post, author, { text: both.content, board: 'alumni-career', seen: both.edited_at }).category, 'alumni-career')
      assert.match(edit(post, author, { text: 'Another text.', board: 'housing', seen: stored(post).edited_at }), /^23514: .*posts_topic_metadata_check/)
      assert.equal(stored(post).content, both.content)
    })

    await t.test('the same request again writes nothing, another one meets the newer edit', () => {
      const author = member()
      const post = topic(author)
      const first = edit(post, author, { text: 'The desk is found.', board: 'campus-life' })
      const row = stored(post)
      assert.deepEqual(edit(post, author, { text: 'The desk is found.', board: 'campus-life' }), first)
      assert.deepEqual(edit(post, author, { text: 'The desk is found.' }), first)
      assert.deepEqual(stored(post), row)

      assert.equal(edit(post, author, { text: 'Still looking.' }), 'P0001: topic_edit_conflict')
      assert.equal(edit(post, author, { text: 'The desk is found.', board: 'local-deals' }), 'P0001: topic_edit_conflict')
      assert.deepEqual(stored(post), row)
      assert.equal(edit(post, author, { text: 'Still looking.', seen: first.edited_at }).content, 'Still looking.')
    })

    await t.test('a text a new topic could not have is refused', () => {
      const author = member()
      const post = topic(author)
      const row = stored(post)
      db.sql("INSERT INTO public.moderation_keywords(keyword, category) VALUES ('zqxvoucher', 'custom')")
      assert.match(edit(post, author, { text: ' ' }), /^23514: .*posts_topic_body_check/)
      assert.equal(edit(post, author, { text: '\n \t' }), '22023: public_write_boundary:post_content_invisible')
      assert.equal(edit(post, author, { text: null }), '22023: public_write_boundary:post_content_required')
      assert.equal(edit(post, author, { text: 'x'.repeat(2001) }), '22023: public_write_boundary:post_content_size')
      assert.equal(edit(post, author, { text: 'Get a zqxvoucher today' }), '22023: moderation_block:post_content:sensitive_word')
      assert.deepEqual(stored(post), row)
      assert.equal(edit(post, author, { text: 'x'.repeat(2000) }).content.length, 2000)

      // A word listed after the title was written: the title is checked again with a new board, not with a new text.
      const older = topic(author, { title: 'Where to use a zqxcoupon' })
      db.sql("INSERT INTO public.moderation_keywords(keyword, category) VALUES ('zqxcoupon', 'custom')")
      assert.equal(edit(older, author, { text: 'A new text.', board: 'campus-life' }), '22023: moderation_block:post_title:sensitive_word')
      assert.equal(edit(older, author, { text: 'A new text.' }).content, 'A new text.')
    })

    await t.test('the site account keeps its guides current, wherever they stand', () => {
      const author = member()
      for (const flags of ['is_official = true', 'is_official = true, is_pinned = true', 'is_official = true, is_featured = true']) {
        const post = topic(author, { flags })
        const { is_official, is_pinned, is_featured } = stored(post)
        assert.equal(edit(post, author, { text: `Move-in starts on ${last} August.` }).category, 'settling-market')
        const now = stored(post)
        assert.deepEqual([now.is_official, now.is_pinned, now.is_featured], [is_official, is_pinned, is_featured])
      }
    })

    await t.test('a topic that is closed to its author is not edited', () => {
      const author = member()
      const closed = {
        locked: topic(author, { flags: 'locked_at = now()' }),
        'locked and official': topic(author, { flags: 'locked_at = now(), is_official = true' }),
        'pinned for a member': topic(author, { flags: 'is_pinned = true' }),
        hidden: topic(author, { flags: "status = 'hidden'" }),
        removed: topic(author, { flags: "status = 'deleted'" }),
        untitled: topic(author, { flags: 'title = NULL, category = NULL' }),
      }
      const event = id()
      db.sql(`INSERT INTO public.community_events(id, source_type, source_key, title, starts_at, page_url, registration_mode)
        VALUES ('${event}', 'caaci', '${event}', 'Lantern festival', now() + interval '3 days', 'https://caaciorg.com/events/#lantern', 'caaci_site')`)
      closed["an organization's event"] = moderate('create_event_discussion', { event_id: event, official_profile_id: author }).data.post_id
      for (const [name, post] of Object.entries(closed)) {
        const row = stored(post)
        assert.equal(edit(post, author, { text: 'A new text.' }), NOT_EDITABLE, name)
        assert.equal(edit(post, author, { text: row.content }), NOT_EDITABLE, name)
        assert.deepEqual(stored(post), row, name)
      }
    })

    await t.test('a restricted account is refused as it is for a new topic', () => {
      const author = member()
      const post = topic(author)
      const row = stored(post)
      db.sql(`INSERT INTO public.suspensions(profile_id, level, reason) VALUES ('${author}', 2, 'A moderator paused this account')`)
      assert.equal(edit(post, author, { text: 'A new text.' }), 'P0001: suspension_active:2:permanent')
      assert.equal(edit(post, author, { text: row.content, board: 'campus-life' }), 'P0001: suspension_active:2:permanent')
      assert.deepEqual(stored(post), row)
    })

    await t.test("a moderator's board stays, and the text can still change", () => {
      const author = member()
      const post = topic(author)
      moderate('set_post_category', { post_id: post, category: 'local-deals' })
      const moved = stored(post)
      assert.deepEqual([moved.category, moved.edited_at], ['local-deals', null], 'a moderator does not mark the topic as edited')
      assert.equal(edit(post, author, { text: moved.content, board: 'campus-life' }), '23514: topic_board_fixed')
      assert.equal(edit(post, author, { text: 'A new text.', board: 'campus-life' }), '23514: topic_board_fixed')
      assert.deepEqual(stored(post), moved)
      const answer = edit(post, author, { text: 'A new text.' })
      assert.deepEqual([answer.content, answer.category], ['A new text.', 'local-deals'])
      // Naming the board the moderator chose is no change of board.
      assert.equal(edit(post, author, { text: 'A newer text.', board: 'local-deals', seen: answer.edited_at }).content, 'A newer text.')
    })

    await t.test("a member event's description changes, without a link and without a new board", () => {
      const organizer = member()
      const post = memberEvent(organizer, 'Bring a game.')
      const row = stored(post)
      for (const text of ['Sign up at games.com', 'See https://example.test/games', 'WWW.games', 'Sign up at ga​mes.c​om']) {
        assert.equal(edit(post, organizer, { text }), LINK, text)
      }
      assert.equal(edit(post, organizer, { text: 'Bring two games.', board: 'campus-life' }), '23514: topic_board_fixed')
      assert.deepEqual(stored(post), row)
      assert.equal(edit(post, organizer, { text: 'Bring two games.' }).content, 'Bring two games.')
      // The rule is the event's: another topic of the same member may hold a link.
      assert.equal(edit(topic(organizer), organizer, { text: 'Sign up at games.com' }).content, 'Sign up at games.com')
      const body = name => db.sql(`SELECT prosrc FROM pg_proc WHERE proname = '${name}'`)
      const [, invisible, space, link] = /regexp_replace\(content_in, ('.*?'), '', 'g'\), ('.*?'), ' ', 'g'\), ' '\)\s+~\* ('.*?') THEN/.exec(body('edit_my_topic'))
      const guard = body('community_events_member_guard')
      assert.ok(guard.includes(`regexp_replace(topic_content, ${invisible}, '', 'g'), ${space}, ' ', 'g'), ' ')`), 'the text is read as the guard reads it')
      assert.ok(guard.includes(`link_pattern constant text :=\n    ${link};`), 'a link is what the guard calls one')
    })

    await t.test('nobody else edits it, and the answer does not say whether it exists', () => {
      const author = member()
      const other = member()
      const post = topic(author)
      const row = stored(post)
      assert.equal(edit(post, other, { text: 'Not mine.' }), NOT_EDITABLE)
      assert.equal(edit(id(), other, { text: 'Not mine.' }), NOT_EDITABLE)
      assert.equal(edit(post, author, { text: 'Not mine.' }, other), '42501: account_changed')
      assert.equal(commit(call(post, author, { text: 'Not mine.' }), null), '42501: not_authenticated')
      for (const role of ['anon', 'service_role']) {
        assert.equal(commit(call(post, author, { text: 'Not mine.' }), author, role), '42501: permission denied for function edit_my_topic', role)
      }
      // The function is the only way: no client role writes the row or the mark.
      assert.equal(commit(`UPDATE public.posts SET content = 'Directly.' WHERE id = '${post}'`, author), '42501: permission denied for table posts')
      assert.equal(commit(`UPDATE public.posts SET edited_at = NULL WHERE id = '${post}'`, author), '42501: permission denied for table posts')
      assert.equal(commit(`INSERT INTO public.posts(user_id, title, content, category, edited_at) VALUES ('${author}', 'A title', 'A text', 'campus-life', now())`, author), '42501: permission denied for table posts')
      assert.deepEqual(stored(post), row)
      const answer = edit(post, author, { text: 'Mine.' })
      for (const role of ['anon', 'authenticated']) {
        assert.equal(commit(`SELECT to_jsonb(edited_at) #>> '{}' FROM public.posts WHERE id = '${post}'`, other, role), answer.edited_at, role)
      }
    })

    await t.test('two sessions at once: the second one judges what the first one stored', async () => {
      const author = member()
      const other = member()
      const asAuthor = (post, fields) => `${claims(author, 'authenticated')}; ${call(post, author, fields)}`
      const asModerator = (action, payload) => `${claims(null, 'service_role')}; ${moderatorCall(action, payload)}`

      let post = topic(author)
      assert.equal(await db.after(await db.hold(asModerator('set_post_category', { post_id: post, category: 'local-deals' })),
        asAuthor(post, { text: 'A new text.', board: 'campus-life' })), '23514: topic_board_fixed')
      assert.equal(stored(post).category, 'local-deals')

      post = topic(author)
      const text = read(await db.after(await db.hold(asModerator('set_post_category', { post_id: post, category: 'local-deals' })),
        asAuthor(post, { text: 'A new text.' })))
      assert.deepEqual([text.content, text.category], ['A new text.', 'local-deals'], 'a new text does not bring the old board back')

      post = topic(author)
      assert.equal(await db.after(await db.hold(asModerator('set_post_locked', { post_id: post, locked: true })), asAuthor(post, { text: 'A new text.' })), NOT_EDITABLE)

      post = topic(author)
      assert.match(await db.after(await db.hold(asAuthor(post, { text: 'A new text.', board: 'campus-life' })),
        asModerator('set_post_category', { post_id: post, category: 'local-deals' })), /"success": true/)
      const settled = stored(post)
      assert.deepEqual([settled.content, settled.category], ['A new text.', 'local-deals'])
      assert.ok(settled.edited_at)

      post = topic(author)
      const tab = await db.hold(asAuthor(post, { text: 'From the first tab.' }))
      // Somebody else's call neither waits for this row nor takes it.
      assert.equal(commit(`SET LOCAL lock_timeout = '1s'; ${call(post, other, { text: 'Not mine.' })}`, other), NOT_EDITABLE)
      assert.equal(await db.after(tab, asAuthor(post, { text: 'From the second tab.' })), 'P0001: topic_edit_conflict')
      assert.equal(stored(post).content, 'From the first tab.')

      post = topic(author)
      const sent = await db.hold(asAuthor(post, { text: 'Sent twice.' }))
      assert.deepEqual(read(await db.after(sent, asAuthor(post, { text: 'Sent twice.' }))), read(sent.out.split('\n')[0]))

      post = topic(author, { text: '哪里可以买到便宜的书桌？', lang: 'zh' })
      const translation = await db.hold(`${claims(null, 'service_role')}; ${claim(post)}`)
      assert.equal(read(await db.after(translation, asAuthor(post, { text: '绿街的二手店有书桌。', lang: 'zh' }))).content, '绿街的二手店有书桌。')
      assert.equal(stored(post).content_i18n, null, 'the translation of the old text does not stay')
    })
  } finally {
    db.stop()
  }
})
