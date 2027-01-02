/*
 * Client-side pre-publish content safety.
 *
 * This is the FIRST of multiple layers. It blocks obvious garbage before
 * it hits the network, gives users actionable feedback ("contains
 * disallowed terms"), and keeps Supabase rate-limit counters from
 * burning on abuse attempts.
 *
 * It is NOT a trust boundary — every check here is replayed server-side
 * by the moderation hook. Never rely on this alone for safety.
 *
 * Every rule here has to be one content_moderation_check also makes. A rule
 * only the client has refuses text the database would accept, and the user
 * cannot work around it — the screen says no and no edit makes it yes.
 * Sharing contact details is allowed as of 2026-09-03, so the phone, email,
 * WeChat and QQ rules are gone from both sides. Links stay: a shortener is a
 * phishing vector, not a way to reach somebody.
 *
 * Layers (cheapest first):
 *   1. Length & whitespace sanity
 *   2. Normalization (NFKC fold, invisible-character strip)
 *   3. Sensitive-word trie (Chinese + English, homoglyph-normalized)
 *   4. URL shortener / suspicious-TLD heuristics
 *
 * All checks return a `SafetyResult` — never throw — so callers can
 * decide whether to hard-block or just warn.
 */

import { BASE_URL } from '../config/runtime'
import { readBoundedJson } from '../api/responseBody'
import { EVENT_INVISIBLE, hasVisibleText } from './communityEvents'
import {
  captureAccountRequest,
  getActiveAccountId,
  isAccountRequestCurrent,
  type AccountRequestToken,
} from '../composables/accountScope'

export type SafetyCategory =
  | 'ok'
  | 'too_short'
  | 'too_long'
  | 'sensitive_word'
  | 'suspicious_link'
  | 'qr_image'
  | 'spam_pattern'
  | 'invisible_only'

export interface SafetyResult {
  ok: boolean
  category: SafetyCategory
  reason?: string
  matched?: string[]
  action: 'allow' | 'warn' | 'block'
}

const OK: SafetyResult = { ok: true, category: 'ok', action: 'allow' }

/* ---------- 1. Length ---------- */

const MIN_POST_LEN = 1
const MAX_POST_LEN = 2000
const MAX_ITEM_TITLE = 120
const MAX_ITEM_DESC = 3000
export const MAX_COMMENT = 1000
const MAX_MESSAGE = 4000

/* ---------- 2. Normalization ---------- */

/* Homoglyph / obfuscation folding — collapse common evasion tricks into
   canonical ASCII. Kept in lockstep with the DB content_moderation_normalize
   (migration 089): NFKC folds full-width digits/letters/＠/． to ASCII in
   one step, then a wide invisible-formatting set (soft hyphen, word joiner,
   variation selectors, …) that would otherwise split keywords invisibly is
   stripped, then whitespace/punct, then lowercase. */
function normalize(s: string): string {
  if (!s) return ''
  return fold(s)
    .replace(/[　\s\-_.+,。，、]/g, '')
}

/* normalize() before spaces and separators go: NFKC, invisible characters
   out, lowercase. A long Latin word is confirmed in this copy of the text. */
function fold(s: string): string {
  const invisible = /[\u00AD\u034F\u061C\u180E\u200B-\u200F\u2060-\u2064\u206A-\u206F\uFEFF\uFE00-\uFE0F]/g
  return s.normalize('NFKC').replace(invisible, '').toLowerCase()
}

