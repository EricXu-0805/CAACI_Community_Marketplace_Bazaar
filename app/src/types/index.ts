import type { PostCategory } from '../utils/communityPost'
import type { ListingDetails } from '../utils/listingDetails'
// ============================================
// CAACI Marketplace - Type Definitions
// ============================================

export type ItemCategory =
  | 'furniture'
  | 'electronics'
  | 'clothing'
  | 'books'
  | 'housing'
  | 'vehicles'
  | 'daily'
  | 'food'
  | 'rideshare'
  | 'other'

export type ItemCondition = 'new' | 'like_new' | 'good' | 'fair' | 'defective'

export type ItemStatus = 'active' | 'reserved' | 'sold' | 'deleted'

export type MessageType = 'text' | 'image' | 'video'

// ============================================
// Database row types
// ============================================

export interface Profile {
  id: string
  phone: string | null
  email: string | null
  email_digest_opt_out?: boolean
  wechat_openid: string | null
  nickname: string
  avatar_url: string
  bio: string
  location: string
  uid?: string
  status_text?: string | null
  status_emoji?: string | null
  is_illini_verified?: boolean
  avg_rating?: number
  rating_count?: number
  tos_version?: string | null
  consented_at?: string | null
  onboarded_at?: string | null
  campus_area?: string | null
  trust_score?: number
  shadow_banned?: boolean
  suspension_level?: number
  suspended_until?: string | null
  warning_count?: number
  created_at: string
  updated_at: string
}

export interface Rating {
  id: string
  rater_id: string
  ratee_id: string
  item_id: string
  stars: number
  comment: string | null
  created_at: string
  rater?: Profile
}

export interface ImageDim {
  w: number
  h: number
}

export type OfferStatus = 'pending' | 'accepted' | 'declined' | 'countered' | 'expired' | 'cancelled'

export interface Offer {
  id: string
  conversation_id: string
  item_id: string | null
  from_user: string
  to_user: string
  price: number
  status: OfferStatus
  parent_offer_id: string | null
  note: string | null
  expires_at: string
  created_at: string
  updated_at: string
}

/** Minimum private attribution data returned only to the current item owner. */
export interface ItemSaleCandidate {
  offer_id: string
  conversation_id: string
  counterparty_id: string
  counterparty_name: string
  agreed_price: number
  accepted_at: string
}

/** Guarded per-account answer; non-parties receive eligible=false and no identity. */
export interface TransactionRatingEligibility {
  eligible: boolean
  ratee_id: string | null
  ratee_nickname: string | null
  already_rated: boolean
}

export type MeetupStatus = 'pending' | 'accepted' | 'declined' | 'rescheduled' | 'expired'

export interface Meetup {
  id: string
  conversation_id: string
  item_id: string | null
  from_user: string
  to_user: string
  spot: string
  meet_at: string
  status: MeetupStatus
  parent_meetup_id: string | null
  note: string | null
  expires_at: string
  created_at: string
  updated_at: string
}

export interface Post {
  title?: string | null
  category?: PostCategory | null
  id: string
  user_id: string
  content: string
  images: string[]
  image_dimensions?: ImageDim[]
  content_i18n?: Record<string, string> | null
  source_lang?: string | null
  is_official: boolean
  is_pinned: boolean
  like_count: number
  comment_count: number
  status: 'active' | 'deleted' | 'hidden'
  created_at: string
  updated_at: string
  /** Time of the latest reply, or of the post itself (P3.1). */
  last_activity_at?: string
  /** First reply from somebody other than the author; null while unanswered. */
  answered_at?: string | null
  /** Shown in "Start here"; official posts only. */
  is_featured?: boolean
  /** Set while replies are closed. */
  locked_at?: string | null
  /** When the author last changed the text or the board; only a topic's own page reads it. */
  edited_at?: string | null
  profile?: Profile
  liked_by_me?: boolean
  post_items?: Array<{
    // user_id comes with every item the API reads back; a composer placeholder has none.
    item: Pick<Item, 'id' | 'title' | 'title_i18n' | 'price' | 'images' | 'image_dimensions' | 'status' | 'listing_type'>
      & Partial<Pick<Item, 'user_id'>>
    display_order: number
  }>
}

export interface PostComment {
  id: string
  post_id: string
  user_id: string
  content: string
  content_i18n?: Record<string, string> | null
  parent_comment_id: string | null
  like_count?: number
  created_at: string
  profile?: Profile
  reply_to_name?: string | null
  liked_by_me?: boolean
}

export interface Item {
  discovery_reason?: 'interest' | 'recent'
  listing_details?: ListingDetails | null
  id: string
  user_id: string
  title: string
  description: string
  title_i18n?: Record<string, string> | null
  description_i18n?: Record<string, string> | null
  source_lang?: string | null
  price: number
  category: ItemCategory
  condition: ItemCondition
  status: ItemStatus
  listing_type?: 'sell' | 'wanted'
  location: string
  location_verified?: boolean
  location_checked_at?: string | null
  images: string[]
  image_dimensions?: ImageDim[]
  view_count: number
  favorite_count?: number
  negotiable?: boolean
  created_at: string
  updated_at: string
  // Joined fields
  profile?: Profile
}

export interface Conversation {
  /** General private chat; false for listing threads, including deleted items. */
  is_direct?: boolean
  id: string
  item_id: string | null
  buyer_id: string
  seller_id: string
  last_message_at: string
  created_at: string
  is_unread_buyer?: boolean
  is_unread_seller?: boolean
  is_pinned_buyer?: boolean
  is_pinned_seller?: boolean
  is_muted_buyer?: boolean
  is_muted_seller?: boolean
  item?: Item
  buyer?: Profile
  seller?: Profile
  last_message?: Message
}

export interface Message {
  id: string
  conversation_id: string
  sender_id: string
  content: string
  message_type: MessageType
  is_read: boolean
  created_at: string
  // Joined fields
  sender?: Profile
  // Client-only optimistic-send flags (never persisted). A just-sent message
  // renders immediately as _pending, then reconciles to the real row on
  // success or flips to _failed (tap to retry) on a transient error.
  _pending?: boolean
  _failed?: boolean
  /** Refused for an account restriction: terminal, never retried (D-49). */
  _refused?: boolean
}

export interface Favorite {
  id: string
  user_id: string
  item_id: string
  created_at: string
  item?: Item
}
