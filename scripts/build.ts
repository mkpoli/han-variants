// Builds han-variants sharded data tables (character blocks + unencoded IDS blocks) from upstream vocabularies:
//   - kanji-variants.tsv (Unihan, Unicode UCD/Seal, CJKVI-Variants, nk2028/yitizi, OpenCC, Wikidata, MJ縮退マップ, HNG)
//   - grapheme-families.tsv (通用规范汉字表 tongyong-guifan, MJ文字情報一覧表 mj-kanji)
//   - glyphwiki-dump.tar.gz (GlyphWiki unencoded IDS-to-char and encoded variant links)
//   - cbeta_gaiji-857156a.json (CBETA Gaiji encoded & unencoded IDS variant links)
//   - Rare Character Compendium (RCC) export JSON (encoded, char-to-IDS, and IDS-to-IDS variant relations)
//   - cursive-glyphs/catalogue.yaml (cursive / PUA forms)
//   - moe-pua.json (MOE PUA-to-Unicode mappings)
//   - han-component-variants.tsv & han-layout-variants.tsv
//   - optional extra IDS variant TSVs (a \t b \t relation \t source \t note)
//
// Usage:
//   bun scripts/build.ts [--variants PATH] [--families PATH] [--glyphwiki PATH] [--cbeta PATH] [--rcc PATH] [--cursive PATH] [--moe-pua PATH] [--components PATH] [--layouts PATH] [--extra PATH]
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  formatVariantBlock,
  idsBlock,
  isIdsSequence,
  isSymmetricRelation,
  KEPT_APART,
  NOT_WIDENED,
  REDUCTION_KINDS,
  variantBlock,
  variantKindOf,
  WRITTEN_FOR,
  type DirectedRelation,
  type VariantDirection,
  type VariantLink,
  type VariantRelation,
} from '../src/index'

const ROOT = resolve(import.meta.dir, '..')

function arg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(name)
  return idx !== -1 && process.argv[idx + 1] ? resolve(process.argv[idx + 1]) : fallback ? resolve(ROOT, fallback) : ''
}

function allArgs(name: string): string[] {
  const out: string[] = []
  for (let i = 0; i < process.argv.length - 1; i++) {
    if (process.argv[i] === name) out.push(resolve(process.argv[i + 1]))
  }
  return out
}

const variantsPath = arg('--variants', '../glyph-atlas/data/vocab/kanji-variants.tsv')
const familiesPath = arg('--families', '../glyph-atlas/data/vocab/grapheme-families.tsv')
const glyphwikiPath = arg('--glyphwiki', '../han-input/cache/glyphwiki-dump.tar.gz')
const cbetaPath = arg('--cbeta', '../han-input/cache/cbeta_gaiji-857156a.json')
const tghbPath = arg('--tghb', '.cache/tghb_variants.txt')
const nyukanPath = arg('--nyukan', '.cache/nyukanseiji.json')
const joyoPath = arg('--joyo', '.cache/joyokanjihyo.json')
const doonPath = arg('--doon', '.cache/doon.txt')
const moedictPath = arg('--moedict', '.cache/moedict-variants.txt')
const iwdsPath = arg('--iwds', '../han-input/cache/iwds.xml')
const equivalentsPath = arg('--equivalents', '../glyph-atlas/data/vocab/kanji-equivalents.tsv')
const chdPath = arg('--chd', '../han-input/cache/variant-tables/computer-hanzi-dictionary.csv')
const xinhua12Path = arg('--xinhua12', '../han-input/cache/variant-tables/xinhua12-with-variants.txt')
const rccPath = arg('--rcc', '.cache/rcc-export.json')
const cursivePath = arg('--cursive', '../cursive-glyphs/catalogue.yaml')
const moePuaPath = arg('--moe-pua', '../han-input/data/moe-pua.json')
const componentsPath = arg('--components', '../glyph-atlas/data/vocab/han-component-variants.tsv')
const layoutsPath = arg('--layouts', '../glyph-atlas/data/vocab/han-layout-variants.tsv')
const extraPaths = allArgs('--extra')

const SAWNDIP_TAG = 'sawndip/variant'
const SAWNDIP_ITEM = 'Q923677'
const IS_HAN_OR_PART = /[\p{Script=Han}\u2E80-\u2FDF\u31C0-\u31EF\u2FF0-\u2FFF]/u

function isCleanIds(text: string): boolean {
  if (!isIdsSequence(text)) return false
  return [...text].every(ch => IS_HAN_OR_PART.test(ch))
}

function claimCounts(relation: VariantRelation, claim: string): boolean {
  if (relation === 'reduction' && !REDUCTION_KINDS.some(kind => claim.includes(kind))) return false
  if (claim.includes(SAWNDIP_TAG)) return false
  for (const part of claim.split('; ')) {
    if (part.startsWith('P282 ') && part.split(/\s+/).slice(1).includes(SAWNDIP_ITEM)) return false
  }
  return true
}