export function isReservedNickname(raw: string): boolean {
  const containsNames = [
    '\u7ad9\u52a1', '\u7ad9\u52d9', '\u5b98\u65b9', '\u7ba1\u7406\u5458',
    '\u7ba1\u7406\u54e1', '\u5ba2\u670d', 'caaci', 'cornfieldteam',
    'cornfieldofficial', 'illinimarket',
  ]
  const wholeNames = [
    '\u7389\u7c73\u5730', 'cornfield', 'admin', 'administrator',
    'moderator', 'official', 'support', 'staff',
  ]
  function nicknameKey(value: string): string {
    let key = normalize(value)
      .replace(/([\u3400-\u4dbf\u4e00-\u9fff])[^0-9a-zA-Z\u3400-\u4dbf\u4e00-\u9fff]+(?=[\u3400-\u4dbf\u4e00-\u9fffa-zA-Z])/g, '$1')
      .replace(/([a-zA-Z])[^0-9a-zA-Z\u3400-\u4dbf\u4e00-\u9fff]+(?=[\u3400-\u4dbf\u4e00-\u9fff])/g, '$1')
      .normalize('NFD').replace(/\p{M}/gu, '')
      .replace(/[^\p{L}\p{Nd}\p{Script=Han}]/gu, '')
    if (/[a-z\u00c0-\u02af\u1d00-\u1dbf\u1e00-\u1eff\u2c60-\u2c7f\ua720-\ua7ff\uab30-\uab6f]/.test(key)
      && /[\u0370-\u03ff\u0400-\u052f]/.test(key)) {
      const lookalikes = '\u0430\u0432\u0441\u0501\u0435\u04bb\u0456\u0458\u043a\u04cf\u043c\u043d\u043e\u0440\u0455\u0442\u0443\u0445'
        + '\u03b1\u03b2\u03f2\u03b5\u03b7\u03b9\u03f3\u03ba\u03bc\u03bd\u03bf\u03c1\u03c4\u03c5\u03c7\u03f5\u03c2\u03c3\u03b4'
      const latin = 'abcdehijklmhopstyx' + 'abcenijkmnoptuxeccd'
      key = [...key].map(letter => {
        const index = lookalikes.indexOf(letter)
        return index < 0 ? letter : latin.charAt(index)
      }).join('')
    }
    return key.replace(/0/g, 'o').replace(/[1l]/g, 'i')
  }
  const key = nicknameKey(raw)
  return containsNames.some(name => key.includes(nicknameKey(name)))
    || wholeNames.some(name => key === nicknameKey(name))
}

/* ---------- 3. Sensitive-word seed list ----------
   Compact baseline — political buckets intentionally small; extend via
   Supabase `moderation_keywords` table in Security-B. All entries
   normalized through `normalize()` to match obfuscated variants. */

/* Every word here is one content_moderation_check refuses standing alone:
   scripts/moderation-client-keyword-drift.test.mjs asks the real function,
   with the lexicon the migration chain seeds. Sixteen words only this list
   carried came off in D-69 (U2). A line in \u escapes is a line changed
   since then: new lines in this file are ASCII. */
const SENSITIVE_WORDS_ZH = [
  '\u4ee3\u5199', '\u4ee3\u8003', '\u5237\u5355', '\u5237\u8d5e', '\u5237\u7c89',
  '招嫖', '援交', '一夜情', '约炮',
  // gambling; betting
  '\u8d4c\u535a', '\u535a\u5f69',
  // 发票 came off in 20260903023000: it is the word for a receipt, so it
  // refused 带发票 / 有发票吗？ — routine in Chinese secondhand listings.
  '办证', '假证', '假币',
  '\u5957\u73b0', '\u9ed1\u6237',
  // Currency exchange (compliance: unlicensed money transmission / laundering).
  // Conservative multi-char phrases only — never bare 美元/人民币/dollar, which
  // would block legit price mentions. Migration 071's seed, except the bare
  // exchange-rate word, which 20261230202314 turned off as an everyday word.
  '\u6362\u6c47', '\u5916\u6c47', '\u5957\u6c47', '\u7092\u6c47', '\u6362\u7f8e\u5143', '\u6362\u7f8e\u91d1', '\u6362\u7f8e\u5200', '\u6362\u4eba\u6c11\u5e01', '\u6362rmb', '\u6362\u8f6f\u59b9\u5e01',
  '兑换美元', '兑换美金', '兑换人民币', '兑换外汇', '美元换人民币', '人民币换美元', '美金换人民币', '人民币换美金',
  '买美元', '卖美元', '买人民币', '卖人民币', '兑美元', '兑美金', '兑人民币',
  // crystal meth; ecstasy
  '\u51b0\u6bd2', '\u6447\u5934\u4e38',
  '枪支', '弹药',
  // crossing a border illegally
  '\u5077\u6e21',
  // one insult, spelled two ways; the second ends in a Latin b
  '\u50bb\u903c', '\u50bbb',
  // a longer wording of the first; it stays refused beside the ordinary surroundings below
  '\u4eba\u66ff\u4ee3\u5199',
]

const SENSITIVE_WORDS_EN = [
  'onlyfans', 'porn',
  // 'weed' is four characters, so it matches on word boundaries and refuses
  // "Weed killer, half bottle" and "Weeding tool". The database does not carry it.
  'cocaine', 'meth',
  'gun sale',
  'fake id', 'ghostwriter', 'contract cheating', 'assignment for you',
  'loan shark',
  'currency exchange', 'exchange currency', 'money exchange', 'foreign exchange', 'forex',
  'buy usd', 'sell usd', 'buy rmb', 'sell rmb',
  'casino',
  // 'bitch' is five characters, so it takes the substring branch against the
  // space-stripped text: "a bit cheaper" normalizes to "abitcheaper", which
  // contains it. Every price negotiation on the site was refused as profanity.
  // 20260901071645 left it out of the database for this exact class of reason
  // and seeded shorter, boundary-matchable words instead.
  'fuck you', 'fuck off', 'asshole', 'kill yourself', 'kys',
]

