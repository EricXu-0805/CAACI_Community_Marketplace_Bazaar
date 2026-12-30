/*
 * What PostgREST answers to a read of `posts`, for rows a test holds in memory: the filters, the order and the paging
 * that the community feed and its search ask for. Anything else throws, so a new filter cannot go unnoticed. Node
 * tests put this behind the real supabase-js, browser specs behind a route.
 */
const valueOf = (row, column) => column.split(/->>|->|\./).reduce((value, key) => value?.[key], row)

const OPERATORS = {
  eq: (value, asked) => String(value) === asked,
  gte: (value, asked) => value !== null && value >= asked,
  lt: (value, asked) => value !== null && value < asked,
  is: (value, asked) => String(value ?? null) === asked,
  in: (value, asked) => asked.slice(1, -1).split(',').includes(String(value)),
  // ~* of PostgreSQL. The expressions of the search mean the same to both engines.
  imatch: (value, asked) => value != null && new RegExp(asked, 'i').test(value),
}
function holds(column, condition) {
  const not = condition.startsWith('not.'), [, name, asked] = /^(\w+)\.([^]*)$/.exec(not ? condition.slice(4) : condition) ?? []
  if (!OPERATORS[name]) throw new Error(`unsupported condition: ${column}=${condition}`)
  return row => OPERATORS[name](valueOf(row, column), asked) !== not
}

/** or=(a.eq.1,and(b.lt.2,or(c.imatch."x|y",d.is.null))) */
function anyOf(text) {
  let at = 0
  const list = every => {
    const tests = []
    if (text[at++] !== '(') throw new Error(`not a list: ${text.slice(at - 1)}`)
    do {
      const group = /^(and|or)(?=\()/.exec(text.slice(at))
      if (group) { at += group[0].length; tests.push(list(group[0] === 'and')) } else {
        const [all, column, name, quoted, bare] = /^([\w>-]+)\.(\w+)\.(?:"([^"\\]*)"|([^,()"]*))/.exec(text.slice(at)) ?? []
        if (!all) throw new Error(`unsupported condition: ${text.slice(at)}`)
        at += all.length
        tests.push(holds(column, `${name}.${quoted ?? bare}`))
      }
    } while (text[at++] === ',')
    if (text[at - 1] !== ')') throw new Error(`not closed: ${text}`)
    return row => (every ? tests.every(test => test(row)) : tests.some(test => test(row)))
  }
  const test = list(false)
  if (at !== text.length) throw new Error(`more than a list: ${text}`)
  return test
}

/** The rows for one address, in its order, cut to its page. */
export function readPosts(rows, address) {
  const asked = new URL(address).searchParams
  let found = [...rows]
  for (const [name, value] of asked) {
    if (['select', 'order', 'limit', 'offset', 'post_items.order'].includes(name)) continue
    // Without !inner the condition would empty the author and keep the post.
    if (name.startsWith('profile.') && !asked.get('select').includes('posts_user_id_fkey!inner(')) throw new Error('author read without !inner')
    found = found.filter(name === 'or' ? anyOf(value) : holds(name, value))
  }
  const orders = (asked.get('order') ?? '').split(',').filter(Boolean).map(part => part.split('.'))
  found.sort((a, b) => {
    for (const [column, direction] of orders) {
      const [x, y] = [a[column], b[column]]
      if (x !== y) return (x < y ? -1 : 1) * (direction === 'desc' ? -1 : 1)
    }
    return 0
  })
  const offset = Number(asked.get('offset') ?? 0)
  return found.slice(offset, asked.has('limit') ? offset + Number(asked.get('limit')) : undefined)
}

/** A term between % and % as ILIKE reads it: a backslash before a sign makes it mean itself. */
const inside = term => new RegExp(term.replace(/\\([^])|([%_])|[.*+?^${}()|[\]\\]/g, (sign, meant, wild) => meant ? meant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : wild === '%' ? '[^]*' : wild ? '[^]' : `\\${sign}`), 'i')
const DAY = 86_400_000

/**
 * What search_community_posts answers for rows a test holds in memory, after its last definition under
 * supabase/migrations: the first eight terms, inside the title, the text or the nickname of the author, under its
 * filters and in its order. It also takes what is spelt nearly like a term, which is left out here: every row given
 * here the function gives too.
 */
export function searchPosts(rows, { terms_in, sort_in = 'recent', limit_in = 20, offset_in = 0, category_in = null, region_in = 'cu' }) {
  const terms = terms_in.slice(0, 8).filter(term => term.trim()).map(term => inside(term.slice(0, 100)))
  const rank = row => Math.max(0, ...terms.map(term => Math.max(
    term.test(row.title ?? '') ? 0.6 : 0, term.test(row.content ?? '') ? 0.4 : 0, term.test(row.profile?.nickname ?? '') ? 0.5 : 0)))
  const since = days => new Date(Date.now() - days * DAY).toISOString()
  const found = rows.filter(row => row.status === 'active' && row.region === region_in && (category_in === null || row.category === category_in)
    && (sort_in !== 'hot' || row.created_at >= since(14))
    && (sort_in !== 'unanswered' || (row.title != null && row.answered_at == null && row.created_at >= since(30))) && rank(row) > 0)
  const keys = row => [Number(row.is_pinned), rank(row), sort_in === 'hot' ? row.like_count + row.comment_count : 0, sort_in === 'active' ? row.last_activity_at : '', row.created_at, row.id]
  found.sort((a, b) => {
    const [x, y] = [keys(a), keys(b)], at = x.findIndex((key, i) => key !== y[i])
    return at < 0 ? 0 : x[at] < y[at] ? 1 : -1
  })
  const offset = Math.max(0, offset_in)
  return found.slice(offset, offset + Math.max(1, Math.min(limit_in, 100)))
}

/**
 * The search is a file of its own, and the page waits five seconds for it before it asks the server alone. With this
 * before the first typed search, a slow machine has the file before the clock of a case starts.
 */
export const withSearch = page => page.evaluate(async file => { await import(file) }, '/src/search/index.ts')

/** Whether an address is one of a search, which reads topics by their words or by the nickname of their author. */
export const searchesPosts = address => {
  const { pathname, searchParams } = new URL(address)
  return pathname.endsWith('/rest/v1/posts') && [...searchParams.values()].some(value => /(?:^|\.)imatch\./.test(value))
}
/** Whether a search's address asks for a topic with this title. */
export const asksForTitle = (address, title) =>
  !new URL(address).searchParams.has('profile.nickname') && readPosts([{ title, content: '', status: 'active', region: 'cu' }], address).length > 0
