const ACCOUNT_GATE_PAGES = new Set([
  'pages/suspended/index',
  'pages/reconsent/index',
  'pages/profile-recovery/index',
  'pages/onboarding/index',
  'pages/welcome/index',
  'pages/login/index',
])

// The chat page, and the inbox with its two-column view, are the pages on
// which an open conversation is actually on screen.
const CHAT_PAGES = new Set([
  'pages/chat/index',
  'pages/messages/index',
])

function frontRoute(): string | undefined {
  const pages = getCurrentPages() as Array<{ route?: string }>
  return pages[pages.length - 1]?.route
}

// Keep listeners and unread state live while account flows own the screen.
// Only unsolicited incoming-message and notification prompts use this gate.
export function currentPageAllowsIncomingPrompts(): boolean {
  try {
    const route = frontRoute()
    return !!route && !ACCOUNT_GATE_PAGES.has(route)
  } catch {
    return false
  }
}

// A conversation left open under another page is not being read.
export function currentPageShowsChat(): boolean {
  try {
    const route = frontRoute()
    return !!route && CHAT_PAGES.has(route)
  } catch {
    return false
  }
}
