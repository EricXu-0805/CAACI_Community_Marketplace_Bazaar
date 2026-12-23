import { useSupabase, platformFetch } from './useSupabase'
import { isAccountRequestCurrent, type AccountRequestToken } from './accountScope'
import { compressImage, detectImageMimeType } from '../utils'
import { waitForChatVideoReview } from '../api/chatVideoReview'
import { CHAT_MEDIA_BUCKET, validChatMediaPath } from '../utils/chatMedia'
import { preferredSupabasePublicKey } from '../utils/supabaseKeys'
// #ifdef MP-WEIXIN
import { uploadMiniChatPhoto } from '../api/miniChatPhoto'
// #endif

const TYPES: Record<string,string> = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm'}
export function useChatMedia() {
  const { supabase } = useSupabase()
  async function upload(file: string, type: 'image'|'video', conversationId: string, messageId: string, token: AccountRequestToken): Promise<string> {
    const current = () => { if (!isAccountRequestCurrent(token)) throw new Error('account_changed') }
    current()
    // #ifdef H5
    const source = type === 'image' ? await compressImage(file, {entryPoint:'chat',maxLongEdge:1600,quality:0.86}) : file
    current()
    const response = await platformFetch(source)
    const blob = await response.blob()
    const mime = type === 'image' ? await detectImageMimeType(blob) : blob.type
    if (!TYPES[mime] || !mime.startsWith(`${type}/`)) throw new Error('chat_media_invalid_file')
    if (!blob.size || blob.size > (type === 'image' ? 5 : 20)*1024*1024) throw new Error('chat_media_too_large')
    const path = `items/${token.userId}/${conversationId}/${messageId}.${TYPES[mime]}`
    if (!validChatMediaPath(path,type,token.userId,conversationId,messageId)) throw new Error('chat_media_invalid_reference')
    const { data: { session } } = await supabase.auth.getSession()
    current()
    if (!session?.access_token || session.user.id !== token.userId) throw new Error('account_changed')
    const apikey = preferredSupabasePublicKey(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, import.meta.env.VITE_SUPABASE_ANON_KEY)
    if (!apikey) throw new Error('chat_media_platform_unavailable')
    try {
      const result = await supabase.storage.from(CHAT_MEDIA_BUCKET).upload(path,blob,{contentType:mime,cacheControl:'0',upsert:false})
      if (result.error) throw result.error
      current()
      if (type === 'video' && import.meta.env.VITE_CHAT_VIDEO_REVIEW_ENABLED === 'true') await waitForChatVideoReview(path, token)
      current()
      return path
    } catch (error) {
      // No message can reference this candidate before upload returns. As on
      // mini-program, cleanup uses the initiating bearer, never account B's.
      try {
        await platformFetch(`${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/${CHAT_MEDIA_BUCKET}`, {
          method: 'DELETE',
          headers: { apikey, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefixes: [path] }),
        })
      } catch { /* The existing orphan collector retries abandoned uploads. */ }
      throw error
    }
    // #endif
    // #ifdef MP-WEIXIN
    if (type === 'image' && import.meta.env.VITE_WECHAT_CHAT_PHOTOS_ENABLED === 'true') {
      return await uploadMiniChatPhoto(file, conversationId, messageId, token)
    }
    if (type === 'video' && import.meta.env.VITE_WECHAT_CHAT_VIDEOS_ENABLED === 'true') {
      return await uploadMiniChatPhoto(file, conversationId, messageId, token, 'video')
    }
    // #endif
    // #ifndef H5
    throw new Error('chat_media_platform_unavailable')
    // #endif
  }
  return { upload }
}