function isEdgeWritten(relation: VariantRelation, detail: string): boolean {
  if (!WRITTEN_FOR.has(relation)) return false
  if (!detail) return true
  return detail.split(' | ').some(claim => claimCounts(relation, claim))
}

type PairAgg = {
  written: boolean
  rawWidens: boolean
  simplified: boolean
  relations: Map<string, DirectedRelation>
  sources: Set<string>
  notes: Set<string>
}

// Nested map: form (single char or IDS sequence) -> target -> PairAgg
const graph = new Map<string, Map<string, PairAgg>>()
const sourceCounts = new Map<string, number>()

function isIndexableForm(form: string): boolean {
  return [...form].length === 1 || isCleanIds(form)
}

function addDirected(
  from: string,
  to: string,
  dir: VariantDirection,
  relation: VariantRelation,
  source: string,
  written: boolean,
  widens: boolean,
  note?: string,
) {
  if (from === to || !isIndexableForm(from) || !isIndexableForm(to)) return
  let targets = graph.get(from)
  if (!targets) graph.set(from, targets = new Map())
  let agg = targets.get(to)
  if (!agg) {
    agg = { written: false, rawWidens: false, simplified: false, relations: new Map(), sources: new Set(), notes: new Set() }
    targets.set(to, agg)
  }
  if (written) agg.written = true
  if (widens) agg.rawWidens = true
  if (KEPT_APART.has(relation)) agg.simplified = true
  agg.relations.set(`${dir}:${relation}`, { dir, relation })
  agg.sources.add(source)
  if (note && agg.notes.size < 4) agg.notes.add(note)
}

function addEdge(a: string, b: string, relation: VariantRelation, source: string, detail: string, note?: string) {
  if (!a || !b || a === b || !isIndexableForm(a) || !isIndexableForm(b)) return
  const written = isEdgeWritten(relation, detail)
  const widens = written && !NOT_WIDENED.has(relation)
  const sym = isSymmetricRelation(relation)
  addDirected(a, b, sym ? '=' : '>', relation, source, written, widens, note)
  addDirected(b, a, sym ? '=' : '<', relation, source, written, widens, note)
  sourceCounts.set(source, (sourceCounts.get(source) ?? 0) + 1)
}

// 1. Ingest kanji-variants.tsv (original 8 upstream sources only, avoiding double-counting sources ingested natively below)
const CORE_KANJI_SOURCES = new Set([
  'unihan',
  'unicode-ucd',
  'wikidata',
  'cjkvi-variants',
  'yitizi',
  'opencc',
  'mj-shrink-map',
  'hng-basic-data',
])
if (!existsSync(variantsPath)) {
  throw new Error(`variants table not found: ${variantsPath}`)
}
for (const line of readFileSync(variantsPath, 'utf8').split('\n')) {
  if (!line || line.startsWith('#') || line.startsWith('a\t')) continue
  const [a, b, relation, source, detail = ''] = line.split('\t')
  if (!a || !b || !relation || !source || !CORE_KANJI_SOURCES.has(source)) continue
  addEdge(a, b, relation as VariantRelation, source, detail)
}

// 2. Ingest additional sources from grapheme-families.tsv (tongyong-guifan, mj-kanji)
if (existsSync(familiesPath)) {
  const EXTRA_FAMILY_SOURCES = new Set(['tongyong-guifan', 'mj-kanji'])
  for (const line of readFileSync(familiesPath, 'utf8').split('\n')) {
    if (!line || line.startsWith('#') || line.startsWith('head\t')) continue
    const [, a, b, relation, source, , detail = ''] = line.split('\t')
    if (!a || !b || !relation || !EXTRA_FAMILY_SOURCES.has(source)) continue
    const mapped: VariantRelation = relation === 'simplified' ? 'simplified' : 'variant'
    addEdge(a, b, mapped, source, detail)
  }
}

