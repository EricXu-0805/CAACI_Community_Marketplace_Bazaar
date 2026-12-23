const ITEM_IMAGE_PUBLIC_MARKER = '/storage/v1/object/public/item-images/'
const ITEM_IMAGE_RENDER_MARKER = '/storage/v1/render/image/public/item-images/'

/**
 * Convert one of our public/rendered item image URLs back to the object path
 * accepted by Supabase Storage.  The ownership check is deliberately local:
 * callers must never be able to turn an arbitrary URL into another user's
 * delete target, even if a future bucket policy is accidentally widened.
 */
export function ownedItemImagePath(url: string, userId: string, expectedOrigin: string): string | null {
  if (!url || !userId || !expectedOrigin) return null

  try {
    const parsed = new URL(url)
    const storageOrigin = new URL(expectedOrigin).origin
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      parsed.origin !== storageOrigin
    ) return null

    const marker = parsed.pathname.includes(ITEM_IMAGE_PUBLIC_MARKER)
      ? ITEM_IMAGE_PUBLIC_MARKER
      : parsed.pathname.includes(ITEM_IMAGE_RENDER_MARKER)
        ? ITEM_IMAGE_RENDER_MARKER
        : ''
    if (!marker) return null

    const encodedPath = parsed.pathname.slice(parsed.pathname.indexOf(marker) + marker.length)
    const path = decodeURIComponent(encodedPath)
    const segments = path.split('/')
    if (
      segments.length < 3 ||
      segments.some(segment => !segment || segment === '.' || segment === '..' || segment.includes('\0')) ||
      segments[0] !== 'items' ||
      segments[1] !== userId
    ) {
      return null
    }
    return path
  } catch {
    return null
  }
}

export function ownedItemImagePaths(
  urls: Array<string | null | undefined>,
  userId: string,
  expectedOrigin: string,
): string[] {
  return [...new Set(
    urls
      .map(url => ownedItemImagePath(url || '', userId, expectedOrigin))
      .filter((path): path is string => !!path),
  )]
}

/*
 * D-69: a member may upload 60 photos an hour and keep 250 objects and 250 MB. The trigger on
 * storage.objects refuses the next one with SQLSTATE 54000. By its public source, Storage then
 * answers HTTP 500 with `database error, code: 54000` and keeps the trigger's own text to
 * itself, so the client can tell that a limit was reached and not which one. The three texts
 * are recognised as well, in case they do arrive. The same trigger's other refusals (22023: a
 * path, a type, a size) are about one file and are not limits.
 */
const UPLOAD_LIMIT = /^storage_boundary:(?:object_quota|hourly_rate|byte_quota)$|\bcode: 54000\b/

/**
 * The error to throw when Storage refused an upload for one of those limits; null for any other
 * answer. Accepts the supabase-js error, a bare message, or a Storage JSON body.
 */
export function uploadLimitRefusal(value: unknown): Error | null {
  let error: any = value
  if (typeof error === 'string' && error.charAt(0) === '{') {
    try { error = JSON.parse(error) } catch { return null }
  }
  const message = typeof error === 'string' ? error : error?.message
  if (error?.code !== '54000' && !(typeof message === 'string' && UPLOAD_LIMIT.test(message))) return null
  return Object.assign(new Error('storage_upload_limit'), { code: '54000' })
}
