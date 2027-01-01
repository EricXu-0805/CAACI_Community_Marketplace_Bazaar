import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

/*
 * D-69 U6: a Save of the listing editor whose answer was lost is not somebody else's edit.
 *
 * The UPDATE is sent with the version the page loaded. When it is stored and its answer never
 * arrives, the next Save is refused for a stale version, the page reads the listing again, finds
 * it different from what it loaded and reports that the listing "changed elsewhere". The change
 * was the page's own.
 *
 * The whole script of pages/publish/edit.vue runs here, opened and driven through its own
 * handlers, with the real useItems behind it and a server that keeps one listing, its version and
 * the objects in the bucket. The server can store an UPDATE and then lose the answer.
 */
const require = createRequire(import.meta.url)
const Vue = require('vue')
const compiler = require('@vue/compiler-sfc')
const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')

/* uni-app conditional compilation as the H5 compiler applies it (restricted-account-actions.test.mjs). */
function platform(input) {
  const enabled = [true]
  const out = []
  for (const line of input.split('\n')) {
    const d = line.match(/^\s*(?:\/\/|<!--|\/\*)\s*#(ifdef|ifndef|endif)\b\s*([\w-]*)/)
    if (!d) { if (enabled.at(-1)) out.push(line); continue }
    if (d[1] === 'endif') { enabled.pop(); continue }
    const on = d[2] === 'H5'
    enabled.push(enabled.at(-1) && (d[1] === 'ifdef' ? on : !on))
  }
  assert.equal(enabled.length, 1, 'unbalanced platform directives')
  return out.join('\n')
}

const ORIGIN = 'https://storage.invalid'
const OWNER = 'owner-a'
const ITEM = 'item-1'
const publicUrl = path => `${ORIGIN}/storage/v1/object/public/item-images/${path}`
const stored = name => publicUrl(`items/${OWNER}/${name}`)
const inert = () => new Proxy({}, {
  get: (target, key) => key === '__esModule' ? true : (target[key] ??= () => undefined),
})

/* CommonJS evaluation with explicit mocks; any other import is an inert stub. */
function loadModule(path, mocks = {}, globals = {}) {
  const input = platform(source(path)).replaceAll('import.meta.env', '__env')
  const js = ts.transpileModule(input, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText
  const module = { exports: {} }
  const req = spec => Object.hasOwn(mocks, spec) ? mocks[spec] : spec === 'vue' ? Vue : inert()
  new Function('module', 'exports', 'require', '__env', ...Object.keys(globals), js)(
    module, module.exports, req, { VITE_SUPABASE_URL: ORIGIN }, ...Object.values(globals))
  return module.exports
}
const mutation = loadModule('api/mutationCommit.ts')
const { mergeListingImages } = loadModule('utils/listingImages.ts')

/*
 * jsonb hands the keys of an object back in its own order (shorter first, then by byte), whatever
 * order they were written in. A photo's { w, h } therefore comes back as { h, w }.
 */
const jsonb = value => Array.isArray(value) ? value.map(jsonb)
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value)
      .sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0))
      .map(key => [key, jsonb(value[key])]))
    : value
const JSONB_COLUMNS = ['image_dimensions', 'listing_details', 'title_i18n', 'description_i18n']
// A value as it crosses the wire.
const wire = value => JSON.parse(JSON.stringify(value))