/*
 * Two-tier matching (mirrors DB content_moderation_check, migration 049):
 * short pure-ASCII words substring-matched against the space-stripped
 * normalization false-positive everywhere ('meth' ⊂ "method", 'anal' ⊂
 * "analysis"), so they require word boundaries against the raw text
 * instead. CJK + longer words keep the obfuscation-resistant substring.
 */
const SHORT_LATIN = /^[a-z0-9]{1,4}$/

/*
 * Third tier, for a Latin word of five or more letters or digits. Finding it
 * in the space-stripped text is what catches `c.a.s.i.n.o`, but the stripping
 * also joins ordinary neighbours: "for example" holds `forex`. So such a hit
 * only counts once it is confirmed in fold(), where spaces and separators are
 * still in place, by the rule content_moderation_check confirms with (D-69
 * item 1 b). The word has to start the text or follow a character that is not
 * a letter or digit, and then either
 *   (1) run on with nothing but separators between its letters, whatever
 *       comes after it (`casinos`, `fakeid`; where the word itself has a
 *       space, spaces count there too, as in `FAKE  ID`), or
 *   (2) run on with spaces or separators between its letters and end where
 *       no letter or digit follows (`only fans`, `c a s i n o`).
 * What this gives up: the word glued behind another letter or digit
 * (`cryptocasino`), and the spaced form with a letter right after it
 * (`ghost writers`).
 */
const LATIN_SEPARATORS = '[-._,\\u3002\\uFF0C\\u3001]*'
const LATIN_GAPS = '[-._,\\u3002\\uFF0C\\u3001\\s]*'
// Split by a space these two are everyday words ("the hero in", "for
// ex-roommate"), so the database confirms them by (1) alone, and so does this.
const JOINED_ONLY = ['heroin', 'forex']

/* The pattern that confirms a hit on one word, or '' for a word that needs none. */
function latinConfirmation(word: string): string {
  const letters = word.replace(/ /g, '')
  if (!/^[a-z0-9 ]+$/.test(word) || letters.length < 5) return ''
  const joined = word.replace(/[a-z0-9](?=[a-z0-9])/g, `$&${LATIN_SEPARATORS}`).replace(/ +/g, LATIN_GAPS)
  const spaced = `${letters.replace(/[a-z0-9](?=[a-z0-9])/g, `$&${LATIN_GAPS}`)}(?![a-z0-9])`
  return `(?:^|[^a-z0-9])(?:${JOINED_ONLY.includes(letters) ? joined : `${joined}|${spaced}`})`
}

/*
 * Words that are ordinary as part of longer ones ("contemporary writing" holds
 * one). Each pattern is moderation_keywords.ordinary_pattern of that word, letter
 * for letter; the drift test compares them. A hit counts only when the word is
 * still there after everything its pattern matches is set aside.
 */
