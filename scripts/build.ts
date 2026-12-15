// Builds han-variants sharded data tables from upstream vocabularies:
//   - kanji-variants.tsv (Unihan, Unicode UCD/Seal, CJKVI-Variants, nk2028/yitizi, OpenCC, Wikidata, MJ縮退マップ, HNG)
//   - Rare Character Compendium (RCC) export JSON (encoded & unencoded IDS variant relations)
//   - cursive-glyphs/catalogue.yaml (cursive / PUA forms)
//   - moe-pua.json (MOE PUA-to-Unicode mappings)
//   - han-component-variants.tsv & han-layout-variants.tsv
//   - optional extra IDS variant TSVs (char \t target \t relation \t source \t note)
//
// Usage:
//   bun scripts/build.ts [--variants PATH] [--rcc PATH] [--cursive PATH] [--moe-pua PATH] [--components PATH] [--layouts PATH] [--extra PATH]
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  formatVariantBlock,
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
  return idx !== -1 && process.argv[idx + 1] ? resolve(process.argv[idx + 1]) : resolve(ROOT, fallback)
}

function allArgs(name: string): string[] {
  const out: string[] = []
  for (let i = 0; i < process.argv.length - 1; i++) {
    if (process.argv[i] === name) out.push(resolve(process.argv[i + 1]))
  }
  return out
}

const variantsPath = arg('--variants', '../glyph-atlas/data/vocab/kanji-variants.tsv')
const rccPath = arg('--rcc', '')
const cursivePath = arg('--cursive', '../cursive-glyphs/catalogue.yaml')
const moePuaPath = arg('--moe-pua', '../han-input/data/moe-pua.json')
const componentsPath = arg('--components', '../glyph-atlas/data/vocab/han-component-variants.tsv')
const layoutsPath = arg('--layouts', '../glyph-atlas/data/vocab/han-layout-variants.tsv')
const extraPaths = allArgs('--extra')

const SAWNDIP_TAG = 'sawndip/variant'
const SAWNDIP_ITEM = 'Q923677'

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

// Nested map: char -> target -> PairAgg
const graph = new Map<string, Map<string, PairAgg>>()
const sourceCounts = new Map<string, number>()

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
  if (from === to) return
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
  if (note) agg.notes.add(note)
}

function addEdge(a: string, b: string, relation: VariantRelation, source: string, detail: string, note?: string) {
  if (!a || !b || a === b) return
  const written = isEdgeWritten(relation, detail)
  const widens = written && !NOT_WIDENED.has(relation)
  const sym = isSymmetricRelation(relation)
  addDirected(a, b, sym ? '=' : '>', relation, source, written, widens, note)
  if ([...b].length === 1) {
    addDirected(b, a, sym ? '=' : '<', relation, source, written, widens, note)
  }
  sourceCounts.set(source, (sourceCounts.get(source) ?? 0) + 1)
}

// 1. Ingest kanji-variants.tsv
if (!existsSync(variantsPath)) {
  throw new Error(`variants table not found: ${variantsPath}`)
}
const variantsText = readFileSync(variantsPath, 'utf8')
for (const line of variantsText.split('\n')) {
  if (!line || line.startsWith('#') || line.startsWith('a\t')) continue
  const [a, b, relation, source, detail = ''] = line.split('\t')
  if (!a || !b || !relation || !source) continue
  addEdge(a, b, relation as VariantRelation, source, detail)
}