/* One listing, its version, and the objects of the bucket. */
function fakeServer(row) {
  const s = {
    row: { ...row }, version: 0,
    // What happens to the answers of the next UPDATEs: 'after' loses the answer of an UPDATE
    // that was stored, 'before' loses the request itself.
    lose: [], paused: [],
    updates: [], uploads: [], failing: new Set(), created: [], removed: [],
  }
  const bump = () => { s.version += 1; s.row.updated_at = `2026-12-01T00:00:${String(s.version).padStart(2, '0')}+00:00` }
  const read = () => {
    const view = wire(s.row)
    for (const column of JSONB_COLUMNS) view[column] = jsonb(view[column])
    return view
  }
  bump()
  // An edit made from another device.
  s.elsewhere = changes => { Object.assign(s.row, changes); bump() }
  s.holdNextUpdate = () => {
    const started = Promise.withResolvers()
    const resume = Promise.withResolvers()
    s.paused.push({ started, resume })
    return { started: started.promise, release: () => resume.resolve() }
  }
  const items = () => {
    let payload = null
    const filters = {}
    const chain = {
      select: () => chain,
      update: value => { payload = value; return chain },
      eq: (column, value) => { filters[column] = value; return chain },
      single: async () => ({ data: read(), error: null }),
      maybeSingle: async () => {
        const fate = s.lose.shift()
        const matched = Object.entries(filters).every(([column, value]) => s.row[column] === value)
        if (fate !== 'before') {
          s.updates.push({ payload: wire(payload), stored: matched })
          if (matched) { Object.assign(s.row, wire(payload)); bump() }
        }
        const paused = s.paused.shift()
        if (paused) {
          paused.started.resolve()
          await paused.resume.promise
        }
        if (fate === 'before' || fate === 'after') throw new TypeError('Failed to fetch')
        return { data: matched ? read() : null, error: null }
      },
    }
    return chain
  }
  s.supabase = {
    from: table => { assert.equal(table, 'items'); return items() },
    auth: { getSession: async () => ({ data: { session: { user: { id: OWNER }, access_token: 'token' } } }) },
    storage: {
      from: bucket => ({
        getPublicUrl: path => ({ data: { publicUrl: `${ORIGIN}/storage/v1/object/public/${bucket}/${path}` } }),
        upload: async (path, blob) => {
          s.uploads.push(blob.file)
          if (s.failing.has(blob.file)) return { error: new Error('upload failed') }
          s.created.push(publicUrl(path))
          return { error: null }
        },
        remove: async paths => { s.removed.push(...paths); return { error: null } },
      }),
    },
  }
  return s
}

/* The real useItems on its H5 path, the way restricted-account-actions.test.mjs loads it. */
function realItems(server, account, reported) {
  return loadModule('composables/useItems.ts', {
    './useSupabase': { useSupabase: () => ({ supabase: server.supabase }) },
    './accountScope': account,
    './useRestriction': { assertWritesAllowed: () => {} },
    './useI18n': { useI18n: () => ({ t: key => key, lang: Vue.ref('en') }) },
    './useModeration': { useModeration: () => ({ ensureLoaded: async () => ({ ok: true }), blockedIds: Vue.ref(new Set()) }) },
    './useDiscovery': { useDiscovery: () => ({ hiddenIds: Vue.ref(new Set()), loadHiddenItems: async () => {} }) },
    './useWechatSecCheck': { mpTextGate: async () => {}, mpImageCheck: async () => {} },
    '../api/mutationCommit': mutation,
    '../utils/suspension': loadModule('utils/suspension.ts'),
    '../utils/itemStorage': loadModule('utils/itemStorage.ts'),
    '../utils/sentry': { captureException: (_error, context) => { reported.push(context?.tags?.source) } },
    '../utils': {
      compressImage: async file => file,
      getImageDimensions: async () => ({ w: 800, h: 600 }),
      storedImageDimensions: dims => dims,
      detectImageMimeType: async () => 'image/jpeg',
      friendlyErrorMessage: error => String(error?.message),
      expandSearch: value => [value],
    },
    '../utils/contentSafety': {
      checkContent: () => ({ ok: true }), isLocalDuplicate: () => false, clearLocalDuplicate: () => {},
      remoteModerate: async () => ({ flagged: false, categories: [] }),
    },
    '../utils/publicResource': {
      assertPublicMediaWrite: () => {}, assertI18nWrite: () => {}, sanitizeItemResources: item => item,
    },
    '../utils/listingDetails': { listingDetailsError: () => null, listingDetailsText: () => '' },
    // The H5 path reads a picked file back through fetch before it uploads the bytes.
  }, { fetch: async file => ({ blob: async () => ({ size: 10, file }) }) }).useItems()
}

