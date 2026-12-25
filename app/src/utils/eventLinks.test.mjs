import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'

const source = readFileSync(new URL('./eventLinks.ts', import.meta.url), 'utf8')
function compile(platform) {
  const selected = source.replace(/^\s*\/\/ #ifdef (H5|MP-WEIXIN)\n([\s\S]*?)^\s*\/\/ #endif/gm,
    (_, target, body) => target === platform ? body : '')
  return import(`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(selected)).toString('base64')}`)
}

test('event links enforce the same offline allowlist on H5 and mp-weixin', async t => {
  const saved = { fetch: globalThis.fetch, window: globalThis.window, uni: globalThis.uni }
  let fetchCalls = 0
  globalThis.fetch = () => { fetchCalls += 1; throw new Error('Network forbidden') }
  try {
    const h5 = await compile('H5')
    const mp = await compile('MP-WEIXIN')
    await t.test('server and client agree on https, exact partner domains, ports and hostname lookalikes', async () => {
      const server = await import('../../../api/_community-events.js')
      for (const url of [
        'https://caaciorg.com/events/', 'https://illinois.edu/', 'https://sub.illinois.edu/',
        'https://forms.example.test/form', 'https://sub.forms.example.test', 'https://forms.illinois.edu/',
        'http://caaciorg.com', '//illinois.edu', 'javascript:alert(1)', 'https://evilillinois.edu',
        'https://illinois.edu.evil.test', 'https://caaciorg.com.evil.test', 'https://user@illinois.edu',
        'https://illinois.edu:443/path', 'https://illinois.edu:8443', 'https://illinois.edu\\@evil.test',
        ' https://illinois.edu', 'https://illinois.edu\n/path', 'https://sub.caaciorg.com',
      ]) {
        for (const client of [h5, mp]) assert.equal(client.isAllowedEventLink(url, ['forms.example.test']), server.isAllowedEventLink(url, ['forms.example.test']), url)
      }
    })
    await t.test('Chinese official links use /zh/events/ and lang=zh without building slugs', () => {
      assert.equal(h5.localizeEventLink('https://caaciorg.com/events/#fixture', 'zh'), 'https://caaciorg.com/zh/events/#fixture')
      assert.equal(h5.localizeEventLink('https://caaciorg.com/events/synthetic/register/', 'zh'), 'https://caaciorg.com/events/synthetic/register/?lang=zh')
      assert.equal(h5.localizeEventLink('https://caaciorg.com/events/synthetic/register/?a=1&lang=en#form', 'zh'), 'https://caaciorg.com/events/synthetic/register/?a=1&lang=zh#form')
      assert.equal(h5.localizeEventLink('https://caaciorg.com/events/#fixture', 'en'), 'https://caaciorg.com/events/#fixture')
      assert.equal(h5.localizeEventLink('https://partner.example.test/events/', 'zh'), 'https://partner.example.test/events/')
    })
    await t.test('H5 opens with noopener,noreferrer and never uses the clipboard', () => {
      const calls = []
      const opened = { opener: {} }
      globalThis.window = { open: (...args) => { calls.push(args); return opened } }
      globalThis.uni = { setClipboardData: () => assert.fail('H5 copied instead of opening') }
      assert.equal(h5.openExternalLink('https://caaciorg.com/events/#fixture', [], 'zh', 'not shown on the web'), true)
      assert.deepEqual(calls, [['https://caaciorg.com/zh/events/#fixture', '_blank', 'noopener,noreferrer']])
      assert.equal(opened.opener, null)
      assert.equal(h5.openExternalLink('https://evil.example.test', [], 'zh', 'not shown on the web'), false)
      assert.equal(calls.length, 1)
      // Button labels come from the message catalog; this module handles link destinations and text segments.
      for (const client of [h5, mp]) assert.deepEqual(Object.keys(client).sort(), ['isAllowedEventLink', 'localizeEventLink', 'openExternalLink', 'splitOfficialTopicLinks'])
    })
    await t.test('mp-weixin copies registration and page links, then shows the toast its caller worded', () => {
      const copied = [], toasts = []
      globalThis.window = { open: () => assert.fail('Mini Program opened a window') }
      globalThis.uni = {
        setClipboardData: options => { copied.push(options.data); options.success() },
        showToast: options => toasts.push(options),
      }
      assert.equal(mp.openExternalLink('https://forms.example.test/form', ['forms.example.test'], 'zh', 'copied, in the reader\'s words'), true)
      assert.deepEqual(copied, ['https://forms.example.test/form'])
      assert.deepEqual(toasts, [{ title: 'copied, in the reader\'s words', icon: 'none' }])
      assert.equal(mp.openExternalLink('https://evil.example.test', [], 'zh', 'never shown'), false)
      assert.equal(copied.length, 1)
      assert.equal(toasts.length, 1)
      // A Chinese reader's copied link is the Chinese page, as on H5.
      assert.equal(mp.openExternalLink('https://caaciorg.com/events/', [], 'zh', 'copied'), true)
      assert.equal(copied.at(-1), 'https://caaciorg.com/zh/events/')
      assert.equal(mp.openExternalLink('https://illinois.edu/', [], 'en', 'copied'), true)
      assert.equal(toasts.at(-1).title, 'copied')
    })
    await t.test('fetch was called zero times', () => assert.equal(fetchCalls, 0))
  } finally {
    globalThis.fetch = saved.fetch
    for (const key of ['window', 'uni']) {
      if (saved[key] === undefined) delete globalThis[key]
      else globalThis[key] = saved[key]
    }
    assert.equal(fetchCalls, 0)
  }
})

