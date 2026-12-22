'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { watch, FSWatcher } = require('./index.cjs');

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function eventually(predicate, label, eachRound) {
  const deadline = Date.now() + 4000;
  while (Date.now() < deadline) {
    if (predicate()) return;
    if (eachRound) eachRound();
    await pause(20);
  }
  assert.fail('Timed out: ' + label);
}
function write(cwd, file, content) {
  const target = path.join(cwd, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dcloud-watch-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
// Polling races, read in the CommonJS build of chokidar 4.0.3 installed here: for a new file,
// handler.js:582 stats it, :396 calls fs.watchFile and :401 emits add, but fs.watchFile takes its
// baseline stat later and asynchronously (libuv src/fs-poll.c, read upstream, not checked on this
// machine). A change made before that baseline becomes part of it and is never reported.
// Directories have the same window: handler.js:547 reads a directory before :551 attaches its
// fs.watchFile. So a new tree is prepared outside cwd and moved in with one rename (the directory
// appears with its file already inside); while an add is awaited, the watched directory's mtime is
// bumped to the current time every round (never later: handler.js:273 reports a path only when its
// size changes, its mtime grows or it is gone, so a future mtime would hide later real changes);
// and an edit is rewritten with a new length every round until the change arrives. An event that
// never arrives still fails after 4 s. The CI failure "Timed out: file edit" at 4053 ms is inferred,
// not proven, to be this race: it matches the 4000 ms deadline and the rerun passed. The test that
// holds the baseline reproduces only the edit step; the add steps have no deterministic reproduction.
function moveIn(root, cwd, file, content) {
  const prepared = path.join(root, 'prepared');
  write(prepared, file, content);
  const top = file.split('/')[0];
  fs.renameSync(path.join(prepared, top), path.join(cwd, top));
}
function touch(directory) {
  return () => {
    const now = Date.now() / 1000;
    fs.utimesSync(directory, now, now);
  };
}
function rewriter(cwd, file) {
  let round = 0;
  return () => write(cwd, file, 'edited contents' + '.'.repeat(++round));
}

test('real polling events cover initial scan, future paths, edits, unlink, add/unwatch and close', { timeout: 15000 }, async t => {
  const root = fixture(t);
  const cwd = path.join(root, 'source {a,b} [literal] 雪');
  write(cwd, 'initial/start.txt', 'initial');
  write(cwd, 'ignored/never.txt', 'ignored');
  const watcher = watch('**/*.{txt,json}', { cwd, usePolling: true, interval: 20, binaryInterval: 20, ignored: ['**/ignored/**'] });
  t.after(() => watcher.close());
  const events = [];
  const errors = [];
  watcher.on('all', (event, file) => events.push([event, file]));
  watcher.on('error', error => errors.push(error));
  const occurred = (event, file) => events.some(entry => entry[0] === event && entry[1] === file);
  await once(watcher, 'ready');
  assert.ok(occurred('add', 'initial/start.txt'));
  assert.ok(!events.some(([, file]) => file.startsWith('ignored/')));

  moveIn(root, cwd, 'missing/nested/new.txt', 'added');
  await eventually(() => occurred('add', 'missing/nested/new.txt'), 'new nested file', touch(cwd));
  await eventually(() => occurred('change', 'missing/nested/new.txt'), 'file edit', rewriter(cwd, 'missing/nested/new.txt'));
  fs.unlinkSync(path.join(cwd, 'missing/nested/new.txt'));
  await eventually(() => occurred('unlink', 'missing/nested/new.txt'), 'file unlink');

  moveIn(root, cwd, 'dynamic/start.txt', 'before unwatch');
  await eventually(() => occurred('add', 'dynamic/start.txt'), 'dynamic file', touch(cwd));
  assert.equal(watcher.unwatch('dynamic'), watcher);
  const count = events.length;
  write(cwd, 'dynamic/start.txt', 'after unwatch');
  write(cwd, 'dynamic/later.txt', 'after unwatch');
  await pause(250);
  assert.equal(events.length, count, 'unwatch must suppress existing and new descendants');
  assert.equal(watcher.add('dynamic'), watcher);
  await eventually(() => occurred('add', 'dynamic/later.txt'), 're-add discovers existing real file');
  write(cwd, 'dynamic/future.txt', 'after re-add');
  await eventually(() => occurred('add', 'dynamic/future.txt'), 're-add observes future file', touch(path.join(cwd, 'dynamic')));

  const closing = watcher.close();
  assert.equal(typeof closing.then, 'function');
  await closing;
  assert.equal(watcher.close(), closing);
  assert.equal(watcher.closed, true);
  const closedCount = events.length;
  write(cwd, 'after-close.txt', 'closed');
  await pause(100);
  assert.equal(events.length, closedCount);
  assert.deepEqual(errors, []);
});

test('an edit made before the polling baseline stat is still reported', { timeout: 15000 }, async t => {
  const root = fixture(t);
  const cwd = path.join(root, 'source');
  fs.mkdirSync(cwd);
  const watcher = watch('**/*.txt', { cwd, usePolling: true, interval: 20, binaryInterval: 20 });
  t.after(() => watcher.close());
  const events = [];
  const errors = [];
  watcher.on('all', (event, file) => events.push([event, file]));
  watcher.on('error', error => errors.push(error));
  const occurred = (event, file) => events.some(entry => entry[0] === event && entry[1] === file);
  await once(watcher, 'ready');

  const { watchFile, unwatchFile } = fs;
  const target = path.join(cwd, 'missing', 'nested', 'new.txt');
  const held = [];
  let holding = true;
  fs.watchFile = (file, ...rest) => {
    if (holding && file === target) {
      held.push([file, ...rest]);
      return undefined;
    }
    return watchFile(file, ...rest);
  };
  fs.unwatchFile = (file, ...rest) => {
    if (file === target) held.length = 0;
    return unwatchFile(file, ...rest);
  };
  t.after(() => {
    fs.watchFile = watchFile;
    fs.unwatchFile = unwatchFile;
  });

  moveIn(root, cwd, 'missing/nested/new.txt', 'added');
  await eventually(() => occurred('add', 'missing/nested/new.txt'), 'new nested file', touch(cwd));
  const edit = rewriter(cwd, 'missing/nested/new.txt');
  edit();
  assert.ok(held.length > 0, 'the baseline stat of the new file is held');
  holding = false;
  for (const call of held.splice(0)) watchFile(...call);
  await eventually(() => occurred('change', 'missing/nested/new.txt'), 'file edit', edit);
  await watcher.close();
  assert.deepEqual(errors, []);
});

test('ignoreInitial still emits unlink for an unchanged preexisting file', { timeout: 6000 }, async t => {
  const cwd = fixture(t);
  write(cwd, 'existing.vue', 'component');
  const watcher = watch(cwd, { disableGlobbing: true, ignoreInitial: true, usePolling: true, interval: 20 });
  t.after(() => watcher.close());
  const events = [];
  watcher.on('all', (event, file) => events.push([event, file]));
  await once(watcher, 'ready');
  assert.deepEqual(events, []);
  fs.unlinkSync(path.join(cwd, 'existing.vue'));
  await eventually(() => events.some(([event, file]) => event === 'unlink' && file === path.join(cwd, 'existing.vue')), 'preexisting unlink');
});

test('unsupported and ambiguous glob inputs are rejected before watching', async t => {
  const cwd = fixture(t);
  const inputs = [
    'static/{1..9}/**/*.txt',
    'x{1..1000000000}.ts',
    'static/{é..ê}/*.txt',
    '{a,aa}'.repeat(30) + 'X',
    'static/{a,{b,c}}/*.txt',
    '{'.repeat(2000) + 'a,b' + '}'.repeat(2000),
    'foo/{bar,}/file.ts',
    '*a'.repeat(30) + 'X',
    '@(a|aa)'.repeat(30) + 'X',
    path.join(path.dirname(cwd), 'outside', '**', '*.txt'),
  ];
  for (const input of inputs) {
    const watcher = new FSWatcher({ cwd, usePolling: true });
    try { assert.throws(() => watcher.add(input), /DCloud|outside/); }
    finally { await watcher.close(); }
  }
  assert.throws(() => new FSWatcher({ cwd, ignored: '*a'.repeat(30) + 'X' }), /DCloud/);
});