// 3. Ingest GlyphWiki dump_newest_only.txt (unencoded IDS-to-char + encoded-to-encoded variants)
if (existsSync(glyphwikiPath)) {
  const proc = Bun.spawnSync(['tar', '-xOf', glyphwikiPath, 'dump_newest_only.txt'], { maxBuffer: 512 * 1024 * 1024 })
  if (proc.exitCode === 0) {
    const text = new TextDecoder().decode(proc.stdout)
    const uHex = /^u([0-9a-f]{4,6})$/
    const isIdsName = (n: string) => /^u2ff[0-9a-f](?:-u[0-9a-f]{4,6})+$/i.test(n)
    const decodeIdsName = (n: string) => n.split('-').map(p => String.fromCodePoint(parseInt(p.slice(1), 16))).join('')
    const seenGw = new Set<string>()

    for (const line of text.split('\n')) {
      const parts = line.split('|')
      if (parts.length < 3) continue
      const name = parts[0].trim()
      const related = parts[1].trim()
      const data = parts[2].trim()
      const relM = uHex.exec(related)
      if (!relM || related === 'u3013') continue
      const baseChar = String.fromCodePoint(parseInt(relM[1], 16))
      if (!/\p{Script=Han}/u.test(baseChar)) continue

      const nameM = uHex.exec(name)
      if (nameM && name !== related) {
        const ch = String.fromCodePoint(parseInt(nameM[1], 16))
        if (/\p{Script=Han}/u.test(ch)) {
          const key = `${baseChar}\t${ch}`
          if (!seenGw.has(key)) {
            seenGw.add(key)
            addEdge(baseChar, ch, 'variant', 'glyphwiki', '')
          }
        }
      } else if (isIdsName(name)) {
        const ids = decodeIdsName(name)
        if (isCleanIds(ids)) {
          const key = `${baseChar}\t${ids}`
          if (!seenGw.has(key)) {
            seenGw.add(key)
            addEdge(baseChar, ids, 'ids-variant', 'glyphwiki', '')
          }
        }
      } else if (data.startsWith('99:0:0:0:0:200:200:')) {
        const ref = data.split('$')[0].split(':')[7]?.split('@')[0] ?? ''
        if (isIdsName(ref)) {
          const ids = decodeIdsName(ref)
          if (isCleanIds(ids)) {
            const key = `${baseChar}\t${ids}`
            if (!seenGw.has(key)) {
              seenGw.add(key)
              addEdge(baseChar, ids, 'ids-variant', 'glyphwiki', '', name)
            }
          }
        }
      }
    }
  }
}

// 4. Ingest CBETA Gaiji (encoded variants + unencoded IDS variants converted from CBETA arithmetic formulas)
function cbetaFormulaToIds(raw: string): string | null {
  const s = raw.trim().replace(/^\[|\]$/g, '')
  if (!s || /[?\-+]/.test(s)) return null
  // Parse simple recursive CBETA composition with * (left-right ⿰), / (top-bottom ⿱), @ (surround ⿴)
  let pos = 0
  const chars = [...s]
  const parseExpr = (): string | null => {
    let left = parseAtom()
    if (!left) return null
    while (pos < chars.length) {
      const op = chars[pos]
      if (op !== '*' && op !== '/' && op !== '@') break
      pos++
      const right = parseAtom()
      if (!right) return null
      const idc = op === '*' ? '⿰' : op === '/' ? '⿱' : '⿴'
      left = `${idc}${left}${right}`
    }
    return left
  }
  const parseAtom = (): string | null => {
    if (pos >= chars.length) return null
    if (chars[pos] === '(') {
      pos++
      const inner = parseExpr()
      if (!inner || chars[pos] !== ')') return null
      pos++
      return inner
    }
    const ch = chars[pos++]
    return IS_HAN_OR_PART.test(ch) ? ch : null
  }
  const ids = parseExpr()
  return ids && pos === chars.length && isCleanIds(ids) ? ids : null
}

if (existsSync(cbetaPath)) {
  type CbetaEntry = {
    uni_char?: string
    norm_uni_char?: string
    norm_big5_char?: string
    composition?: string
    moe_variant_id?: string
  }
  const cbeta = JSON.parse(readFileSync(cbetaPath, 'utf8')) as Record<string, CbetaEntry>
  for (const [cbId, entry] of Object.entries(cbeta)) {
    const norms = [...new Set([entry.norm_uni_char, entry.norm_big5_char].filter((c): c is string => typeof c === 'string' && [...c].length === 1 && /\p{Script=Han}/u.test(c)))]
    if (!norms.length) continue
    const note = entry.moe_variant_id ? `${cbId}; moe:${entry.moe_variant_id}` : cbId
    if (entry.uni_char && [...entry.uni_char].length === 1 && /\p{Script=Han}/u.test(entry.uni_char)) {
      for (const norm of norms) {
        if (entry.uni_char !== norm) addEdge(norm, entry.uni_char, 'variant', 'cbeta', '', note)
      }
    } else if (entry.composition) {
      const ids = cbetaFormulaToIds(entry.composition)
      if (ids) {
        for (const norm of norms) addEdge(norm, ids, 'ids-variant', 'cbeta', '', note)
      }
    }
  }
}

