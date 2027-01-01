import assert from 'node:assert/strict'
import test from 'node:test'
import { execFile, execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { bin, functionSql, id, readMigration, readOps, SKIP } from './fixtures/community-p3-database.mjs'

/*
 * Taking a sale back, and taking a conversation out of the archive, while somebody else acts on the same listing or
 * conversation. The first connection halts with its transaction open, the second starts, and the first goes on once
 * the server reports that the second waits for it. Both answers are compared whole, so a deadlock turns a case red.
 *
 * The tables are narrow stand-ins with the keys of the real ones. Every function is the stored text, cut from the
 * migration that holds its latest definition, and the migration under test runs whole.
 */

const exec = promisify(execFile)
const MIGRATION = '20270101010000_undo_sale_and_unarchive.sql'
const FUNCTIONS = [
  ['20260717141822_enforce_symmetric_chat_block_boundary.sql', 'private.current_user_can_access_pair'],
  ['20260717141822_enforce_symmetric_chat_block_boundary.sql', 'private.current_user_can_access_conversation'],
  ['20260717194334_preserve_conversation_and_report_evidence.sql', 'public.archive_conversation'],
  ['20260717194334_preserve_conversation_and_report_evidence.sql', 'public.clear_conversation_archives_on_activity'],
  ['20260718160000_reconcile_expired_suspension_visibility.sql', 'moderation_private.current_profile_state'],
  ['20260718210000_deal_attributed_ratings.sql', 'public.get_item_sale_candidates'],
  ['20260718210000_deal_attributed_ratings.sql', 'public.mark_item_sold'],
  ['20260720035037_harden_admin_appeal_decisions_and_session_metadata.sql', 'public.admin_moderation_reason_valid'],
  ['20260720035037_harden_admin_appeal_decisions_and_session_metadata.sql', 'public.admin_takedown_content'],
  ['20260903070000_in_app_activity_notifications.sql', 'private.enqueue_activity_notification'],
  ['20260903070000_in_app_activity_notifications.sql', 'public.notify_item_sold'],
  ['20260903070000_in_app_activity_notifications.sql', 'public.notify_deal_buyer_on_sold'],
  ['20261114015420_restricted_account_writes.sql', 'moderation_private.assert_posting_allowed'],
  ['20261114015420_restricted_account_writes.sql', 'public.submit_transaction_rating'],
  ['20261222182610_listing_sold_without_buyer.sql', 'public.guard_item_sale_attribution'],
  ['20261222182610_listing_sold_without_buyer.sql', 'public.mark_item_sold_without_buyer'],
  ['20261223014707_block_boundary_allows_closing.sql', 'public.enforce_chat_block_boundary'],
  ['20261223172052_write_limits_and_moderation.sql', 'public.make_offer'],
  ['20261223172052_write_limits_and_moderation.sql', 'public.respond_to_offer'],
]
const TABLES = `
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
  CREATE SCHEMA auth; CREATE SCHEMA private; CREATE SCHEMA moderation_private; CREATE SCHEMA harness;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  CREATE TYPE public.item_status AS ENUM ('active', 'reserved', 'sold', 'deleted');
  CREATE TABLE auth.users(id uuid PRIMARY KEY);
  CREATE TABLE public.profiles(id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, nickname text NOT NULL DEFAULT 'Member');
  CREATE TABLE public.suspensions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    level smallint NOT NULL, started_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz, lifted_at timestamptz);
  CREATE TABLE public.blocks(blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE);
  CREATE TABLE public.items(id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, title text NOT NULL,
    price numeric(10,2) NOT NULL, negotiable boolean NOT NULL DEFAULT true, status public.item_status NOT NULL DEFAULT 'active');
  CREATE TABLE public.conversations(id uuid PRIMARY KEY, item_id uuid REFERENCES public.items(id) ON DELETE SET NULL,
    buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    is_direct boolean NOT NULL DEFAULT false, last_message_at timestamptz DEFAULT now());
  CREATE TABLE public.offers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    item_id uuid REFERENCES public.items(id) ON DELETE SET NULL, from_user uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    to_user uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, price numeric(10,2) NOT NULL, status text NOT NULL DEFAULT 'pending',
    parent_offer_id uuid REFERENCES public.offers(id) ON DELETE SET NULL, note text, expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
  CREATE TABLE public.messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, content text NOT NULL);
  CREATE TABLE public.conversation_archives(user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE, archived_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, conversation_id));
  CREATE TABLE public.favorites(user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE, PRIMARY KEY (user_id, item_id));
  CREATE TABLE public.ratings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), rater_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    ratee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    stars integer NOT NULL, comment text, UNIQUE (rater_id, ratee_id, item_id));
  CREATE TABLE public.notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type text NOT NULL, title text NOT NULL, body text NOT NULL DEFAULT '', item_id uuid REFERENCES public.items(id) ON DELETE CASCADE,
    conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL, source_event_key text);
  CREATE UNIQUE INDEX notifications_source_event_key_uidx ON public.notifications(source_event_key) WHERE source_event_key IS NOT NULL;
  CREATE TABLE private.item_deals(item_id uuid PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
    offer_id uuid UNIQUE REFERENCES public.offers(id) ON DELETE SET NULL, conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
    owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL, counterparty_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    agreed_price numeric(10,2) NOT NULL, accepted_at timestamptz NOT NULL, confirmed_at timestamptz NOT NULL DEFAULT now());
  CREATE TABLE private.item_direct_sales(item_id uuid PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
    owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL, confirmed_at timestamptz NOT NULL DEFAULT now());
  GRANT INSERT ON public.messages TO authenticated;`
const TRIGGERS = `
  CREATE TRIGGER item_deal_attribution_guard BEFORE UPDATE OF status ON public.items FOR EACH ROW EXECUTE FUNCTION public.guard_item_sale_attribution();
  CREATE TRIGGER on_item_sold AFTER UPDATE OF status ON public.items FOR EACH ROW
    WHEN (OLD.status IN ('active', 'reserved') AND NEW.status = 'sold') EXECUTE FUNCTION public.notify_item_sold();
  CREATE TRIGGER trg_notify_deal_buyer_on_sold AFTER UPDATE OF status ON public.items FOR EACH ROW
    WHEN (OLD.status IN ('active', 'reserved') AND NEW.status = 'sold') EXECUTE FUNCTION public.notify_deal_buyer_on_sold();
  CREATE TRIGGER trg_chat_block_boundary BEFORE INSERT OR UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.enforce_chat_block_boundary();
  CREATE TRIGGER trg_chat_block_boundary BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.enforce_chat_block_boundary();
  CREATE TRIGGER trg_clear_archives_offer_update AFTER UPDATE OF status ON public.offers FOR EACH ROW
    WHEN (NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'expired') EXECUTE FUNCTION public.clear_conversation_archives_on_activity();
  CREATE TRIGGER trg_clear_archives_message_insert AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.clear_conversation_archives_on_activity();`
// The gate is advisory lock 1. It is closed by a third connection, which opens it when the connection halted there is
// what another one waits for, and answers with the kind of lock. PostgreSQL has no notification for a lock wait, so
// the server is asked, as its own isolation tester does; after ten seconds the answer is 'nothing'.
const HARNESS = `
  CREATE VIEW harness.gate AS SELECT pid, granted FROM pg_locks WHERE locktype = 'advisory' AND classid = 0 AND objid = 1;
  CREATE FUNCTION harness.hold_the_gate() RETURNS text LANGUAGE plpgsql AS $$
    DECLARE waited_for text;
    BEGIN
      PERFORM pg_advisory_xact_lock(1);
      WHILE waited_for IS NULL AND clock_timestamp() < statement_timestamp() + interval '10 seconds' LOOP
        PERFORM pg_sleep(0.01);
        SELECT waiting.locktype INTO waited_for FROM pg_locks AS waiting
          JOIN harness.gate AS halted ON NOT halted.granted AND halted.pid = ANY (pg_blocking_pids(waiting.pid))
         WHERE NOT waiting.granted;
      END LOOP;
      RETURN coalesce(waited_for, 'nothing');
    END $$;
  -- Two places inside undo_item_sale at which a connection can ask to be halted.
  CREATE FUNCTION harness.halt() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF current_setting('harness.halt_at', true) = TG_NAME THEN PERFORM pg_advisory_xact_lock_shared(1); END IF;
      RETURN NULL;
    END $$;
  CREATE TRIGGER before_the_first_write BEFORE DELETE ON public.notifications FOR EACH STATEMENT EXECUTE FUNCTION harness.halt();
  CREATE TRIGGER before_the_buyer_is_told AFTER DELETE ON private.item_direct_sales FOR EACH STATEMENT EXECUTE FUNCTION harness.halt();`
const until = condition => `DO $$ BEGIN WHILE NOT EXISTS (SELECT 1 FROM harness.gate WHERE ${condition}) LOOP PERFORM pg_sleep(0.01); END LOOP; END $$`

const SELLER = id(1), BUYER = id(2), OTHER = id(3), SAVER = id(4), LEAVERS = [id(5), id(6)]
const NAMES = [[SELLER, 'seller'], [BUYER, 'buyer'], [OTHER, 'other'], [SAVER, 'saver'], ...LEAVERS.map(leaver => [leaver, 'leaver'])]
const people = NAMES.map(([member]) => `('${member}')`).join(', ')

function startDatabase() {
  const dir = mkdtempSync(join(tmpdir(), 'undo-sale-'))
  const data = join(dir, 'data'), port = String(50000 + Math.floor(Math.random() * 10000))
  const run = (name, args, input) => execFileSync(join(bin, name), args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] })
  const args = ['-X', '-h', dir, '-p', port, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-qtA']
  const sql = input => run('psql', args, input).trim()
  // One connection from its start to its end: what it answered, or 'refused:<SQLSTATE>:<message>'.
  const connect = (script, settings = '') => exec(join(bin, 'psql'), [...args, '-c', script], {
    env: { ...process.env, PGOPTIONS: `-c statement_timeout=20s ${settings}` },
  }).then(({ stdout }) => stdout.split('\n').filter(Boolean).join(' '),
    error => 'refused:' + (/ERROR: +(\w{5}): (.*)/.exec(String(error.stderr))?.slice(1).join(':') ?? String(error)))
  // A signed-in member; without one, the owner of the database.
  const as = ({ member, statement, haltAt = '' }, end = '') =>
    `BEGIN; ${member ? `SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub = '${member}';` : ''}
      SET LOCAL harness.halt_at = '${haltAt}'; ${statement}; ${end} COMMIT;`
  // Without `haltAt` the first statement runs to its end and halts before the commit.
  const race = async (first, second) => {
    const [waitedFor, ...answers] = await Promise.all([
      connect('SELECT harness.hold_the_gate()'),
      connect(`${until('granted')}; ${as(first, 'SELECT pg_advisory_xact_lock_shared(1);')}`, first.settings),
      connect(`${until('NOT granted')}; ${as(second)}`, second.settings),
    ])
    return { waitedFor, answers }
  }
  let started = false, listings = 0
  const stop = () => {
    if (started) run('pg_ctl', ['-D', data, '-m', 'immediate', '-w', 'stop'])
    rmSync(dir, { recursive: true, force: true })
  }

  // A listing saved by one person, with a conversation and an accepted offer for each of the named buyers.
  const listing = buyers => {
    const base = 100 * ++listings, item = id(base)
    sql(`INSERT INTO public.items(id, user_id, title, price) VALUES ('${item}', '${SELLER}', 'Desk ${listings}', 50);
      INSERT INTO public.favorites VALUES ('${SAVER}', '${item}');`)
    const offers = Object.fromEntries(buyers.map((buyer, i) => [buyer, { conversation: id(base + 10 + i), offer: id(base + 20 + i) }]))
    for (const [buyer, made] of Object.entries(offers)) {
      sql(`INSERT INTO public.conversations(id, item_id, buyer_id, seller_id) VALUES ('${made.conversation}', '${item}', '${buyer}', '${SELLER}');
        INSERT INTO public.offers(id, conversation_id, item_id, from_user, to_user, price, status)
        VALUES ('${made.offer}', '${made.conversation}', '${item}', '${buyer}', '${SELLER}', 45, 'accepted');`)
    }
    return { item, offers }
  }
  const done = async (member, statement) => {
    const answer = await connect(as({ member, statement }))
    assert.doesNotMatch(answer, /^refused:/)
    return answer
  }
  // Marks the listing sold and answers with the value that stands for this one sale.
  const sold = async (on, statement) => {
    assert.equal(await done(SELLER, statement), 'sold')
    return done(SELLER, `SELECT public.undoable_item_sale('${on.item}', '${SELLER}')`)
  }
  const state = ({ item }) => JSON.parse(NAMES.reduce((text, [member, name]) => text.replaceAll(member, name), sql(`SELECT json_build_object(
      'status', item.status,
      'sale', coalesce(
        (SELECT coalesce(deal.counterparty_id::text, 'account gone') FROM private.item_deals AS deal WHERE deal.item_id = item.id),
        (SELECT 'no buyer named' FROM private.item_direct_sales AS sale WHERE sale.item_id = item.id)),
      'notices', ARRAY(SELECT notice.user_id || ' ' || notice.type FROM public.notifications AS notice WHERE notice.item_id = item.id ORDER BY 1),
      'offers', ARRAY(SELECT offer.from_user || ' ' || offer.status FROM public.offers AS offer WHERE offer.item_id = item.id ORDER BY 1),
      'ratings', (SELECT count(*) FROM public.ratings AS rating WHERE rating.item_id = item.id))
    FROM public.items AS item WHERE item.id = '${item}'`)))

  try {
    run('initdb', ['-D', data, '-A', 'trust', '-U', 'postgres', '-E', 'UTF8', '--no-locale'])
    run('pg_ctl', ['-D', data, '-o', `-p ${port} -k ${dir} -c listen_addresses=''`, '-l', join(dir, 'pg.log'), '-w', 'start'])
    started = true
    sql(TABLES)
    for (const [migration, name] of FUNCTIONS) sql(functionSql(readMigration(migration), name))
    sql(TRIGGERS)
    sql(readMigration(MIGRATION))
    sql(HARNESS)
    sql(`INSERT INTO auth.users(id) VALUES ${people}; INSERT INTO public.profiles(id) VALUES ${people};`)
  } catch (error) {
    stop()
    throw error
  }
  return { sql, connect, as, race, listing, done, sold, state, stop }
}

