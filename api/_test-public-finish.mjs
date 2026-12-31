// Refuses what finish_public_content_translation refuses, so that a worker test
// cannot pass with an English text the database would not take.
export function finishPublicContent({ english_in: english, failure_in: failure }) {
  if (failure !== null) {
    if (!['provider_unavailable', 'invalid_translation'].includes(failure)) throw new Error('invalid_translation_failure')
    return true
  }
  if (!english?.trim() || [...english].length > 8000 || Buffer.byteLength(english) > 32000 || /[㐀-鿿ぁ-ヿ가-힣]/.test(english)) {
    throw new Error('invalid_english_content')
  }
  return true
}