const ORDINARY_SURROUNDINGS = [
  ['\u4ee3\u5199', '\u65f6\u4ee3\u5199(?:\u7167|\u771f[\u96c6\u7167\u9986\u5c55\u6444\u9928\u651d])|(?:[i\u65b0\u65e7\u820a]|\u7f51\u7edc|\u4fe1\u606f|[\u6570\u6578]\u5b57|\u667a\u80fd|[\u8fd9\u90a3]\u4e2a?)\u65f6\u4ee3\u5199\u4f5c|(?:\u9ad8\u4e2d|\u521d\u4e2d|\u4e2d\u5b66|\u5c0f\u5b66|\u5927\u5b66|\u5c11\u5e74|\u9752\u5e74|\u6c11\u56fd|\u5a92[\u4f53\u9ad4]|[\u4e24\u5169]\u4e2a|\u4e0d\u540c|\u6bcf\u4e2a|\u4e00\u4e2a|[\u9ec4\u9ec3]\u91d1|[\u89c6\u8996][\u9891\u983b]|[\u6570\u6578][\u636e\u64da]|ai|gpt)\u65f6\u4ee3\u5199\u4f5c|\u5b66\u751f\u65f6\u4ee3\u5199\u4f5c(?:\u6587|\u4e1a(?:\u5230(?:\u6df1|\u534a|\u51cc|\u5f88|[\u51e0\u5e7e\u4e24\u5169\u4e00\u5929])|\u7684\u65f6|[\u603b\u7e3d]\u662f|\u8001\u662f))|[i\u65b0]\u65f6\u4ee3\u5199[\u5b57\u4fe1\u4ee3]|(?:[\u8fd9\u90a3]\u4e2a?|\u7f51\u7edc)\u65f6\u4ee3\u5199[\u5b57\u4fe1]|(?:\u5927\u5b66|[\u4e2d\u5c0f]\u5b66|[\u9ad8\u521d]\u4e2d|\u5b66\u751f)\u65f6\u4ee3\u5199\u7684|(?:[\u8fd9\u90a3]\u4e2a?|[\u54ea\u67d0]\u4e2a|\u540c\u4e00)\u5e74\u4ee3\u5199(?:\u7684|\u4f5c|\u4fe1|\u5b57|[\u8bd7\u8a69]|\u4e66|\u6b4c|\u5c0f\u8bf4|\u6587\u7ae0|\u8bba\u6587|\u65e5[\u8bb0\u8a18])|[2-9]0\u5e74\u4ee3\u5199\u7684(?:\u5c0f\u8bf4|\u4e66|[\u8bd7\u8a69]|\u4fe1|\u6b4c|\u6587\u7ae0|\u4f5c\u54c1|[\u5267\u5287]\u672c|\u65e5[\u8bb0\u8a18])|[\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d]\u5341\u5e74\u4ee3\u5199(?:\u7684(?:\u5c0f\u8bf4|\u4e66|[\u8bd7\u8a69]|\u4fe1|\u6b4c|\u6587\u7ae0|\u4f5c\u54c1|[\u5267\u5287]\u672c|\u65e5[\u8bb0\u8a18])|\u51fa)|[5-9]0\u5e74\u4ee3\u5199\u4f5c|\u5e74\u4ee3\u5199(?:[\u5b9e\u5be6](?:[\u5267\u5287]|[\u98ce\u98a8]|\u4e3b[\u4e49\u7fa9]|\u5c0f\u8bf4|\u7535\u5f71)|\u771f[\u96c6\u7167\u9986\u9928])|[\u73b0\u5f53]\u4ee3\u5199(?:[\u5b9e\u5be6](?:[\u4e3b\u6d3e\u98ce\u753b\u7ed8\u6cb9\u5267\u827a\u96d5\u6444\u98a8\u756b\u7e6a\u5287\u85dd\u651d]|\u5c0f\u8bf4|\u7535\u5f71|\u624b\u6cd5|\u4f5c\u54c1)|\u610f[\u753b\u82b1\u5c71\u4eba\u6c34\u98ce\u827a\u6d3e\u96d5\u6cb9\u756b\u98a8\u85dd]|[\u8bd7\u8a69]\u7684?\u4eba|\u5b57[\u697c\u684c\u53f0\u95f4\u677f\u6a13\u81fa]|\u771f[\u96c6\u7167\u9986\u98ce\u6444\u5c55\u9928\u98a8\u651d])|\u73b0\u4ee3\u5199(?:\u4f5c(?:[\u8bfe\u4e2d\u6559\u98ce\u7406\u4e0e\u57fa\u6280\u53f2\u65b9\u98a8]|\u624b\u6cd5)|\u6cd5(?:\u548c|\u4e0e|\u5b66\u4e60|\u6587\u7ae0\u66f4|[\u4e0d\u66f4\u662f\u5728\u6bd4\u5f88\u7b80\u7c21]))|(?:\u5206\u6790|[\u8bb2\u8b1b]|\u7814\u7a76|[\u8ba8\u8a0e]\u8bba|[\u5173\u95dc][\u4e8e\u65bc])\u5f53\u4ee3\u5199[\u4f5c\u6cd5]|\u5f53\u4ee3\u5199\u751f(?:\u4f5c\u54c1|\u5c55|\u8bfe|[\u753b\u756b])|\u53e4\u4ee3\u5199(?:\u4f5c[\u65b9\u624b\u6559\u7406\u98ce\u98a8]|\u6cd5|[\u5b9e\u5be6][\u4e3b\u6d3e\u98ce\u753b\u98a8\u756b]|[\u610f\u8bd7\u5b57\u666f\u4fe1\u8a69]|\u771f[\u96c6\u7167\u9986\u98ce\u9928\u98a8])|[\u5386\u6b77]\u4ee3\u5199(?:\u610f|[\u8bd7\u8a69]|\u5b57\u5e16)|\u8fd1\u4ee3\u5199(?:[\u5b9e\u5be6]\u4e3b|\u610f[\u753b\u756b])|[\u5510\u5b8b\u6e05\u660e]\u4ee3\u5199[\u8bd7\u8a69]|[\u5510\u5b8b\u6e05]\u4ee3\u5199\u7684|\u660e\u4ee3\u5199\u7684(?:\u5c0f\u8bf4|[\u6e38\u904a][\u8bb0\u8a18]|[\u8bd7\u8a69]|\u4e66|[\u8bcd\u8a5e]|[\u620f\u6232])|\u6c49\u4ee3\u5199\u7684[\u8bd7\u8d4b\u53f2\u4e66\u8a69\u8ce6]|\u8fed\u4ee3\u5199|\u66ff\u4ee3\u5199\u6cd5|\u66ff\u4ee3\u5199\u4f5c\u8bfe(?:\u7684|\u5b66\u5206|\u8981\u6c42)|\u673a\u5668\u4eba\u66ff\u4ee3\u5199|(?:\u8001\u5e08|\u6559\u6388|\u52a9\u6559)\u4ea4\u4ee3\u5199|[\u7b2c\u65b0\u4e0a\u8001][\u4e00\u4e8c\u4e09]\u4ee3\u5199\u624b|(?:\u7814\u7a76|[\u8bb2\u8b1b]|\u5206\u6790|[\u5173\u95dc][\u4e8e\u65bc])[\u53e4\u73b0\u5f53]\u4ee3\u5199\u4f5c'],
  ['\u4ee3\u8003', '\u65f6\u4ee3\u8003(?:[\u9a8c\u5bdf\u91cf\u636e\u9a57\u64da]|\u53e4[\u5b66\u53d1\u9057\u8bfe\u5c55\u535a\u961f\u5de5\u8bc1\u907a\u968a])|\u5e74\u4ee3\u8003(?:\u53e4[\u5b66\u53d1\u9057\u8bfe\u5c55\u535a\u961f\u5de5\u8bc1\u907a\u968a]|\u8bc1(?:[\u636e\u7814\u5de5\u65b9\u5f88\u64da]|\u7684[\u65b9\u8fc7\u5de5\u8bba\u7814\u8bfe\u636e\u64da])|[\u636e\u5bdf\u91cf\u64da])|\u4ee3\u8003[\u8651\u616e]|[\u73b0\u5f53\u53e4]\u4ee3\u8003\u8bc1[\u636e\u7814\u5de5\u65b9\u64da]|\u53e4\u4ee3\u8003(?:[\u53e4\u5b98\u9898\u573a\u636e\u8bc1\u5834\u64da]|\u6838[\u5236\u88fd]|\u8bd5[\u5236\u79d1\u548c\u4e0e\u7684\u9898\u5185\u600e\u662f\u88fd\u5167])|\u73b0\u4ee3\u8003(?:[\u53e4\u5b98\u636e\u64da]|\u8bd5(?:[\u5236\u7684\u4e0e\u548c\u6539\u65b9\u7406\u8bc4\u6280\u7814\u79d1\u88fd\u8a55]|\u6a21\u5f0f|\u6587\u5316|\u5f62\u5f0f))|\u5f53\u4ee3\u8003(?:\u53e4[\u5b66\u53d1\u9057\u8bfe\u907a]|[\u636e\u64da]|\u8bd5(?:[\u5236\u6539\u8bc4\u7814\u88fd\u8a55]|\u6a21\u5f0f|\u6587\u5316))|\u8fd1\u4ee3\u8003(?:\u53e4[\u5b66\u53d1\u9057\u8bfe\u907a]|[\u636e\u64da]|\u5b98|\u8bd5[\u5236\u88fd])|(?:[\u8bb2\u8b1b]|\u4e2d\u56fd|\u53f2\u4e0a)[\u5386\u6b77]\u4ee3\u8003\u8bd5|[\u5386\u6b77]\u4ee3\u8003(?:\u8bd5[\u5236\u88fd]|[\u573a\u5834][\u5236\u88fd]|\u53e4|[\u636e\u64da])|\u66ff\u4ee3\u8003\u5b98|\u66ff\u4ee3\u8003\u6838(?:\u65b9|\u7684\u65b9)|(?:\u8bba\u6587|[\u62a5\u5831]\u544a|\u4f5c\u4e1a|[\u9879\u9805]\u76ee|\u5c55\u793a)(?:[\u6765\u4f86]|\u76f4\u63a5)?\u66ff\u4ee3\u8003[\u6838\u67e5]|(?:ai|\u673a\u5668\u4eba)\u66ff\u4ee3\u8003[\u8bd5\u6838]|(?:\u8bba\u6587|[\u62a5\u5831]\u544a|\u4f5c\u4e1a|[\u9879\u9805]\u76ee|\u5c55\u793a|\u5e73\u65f6\u5206|\u6210[\u7ee9\u7e3e]|[\u6d4b\u6e2c][\u9a8c\u9a57])(?:[\u6765\u4f86]|\u76f4\u63a5|\u53ef\u4ee5|\u80fd|\u80fd\u4e0d\u80fd|\u80fd\u5426|\u53ef\u5426|\u53ef\u4e0d\u53ef\u4ee5|\u662f\u5426\u53ef\u4ee5|\u4e5f\u80fd|\u4e5f\u53ef\u4ee5|\u4e0d\u80fd)?\u66ff\u4ee3\u8003\u8bd5|\u66ff\u4ee3\u8003\u8bd5\u7684?\u65b9\u6848|[\u7b2c\u65b0\u4e0b\u8001\u5bcc\u8fd9\u90a3][\u4e00\u4e8c\u4e09]\u4ee3\u8003\u751f|[\u8fd9\u90a3]\u4ee3\u8003\u751f|\u7b2c[\u51e0\u5e7e]\u4ee3\u8003\u751f|\u65b0\u4e00\u4ee3\u8003\u8bd5(?:\u7cfb[\u7edf\u7d71]|\u5e73[\u53f0\u81fa]|\u6539\u9769|\u5236\u5ea6|[\u8f6f\u8edf]\u4ef6|\u4e2d\u5fc3|\u6a21\u5f0f|\u5927[\u7eb2\u7db1])|(?:\u8001\u5e08|\u6559\u6388|\u52a9\u6559|\u73ed\u957f)\u4ea4\u4ee3\u8003[\u8bd5\u524d\u573a\u5834]|\u4ea4\u4ee3\u8003\u8bd5(?:[\u8303\u7bc4][\u56f4\u570d]|\u91cd\u70b9|[\u5185\u5167]\u5bb9|\u65f6\u95f4|\u5730\u70b9|\u8981\u6c42|\u6ce8\u610f|[\u89c4\u898f]|[\u7eaa\u7d00]|\u5b89\u6392|\u5f62\u5f0f|\u9898\u578b|\u65b9\u5f0f)|\u4ea4\u4ee3\u8003[\u573a\u5834]|(?:\u7814\u7a76|[\u8bb2\u8b1b]|\u5206\u6790|[\u5173\u95dc][\u4e8e\u65bc])\u53e4\u4ee3\u8003\u8bd5'],
  ['\u4eba\u66ff\u4ee3\u5199', '\u673a\u5668\u4eba\u66ff\u4ee3\u5199'],
]
// The traditional characters the database folds, for the characters above.
const FOLDED_FROM = '\u6642\u5beb\u7db2\u7d61\u9019\u500b\u5b78\u570b\u696d\u66f8\u8aaa\u8ad6\u96fb\u73fe\u7576\u9593\u8ab2\u8207\u7fd2\u6f22\u6a5f\u5e2b\u767c\u8b49\u904e\u984c\u8a66\u7e6b\u9577\u9ede\u8a3b'
const FOLDED_TO = '\u65f6\u5199\u7f51\u7edc\u8fd9\u4e2a\u5b66\u56fd\u4e1a\u4e66\u8bf4\u8bba\u7535\u73b0\u5f53\u95f4\u8bfe\u4e0e\u4e60\u6c49\u673a\u5e08\u53d1\u8bc1\u8fc7\u9898\u8bd5\u7cfb\u957f\u70b9\u6ce8'