test('official topic addresses keep their text and supply an https destination', async t => {
  for (const platform of ['H5', 'MP-WEIXIN']) {
    const client = await compile(platform)
    for (const address of [
      'illinois.edu', 'isss.illinois.edu/students/check-in', 'ReportFraud.ftc.gov', 'cpsc.gov/Recalls',
      'mtd.org', 'example.com', 'campus-2.example.US', 'EXAMPLE.EDU/Path-._~%20/Next?q=A+B&v=2#Section',
    ]) {
      for (const ending of ['', '.', ',', ')', '\u3002', '\uff0c', '\uff09', '\u4e2d']) {
        await t.test(`${platform}: ${address} with ending ${JSON.stringify(ending)}`, () => {
          const expected = [{ text: 'Read ' }, { text: address, href: `https://${address}` }]
          if (ending) expected.push({ text: ending })
          assert.deepEqual(client.splitOfficialTopicLinks?.(`Read ${address}${ending}`), expected)
        })
      }
    }
    await t.test(`${platform}: adjacent lines and surrounding punctuation stay in place`, () => {
      const text = '(illinois.edu)\n\ncpsc.gov/Recalls.\nReportFraud.ftc.gov\u3002'
      assert.deepEqual(client.splitOfficialTopicLinks?.(text), [
        { text: '(' }, { text: 'illinois.edu', href: 'https://illinois.edu' }, { text: ')\n\n' },
        { text: 'cpsc.gov/Recalls', href: 'https://cpsc.gov/Recalls' }, { text: '.\n' },
        { text: 'ReportFraud.ftc.gov', href: 'https://ReportFraud.ftc.gov' }, { text: '\u3002' },
      ])
    })
    await t.test(`${platform}: other address-like text remains plain`, () => {
      const text = [
        ['member', 'illinois.edu'].join('@'), ['member', 'cs.illinois.edu'].join('@'),
        '@illinois.edu', 'illinois.edu@', 'cpsc.gov/Recalls@', 'chsi.com.cn', '2.5km', 'a.m.', 'v1.2',
        ['member', 'illinois.edu'].join('\uff20'), 'cpsc.gov/Recalls\uff20',
      ].join('\n')
      assert.deepEqual(client.splitOfficialTopicLinks?.(text), [{ text }])
      assert.deepEqual(client.splitOfficialTopicLinks?.(''), [])
    })
    await t.test(`${platform}: a list number at the start of a line stays outside the link`, () => {
      assert.deepEqual(client.splitOfficialTopicLinks?.('Steps\n1.mtd.org\n12.cpsc.gov/Recalls'), [
        { text: 'Steps\n1.' }, { text: 'mtd.org', href: 'https://mtd.org' }, { text: '\n12.' },
        { text: 'cpsc.gov/Recalls', href: 'https://cpsc.gov/Recalls' },
      ])
    })
    await t.test(`${platform}: a list number after blanks at the start of a line stays outside the link`, () => {
      assert.deepEqual(client.splitOfficialTopicLinks?.('  1.mtd.org\n\t2.cpsc.gov/Recalls\n\u30003.illinois.edu'), [
        { text: '  1.' }, { text: 'mtd.org', href: 'https://mtd.org' }, { text: '\n\t2.' },
        { text: 'cpsc.gov/Recalls', href: 'https://cpsc.gov/Recalls' }, { text: '\n\u30003.' },
        { text: 'illinois.edu', href: 'https://illinois.edu' },
      ])
    })
    await t.test(`${platform}: digits at the start of a line belong to the address when the rest is no address`, () => {
      assert.deepEqual(client.splitOfficialTopicLinks?.('24.com'), [{ text: '24.com', href: 'https://24.com' }])
      assert.deepEqual(client.splitOfficialTopicLinks?.('Sites\n24.com/help\n  7.us'), [
        { text: 'Sites\n' }, { text: '24.com/help', href: 'https://24.com/help' }, { text: '\n  ' },
        { text: '7.us', href: 'https://7.us' },
      ])
    })
  }
})