/*
 * The page's own script, run as written: its imports are handed in, everything else in it is the
 * page's. What a name stands for when the test does not care is an inert stub.
 */
function editPage(h) {
  const path = 'pages/publish/edit.vue'
  let body = compiler.parse(platform(source(path)), { filename: path }).descriptor.scriptSetup.content
  const ast = ts.createSourceFile(path, body, ts.ScriptTarget.Latest, true)
  const imported = []
  for (const node of ast.statements.filter(ts.isImportDeclaration).reverse()) {
    const clause = node.importClause
    if (clause && !clause.isTypeOnly) {
      if (clause.name) imported.push(clause.name.text)
      for (const element of clause.namedBindings?.elements ?? []) if (!element.isTypeOnly) imported.push(element.name.text)
    }
    body = body.slice(0, node.getStart(ast)) + body.slice(node.getEnd())
  }
  const token = { userId: OWNER }
  const account = {
    captureAccountRequest: () => token, isAccountRequestCurrent: candidate => candidate === token,
    getActiveAccountId: () => OWNER,
    onAccountTransition: listener => { h.switchAccount = listener; return () => {} },
  }
  const items = realItems(h.server, { ...account, onAccountTransition: () => () => {} }, h.reported)
  const provided = {
    ref: Vue.ref, reactive: Vue.reactive, computed: Vue.computed, watch: Vue.watch, onUnmounted: () => {},
    // The page is opened the way the router opens it: onLoad with the id, then onShow.
    onLoad: hook => { h.load = hook }, onShow: hook => { h.show = hook },
    onHide: hook => { h.hide = hook }, onUnload: () => {},
    useAuth: () => ({
      currentUser: Vue.ref({ id: OWNER }), requireAuth: () => true, awaitAuthReady: async () => 'authenticated',
    }),
    useI18n: () => ({ t: key => key, lang: Vue.ref('en') }),
    stopIfRestricted: () => false, authoredLang: () => 'en',
    useLocation: () => ({
      detectLocation: async () => ({ ok: false, reason: 'cancelled' }), cancelDetection: () => {},
      detecting: Vue.ref(false), phase: Vue.ref('idle'),
    }),
    useStreetVerification: () => Vue.ref(null),
    useItems: () => items,
    useTranslate: () => ({ translateItemContent: async () => ({ title_i18n: {}, description_i18n: {} }) }),
    ...mutation, mergeListingImages,
    friendlyErrorMessage: error => String(error?.message),
    navigateBackOr: () => { h.left += 1 }, PUBLISHABLE_CATEGORIES: ['other'],
    hasVisibleText: text => text.trim() !== '', DIALOG_WARN: '',
    createLeaveDialog: loadModule('utils/leaveDialog.ts').createLeaveDialog,
    captureException: (_error, context) => { h.reported.push(context?.tags?.source) },
    emptyListingDetailForm: () => ({}), hasCategoryDetails: () => false, listingDetailsFromForm: () => null,
    listingDetailsError: () => null, listingDetailFormFromValue: () => ({}),
    mpChromeVars: () => ({}), ...account,
  }
  const uni = {
    showToast: toast => { h.toasts.push(toast.title) }, hideToast: () => {}, switchTab: () => {},
    showModal: modal => modal.success?.({ confirm: true }),
    chooseImage: picker => picker.success({ tempFilePaths: h.picked.splice(0) }),
  }
  // The page waits a moment after a Save before it leaves; here that moment is over at once.
  const setTimeout = callback => { callback(); return 0 }
  const js = ts.transpileModule(body, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  }).outputText
  return new Function(...imported, 'uni', 'setTimeout', 'clearTimeout',
    `${js}\nreturn { onSubmit, chooseImage, removeImage, form, imageList, editReady }`,
  )(...imported.map(name => provided[name] ?? (() => undefined)), uni, setTimeout, () => {})
}