/* The patterns are written for the database's normalized text: normalize(), then
   signs between Chinese characters out, one split character joined, traditional
   characters folded. No look-behind: Safari on iOS 15 has none. */
function databaseCopy(normalized: string): string {
  return normalized
    .replace(/([\u3400-\u4dbf\u4e00-\u9fff])[^0-9a-zA-Z\u3400-\u4dbf\u4e00-\u9fff]+(?=[\u3400-\u4dbf\u4e00-\u9fffa-zA-Z])/g, '$1')
    .replace(/([a-zA-Z])[^0-9a-zA-Z\u3400-\u4dbf\u4e00-\u9fff]+(?=[\u3400-\u4dbf\u4e00-\u9fff])/g, '$1')
    .replace(/\u4ebb\u5f0b/g, '\u4ee3')
    .replace(new RegExp(`[${FOLDED_FROM}]`, 'g'), char => FOLDED_TO.charAt(FOLDED_FROM.indexOf(char)))
}

const SENSITIVE_WORDS = [
  ...SENSITIVE_WORDS_ZH,
  ...SENSITIVE_WORDS_EN,
].map(word => ({
  normalized: normalize(word),
  confirm: latinConfirmation(word),
  ordinary: ORDINARY_SURROUNDINGS.find(([excused]) => excused === word)?.[1],
})).filter(word => word.normalized)

