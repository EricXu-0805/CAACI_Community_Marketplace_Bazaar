import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const safety = source('utils/contentSafety.ts')
const shared = source('utils/communityEvents.ts').split('\n')
  .filter(line => /^export (const EVENT_SPACE|const EVENT_INVISIBLE|function hasVisibleText)\b/.test(line))
  .map(line => line.replace(/^export /, ''))
const code = ts.transpileModule([
  ...shared,
  safety.slice(safety.indexOf('const OK: SafetyResult'), safety.indexOf('/* ---------- Remote AI moderation')),
].join('\n'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText
const module = { exports: {} }
new Function('exports', code)(module.exports)
export const checkContent = module.exports.checkContent
