import { isAccountRequestCurrent, onAccountTransition, type AccountRequestToken } from './accountScope'
import { readAccountPrivateStorage, writeAccountPrivateStorage } from '../api/accountLocalPrivacy'

// Text a member typed but did not send (a reply, a rating) stays in this
// browser for the account that typed it, like the topic draft. The storage key
// is account-private, so sign-out and another account erase it; when storage
// cannot be used, this tab's memory answers instead. Forms left with Back live
// in memory only.
export interface KeptInput { text: string; replyToId?: string | null; stars?: number; rateeId?: string }
type Row = KeptInput & { id: string }
const KEY = 'kept_input_v1', MAX_ROWS = 20
let memory: Row[] = [], stored = true
const forms = new Map<string, unknown>()
onAccountTransition(() => { memory = []; stored = true; forms.clear() })

function rows(): Row[] {
  const kept = readAccountPrivateStorage<unknown>(KEY, [])
  return stored && kept.allowed && Array.isArray(kept.value) ? kept.value : memory
}

export function readKept(token: AccountRequestToken | null, id: string): KeptInput | null {
  return isAccountRequestCurrent(token) ? rows().find(row => row.id === id) ?? null : null
}

export function writeKept(token: AccountRequestToken | null, id: string, input: KeptInput | null): void {
  if (!isAccountRequestCurrent(token)) return
  const others = rows().filter(row => row.id !== id)
  memory = input ? [{ ...input, id }, ...others].slice(0, MAX_ROWS) : others
  stored = writeAccountPrivateStorage(KEY, memory)
}

export function leaveForm(token: AccountRequestToken | null, id: string, form: unknown): void {
  if (isAccountRequestCurrent(token)) forms.set(id, form)
}

export function takeLeftForm<T>(token: AccountRequestToken | null, id: string): T | null {
  if (!isAccountRequestCurrent(token) || !forms.has(id)) return null
  const form = forms.get(id) as T
  forms.delete(id)
  return form
}