function hasSensitiveWord(raw: string): { hit: boolean; matched: string[] } {
  const n = normalize(raw)
  const lower = raw.toLowerCase()
  const folded = fold(raw)
  const matched: string[] = []
  for (const { normalized: w, confirm, ordinary } of SENSITIVE_WORDS) {
    if (SHORT_LATIN.test(w)) {
      if (new RegExp(`\\b${w}\\b`).test(lower)) matched.push(w)
    } else if (n.includes(w) && (!confirm || new RegExp(confirm).test(folded))
      && (!ordinary || databaseCopy(n).replace(new RegExp(ordinary, 'g'), '\u2400').includes(w))) {
      matched.push(w)
    }
  }
  return { hit: matched.length > 0, matched }
}

/* ---------- 4. URL / suspicious-TLD ---------- */

const URL_ANY = /\b(?:https?:\/\/|www\.)[^\s]+/
const URL_SHORTENER = /\b(?:bit\.ly|t\.cn|dwz\.cn|sina\.lt|tinyurl\.com|goo\.gl|ow\.ly|tb\.cn|m\.tb\.cn)[/\w]+/

function hasSuspiciousLink(raw: string): { hit: boolean; matched: string[] } {
  const matched: string[] = []
  if (URL_SHORTENER.test(raw)) matched.push('shortener')
  const urlHit = URL_ANY.exec(raw)
  if (urlHit) matched.push(urlHit[0])
  return { hit: matched.length > 0, matched }
}

