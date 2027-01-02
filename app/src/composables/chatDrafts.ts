import { isAccountRequestCurrent, onAccountTransition, type AccountRequestToken } from './accountScope'
import type { Message } from '../types'

export interface ChatDraft {
  text: string
  reply: Pick<Message, 'content' | 'message_type'> | null
}

// The fields of an offer or meeting sheet that was not sent, by sheet: the
// conversation and `:offer`, `:meetup`, `:counter:<offer>`, `:reschedule:<meeting>`
// or `:reschedule-accepted:<meeting>`.
export type ProposalFields = Record<string, string>

// Private text only lives in this tab's memory. An account boundary erases it,
// including sign-out and forced reauthentication of the same account.
const drafts = new Map<string, ChatDraft>()
const proposals = new Map<string, ProposalFields>()
onAccountTransition(() => {
  drafts.clear()
  proposals.clear()
})

function copy(draft: ChatDraft): ChatDraft {
  return { text: draft.text, reply: draft.reply ? { ...draft.reply } : null }
}

export function readChatDraft(token: AccountRequestToken | null, conversationId: string): ChatDraft | null {
  if (!isAccountRequestCurrent(token)) return null
  const draft = drafts.get(conversationId)
  return draft ? copy(draft) : null
}

export function writeChatDraft(token: AccountRequestToken | null, conversationId: string, draft: ChatDraft): void {
  if (!conversationId || !isAccountRequestCurrent(token)) return
  if (!draft.text && !draft.reply) drafts.delete(conversationId)
  else drafts.set(conversationId, copy(draft))
}

export function readProposal(token: AccountRequestToken | null, id: string): ProposalFields | null {
  if (!isAccountRequestCurrent(token)) return null
  const fields = proposals.get(id)
  return fields ? { ...fields } : null
}

export function writeProposal(token: AccountRequestToken | null, id: string, fields: ProposalFields | null): void {
  if (!id || !isAccountRequestCurrent(token)) return
  if (fields) proposals.set(id, { ...fields })
  else proposals.delete(id)
}

// A sheet open anywhere, also in a thread mounted after the send (Back to the inbox and in again), hears what was stored.
type ProposalSentListener = (id: string, fields: ProposalFields) => void
const sentListeners = new Set<ProposalSentListener>()

export function onProposalSent(listener: ProposalSentListener): () => void {
  sentListeners.add(listener)
  return () => { sentListeners.delete(listener) }
}

// Stored: each open sheet of that id is told first (it closes while it still holds what was sent), then what was sent is
// no longer kept, unless a sheet opened again meanwhile holds other fields.
export function proposalSent(token: AccountRequestToken | null, id: string, fields: ProposalFields): void {
  if (!id || !isAccountRequestCurrent(token)) return
  for (const listener of [...sentListeners]) listener(id, fields)
  const kept = proposals.get(id)
  if (kept && Object.keys(fields).every(key => fields[key] === kept[key])) proposals.delete(id)
}