// Settles when the page has loaded the listing. Subscribed before the page is asked to load it.
function loaded(h) {
  return new Promise(resolve => {
    if (h.page.editReady.value) return resolve()
    const stop = Vue.watch(h.page.editReady, ready => { if (ready) { stop(); resolve() } }, { flush: 'sync' })
  })
}

async function open(row) {
  const h = { server: fakeServer(row), toasts: [], reported: [], picked: [], left: 0 }
  h.page = editPage(h)
  h.load({ id: row.id })
  const ready = loaded(h)
  h.show()
  await ready
  // Pick photos in the page's own picker.
  h.pick = (...files) => { h.picked.push(...files); h.page.chooseImage() }
  // The Save button. Resolves when the page has finished with it.
  h.save = () => h.page.onSubmit()
  // What Save answered with, from the given Save on.
  h.said = (from = 0) => h.toasts.slice(from)
  // Objects uploaded here that the listing does not use and that nobody asked Storage to remove.
  h.stranded = () => h.server.created.filter(url => !h.server.row.images.includes(url)
    && !h.server.removed.map(publicUrl).includes(url))
  return h
}

const listing = (images = [stored('first.jpg')]) => ({
  id: ITEM, user_id: OWNER, status: 'active', listing_type: 'sell',
  title: 'Desk', description: 'Oak, 120 cm', price: 45, category: 'other', condition: 'good',
  location: '', negotiable: false, listing_details: null,
  images, image_dimensions: images.map(() => ({ w: 800, h: 600 })),
  title_i18n: { en: 'Desk', zh: 'zh title' }, description_i18n: { en: 'Oak, 120 cm' }, source_lang: 'en',
})
const LOST = 'Failed to fetch'
// A page that never finishes loading fails its test instead of holding the run.
const bounded = { timeout: 4000 }

test('a Save whose answer was lost is not reported as a change made elsewhere', bounded, async () => {
  const h = await open(listing())
  h.page.form.title = 'Desk with drawers'
  h.server.lose.push('after')
  await h.save()
  assert.equal(h.server.row.title, 'Desk with drawers', 'the first Save was stored')
  assert.deepEqual(h.said(), [LOST])
  assert.equal(h.left, 0, 'the page stays open')

  await h.save()
  assert.deepEqual(h.said(1), ['publish.updated'])
  assert.equal(h.left, 1)
  // Stored and lost; refused for its stale version; sent again with the version read back.
  assert.deepEqual(h.server.updates.map(update => update.stored), [true, false, true])
  assert.equal(h.server.row.title, 'Desk with drawers')
})

test('a change made elsewhere is still a conflict and is not overwritten', bounded, async () => {
  const h = await open(listing())
  h.server.elsewhere({ description: 'Changed on another device' })
  h.page.form.title = 'Desk with drawers'
  await h.save()
  assert.deepEqual(h.said(), ['publish.editConflict'])
  assert.deepEqual(h.server.updates.map(update => update.stored), [false])
  assert.deepEqual([h.server.row.title, h.server.row.description], ['Desk', 'Changed on another device'])
})

test('a change made elsewhere after a lost Save is still a conflict and is not overwritten', bounded, async () => {
  const h = await open(listing())
  h.page.form.title = 'Desk with drawers'
  h.server.lose.push('after')
  await h.save()
  h.server.elsewhere({ description: 'Changed on another device' })
  await h.save()
  assert.deepEqual(h.said(1), ['publish.editConflict'])
  assert.deepEqual(h.server.updates.map(update => update.stored), [true, false])
  assert.equal(h.server.row.description, 'Changed on another device')
})

test('a photo added by a lost Save is sent again by its URL and is not uploaded twice', bounded, async () => {
  const h = await open(listing())
  h.pick('blob:second')
  h.server.lose.push('after')
  await h.save()
  const [added] = h.server.created
  assert.deepEqual(h.page.imageList.value, [stored('first.jpg'), added], 'the form holds what was uploaded')

  await h.save()
  assert.deepEqual(h.said(1), ['publish.updated'])
  assert.deepEqual(h.server.uploads, ['blob:second'])
  assert.deepEqual(h.server.row.images, [stored('first.jpg'), added])
  assert.deepEqual(h.server.removed, [], 'a photo in use is never removed')
  assert.deepEqual(h.stranded(), [])
})