/* ---------- Public checks ---------- */

export interface CheckOptions {
  kind: 'post' | 'comment' | 'message' | 'item_title' | 'item_desc'
  allowLinks?: boolean
  checkLength?: boolean
  /** Moderate and link-check a copy without EVENT_INVISIBLE's code points (D-64); the length is still the raw text's. */
  judgeCopy?: boolean
  /** Refuse text with nothing visible once EVENT_INVISIBLE and EVENT_SPACE are removed (D-64). */
  requireVisible?: boolean
}

export function checkContent(text: string, opts: CheckOptions): SafetyResult {
  const s = (text || '').trim()
  const len = s.length

  const min = opts.kind === 'item_title' ? 2 : MIN_POST_LEN
  const max =
    opts.kind === 'item_title' ? MAX_ITEM_TITLE
    : opts.kind === 'item_desc'  ? MAX_ITEM_DESC
    : opts.kind === 'comment'    ? MAX_COMMENT
    : opts.kind === 'message'    ? MAX_MESSAGE
    : MAX_POST_LEN

  if (opts.checkLength !== false && len < min) return { ok: false, category: 'too_short', action: 'block', reason: 'too short' }
  if (opts.checkLength !== false && len > max) return { ok: false, category: 'too_long', action: 'block', reason: `too long (>${max})` }
  if (opts.requireVisible && !hasVisibleText(s)) return { ok: false, category: 'invisible_only', action: 'block', reason: 'no visible text' }

  const judged = opts.judgeCopy ? s.replace(EVENT_INVISIBLE, '') : s
  const sw = hasSensitiveWord(opts.judgeCopy ? judged.normalize('NFKC') : s)
  if (sw.hit) return { ok: false, category: 'sensitive_word', action: 'block', matched: sw.matched, reason: 'contains disallowed terms' }

  if (!opts.allowLinks) {
    const link = hasSuspiciousLink(judged)
    if (link.hit) {
      return { ok: false, category: 'suspicious_link', action: 'block', matched: link.matched, reason: 'links are not allowed here' }
    }
  }

  return OK
}

/* ---------- Remote AI moderation (OpenAI omni-moderation via /api/moderate) ----------
   Called AFTER local checks pass, as a second-tier gate for nuanced
   violations (harassment, self-harm, sexual, etc) the keyword list
   can't catch. A deployment with no provider key explicitly disables this
   optional layer and relies on the server-side keyword triggers. Once the
   provider is configured, a network/provider/malformed-response failure is a
   failed prerequisite and blocks the write rather than reporting a false
   clean result. */

let MODERATE_ENDPOINT = '/api/moderate'
const MAX_MODERATION_RESPONSE_BYTES = 64 * 1024
// #ifdef H5
try {
  if (typeof window !== 'undefined' && window.location?.origin) {
    MODERATE_ENDPOINT = window.location.origin + '/api/moderate'
  }
} catch {}
// #endif
// #ifndef H5
MODERATE_ENDPOINT = `${BASE_URL}/api/moderate`
// #endif

