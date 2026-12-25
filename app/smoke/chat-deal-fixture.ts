import { type Page } from '@playwright/test'
import { BUYER, SELLER, ITEM, CONV, listingFixture } from './listing-trust-fixture'

export async function dealFixture(page: Page, options: {
  lang?: 'zh' | 'en'; owner?: boolean; kind?: string; category?: string
  direct?: boolean; deleted?: boolean; accepted?: boolean
} = {}) {
  const f = await listingFixture(page, {
    lang: options.lang, owner: options.owner,
    item: { category: options.category || 'housing', listing_type: options.kind || 'sell' },
  })
  const buyer = { ...f.seller, id: BUYER, nickname: 'Buyer' }
  const row = {
    id: CONV, item_id: options.direct || options.deleted ? null : ITEM,
    is_direct: !!options.direct, buyer_id: BUYER, seller_id: SELLER,
    buyer, seller: f.seller, item: options.direct || options.deleted ? null : f.item,
    created_at: '2027-01-12T17:00:00Z', last_message_at: '2027-01-12T17:00:00Z',
  }
  await page.route('**/rest/v1/conversations?**', route => {
    const single = (route.request().headers().accept || '').includes('vnd.pgrst.object')
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(single ? row : [row]) })
  })
  await page.route('**/rest/v1/offers?**', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify(options.direct ? [] : [{
      id: '55555555-5555-4555-8555-555555555555', conversation_id: CONV, item_id: ITEM,
      from_user: BUYER, to_user: SELLER, price: 75, status: options.accepted === false ? 'pending' : 'accepted',
      parent_offer_id: null, note: null, created_at: '2027-01-12T17:00:00Z',
      updated_at: '2027-01-12T17:01:00Z', expires_at: '2027-01-13T17:00:00Z',
    }]),
  }))
  return { ...f, buyer, row }
}