test('a photo removed by a lost Save leaves Storage once the next Save is confirmed', bounded, async () => {
  const h = await open(listing([stored('first.jpg'), stored('second.jpg')]))
  h.page.removeImage(1)
  h.server.lose.push('after')
  await h.save()
  assert.deepEqual(h.server.removed, [], 'nothing is removed while the Save is unconfirmed')

  await h.save()
  assert.deepEqual(h.said(1), ['publish.updated'])
  assert.deepEqual(h.server.row.images, [stored('first.jpg')])
  assert.deepEqual(h.server.removed, [`items/${OWNER}/second.jpg`])
})

for (const [fate, outcome] of [['after', 'was stored'], ['before', 'never arrived']]) {
  test(`a photo uploaded by a lost Save that ${outcome}, then taken out again, does not stay behind`, bounded, async () => {
    const h = await open(listing())
    h.pick('blob:second')
    h.server.lose.push(fate)
    await h.save()
    h.page.removeImage(1)

    await h.save()
    assert.deepEqual(h.said(1), ['publish.updated'])
    assert.deepEqual(h.server.row.images, [stored('first.jpg')])
    assert.deepEqual(h.server.uploads, ['blob:second'])
    assert.deepEqual(h.stranded(), [])
    assert.ok(!h.server.removed.includes(`items/${OWNER}/first.jpg`), 'the photo in use is never removed')
  })
}

test('a photo that failed to upload in a lost Save stays in the form and is tried again', bounded, async () => {
  const h = await open(listing())
  h.pick('blob:second', 'blob:third')
  h.server.failing.add('blob:third')
  h.server.lose.push('after')
  await h.save()
  h.server.failing.clear()

  await h.save()
  assert.deepEqual(h.said(1), ['publish.updated'])
  assert.deepEqual(h.server.uploads, ['blob:second', 'blob:third', 'blob:third'])
  assert.equal(h.server.row.images.length, 3)
  assert.deepEqual(h.stranded(), [])
})

test('a title put back after a lost Save has its translation seeded again', bounded, async () => {
  const h = await open(listing())
  h.page.form.title = 'Desk with drawers'
  h.server.lose.push('after')
  await h.save()
  assert.deepEqual(h.server.row.title_i18n, { en: 'Desk with drawers' })
  h.page.form.title = 'Desk'

  await h.save()
  assert.deepEqual(h.said(1), ['publish.updated'])
  assert.deepEqual([h.server.row.title, h.server.row.title_i18n], ['Desk', { en: 'Desk' }])
})

test('a lost Save of the price alone leaves the translations as they were (control)', bounded, async () => {
  const h = await open(listing())
  h.page.form.price = '40'
  h.server.lose.push('after')
  await h.save()
  await h.save()
  assert.equal(h.server.row.price, 40)
  assert.deepEqual(h.server.row.title_i18n, { en: 'Desk', zh: 'zh title' })
  assert.ok(h.server.updates.every(update => !('title_i18n' in update.payload)))
})

// What a lost Save sent is the page's own for that load only. In each case below somebody else
// then makes the very change that Save had asked for, and the page has no claim on it any more.
test('what a lost Save sent is forgotten when the account changes and the page loads again', bounded, async () => {
  const h = await open(listing())
  h.page.form.title = 'Desk with drawers'
  h.server.lose.push('before')
  await h.save()
  h.switchAccount()
  await loaded(h)
  h.server.elsewhere({ title: 'Desk with drawers' })
  h.page.form.price = '40'

  await h.save()
  assert.deepEqual(h.said(1), ['publish.editConflict'])
  assert.deepEqual([h.server.row.title, h.server.row.price], ['Desk with drawers', 45])
})

