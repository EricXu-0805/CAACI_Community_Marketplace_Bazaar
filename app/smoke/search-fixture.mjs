import { existsSync, readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { transformSync } from 'esbuild'
import { readPosts, searchPosts } from './posts-table.mjs'

const SRC = new URL('../src/', import.meta.url)

/**
 * Loads modules of src with what they import, as the web page has them. `given` stands in for files (by their path
 * under src, without .ts) and for packages.
 */
export function loader(given = {}, edit = code => code) {
  const loaded = {}
  return function load(name, from = '') {
    const path = name.startsWith('.') ? new URL(name, `file:///${from}`).pathname.slice(1) : name
    if (path in given) return given[path]
    if (path in loaded) return loaded[path]
    const file = [`${path}.ts`, `${path}/index.ts`].find(candidate => existsSync(new URL(candidate, SRC)))
    if (!file) throw new Error(`nothing stands in for ${path}`)
    const source = edit(readFileSync(new URL(file, SRC), 'utf8'), file)
      .replace(/^\s*\/\/ #ifndef H5\n[\s\S]*?^\s*\/\/ #endif\n/gm, '').replaceAll('import.meta.env', '({})')
    const { code } = transformSync(source, { loader: 'ts', format: 'cjs', supported: { 'dynamic-import': false } })
    const module = { exports: {} }
    new Function('module', 'exports', 'require', code)(module, module.exports, specifier => load(specifier, file))
    return loaded[path] = module.exports
  }
}

/** Waits for something the code under test does, for five seconds of the real clock at most. */
export async function until(condition) {
  const end = performance.now() + 5000
  while (!condition()) {
    if (performance.now() > end) throw new Error(`never: ${condition}`)
    await new Promise(resolve => setImmediate(resolve))
  }
}

/** Texts that mean something in an expression, in or=(), in LIKE or in SQL, and texts longer than anybody types. */
export const HOSTILE = [
  ...['"', '\\', '^', '(', '[', '%', '_', '*', '.', '|', '\u3001', 'e', 'x', '\u767c', '\ud83d\ude00', '\ud83c', '\u0000', '\u0001'].map(text => text.repeat(300)),
  '(a+)+$', '(a+)+$'.repeat(30), '[[:alpha:]]{1,255}', '***=a', '***:a', '(?i)a', '(?=a)', 'a{1', '\\m\\y\\1', '",id.gt.0,title.imatch."', '\'; select 1; --', '",)),or(("',
  'a.'.repeat(60), '1/2/3/4/5/6/7/8/9', '1\u67081\u65e5 '.repeat(20), 'shi'.repeat(33), '\u9078\u8ab2\u8eca\u7968'.repeat(40), Array.from({ length: 40 }, (_, i) => `word${i}x`).join(' '),
  Array.from({ length: 26 }, (_, i) => String.fromCharCode(97 + i)).join(' '), 'c++ '.repeat(40), '\u202e\u200b\ufeff',
  // An e goes out as a class of two, one of them three signs long in an address.
  ['be', 'ce', 'de'].map(text => text.repeat(16)).join(' '),
]

const ref = value => ({ value })
export const quiet = { addBreadcrumb() {}, captureException() {}, recordSearch() {} }
/** src/search with the word lists of the app. */
export const loadSearchModule = (sentry = quiet, edit) => loader({ 'utils/sentry': sentry, 'composables/useI18n': {}, vue: { ref } }, edit)

/** Answers of a server that the real supabase-js client asks. A request that is given up fails as a fetch does. */
function client(answer) {
  const calls = []
  const supabase = createClient('https://example.invalid', 'publishable', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      async fetch(input, init) {
        const address = String(input), call = { address, path: new URL(address).pathname.replace('/rest/v1/', ''), signal: init.signal, body: init.body && JSON.parse(init.body) }
        calls.push(call)
        const stopped = new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError'))))
        const { status = 200, ...body } = await Promise.race([answer(call), stopped])
        return new Response(JSON.stringify(body.data ?? body), { status, headers: { 'content-type': 'application/json' } })
      },
    },
  })
  return { supabase, calls }
}