// 2. Ingest cursive-glyphs catalogue.yaml (lightweight parser for its stable schema)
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
    if (/^  U\+[0-9A-Fa-f]+:\s*$/.test(line)) {
      flushForm()
      currentChar = ''
      inForms = false
      continue
    }
    const charMatch = /^    char:\s*(\S+)\s*$/.exec(line)
    if (charMatch) {
      currentChar = charMatch[1]
      continue
    }
    if (/^    forms:\s*$/.test(line)) {
      inForms = true
      continue
    }
    if (!inForms) continue
    const slugMatch = /^      ([a-z0-9_-]+):\s*$/.exec(line)
    if (slugMatch) {
      flushForm()
      currentSlug = slugMatch[1]
      continue
    }
    const puaMatch = /^        pua:\s*(U\+[0-9A-Fa-f]+)\s*$/.exec(line)
    if (puaMatch) { currentPua = puaMatch[1]; continue }
    const labelMatch = /^        label:\s*(.+?)\s*$/.exec(line)
    if (labelMatch) { currentLabel = labelMatch[1].replace(/^["']|["']$/g, ''); continue }
    const descMatch = /^        description:\s*(.+?)\s*$/.exec(line)
    if (descMatch) { currentDesc = descMatch[1].replace(/^["']|["']$/g, ''); continue }
  }
  flushForm()
}

// 3. Ingest Rare Character Compendium (RCC) export JSON
function decodeUnicodeToken(raw: string): string | null {
  const m = /^U\+([0-9A-Fa-f]{4,6})\b/.exec(raw.trim())
  if (!m) return null
  const cp = parseInt(m[1], 16)
  return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : null
}

function formatRccCode(id: number): string {
  return `R+${id.toString(16).toUpperCase().padStart(4, '0')}`
}

const rccArgIdx = process.argv.indexOf('--rcc')
if (rccArgIdx !== -1 && rccPath && existsSync(rccPath)) {
  type RccClaim = { kind: string; value: string; data?: { charset?: string; relationship?: string } | null }
  type RccEntry = { id: number; ids?: string | null; claims?: RccClaim[] }
  const parsed = JSON.parse(readFileSync(rccPath, 'utf8'))
  const entries: RccEntry[] = Array.isArray(parsed) ? parsed : (parsed.entries ?? [])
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
          if (!targetSingle && !formSingle) continue
          const mappedRel: VariantRelation = rel === 'simplified'
            ? 'simplified'
            : (!targetSingle || !formSingle)
              ? 'ids-variant'
              : rel === 'unifiable' ? 'equivalent' : 'variant'
          // Always orient single-char -> IDS when one side is unencoded IDS so the encoded char block holds it.
          if (targetSingle && !formSingle) {
            addEdge(target, form, mappedRel, 'rcc', '', code)
          } else {
            addEdge(form, target, mappedRel, 'rcc', '', code)
          }
        }
      }
    }
  }
}

// 4. Ingest MOE PUA mappings (han-input/data/moe-pua.json)
if (existsSync(moePuaPath)) {
  const moe = JSON.parse(readFileSync(moePuaPath, 'utf8')) as { mappings?: Record<string, string> }
  for (const [puaChar, unicodeChar] of Object.entries(moe.mappings ?? {})) {
    if ([...puaChar].length === 1 && [...unicodeChar].length === 1) {
      addEdge(unicodeChar, puaChar, 'pua', 'moe-pua', '', 'MOE PUA')
    }
  }
}

// 5. Optional extra IDS / curated variant TSVs (char \t target \t relation \t source \t note)
for (const extra of extraPaths) {
  if (!existsSync(extra)) continue
  for (const line of readFileSync(extra, 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue
    const [a, b, relation = 'ids-variant', source = 'rcc', note = ''] = line.split('\t')
    if (!a || !b) continue
    addEdge(a, b, relation as VariantRelation, source, '', note || undefined)
  }
}

// 4. Write sharded 256-codepoint blocks
const blocksDir = join(ROOT, 'data', 'blocks')
rmSync(blocksDir, { recursive: true, force: true })
mkdirSync(blocksDir, { recursive: true })

const blocks = new Map<string, Map<string, VariantLink[]>>()
let totalPairs = 0
let widenedPairs = 0

for (const [char, targets] of graph) {
  const block = variantBlock(char)
  if (!block) continue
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
  let map = blocks.get(block)
  if (!map) blocks.set(block, map = new Map())
  map.set(char, links)
}

for (const [block, rows] of blocks) {
  writeFileSync(join(blocksDir, `${block}.tsv`), formatVariantBlock(rows))
}

// 5. Write cursive.tsv, components.tsv, layouts.tsv, meta.json
writeFileSync(join(ROOT, 'data', 'cursive.tsv'), cursiveRows.join('\n') + '\n')
if (existsSync(componentsPath)) copyFileSync(componentsPath, join(ROOT, 'data', 'components.tsv'))
if (existsSync(layoutsPath)) copyFileSync(layoutsPath, join(ROOT, 'data', 'layouts.tsv'))

const meta = {
  characters: graph.size,
  directedPairs: totalPairs,
  widenedDirectedPairs: widenedPairs,
  blocks: blocks.size,
  sources: Object.fromEntries([...sourceCounts.entries()].sort((a, b) => b[1] - a[1])),
}
writeFileSync(join(ROOT, 'data', 'meta.json'), JSON.stringify(meta, null, 2) + '\n')
console.log(`Built han-variants: ${meta.characters} characters, ${meta.directedPairs} directed pairs (${meta.widenedDirectedPairs} widened) across ${meta.blocks} blocks.`)