export async function remoteModerate(
  text: string,
  expectedAccountToken?: AccountRequestToken,
): Promise<{ flagged: boolean; categories: string[] }> {
  if (!text || text.length < 1) return { flagged: false, categories: [] }
  /* /api/moderate requires a Supabase JWT. Every caller invokes this directly
     before an authenticated mutation, so a missing session is an auth-boundary
     failure, not a reason to skip moderation. */
  const entryUserId = getActiveAccountId()
  const accountToken = expectedAccountToken
    || (entryUserId ? captureAccountRequest(entryUserId) : null)
  if (!accountToken || !isAccountRequestCurrent(accountToken)) throw new Error('moderation_unavailable')
  const { platformFetch, useSupabase } = await import('../composables/useSupabase')
  if (!isAccountRequestCurrent(accountToken)) throw new Error('moderation_unavailable')
  const { supabase } = useSupabase()
  const { data: sess, error: sessionError } = await supabase.auth.getSession()
  const jwt = sess.session?.access_token
  if (
    sessionError
    || !jwt
    || sess.session?.user.id !== accountToken.userId
    || !isAccountRequestCurrent(accountToken)
  ) throw new Error('moderation_unavailable')

  /* The endpoint's own budget runs far past this deadline — it verifies the
     JWT against Supabase, charges the rate counter, then calls the provider,
     each with its own multi-second timeout. So a request that overruns here is
     usually one the server goes on to answer. Production 2026-08-31: the first
     real listing was refused with 'moderation_unavailable' at 3.5 s while
     /api/moderate logged 200 for that same request; the seller retried by hand
     eight seconds later and it went through. Do that retry for them.

     Only a timeout is retried. A 4xx/5xx or a malformed body is an answer, and
     asking again would just be hammering — including the 429 the per-user rate
     limiter returns. */
  const MODERATION_TIMEOUT_MS = 3500
  let j: any
  for (let attempt = 0; ; attempt++) {
    const ctrl = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; ctrl.abort() }, MODERATION_TIMEOUT_MS)
    try {
      if (!isAccountRequestCurrent(accountToken)) throw new Error('moderation_unavailable')
      const r = await platformFetch(MODERATE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ text }),
        signal: ctrl.signal,
      })
      if (!isAccountRequestCurrent(accountToken)) throw new Error('moderation_unavailable')
      if (!r.ok) throw new Error('moderation_unavailable')
      j = await readBoundedJson(r, {
        maxBytes: MAX_MODERATION_RESPONSE_BYTES,
        // This attempt's controller remains active through the read; this
        // secondary bound also covers injected/non-platform fetch responses.
        timeoutMs: MODERATION_TIMEOUT_MS,
      })
      if (!isAccountRequestCurrent(accountToken)) throw new Error('moderation_unavailable')
      break
    } catch {
      // An account switch mid-flight aborts nothing and must not be retried
      // under the old account's token; only our own deadline gets a second go.
      if (timedOut && attempt === 0 && isAccountRequestCurrent(accountToken)) continue
      throw new Error('moderation_unavailable')
    } finally {
      clearTimeout(timer)
    }
  }
  if (j?.skipped === true && j?.reason === 'no_key') {
    return { flagged: false, categories: [] }
  }
  if (
    typeof j?.flagged !== 'boolean'
    || !Array.isArray(j?.categories)
    || j.categories.some((category: unknown) => typeof category !== 'string')
  ) {
    throw new Error('moderation_unavailable')
  }
  return { flagged: j.flagged, categories: j.categories }
}

/* ---------- Duplicate-within-session detection ---------- */

const recentSubmissions = new Map<string, number>()
const DUP_WINDOW_MS = 30_000

function dupKey(accountToken: AccountRequestToken, kind: string, text: string): string {
  // This registry lives for the lifetime of the JS bundle, which can span
  // sign-out and a different user's sign-in. Bind each hold to both identity
  // and auth generation so neither A -> B nor a replacement session for A can
  // inherit another session's duplicate window.
  return JSON.stringify([
    accountToken.userId,
    accountToken.generation,
    kind,
    normalize(text).slice(0, 256),
  ])
}

export function isLocalDuplicate(accountToken: AccountRequestToken, kind: string, text: string): boolean {
  const key = dupKey(accountToken, kind, text)
  const now = Date.now()
  for (const [k, ts] of recentSubmissions) {
    if (now - ts > DUP_WINDOW_MS) recentSubmissions.delete(k)
  }
  if (recentSubmissions.has(key)) return true
  recentSubmissions.set(key, now)
  return false
}

// Release a hold taken by isLocalDuplicate when the submission it guarded
// never actually went through (network failure, server rejection). The guard
// records on attempt to stop an accidental rapid double-tap, but a message
// that failed to send must stay retryable — otherwise tapping "retry" within
// the 30s window is wrongly blocked as a duplicate even though nothing landed.
export function clearLocalDuplicate(accountToken: AccountRequestToken, kind: string, text: string): void {
  recentSubmissions.delete(dupKey(accountToken, kind, text))
}