/**
 * usePlaza over the posts of a test. `answer` may answer a request in the place of the table and of the function of
 * the server, or wait before it lets them. The function gives `found`, or what it finds among the rows.
 */
export function community({ rows = [], found, answer, blocked = [], user = null, file, edit } = {}) {
  const reports = [], measured = [], sentry = {
    ...quiet, captureException: (error, context) => reports.push([error, context]), recordSearch: (...numbers) => measured.push(numbers),
  }
  const { supabase, calls } = client(async call => (await answer?.(call)) ?? {
    data: call.path === 'posts' ? readPosts(rows, call.address) : call.path === 'rpc/search_community_posts' ? found ?? searchPosts(rows, call.body) : [],
  })
  const search = loadSearchModule(sentry)
  const currentUser = ref(user && { id: user })
  const load = loader({
    vue: { ref, shallowRef: ref }, 'utils/sentry': sentry,
    'search/load': { loadSearch: file ?? (async () => search('search')) },
    'composables/useSupabase': { useSupabase: () => ({ supabase }) },
    'composables/useAuth': { useAuth: () => ({ currentUser }) },
    'composables/useModeration': { useModeration: () => ({ blockedIds: ref(new Set(blocked)), ensureLoaded: async () => ({ ok: true }) }) },
    'composables/useI18n': { useI18n: () => ({ t: key => key, lang: ref('en') }) },
    'composables/useItems': {}, 'composables/useRestriction': {}, 'composables/useWechatSecCheck': {}, 'utils/contentSafety': {},
  }, edit)
  const { transitionAccount } = load('composables/accountScope')
  if (user) transitionAccount(user)
  return {
    ...load('composables/usePlaza').usePlaza(), calls, reports, measured,
    signOut() { currentUser.value = null; transitionAccount(null) },
  }
}

const holds = (row, term) => `${row.title}\n${row.title_i18n?.en ?? ''}\n${row.title_i18n?.zh ?? ''}\n${row.profile?.nickname ?? ''}\n${row.description_i18n?.en ?? ''}\n${row.description_i18n?.zh ?? ''}`.toLowerCase()
  .search(new RegExp(term.replace(/[.*+?^${}()|[\]]/g, '\\$&').replace(/(?<!\\)%/g, '[^]*').replace(/(?<!\\)_/g, '[^]'))) >= 0
/** The function of the market, but for its order: every row that holds a term, in a nickname too, as they stand. */
export const listed = rows => args => rows.filter(row => args.terms_in.some(term => holds(row, term))).slice(args.offset_in, args.offset_in + args.limit_in)

/** useItems over a function that answers a search of the market: `answer(args, name)` gives rows or an error. */
export function market({ answer = () => [], blocked = [], hidden = [], file } = {}) {
  const reports = [], measured = [], calls = []
  const sentry = { ...quiet, captureException: (error, context) => reports.push([error, context]), recordSearch: (...numbers) => measured.push(numbers) }
  const supabase = {
    async rpc(name, args) {
      calls.push({ name, args })
      const given = await answer(args, name)
      return Array.isArray(given) ? { data: given, error: null } : { data: null, error: given }
    },
  }
  const search = loadSearchModule(sentry)
  const load = loader({
    vue: { ref }, 'utils/sentry': sentry,
    'search/load': { loadSearch: file ?? (async () => search('search')) },
    'composables/useSupabase': { useSupabase: () => ({ supabase }) },
    'composables/useModeration': { useModeration: () => ({ blockedIds: ref(new Set(blocked)), ensureLoaded: async () => ({ ok: true }) }) },
    'composables/useDiscovery': { useDiscovery: () => ({ hiddenIds: ref(new Set(hidden)), loadHiddenItems: async () => {} }) },
    'composables/useI18n': { useI18n: () => ({ t: key => key, lang: ref('en') }) },
    'composables/useRestriction': {}, 'composables/useWechatSecCheck': {}, 'utils/contentSafety': {},
  })
  return { ...load('composables/useItems').useItems(), calls, reports, measured, transitionAccount: load('composables/accountScope').transitionAccount }
}
