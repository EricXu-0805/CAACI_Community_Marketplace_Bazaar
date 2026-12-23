import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// Run the shipped restoration, sheet and send functions together, with explicitly released reads.
const page = readFileSync(new URL('../../src/pages/plaza/index.vue', import.meta.url), 'utf8')
const script = page.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1]
const ast = ts.createSourceFile('plaza.ts', script, ts.ScriptTarget.ES2022, true)
const names = [
  'reopenReplySheet', 'openComments', 'loadCommentSheet', 'retryComments', 'restoreReplyTarget', 'closeComments',
  'onSubmitComment',
]
const compiled = ts.transpileModule(names.map(name => {
  const fn = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
  assert.ok(fn, `missing ${name}`)
  return fn.getText(ast)
}).join('\n'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText

const ref = value => ({ value })
export const UPDATE = { id: 'update', user_id: 'author', locked_at: null }
export const DRAFT = { kind: 'reply', postId: UPDATE.id, text: 'A saved reply', replyToId: 'answered' }
export const ANSWERED = { id: 'answered', profile: { nickname: 'Author' } }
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
    currentUser, posts: ref([]), blockedIds: ref(new Set()),
    plazaAccountEpoch: 0, commentSheetEpoch: 0,
    commentingPost: ref(null), commentText: ref(''), replyTo: ref(null),
    comments: ref([]), loadingComments: ref(false), commentsError: ref(false),
    replyFailed: ref(false), failedReply: null, returnedReplyTo: null,
    commentSubmitting: ref(false), expandedReplies: ref(new Set()),
    inputFocused: ref(false), replyRestricted: ref(false), commentDialogOpener: null,
    awaitAuthReady: async () => {},
    captureAccountRequest: () => token,
    isAccountRequestCurrent: candidate => candidate === token && currentUser.value?.id === token.userId,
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
    lang: ref('en'), commentListEpoch: 0,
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
      changeAccount() {
        plazaAccountEpoch += 1
        currentUser.value = { id: 'other-reader' }
        closeComments()
      },
    }
  `)(...Object.values(scope))
  return Object.assign(h, scope, handlers)
}