test('what a lost Save sent is forgotten once a later Save is confirmed', bounded, async () => {
  const h = await open(listing())
  h.page.form.title = 'Desk with drawers'
  h.server.lose.push('before')
  await h.save()
  h.page.form.title = 'Oak desk'
  await h.save()
  assert.deepEqual(h.said(1), ['publish.updated'])
  h.server.elsewhere({ title: 'Desk with drawers' })
  h.page.form.price = '40'

  await h.save()
  assert.deepEqual(h.said(2), ['publish.editConflict'])
  assert.deepEqual([h.server.row.title, h.server.row.price], ['Desk with drawers', 45])
})

for (const fate of ['after', undefined]) {
  test(`uploaded photos survive hide/show before a ${fate ? 'lost' : 'successful'} Save response`, bounded, async () => {
    const h = await open(listing())
    h.pick('blob:second')
    h.server.lose.push(fate)
    const response = h.server.holdNextUpdate()
    const first = h.save()
    await response.started
    h.hide()
    h.show()
    response.release()
    await first

    await h.save()
    assert.equal(h.said().at(-1), 'publish.updated')
    assert.deepEqual(h.server.uploads, ['blob:second'])
    assert.deepEqual(h.stranded(), [])
    assert.deepEqual(h.server.removed, [], 'the stored photo stays referenced')
  })
}

test('an old rejection cannot restore a forgotten Save after account reset and reload', bounded, async () => {
  const h = await open(listing())
  h.page.form.title = 'Desk with drawers'
  h.server.lose.push('before')
  const response = h.server.holdNextUpdate()
  const first = h.save()
  await response.started
  h.switchAccount()
  await loaded(h)
  response.release()
  await first
  h.server.elsewhere({ title: 'Desk with drawers' })
  h.page.form.price = '40'

  await h.save()
  assert.deepEqual(h.said(), ['publish.editConflict'])
  assert.equal(h.server.row.price, 45, 'the external edit is not overwritten')
})

test('an old rejection cannot invalidate a reloaded text baseline', bounded, async () => {
  const h = await open(listing())
  h.page.form.title = 'Desk with drawers'
  h.server.lose.push('before')
  const response = h.server.holdNextUpdate()
  const first = h.save()
  await response.started
  h.switchAccount()
  await loaded(h)
  response.release()
  await first
  h.page.form.price = '40'

  await h.save()
  assert.equal(h.server.row.price, 40)
  assert.deepEqual(h.server.row.title_i18n, { en: 'Desk', zh: 'zh title' })
})

for (const fate of ['before', 'after']) {
  test(`a terminal conflict removes only unreferenced photos carried from a ${fate} lost Save`, bounded, async () => {
    const h = await open(listing())
    h.pick('blob:second')
    h.server.lose.push(fate)
    await h.save()
    h.server.elsewhere({ description: 'Changed on another device' })

    await h.save()
    assert.equal(h.said().at(-1), 'publish.editConflict')
    assert.deepEqual(h.stranded(), [])
    for (const url of h.server.row.images) {
      assert.ok(!h.server.removed.map(publicUrl).includes(url), 'a referenced photo is retained')
    }
  })
}

// The listing is sold or deleted elsewhere while a lost Save's photos wait for an answer. The page
// stops trying; the photo the listing never took has no owner left, and the one it took stays.
for (const status of ['sold', 'deleted']) {
  test(`a listing ${status} elsewhere after a lost Save keeps none of its unused photos`, bounded, async () => {
    const h = await open(listing())
    h.pick('blob:second')
    h.server.lose.push('after')
    await h.save()
    h.pick('blob:third')
    h.server.lose.push('before')
    await h.save()
    const [second, third] = h.server.created
    assert.deepEqual(h.server.row.images, [stored('first.jpg'), second], 'the first lost Save was stored')
    h.server.elsewhere({ status })

    await h.save()
    assert.equal(h.said().at(-1), 'publish.itemNotEditable')
    assert.deepEqual(h.server.removed.map(publicUrl), [third], 'the photo the listing never used is removed')
    assert.deepEqual(h.stranded(), [])
  })
}
