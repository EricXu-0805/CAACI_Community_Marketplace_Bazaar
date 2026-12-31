import { onUnmounted, ref } from 'vue'
import { useAuth } from './useAuth'
import { openCommunity, openCommunityBoard } from '../api/communityNavigation'

/** The H5 event pages share the community header's viewport and tab handoff. */
export function useEventHeader() {
  const { isLoggedIn, requireAuth } = useAuth()
  const search = ref('')
  const media = window.matchMedia('(min-width: 1024px)')
  const desktop = ref(media.matches)
  const onChange = (event: MediaQueryListEvent) => { desktop.value = event.matches }
  media.addEventListener('change', onChange)
  onUnmounted(() => media.removeEventListener('change', onChange))

  const home = () => openCommunity('home')
  const all = () => openCommunity('all')
  const submit = () => openCommunity('all', search.value)
  // The header's Join hands 'signup' on, for the sign-up tab; its Sign in hands nothing.
  const login = (mode?: unknown) => { requireAuth(undefined, 'navigateTo', undefined, mode) }
  return { desktop, search, isLoggedIn, home, all, submit, board: openCommunityBoard, login }
}
