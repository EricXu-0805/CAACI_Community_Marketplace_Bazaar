import type { ImageDim } from '../types'

/**
 * Replace successful local uploads in place. Failed photos alone are omitted, or with
 * keepFailed stay where they were as local files, for a form that will try them again.
 */
export function mergeListingImages(
  selected: string[],
  selectedDimensions: ImageDim[],
  uploaded: { urls: string[]; dims: ImageDim[]; sourceIndices: number[] },
  keepFailed = false,
): { images: string[]; imageDimensions: ImageDim[] } {
  const images: string[] = []
  const imageDimensions: ImageDim[] = []
  const uploadedBySource = new Map(uploaded.sourceIndices.map((source, result) => [source, result]))
  let localIndex = 0
  for (const [index, source] of selected.entries()) {
    let url = source
    let dim = selectedDimensions[index]
    if (!source.startsWith('http')) {
      const result = uploadedBySource.get(localIndex++)
      if (result !== undefined) {
        url = uploaded.urls[result]
        dim = uploaded.dims[result]
      } else if (!keepFailed) continue
    }
    images.push(url)
    imageDimensions.push(dim && dim.w > 0 && dim.h > 0 ? dim : { w: 0, h: 0 })
  }
  return { images, imageDimensions }
}