const sell = (on, buyer) => `SELECT status FROM public.mark_item_sold('${on.item}', '${on.offers[buyer].offer}', '${SELLER}')`
const sellWithoutBuyer = on => `SELECT status FROM public.mark_item_sold_without_buyer('${on.item}', '${SELLER}')`
const undo = (on, confirmedAt) => `SELECT status FROM public.undo_item_sale('${on.item}', '${confirmedAt}', '${SELLER}')`
const rate = on => `SELECT stars FROM public.submit_transaction_rating('${on.item}', '${SELLER}', 5, NULL, '${BUYER}')`
const accept = (on, buyer) => `SELECT status FROM public.respond_to_offer('${on.offers[buyer].offer}', 'accept', '${SELLER}')`
const offer = (on, buyer) => `SELECT status FROM public.make_offer('${on.offers[buyer].conversation}', 40, '${buyer}')`
const takeDown = on => `SELECT public.admin_takedown_content('item', '${on.item}', 'Not allowed here')`

test('what others do during an undo or an unarchive is served in turn', { skip: SKIP, timeout: 180_000 }, async t => {
  const db = startDatabase()
  try {
    await t.test('a rating given first is kept, and the sale with it', async () => {
      const desk = db.listing([BUYER]), at = await db.sold(desk, sell(desk, BUYER))
      assert.deepEqual(await db.race({ member: BUYER, statement: rate(desk) }, { member: SELLER, statement: undo(desk, at) }),
        { waitedFor: 'transactionid', answers: ['5', 'refused:55000:sale_undo_rated'] })
      assert.deepEqual(db.state(desk), { status: 'sold', sale: 'buyer', notices: ['buyer sold', 'saver sold'], offers: ['buyer accepted'], ratings: 1 })
    })

    await t.test('a rating that arrives during the undo is refused', async () => {
      const desk = db.listing([BUYER]), at = await db.sold(desk, sell(desk, BUYER))
      assert.deepEqual(await db.race({ member: SELLER, statement: undo(desk, at), haltAt: 'before_the_first_write' }, { member: BUYER, statement: rate(desk) }),
        { waitedFor: 'transactionid', answers: ['active', 'refused:42501:rating_not_permitted'] })
      assert.deepEqual(db.state(desk), { status: 'active', sale: null, notices: ['buyer system'], offers: ['buyer accepted'], ratings: 0 })
    })

    await t.test('a new sale to another buyer waits for the undo and stands', async () => {
      const desk = db.listing([BUYER, OTHER]), at = await db.sold(desk, sell(desk, BUYER))
      assert.deepEqual(await db.race({ member: SELLER, statement: undo(desk, at), haltAt: 'before_the_first_write' }, { member: SELLER, statement: sell(desk, OTHER) }),
        { waitedFor: 'transactionid', answers: ['active', 'sold'] })
      assert.deepEqual(db.state(desk), { status: 'sold', sale: 'other', notices: ['buyer system', 'other sold', 'saver sold'], offers: ['buyer accepted', 'other accepted'], ratings: 0 })
    })

    await t.test('a late undo of the first sale leaves the new one alone', async () => {
      const desk = db.listing([BUYER, OTHER]), at = await db.sold(desk, sell(desk, BUYER))
      assert.equal(await db.done(SELLER, undo(desk, at)), 'active')
      assert.deepEqual(await db.race({ member: SELLER, statement: sell(desk, OTHER) }, { member: SELLER, statement: undo(desk, at) }),
        { waitedFor: 'transactionid', answers: ['sold', 'refused:P0001:sale_undo_changed'] })
      assert.deepEqual(db.state(desk), { status: 'sold', sale: 'other', notices: ['buyer system', 'other sold', 'saver sold'], offers: ['buyer accepted', 'other accepted'], ratings: 0 })
    })

    await t.test('a new sale without a buyer waits for the undo and stands', async () => {
      const desk = db.listing([]), at = await db.sold(desk, sellWithoutBuyer(desk))
      assert.deepEqual(await db.race({ member: SELLER, statement: undo(desk, at), haltAt: 'before_the_first_write' }, { member: SELLER, statement: sellWithoutBuyer(desk) }),
        { waitedFor: 'transactionid', answers: ['active', 'sold'] })
      assert.deepEqual(db.state(desk), { status: 'sold', sale: 'no buyer named', notices: ['saver sold'], offers: [], ratings: 0 })
    })

    await t.test('a late undo of the first sale without a buyer leaves the new one alone', async () => {
      const desk = db.listing([]), at = await db.sold(desk, sellWithoutBuyer(desk))
      assert.equal(await db.done(SELLER, undo(desk, at)), 'active')
      assert.deepEqual(await db.race({ member: SELLER, statement: sellWithoutBuyer(desk) }, { member: SELLER, statement: undo(desk, at) }),
        { waitedFor: 'transactionid', answers: ['sold', 'refused:P0001:sale_undo_changed'] })
      assert.deepEqual(db.state(desk), { status: 'sold', sale: 'no buyer named', notices: ['saver sold'], offers: [], ratings: 0 })
    })

    await t.test('accepting an offer waits for the undo and finds the listing on sale', async () => {
      const desk = db.listing([BUYER, OTHER]), at = await db.sold(desk, sell(desk, BUYER))
      db.sql(`UPDATE public.offers SET status = 'pending' WHERE id = '${desk.offers[OTHER].offer}'`)
      assert.deepEqual(await db.race({ member: SELLER, statement: undo(desk, at), haltAt: 'before_the_first_write' }, { member: SELLER, statement: accept(desk, OTHER) }),
        { waitedFor: 'transactionid', answers: ['active', 'accepted'] })
      assert.deepEqual(db.state(desk), { status: 'active', sale: null, notices: ['buyer system', 'other offer'], offers: ['buyer accepted', 'other accepted'], ratings: 0 })
    })

    await t.test('an offer accepted first stays accepted when the undo is sent again', async () => {
      const desk = db.listing([BUYER, OTHER]), at = await db.sold(desk, sell(desk, BUYER))
      assert.equal(await db.done(SELLER, undo(desk, at)), 'active')
      db.sql(`UPDATE public.offers SET status = 'pending' WHERE id = '${desk.offers[OTHER].offer}'`)
      assert.deepEqual(await db.race({ member: SELLER, statement: accept(desk, OTHER) }, { member: SELLER, statement: undo(desk, at) }),
        { waitedFor: 'transactionid', answers: ['accepted', 'active'] })
      assert.deepEqual(db.state(desk), { status: 'active', sale: null, notices: ['buyer system', 'other offer'], offers: ['buyer accepted', 'other accepted'], ratings: 0 })
    })

    // The two calls are the same, so the cases differ in how far the first one is when the second comes.
    for (const [progress, haltAt] of [['before its first write', 'before_the_first_write'], ['at its end', undefined]]) {
      await t.test(`a second undo waits for the first, ${progress}, and writes nothing more`, async () => {
        const desk = db.listing([BUYER]), at = await db.sold(desk, sell(desk, BUYER))
        assert.deepEqual(await db.race({ member: SELLER, statement: undo(desk, at), haltAt }, { member: SELLER, statement: undo(desk, at) }),
          { waitedFor: 'transactionid', answers: ['active', 'active'] })
        assert.deepEqual(db.state(desk), { status: 'active', sale: null, notices: ['buyer system'], offers: ['buyer accepted'], ratings: 0 })
      })
    }

    await t.test('a new offer, refused while the listing is sold, waits for the undo and is taken', async () => {
      const desk = db.listing([BUYER, OTHER]), at = await db.sold(desk, sell(desk, BUYER))
      assert.equal(await db.connect(db.as({ member: OTHER, statement: offer(desk, OTHER) })), 'refused:55000:item_unavailable_for_offer')
      assert.deepEqual(await db.race({ member: SELLER, statement: undo(desk, at), haltAt: 'before_the_first_write' }, { member: OTHER, statement: offer(desk, OTHER) }),
        { waitedFor: 'transactionid', answers: ['active', 'pending'] })
      assert.deepEqual(db.state(desk), { status: 'active', sale: null, notices: ['seller offer', 'buyer system'], offers: ['buyer accepted', 'other accepted', 'other pending'], ratings: 0 })
    })

    await t.test('an offer made first stays when the undo is sent again', async () => {
      const desk = db.listing([BUYER, OTHER]), at = await db.sold(desk, sell(desk, BUYER))
      assert.equal(await db.done(SELLER, undo(desk, at)), 'active')
      assert.deepEqual(await db.race({ member: OTHER, statement: offer(desk, OTHER) }, { member: SELLER, statement: undo(desk, at) }),
        { waitedFor: 'transactionid', answers: ['pending', 'active'] })
      assert.deepEqual(db.state(desk), { status: 'active', sale: null, notices: ['seller offer', 'buyer system'], offers: ['buyer accepted', 'other accepted', 'other pending'], ratings: 0 })
    })

    const TAKEN_DOWN = '{"ok": true, "affected": 1}'
    await t.test('a takedown waits for the undo and takes the listing down', async () => {
      const desk = db.listing([BUYER]), at = await db.sold(desk, sell(desk, BUYER))
      assert.deepEqual(await db.race({ member: SELLER, statement: undo(desk, at), haltAt: 'before_the_first_write' }, { statement: takeDown(desk) }),
        { waitedFor: 'transactionid', answers: ['active', TAKEN_DOWN] })
      assert.deepEqual(db.state(desk), { status: 'deleted', sale: null, notices: ['buyer system'], offers: ['buyer accepted'], ratings: 0 })
    })

    await t.test('a listing taken down first does not come back through the undo', async () => {
      const desk = db.listing([BUYER]), at = await db.sold(desk, sell(desk, BUYER))
      assert.deepEqual(await db.race({ statement: takeDown(desk) }, { member: SELLER, statement: undo(desk, at) }),
        { waitedFor: 'transactionid', answers: [TAKEN_DOWN, 'refused:42501:item_unavailable'] })
      assert.deepEqual(db.state(desk), { status: 'deleted', sale: 'buyer', notices: ['buyer sold', 'saver sold'], offers: ['buyer accepted'], ratings: 0 })
    })

    // The one meeting that can end in a deadlock: the undo holds the rows a deletion of the buyer's account goes on to,
    // the deletion holds the account row the undo's notice needs. PostgreSQL ends the side that looks first; each side
    // is given the shorter patience once.
    const DEADLOCK = 'refused:40P01:deadlock detected'
    for (const [i, loser] of ['undo', 'deletion'].entries()) {
      await t.test(`a buyer who deletes the account meets the whole undo or none of it, the ${loser} giving up first`, async () => {
        const leaver = LEAVERS[i], desk = db.listing([leaver]), at = await db.sold(desk, sell(desk, leaver))
        const patience = side => `-c deadlock_timeout=${side === loser ? '1s' : '10s'}`
        const { waitedFor, answers: [undone, removed] } = await db.race(
          { member: SELLER, statement: undo(desk, at), haltAt: 'before_the_buyer_is_told', settings: patience('undo') },
          { statement: `DELETE FROM auth.users WHERE id = '${leaver}' RETURNING 'removed'`, settings: patience('deletion') })
        assert.equal(waitedFor, 'transactionid')
        const { status, sale, notices } = db.state(desk)
        if (undone === 'active') {
          assert.ok(['removed', DEADLOCK].includes(removed), removed)
          assert.deepEqual({ status, sale, notices }, { status: 'active', sale: null, notices: removed === 'removed' ? [] : ['leaver system'] })
        } else {
          assert.deepEqual([undone, removed], [DEADLOCK, 'removed'])
          assert.deepEqual({ status, sale, notices }, { status: 'sold', sale: 'account gone', notices: ['saver sold'] })
          assert.equal(await db.done(SELLER, undo(desk, at)), 'active')
        }
      })
    }

    const archives = desk => db.sql(`SELECT count(*) FROM public.conversation_archives WHERE conversation_id = '${desk.offers[BUYER].conversation}'`)
    const archived = async () => {
      const desk = db.listing([BUYER]), { conversation } = desk.offers[BUYER]
      for (const member of [BUYER, SELLER]) await db.done(member, `SELECT public.archive_conversation('${conversation}', '${member}')`)
      assert.equal(archives(desk), '2')
      return {
        desk,
        message: { member: SELLER, statement: `INSERT INTO public.messages(conversation_id, sender_id, content) VALUES ('${conversation}', '${SELLER}', 'Still there?') RETURNING 'sent'` },
        unarchive: { member: BUYER, statement: `SELECT public.unarchive_conversation('${conversation}', '${BUYER}')` },
      }
    }

    await t.test('an unarchive waits for the message that brings the conversation back', async () => {
      const { desk, message, unarchive } = await archived()
      assert.deepEqual(await db.race(message, unarchive), { waitedFor: 'advisory', answers: ['sent', ''] })
      assert.equal(archives(desk), '0')
    })

    await t.test('a message waits for the unarchive and brings the conversation back for the other person too', async () => {
      const { desk, message, unarchive } = await archived()
      assert.deepEqual(await db.race(unarchive, message), { waitedFor: 'advisory', answers: ['', 'sent'] })
      assert.equal(archives(desk), '0')
    })
  } finally {
    db.stop()
  }
})

