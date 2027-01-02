import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { computed, ref } from 'vue'

// Run the shipped restoration, sheet and send functions together, with explicitly released reads.
const page = readFileSync(new URL('../../src/pages/plaza/index.vue', import.meta.url), 'utf8')
const script = page.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1]
const ast = ts.createSourceFile('plaza.ts', script, ts.ScriptTarget.ES2022, true)
const declared = name => ast.statements.find(node => ts.isVariableStatement(node)
  && node.declarationList.declarations.some(declaration => declaration.name.getText(ast) === name))
// The page's own note of the reply a returned draft answered, and the flag its Send button shows
// while that reply is still being looked up. A page that keeps no such flag shows nothing: held()
// answers false for it.
assert.ok(declared('returnedReplyTo'), 'missing returnedReplyTo')
const state = ['returnedReplyTo', 'replyTargetPending'].map(declared).filter(Boolean)
// The page's own name in front of a reply and its count against the limit of what is sent.
for (const name of ['replyPrefix', 'replyOver']) {
  assert.ok(declared(name), `missing ${name}`)
  state.push(declared(name))
}
const MAX_COMMENT = Number(readFileSync(new URL('../../src/utils/contentSafety.ts', import.meta.url), 'utf8')
  .match(/export const MAX_COMMENT = (\d+)/)[1])
const names = [
  'reopenReplySheet', 'openComments', 'loadCommentSheet', 'retryComments', 'restoreReplyTarget', 'closeComments',
  'onSubmitComment',
]
const compiled = ts.transpileModule([
  ...state.map(node => node.getText(ast)),
  ...names.map(name => {
    const fn = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
    assert.ok(fn, `missing ${name}`)
    return fn.getText(ast)
  }),
].join('\n'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText

export const UPDATE = { id: 'update', user_id: 'author', locked_at: null }
export const DRAFT = { kind: 'reply', postId: UPDATE.id, text: 'A saved reply', replyToId: 'answered' }
export const ANSWERED = { id: 'answered', user_id: 'answerer', profile: { nickname: 'Author' } }
export const bounded = { timeout: 4000 }
export function held() {
  let release, requested
  const asked = new Promise(resolve => { requested = resolve })
  const answer = new Promise(resolve => { release = resolve })
  return { asked, release, read: () => { requested(); return answer } }
}

export function fixture() {
  const h = {
    reads: [], dialogs: [], toasts: [], created: [],
    moderation: async () => ({ ok: true }),
    post: async () => UPDATE,
    replies: async () => [ANSWERED],
  }
  const currentUser = ref({ id: 'reader' })
  const token = { userId: 'reader' }
  const scope = {
    // Vue's own, so that what the page computes follows what it keeps exactly as it does in the app.
    ref, computed,
    currentUser, posts: ref([]), blockedIds: ref(new Set()),
    plazaAccountEpoch: 0, commentSheetEpoch: 0,
    commentingPost: ref(null), commentText: ref(''), replyTo: ref(null),
    comments: ref([]), loadingComments: ref(false), commentsError: ref(false),
    // How far back the sheet's replies go (D-71 W1). The replies here are fewer than a page, so the
    // read that shows them is the whole list.
    earlierComments: ref('end'), showNewestComments: (list, rows) => { list.comments.value = rows },
    replyFailed: ref(false), failedReply: null,
    commentSubmitting: ref(false), expandedReplies: ref(new Set()),
    inputFocused: ref(false), replyRestricted: ref(false), commentDialogOpener: null,
    awaitAuthReady: async () => {},
    captureAccountRequest: () => token,
    isAccountRequestCurrent: candidate => candidate === token && currentUser.value?.id === token.userId,
    // A reply kept in this browser (D-75 item 2): nothing is kept here.
    keepToken: null, readKept: () => null, writeKept() {}, boxChangedBy: null,
    ensureBlockedLoaded: () => h.moderation(),
    fetchPost: id => { h.reads.push(id); return h.post() },
    fetchComments: () => h.replies(),
    activeElement: () => null, addPostToHistory() {},
    // What Send needs besides the sheet. Each reply it writes is kept as the page hands it over:
    // the update, the text, the thread it goes under and the reply it answers.
    requireAuth: () => true, hasVisibleText: text => text.trim() !== '',
    createComment: async (postId, text, parentId, replyToId) => {
      h.created.push({ postId, text, parentId: parentId ?? null, replyToId: replyToId ?? null })
      return { id: `created-${h.created.length}`, post_id: postId, content: text }
    },
    mutationCommitState: () => null, friendlyErrorMessage: error => String(error?.message),
    lang: ref('en'), commentListEpoch: 0, MAX_COMMENT,
    t: key => key,
    uni: {
      showToast: value => h.toasts.push(value),
      showModal: value => h.dialogs.push(value),
      setClipboardData() {},
    },
  }
  const handlers = new Function(...Object.keys(scope), `${compiled}
    return {
      restore: reopenReplySheet, open: openComments, close: closeComments,
      send: onSubmitComment, readAgain: retryComments,
      held: () => (typeof replyTargetPending === 'undefined' ? false : replyTargetPending.value),
      changeAccount() {
        plazaAccountEpoch += 1
        currentUser.value = { id: 'other-reader' }
        closeComments()
      },
    }
  `)(...Object.values(scope))
  return Object.assign(h, scope, handlers)
}
