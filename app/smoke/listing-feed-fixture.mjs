import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')

// Load the client as the neighbouring composable tests do, with its imports supplied.
function load(path, imports = {}) {
  const input = source(path)
    .replace(/^\s*\/\/ #ifndef H5\n[\s\S]*?^\s*\/\/ #endif\n/gm, '')
    .replaceAll('import.meta.env', 'env')
  const code = ts.transpileModule(input, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText
  const module = { exports: {} }
  new Function('module', 'exports', 'require', 'env', code)(
    module, module.exports, specifier => imports[specifier] || {}, {},
  )
  return module.exports
}

const campus = load('utils/campusTime.ts')
const details = load('utils/listingDetails.ts', { './campusTime': campus })
const ref = value => ({ value })

function ordered(rows, orders) {
  return [...rows].sort((a, b) => {
    for (const [field, ascending] of orders) {
      const comparison = a[field] < b[field] ? -1 : a[field] > b[field] ? 1 : 0
      if (comparison) return ascending ? comparison : -comparison
    }
    return 0
  })
}

/*
 * The table pages over its date-filtered rows; browse_listing_ids pages over
 * active, unhidden rows and leaves the date decision to the client. Both use
 * the request's order and offset. The database test covers the same contracts
 * with the real function; this fixture makes clock and preference changes exact.
 */
export function listingFeed(rows, { blocked = [], beforeRequest } = {}) {
  const calls = []
  const hiddenIds = ref(new Set())
  const blockedIds = ref(new Set(blocked))
  const supabase = {
    from(table) {
      assert.equal(table, 'items')
      const call = { table, steps: [] }
      calls.push(call)
      const chain = new Proxy({}, {
        get: (_, name) => name === 'then' ? (resolve, reject) => Promise.resolve().then(async () => {
          await beforeRequest?.(call)
          let selected = [...rows]
          const orders = []
          let offset = 0
          let limit = selected.length
          for (const [method, field, value] of call.steps) {
            if (method === 'select') continue
            if (method === 'eq') selected = selected.filter(row => row[field] === value)
            else if (method === 'in') selected = selected.filter(row => value.includes(row[field]))
            else if (method === 'gte') selected = selected.filter(row => row[field] >= value)
            else if (method === 'lte') selected = selected.filter(row => row[field] <= value)
            else if (method === 'order') orders.push([field, value.ascending])
            else if (method === 'range') { offset = field; limit = value - field + 1 }
            else if (method === 'limit') limit = field
            else if (method === 'or') {
              const date = /^listing_details->>(departure_date|available_to)\.is\.null,listing_details->>\1\.gte\.(\d{4}-\d{2}-\d{2})$/.exec(field)
              assert.ok(date, `unsupported date predicate: ${field}`)
              selected = selected.filter(row => row.listing_details?.[date[1]] == null
                || row.listing_details[date[1]] >= date[2])
            } else assert.fail(`unsupported table operation: ${method}`)
          }
          return { data: ordered(selected, orders).slice(offset, offset + limit), error: null }
        }).then(resolve, reject) : (...args) => { call.steps.push([name, ...args]); return chain },
      })
      return chain
    },
    async rpc(name, args) {
      assert.equal(name, 'browse_listing_ids')
      const call = { rpc: name, args }
      calls.push(call)
      await beforeRequest?.(call)
      assert.equal(args.before_created_in === null, args.before_id_in === null)
      if (args.sort_in !== 'latest') assert.equal(args.before_id_in, null)
      let selected = rows.filter(row => row.status === 'active'
        && !hiddenIds.value.has(row.id) && !blockedIds.value.has(row.user_id))
      if (args.category_in) selected = selected.filter(row => row.category === args.category_in)
      if (args.price_min_in != null) selected = selected.filter(row => row.price >= args.price_min_in)
      if (args.price_max_in != null) selected = selected.filter(row => row.price <= args.price_max_in)
      const sort = args.sort_in === 'latest' || args.sort_in === 'recommended' ? ['created_at', false]
        : args.sort_in === 'popular' ? ['view_count', false] : ['price', args.sort_in === 'price_asc']
      if (args.sort_in === 'latest') {
        assert.equal(args.offset_in, 0)
        if (args.before_created_in !== null) selected = selected.filter(row =>
          row.created_at < args.before_created_in
          || (row.created_at === args.before_created_in && row.id < args.before_id_in))
      }
      const start = args.sort_in === 'recommended' ? 0 : args.offset_in
      const limit = args.sort_in === 'recommended' ? 200 : args.limit_in
      return {
        data: ordered(selected, [sort, ['id', false]])
          .slice(start, start + limit)
          .map(row => ({ id: row.id, reason: 'recent' })),
        error: null,
      }
    },
  }
  const { useItems } = load('composables/useItems.ts', {
    vue: { ref },
    '../utils/campusTime': campus,
    '../utils/listingDetails': details,
    './useSupabase': { useSupabase: () => ({ supabase }) },
    './useDiscovery': { useDiscovery: () => ({ hiddenIds, loadHiddenItems: async () => {} }) },
    './useModeration': { useModeration: () => ({ blockedIds, ensureLoaded: async () => ({ ok: true }) }) },
    './useI18n': { useI18n: () => ({ t: key => key, lang: ref('en') }) },
    './accountScope': { onAccountTransition() {}, getActiveAccountId: () => 'viewer' },
    '../utils': { friendlyErrorMessage: error => String(error?.message || error) },
    '../utils/publicResource': { sanitizeItemResources: row => row },
  })
  return { ...useItems(), calls, hiddenIds, blockedIds }
}

// All three sorts place these rows in the same numbered order.
export function listingRows(count, sort, departure = () => null) {
  return Array.from({ length: count }, (_, index) => {
    const date = departure(index)
    return {
      id: `listing-${String(index).padStart(3, '0')}`, user_id: 'seller', status: 'active',
      category: date ? 'rideshare' : 'electronics',
      price: sort === 'price_desc' ? count - index : index,
      view_count: count - index, created_at: new Date(Date.UTC(2026, 11, 20) - index * 60_000).toISOString(),
      listing_details: date ? {
        kind: 'rideshare', origin: 'Illini Union', destination: 'Chicago ORD',
        departure_date: date, departure_time: '12:00', seats: 2,
        price_unit: 'person', time_zone: 'America/Chicago',
      } : null,
    }
  })
}
