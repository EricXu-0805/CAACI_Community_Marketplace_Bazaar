export const containsNames = [
  '\u7ad9\u52a1', '\u7ad9\u52d9', '\u5b98\u65b9', '\u7ba1\u7406\u5458',
  '\u7ba1\u7406\u54e1', '\u5ba2\u670d', 'caaci', 'cornfieldteam',
  'cornfieldofficial', 'illinimarket',
]
export const wholeNames = [
  '\u7389\u7c73\u5730', 'cornfield', 'admin', 'administrator',
  'moderator', 'official', 'support', 'staff',
]
const fullWidth = value => value.replace(/[!-~]/g, c => String.fromCodePoint(c.codePointAt(0) + 0xfee0))
const similar = { a: '\u0430', c: '\u0441', e: '\u0435', i: '\u0456', o: '\u03bf', s: '\u0455' }
export const reservedCases = [...new Set([...containsNames, ...wholeNames].flatMap(value => [
  value,
  [...value].join(' '),
  fullWidth(value),
  value.toUpperCase(),
  `!${value}!`,
  [...value].join('\u00b7'),
  value.replace(/[aceios]/, c => similar[c]),
]).concat([
  '\u00c1dmin', '\u04d3dmin', 'SUPP0RT', 'adm1n', 'admln',
  '\u7ad9\u00b7\u52a1', 'c\u03bfrnfield', 'cafe-caaci',
  'the cornfield team', 'ILLINI-MARKET',
  'su\u03c1\u03c1ort', 's\u03c5pport', 'a\u03b4min',
  '\u03f2ornfield', '\u03f9ornfield',
  'ADMI\u039d', 'COR\u039dFIELD',
]))]
export const allowedNames = ['CornfieldKid', 'Adminton', '\u7389\u7c73\u5730\u7684\u732b']