// The read-only files of the release compare every trigger of the listings with a list of their own. The triggers are
// made here with the latest statement of each in the migrations up to this one; the functions they call are empty.
test('PRECHECK and VERIFY refuse a trigger of the listings that is not the reviewed one', { skip: SKIP, timeout: 60_000 }, async () => {
  const checks = [['PRECHECK', '  -- 5. Every trigger', 'END\n$precheck$'], ['VERIFY', '  -- Every trigger', '  -- What each function answers']].map(([kind, from, to]) => {
    const file = readOps(`${kind}_${MIGRATION}`), start = file.indexOf(from), end = file.indexOf(to, start)
    assert.ok(start > 0 && end > start, `${kind} looks at the triggers`)
    return `DO $check$ DECLARE listed text; BEGIN\n${file.slice(start, end)}END $check$`
  })
  const triggers = new Map()
  for (const name of readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter(name => name.endsWith('.sql') && name <= MIGRATION).sort()) {
    for (const [statement, verb, trigger] of readMigration(name).matchAll(/^(CREATE|DROP) TRIGGER (?:IF EXISTS )?(\w+)\s[^;]*?\bON (?:public\.)?items\b[^;]*;/gim)) {
      if (verb.toUpperCase() === 'CREATE') triggers.set(trigger, statement)
      else triggers.delete(trigger)
    }
  }
  const functions = new Set([...triggers.values()].map(statement => /EXECUTE FUNCTION ([\w.]+)\(/.exec(statement)[1]))
  const db = startDatabase()
  try {
    db.sql(`CREATE SCHEMA search_private; CREATE SCHEMA translation_private;
      ALTER TABLE public.items ${['description', 'images', 'image_dimensions', 'location', 'category', 'listing_details', 'condition', 'title_i18n', 'description_i18n',
        'source_lang', 'location_check_token'].map(column => `ADD COLUMN ${column} text`).join(', ')};
      ${[...functions].map(name => `CREATE OR REPLACE FUNCTION ${name}() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RETURN NEW; END';`).join('\n')}
      ${[...triggers.values()].map(statement => statement.replace(/^CREATE/i, 'CREATE OR REPLACE')).join('\n')}`)
    const answers = async change => {
      const said = []
      for (const check of checks) said.push(await db.connect(`BEGIN; ${change}; SET LOCAL search_path = pg_catalog; ${check}; ROLLBACK;`))
      return said
    }
    assert.deepEqual(await answers('SELECT'), ['', ''])

    const guard = 'CREATE TRIGGER item_lifecycle_guard_update BEFORE UPDATE ON public.items FOR EACH ROW'
    const GUARD = `O ${guard} EXECUTE FUNCTION public.guard_item_lifecycle_boundaries()`
    const replaced = guard.replace('CREATE', 'CREATE OR REPLACE')
    for (const [change, difference] of [
      ['ALTER TABLE public.items DISABLE TRIGGER item_lifecycle_guard_update', `found ${GUARD.replace('O', 'D')}; missing ${GUARD}`],
      [`${replaced} WHEN (false) EXECUTE FUNCTION public.guard_item_lifecycle_boundaries()`, `missing ${GUARD}; found O ${guard} WHEN (false) EXECUTE FUNCTION public.guard_item_lifecycle_boundaries()`],
      [`${replaced} EXECUTE FUNCTION public.update_updated_at()`, `missing ${GUARD}; found O ${guard} EXECUTE FUNCTION public.update_updated_at()`],
      ['DROP TRIGGER item_lifecycle_guard_update ON public.items', `missing ${GUARD}`],
      ['CREATE TRIGGER one_more BEFORE DELETE ON public.items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at()',
        'found O CREATE TRIGGER one_more BEFORE DELETE ON public.items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at()'],
    ]) {
      assert.deepEqual(await answers(change), [`refused:P0001:undo_sale_and_unarchive_precheck_drift:triggers:public.items:${difference}`,
        `refused:P0001:undo_sale_and_unarchive_triggers:public.items:${difference}`], change)
    }
  } finally {
    db.stop()
  }
})