// 5. Ingest cursive-glyphs catalogue.yaml
const cursiveRows: string[] = ['char\tpua\tslug\tlabel\tdescription']
if (existsSync(cursivePath)) {
  const yaml = readFileSync(cursivePath, 'utf8')
  let currentChar = ''
  let currentSlug = ''
  let currentPua = ''
  let currentLabel = ''
  let currentDesc = ''
  let inForms = false

  const flushForm = () => {
    if (currentChar && currentSlug && currentPua) {
      const cp = parseInt(currentPua.replace(/^U\+/i, ''), 16)
      if (Number.isFinite(cp)) {
        const puaChar = String.fromCodePoint(cp)
        const note = currentLabel ? `${currentSlug}: ${currentLabel}` : currentSlug
        addEdge(currentChar, puaChar, 'cursive', 'cursive-glyphs', '', note)
        cursiveRows.push([currentChar, currentPua, currentSlug, currentLabel, currentDesc].map(s => s.replace(/[\t\n\r]/g, ' ')).join('\t'))
      }
    }
    currentSlug = ''
    currentPua = ''
    currentLabel = ''
    currentDesc = ''
  }

  for (const line of yaml.split('\n')) {
    if (/^  U\+[0-9A-Fa-f]+:\s*$/.test(line)) { flushForm(); currentChar = ''; inForms = false; continue }
    const charMatch = /^    char:\s*(\S+)\s*$/.exec(line)
    if (charMatch) { currentChar = charMatch[1]; continue }
    if (/^    forms:\s*$/.test(line)) { inForms = true; continue }
    if (!inForms) continue
    const slugMatch = /^      ([a-z0-9_-]+):\s*$/.exec(line)
    if (slugMatch) { flushForm(); currentSlug = slugMatch[1]; continue }
    const puaMatch = /^        pua:\s*(U\+[0-9A-Fa-f]+)\s*$/.exec(line)
    if (puaMatch) { currentPua = puaMatch[1]; continue }
    const labelMatch = /^        label:\s*(.+?)\s*$/.exec(line)
    if (labelMatch) { currentLabel = labelMatch[1].replace(/^["']|["']$/g, ''); continue }
    const descMatch = /^        description:\s*(.+?)\s*$/.exec(line)
    if (descMatch) { currentDesc = descMatch[1].replace(/^["']|["']$/g, ''); continue }
  }
  flushForm()
}

// 6. Ingest Rare Character Compendium (RCC) export JSON — char-to-char, char-to-IDS, AND IDS-to-IDS!
function decodeUnicodeToken(raw: string): string | null {
  const m = /^U\+([0-9A-Fa-f]{4,6})\b/.exec(raw.trim())
  if (!m) return null
  const cp = parseInt(m[1], 16)
  return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : null
}

function formatRccCode(id: number): string {
  return `R+${id.toString(16).toUpperCase().padStart(4, '0')}`
}

if (rccPath && existsSync(rccPath)) {
  type RccClaim = { kind: string; value: string; data?: { charset?: string; relationship?: string } | null }
  type RccEntry = { id: number; ids?: string | null; claims?: RccClaim[] }
  const rawRcc = readFileSync(rccPath, 'utf8')
  let entries: RccEntry[]
  try {
    const parsed = JSON.parse(rawRcc)
    entries = Array.isArray(parsed) ? parsed : (parsed.entries ?? [])
  } catch {
    // Handle streamed export truncated after `"entries":[...]` inside trailing `"merged":[...]`
    const marker = ',"merged":['
    const cut = rawRcc.indexOf(marker)
    if (cut === -1) throw new Error(`Failed to parse RCC export: ${rccPath}`)
    const parsed = JSON.parse(`${rawRcc.slice(0, cut)}}`)
    entries = parsed.entries ?? []
  }
  const formsById = new Map<number, { encoded: string[]; ids: string | null }>()

  for (const e of entries) {
    const encoded: string[] = []
    for (const c of e.claims ?? []) {
      if (c.kind === 'encoding' && c.data?.charset === 'unicode') {
        const ch = decodeUnicodeToken(c.value)
        if (ch && !encoded.includes(ch)) encoded.push(ch)
      }
    }
    const ids = e.ids?.trim() || null
    formsById.set(e.id, { encoded, ids })
  }

  for (const e of entries) {
    const self = formsById.get(e.id)
    if (!self) continue
    const selfForms = self.encoded.length ? self.encoded : self.ids ? [self.ids] : []
    if (!selfForms.length) continue
    const code = formatRccCode(e.id)
    for (const c of e.claims ?? []) {
      if (c.kind !== 'relation') continue
      const rel = c.data?.relationship
      if (!rel || !['variant', 'unifiable', 'erroneous', 'simplified'].includes(rel)) continue
      const rawVal = c.value?.trim() ?? ''
      if (!rawVal) continue

      let targets: string[] = []
      const rccRef = /^R\+([0-9A-Fa-f]{4,8})$/i.exec(rawVal)
      if (rccRef) {
        const refEntry = formsById.get(parseInt(rccRef[1], 16))
        if (refEntry) targets = refEntry.encoded.length ? refEntry.encoded : refEntry.ids ? [refEntry.ids] : []
      } else {
        const decoded = decodeUnicodeToken(rawVal)
        targets = [decoded ?? rawVal]
      }

      for (const target of targets) {
        for (const form of selfForms) {
          if (target === form) continue
          const targetSingle = [...target].length === 1
          const formSingle = [...form].length === 1
          const mappedRel: VariantRelation = rel === 'simplified'
            ? 'simplified'
            : (!targetSingle || !formSingle)
              ? 'ids-variant'
              : rel === 'unifiable' ? 'equivalent' : 'variant'
          if (targetSingle && !formSingle) addEdge(target, form, mappedRel, 'rcc', '', code)
          else addEdge(form, target, mappedRel, 'rcc', '', code)
        }
      }
    }
  }
}

// 7. Ingest MOE PUA mappings
if (existsSync(moePuaPath)) {
  const moe = JSON.parse(readFileSync(moePuaPath, 'utf8')) as { mappings?: Record<string, string> }
  for (const [puaChar, unicodeChar] of Object.entries(moe.mappings ?? {})) {
    if ([...puaChar].length === 1 && [...unicodeChar].length === 1) {
      addEdge(unicodeChar, puaChar, 'pua', 'moe-pua', '', 'MOE PUA')
    }
  }
}

// 7b. Ingest Mojidata upstream tables: TGHB (通用规范汉字表), nyukanseiji (入管正字), joyokanjihyo (常用漢字表), doon (同音の漢字による書きかえ)
if (tghbPath && existsSync(tghbPath)) {
  for (const line of readFileSync(tghbPath, 'utf8').split('\n')) {
    if (!line || line.startsWith('序号\t')) continue
    const [, norm, trad, variant] = line.split('\t')
    const n = norm?.trim(), t = trad?.trim(), v = variant?.trim()
    if (n && t && [...n].length === 1 && [...t].length === 1 && n !== t) {
      addEdge(t, n, 'simplified', 'tongyong-guifan', '')
    }
    if (v && [...v].length === 1) {
      if (t && [...t].length === 1 && v !== t) addEdge(t, v, 'variant', 'tongyong-guifan', '')
      else if (n && [...n].length === 1 && v !== n) addEdge(n, v, 'variant', 'tongyong-guifan', '')
    }
  }
}

if (nyukanPath && existsSync(nyukanPath)) {
  const nyukan = JSON.parse(readFileSync(nyukanPath, 'utf8')) as Record<string, string[][]>
  for (const [tableName, rows] of Object.entries(nyukan)) {
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 2) continue
      const srcCp = parseInt(row[0], 16)
      if (!Number.isFinite(srcCp)) continue
      const srcChar = String.fromCodePoint(srcCp)
      const isSrcPua = srcCp >= 0xe000 && srcCp <= 0xf8ff
      for (const hex of row.slice(1)) {
        const dstCp = parseInt(hex, 16)
        if (!Number.isFinite(dstCp) || dstCp === srcCp) continue
        const dstChar = String.fromCodePoint(dstCp)
        if (isSrcPua) addEdge(dstChar, srcChar, 'pua', 'nyukanseiji', '', `${tableName}:U+${row[0].toUpperCase()}`)
        else addEdge(dstChar, srcChar, 'variant', 'nyukanseiji', '', tableName)
      }
    }
  }
}

if (joyoPath && existsSync(joyoPath)) {
  type JoyoRow = { subject?: string; kangxi?: string[] | null; acceptable?: string[] | null }
  const seenJoyo = new Set<string>()
  for (const row of JSON.parse(readFileSync(joyoPath, 'utf8')) as JoyoRow[]) {
    const subj = row.subject?.trim()
    if (!subj || [...subj].length !== 1) continue
    for (const k of row.kangxi ?? []) {
      const ch = k.trim()
      if ([...ch].length === 1 && ch !== subj && !seenJoyo.has(`${ch}\t${subj}`)) {
        seenJoyo.add(`${ch}\t${subj}`)
        addEdge(ch, subj, 'shinjitai', 'joyokanjihyo', '')
      }
    }
    for (const acc of row.acceptable ?? []) {
      const ch = acc.trim()
      if ([...ch].length === 1 && ch !== subj && !seenJoyo.has(`${subj}\t${ch}`)) {
        seenJoyo.add(`${subj}\t${ch}`)
        addEdge(subj, ch, 'variant', 'joyokanjihyo', '', '許容字体')
      }
    }
  }
}

if (doonPath && existsSync(doonPath)) {
  const seenDoon = new Set<string>()
  for (const line of readFileSync(doonPath, 'utf8').split('\n')) {
    if (!line || line.startsWith('書きかえる漢字\t')) continue
    const [from, to] = line.split('\t')
    const a = from?.trim(), b = to?.trim()
    if (a && b && [...a].length === 1 && [...b].length === 1 && a !== b && !seenDoon.has(`${a}\t${b}`)) {
      seenDoon.add(`${a}\t${b}`)
      addEdge(a, b, 'substitute', 'doon', '')
    }
  }
}

// 7c. Ingest Taiwan MOE 異體字字典 (kcwu/moedict-variants/list.txt)
if (moedictPath && existsSync(moedictPath)) {
  const decodeMoeChar = (col4: string, col5: string): string | null => {
    const direct = col4?.trim()
    if (direct && [...direct].length === 1 && /\p{Script=Han}/u.test(direct)) return direct
    const pngMatch = /\/([0-9a-fA-F]{4,6})\.png$/.exec(col5?.trim() ?? '')
    if (!pngMatch) return null
    const cp = parseInt(pngMatch[1], 16)
    // Skip PUA ranges (e000-f8ff, f0000-10ffff) — keep only real Unicode CJK ideographs
    if (!Number.isFinite(cp) || cp > 0x10ffff || (cp >= 0xe000 && cp <= 0xf8ff) || cp >= 0xf0000) return null
    const ch = String.fromCodePoint(cp)
    return /\p{Script=Han}/u.test(ch) ? ch : null
  }
  const headByCode = new Map<string, string>()
  const moeLines = readFileSync(moedictPath, 'utf8').split('\n')
  for (const line of moeLines) {
    if (!line) continue
    const [id, kind, , col4 = '', col5 = ''] = line.split('\t')
    if (kind === '正' && id && !id.includes('-')) {
      const ch = decodeMoeChar(col4, col5)
      if (ch) headByCode.set(id, ch)
    }
  }
  const seenMoe = new Set<string>()
  for (const line of moeLines) {
    if (!line) continue
    const [id, kind, , col4 = '', col5 = ''] = line.split('\t')
    if (!id || kind === '正' || !id.includes('-')) continue
    const headId = id.split('-')[0]
    const headChar = headByCode.get(headId)
    const varChar = decodeMoeChar(col4, col5)
    if (!headChar || !varChar || headChar === varChar) continue
    const key = `${headChar}\t${varChar}`
    if (seenMoe.has(key)) continue
    seenMoe.add(key)
    addEdge(headChar, varChar, 'variant', 'moedict-variants', '', id)
  }
}

// 7d. Ingest IRG IWDS disunified character pairs (han-input/cache/iwds.xml)
if (iwdsPath && existsSync(iwdsPath)) {
  const xml = readFileSync(iwdsPath, 'utf8')
  const seenIwds = new Set<string>()
  for (const m of xml.matchAll(/<disunified>([^<]+)<\/disunified>/g)) {
    for (const item of m[1].split(',')) {
      const chars = [...item.replace(/\*/g, '').trim()].filter(ch => /\p{Script=Han}/u.test(ch))
      if (chars.length < 2) continue
      for (let i = 0; i < chars.length; i++) {
        for (let j = i + 1; j < chars.length; j++) {
          const [a, b] = chars[i] < chars[j] ? [chars[i], chars[j]] : [chars[j], chars[i]]
          const key = `${a}\t${b}`
          if (seenIwds.has(key)) continue
          seenIwds.add(key)
          addEdge(a, b, 'variant', 'iwds', '')
        }
      }
    }
  }
}

// 7e. Ingest glyph-atlas kanji-equivalents.tsv (MJ X0213 itaiji & shinji-kyuji)
if (equivalentsPath && existsSync(equivalentsPath)) {
  for (const line of readFileSync(equivalentsPath, 'utf8').split('\n')) {
    if (!line || line.startsWith('#') || line.startsWith('a\t')) continue
    const [a, b, relation, source] = line.split('\t')
    if (!a || !b || a === b || [...a].length !== 1 || [...b].length !== 1) continue
    if (source === 'mj-main-table') addEdge(a, b, 'variant', 'mj-kanji', '', relation || 'itaiji')
    else if (source === 'mj-shrink-map' && relation === 'shinji-kyuji') addEdge(b, a, 'shinjitai', 'mj-shrink-map', '')
  }
}

// 7f. Ingest Computer Hanzi Dictionary CSV (scholarly monographs: 疑難字考釋與研究, 漢語俗字叢考, 大正大藏經, 龍龕手鏡研究, 可洪音義研究, 字典考正, 中華字海, etc.)
const CHD_VARIANT_TYPES = new Set([
  '疑難字考釋與研究',
  '疑難字續考',
  '漢語俗字叢考',
  '漢語俗字新考',
  '大正大藏經',
  '字典考正',
  '龍龕手鏡研究',
  '可洪音義研究',
  '中華字海',
  '康熙字典',
  '集韻',
  '天原發微',
  '漢越語研究',
  '韓國人名',
  '俗字',
  '5200号通達',
  '簡易慣用字體（表外漢字字體表）',
  '異體字（漢語大字典）',
  '異體字（民國教育部）',
  '民國教育部',
  '異體字（戶籍統一文字）',
  '戶籍統一文字',
  '異體字（第一批異體字整理表）',
  '異體字（原規格分離）',
  '異體字（人名用漢字・別表１）',
  '異體字（人名用漢字・別表２）',
  '異體字（常用漢字表）',
  '←異體字（常用漢字表）',
])
const CHD_Z_TYPES = new Set(['重複漢字', 'IVD重複', 'UCS重複', '同字形'])
const CHD_SHINJITAI_TYPES = new Set(['擴張新舊', '擴張新字體'])
const CHD_SIMP_FWD = new Set(['簡化字', '←繁體字', '異體簡化字'])
const CHD_SIMP_REV = new Set(['←簡化字', '繁體字', '←異體簡化字'])
const CHD_SIMP_UNDIR = new Set(['繁簡關係', '簡體字（漢語大字典）'])
const CHD_MONOGRAPH_NOTES = new Set([
  '疑難字考釋與研究',
  '疑難字續考',
  '漢語俗字叢考',
  '漢語俗字新考',
  '大正大藏經',
  '字典考正',
  '龍龕手鏡研究',
  '可洪音義研究',
  '中華字海',
  '康熙字典',
  '集韻',
  '天原發微',
  '漢越語研究',
  '韓國人名',
  '5200号通達',
])

if (chdPath && existsSync(chdPath)) {
  const seenChd = new Set<string>()
  for (const rawLine of readFileSync(chdPath, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!rawLine || rawLine.startsWith('Word,')) continue
    const parts = rawLine.split(',')
    if (parts.length < 5) continue
    const word = parts[0].trim()
    const varMatch = /^(.)\(U\+[0-9A-Fa-f]+\)$/u.exec(parts[3].trim())
    if ([...word].length !== 1 || !varMatch) continue
    const target = varMatch[1]
    if (word === target) continue
    const cp1 = word.codePointAt(0) ?? 0
    const cp2 = target.codePointAt(0) ?? 0
    if ((cp1 >= 0xE000 && cp1 <= 0xF8FF) || cp1 >= 0xF0000 || (cp2 >= 0xE000 && cp2 <= 0xF8FF) || cp2 >= 0xF0000) continue
    const types = parts.slice(4).join(',').split('|').map(t => t.trim()).filter(Boolean)
    if (!types.length) continue
    if (types.includes('同型異字') || types.includes('古壯字字典')) continue

    const isSimpFwd = types.some(t => CHD_SIMP_FWD.has(t))
    const isSimpRev = types.some(t => CHD_SIMP_REV.has(t))
    const isSimpUndir = types.some(t => CHD_SIMP_UNDIR.has(t) || t.startsWith('繁簡關係(二簡字'))
    const isSimplified = isSimpFwd || isSimpRev || isSimpUndir
    const isShinjitai = types.some(t => CHD_SHINJITAI_TYPES.has(t))
    const isZ = types.some(t => CHD_Z_TYPES.has(t))
    const isVariant = types.some(t => CHD_VARIANT_TYPES.has(t))
    if (!isSimplified && !isShinjitai && !isZ && !isVariant) continue

    const rel: VariantRelation = isSimplified ? 'simplified' : isShinjitai ? 'shinjitai' : isZ ? 'z' : 'variant'
    let a = word
    let b = target
    if (rel === 'simplified') {
      if (isSimpFwd && !isSimpRev) { a = word; b = target }
      else if (isSimpRev && !isSimpFwd) { a = target; b = word }
      else if (word < target) { a = word; b = target }
      else continue
    } else if (rel === 'variant' || rel === 'z' || rel === 'shinjitai') {
      if (rel === 'shinjitai' && word >= target) continue
      if (rel !== 'shinjitai') [a, b] = word < target ? [word, target] : [target, word]
    }
    const key = `${a}\t${b}\t${rel}`
    if (seenChd.has(key)) continue
    seenChd.add(key)
    const note = types.filter(t => CHD_MONOGRAPH_NOTES.has(t) || t.startsWith('繁簡關係(二簡字')).slice(0, 3).join('; ')
    addEdge(a, b, rel, 'chd', '', note || undefined)
  }
}

// 7g. Ingest 《新華字典》第12版 (head（trad/variants） -> directed simplified, kept apart from auto-widening)
if (xinhua12Path && existsSync(xinhua12Path)) {
  const seenXh = new Set<string>()
  for (const rawLine of readFileSync(xinhua12Path, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    const head = [...line][0]
    if (!head || !/\p{Script=Han}/u.test(head)) continue
    for (const m of line.slice(head.length).matchAll(/（([^）]+)）/gu)) {
      for (const ch of [...m[1]]) {
        if (ch === head || !/\p{Script=Han}/u.test(ch)) continue
        const key = `${ch}\t${head}`
        if (seenXh.has(key)) continue
        seenXh.add(key)
        addEdge(ch, head, 'simplified', 'xinhua12', '')
      }
    }
  }
}

// 8. Optional extra IDS / curated variant TSVs (a \t b \t relation \t source \t note)
for (const extra of extraPaths) {
  if (!existsSync(extra)) continue
  for (const line of readFileSync(extra, 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue
    const [a, b, relation = 'ids-variant', source = 'rcc', note = ''] = line.split('\t')
    if (!a || !b) continue
    addEdge(a, b, relation as VariantRelation, source, '', note || undefined)
  }
}

// 9. Write sharded character blocks (`data/blocks/<hex>.tsv`) AND unencoded IDS blocks (`data/ids/<2hex>.tsv`)
const blocksDir = join(ROOT, 'data', 'blocks')
const idsDir = join(ROOT, 'data', 'ids')
rmSync(blocksDir, { recursive: true, force: true })
rmSync(idsDir, { recursive: true, force: true })
mkdirSync(blocksDir, { recursive: true })
mkdirSync(idsDir, { recursive: true })

const charBlocks = new Map<string, Map<string, VariantLink[]>>()
const idsBlocks = new Map<string, Map<string, VariantLink[]>>()
let charNodes = 0
let idsNodes = 0
let totalPairs = 0
let widenedPairs = 0

for (const [form, targets] of graph) {
  const links: VariantLink[] = []
  for (const [target, agg] of targets) {
    const widens = agg.rawWidens && !agg.simplified
    if (widens) widenedPairs++
    totalPairs++
    const note = agg.notes.size ? [...agg.notes].sort().join('; ') : undefined
    links.push({
      target,
      kind: variantKindOf(target),
      written: agg.written,
      widens,
      simplified: agg.simplified,
      relations: [...agg.relations.values()].sort((x, y) => x.relation.localeCompare(y.relation) || x.dir.localeCompare(y.dir)),
      sources: [...agg.sources].sort(),
      ...(note ? { note } : {}),
    })
  }
  links.sort((a, b) => Number(b.widens) - Number(a.widens) || b.sources.length - a.sources.length || a.target.localeCompare(b.target))

  const cBlock = variantBlock(form)
  if (cBlock) {
    charNodes++
    let map = charBlocks.get(cBlock)
    if (!map) charBlocks.set(cBlock, map = new Map())
    map.set(form, links)
  } else {
    const iBlock = idsBlock(form)
    if (iBlock) {
      idsNodes++
      let map = idsBlocks.get(iBlock)
      if (!map) idsBlocks.set(iBlock, map = new Map())
      map.set(form, links)
    }
  }
}

for (const [block, rows] of charBlocks) writeFileSync(join(blocksDir, `${block}.tsv`), formatVariantBlock(rows))
for (const [bucket, rows] of idsBlocks) writeFileSync(join(idsDir, `${bucket}.tsv`), formatVariantBlock(rows))

writeFileSync(join(ROOT, 'data', 'cursive.tsv'), cursiveRows.join('\n') + '\n')
if (existsSync(componentsPath)) copyFileSync(componentsPath, join(ROOT, 'data', 'components.tsv'))
if (existsSync(layoutsPath)) copyFileSync(layoutsPath, join(ROOT, 'data', 'layouts.tsv'))

const meta = {
  characters: charNodes,
  idsForms: idsNodes,
  directedPairs: totalPairs,
  widenedDirectedPairs: widenedPairs,
  blocks: charBlocks.size,
  idsBlocks: idsBlocks.size,
  sources: Object.fromEntries([...sourceCounts.entries()].sort((a, b) => b[1] - a[1])),
}
writeFileSync(join(ROOT, 'data', 'meta.json'), JSON.stringify(meta, null, 2) + '\n')
console.log(`Built han-variants: ${meta.characters} chars + ${meta.idsForms} unencoded IDS forms, ${meta.directedPairs} directed pairs (${meta.widenedDirectedPairs} widened) across ${meta.blocks} char blocks + ${meta.idsBlocks} IDS blocks.`)
