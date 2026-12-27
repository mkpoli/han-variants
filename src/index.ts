// Attributed CJK variant character (異體字 / 異寫字) graph, sharded by 256-codepoint block.
// Supports encoded characters, unencoded IDS sequences, small seal forms, and cursive/PUA allographs.

export type VariantRelation =
  | 'equivalent'
  | 'variant'
  /** 異寫字: one character with the same components in other places or drawn otherwise (嶋 島); inferred from their IDS. */
  | 'yixie'
  | 'reduction'
  /** Filed together only by the 戸籍統一文字 親字・正字 (誥 詰): no source calls them variants, so neither is written for the other. */
  | 'register'
  | 'z'
  | 'compatibility'
  | 'shinjitai'
  | 'regional'
  | 'shuowen'
  | 'small-seal'
  | 'semantic'
  | 'specialized-semantic'
  | 'overlap'
  | 'simplified'
  | 'cursive'
  | 'pua'
  | 'ids-variant'
  | 'borrowed'
  | 'substitute'
  | 'non-cognate'
  | 'spoofing'

export type VariantDirection = '>' | '<' | '='

export type DirectedRelation = {
  dir: VariantDirection
  relation: VariantRelation
}

export type VariantKind = 'char' | 'ids' | 'pua'

export type VariantLink = {
  /** Target form: encoded character, unencoded IDS sequence, or PUA character. */
  target: string
  /** Whether the target is a standard encoded character, an IDS sequence, or a PUA/cursive code point. */
  kind: VariantKind
  /** Whether one form may be written for the other (excludes register/borrowed/substitute/non-cognate/spoofing and fallback MJ reductions). */
  written: boolean
  /** Whether search/gallery should auto-widen across this pair (written, not simplified/specialized-semantic, and not kept apart by a simplified or register relation). */
  widens: boolean
  /** Whether any source marks this pair as simplified (kept apart from auto-widening by default). */
  simplified: boolean
  /** Directed relation tags attested for this pair. */
  relations: DirectedRelation[]
  /** Attesting source IDs (keys of SOURCES). */
  sources: string[]
  /** Optional concise note (e.g. cursive form slug / label). */
  note?: string
}

export type SourceMeta = {
  id: string
  name: string
  url: string
  license: string
  attribution: string
}

export const SOURCES: Record<string, SourceMeta> = {
  unihan: {
    id: 'unihan',
    name: 'Unicode Han Database (Unihan), Unihan_Variants.txt',
    url: 'https://www.unicode.org/Public/18.0.0/ucd/Unihan.zip',
    license: 'Unicode-3.0',
    attribution: 'Copyright Unicode, Inc.; Unicode License v3',
  },
  'unicode-ucd': {
    id: 'unicode-ucd',
    name: 'Unicode Character Database and SealSources',
    url: 'https://www.unicode.org/Public/18.0.0/ucd/',
    license: 'Unicode-3.0',
    attribution: 'Copyright Unicode, Inc.; Unicode License v3',
  },
  'cjkvi-variants': {
    id: 'cjkvi-variants',
    name: 'CJKVI Variants Database (cjkvi-variants)',
    url: 'https://github.com/cjkvi/cjkvi-variants',
    license: 'PD',
    attribution: '川幡太一 (Taichi Kawabata), CJKVI Variants Database',
  },
  yitizi: {
    id: 'yitizi',
    name: 'Yitizi 異體字 (nk2028)',
    url: 'https://github.com/nk2028/yitizi',
    license: 'CC0-1.0',
    attribution: 'nk2028, Yitizi, CC0 1.0',
  },
  opencc: {
    id: 'opencc',
    name: 'Open Chinese Convert (OpenCC) dictionaries',
    url: 'https://github.com/BYVoid/OpenCC',
    license: 'Apache-2.0',
    attribution: 'OpenCC contributors, Apache License 2.0',
  },
  wikidata: {
    id: 'wikidata',
    name: 'Wikidata property P5475 (CJKV variant character)',
    url: 'https://www.wikidata.org/wiki/Property:P5475',
    license: 'CC0-1.0',
    attribution: 'Wikidata contributors, CC0 1.0',
  },
  'mj-shrink-map': {
    id: 'mj-shrink-map',
    name: 'MJ縮退マップ (IPA)',
    url: 'https://moji.or.jp/mojikiban/map/',
    license: 'CC-BY-SA-2.1-JP',
    attribution: '文字情報基盤 MJ縮退マップ（IPA）, CC BY-SA 2.1 JP',
  },
  'hng-basic-data': {
    id: 'hng-basic-data',
    name: '漢字字体規範史データセット（HNG）基本データセット',
    url: 'https://github.com/chise/hng-basic-data',
    license: 'CC-BY-SA-4.0',
    attribution: '漢字字体規範史データセット保存会『漢字字体規範史データセット（HNG）』基本データセット, CC BY-SA 4.0',
  },
  'cursive-glyphs': {
    id: 'cursive-glyphs',
    name: 'Cursive Glyphs Catalogue',
    url: 'https://github.com/mkpoli/cursive-glyphs',
    license: 'MIT',
    attribution: 'mkpoli, cursive-glyphs',
  },
  'glyph-atlas': {
    id: 'glyph-atlas',
    name: 'Glyph Atlas (curated grapheme families)',
    url: 'https://glyphatlas.org/',
    license: 'CC-BY-SA-4.0',
    attribution: 'Glyph Atlas (https://glyphatlas.org)',
  },
  rcc: {
    id: 'rcc',
    name: 'Rare Character Compendium (珍字集覽, RCC)',
    url: 'https://rare.glyphatlas.org/',
    license: 'CC-BY-SA-4.0',
    attribution: 'Rare Character Compendium (珍字集覽, https://rare.glyphatlas.org)',
  },
  glyphwiki: {
    id: 'glyphwiki',
    name: 'GlyphWiki (dump_newest_only)',
    url: 'https://glyphwiki.org/',
    license: 'GlyphWiki-License',
    attribution: 'GlyphWiki contributors (https://glyphwiki.org/wiki/GlyphWiki:License)',
  },
  cbeta: {
    id: 'cbeta',
    name: 'CBETA Gaiji Database (缺字資料庫)',
    url: 'https://github.com/cbeta-org/cbeta_gaiji',
    license: 'CC-BY-SA-4.0',
    attribution: 'CBETA Chinese Electronic Text Association',
  },
  'tongyong-guifan': {
    id: 'tongyong-guifan',
    name: '通用规范汉字表（2013）附件1 规范字与繁体字、异体字对照表',
    url: 'https://github.com/mandel59/tongyongguifanhanzibiao',
    license: 'CC0-1.0',
    attribution: '国务院『通用规范汉字表』(国发〔2013〕23号); mandel59, CC0 1.0',
  },
  nyukanseiji: {
    id: 'nyukanseiji',
    name: '出入国在留管理庁 在留カード等に係る漢字氏名の表記等に関する告示 別表第四 (nyukanseiji)',
    url: 'https://github.com/mandel59/nyukanseiji',
    license: 'Japan-Government-Notice',
    attribution: '出入国在留管理庁; structured by mandel59/nyukanseiji (mojidata)',
  },
  joyokanjihyo: {
    id: 'joyokanjihyo',
    name: '文化庁 常用漢字表 (joyokanjihyo)',
    url: 'https://github.com/mandel59/joyokanjihyo',
    license: 'Japan-Government-Notice',
    attribution: '文化庁『常用漢字表』; structured by mandel59/joyokanjihyo (mojidata)',
  },
  doon: {
    id: 'doon',
    name: '文化庁 同音の漢字による書きかえ (1956)',
    url: 'https://github.com/mandel59/doonnokanjiniyorukakikae',
    license: 'CC0-1.0',
    attribution: '国語審議会『同音の漢字による書きかえ』; mandel59, CC0 1.0',
  },
  'mj-kanji': {
    id: 'mj-kanji',
    name: 'MJ文字情報一覧表 (IPA)',
    url: 'https://moji.or.jp/mojikiban/mjlist/',
    license: 'CC-BY-SA-2.1-JP',
    attribution: '文字情報基盤 MJ文字情報一覧表（IPA）, CC BY-SA 2.1 JP',
  },
  'moe-pua': {
    id: 'moe-pua',
    name: '教育部・自造字轉換字碼工具 (MOE PUA)',
    url: 'https://happyhakka.moe.edu.tw/crechar/index.html',
    license: 'factual-mapping',
    attribution: 'Ministry of Education, R.O.C., 自造字轉換字碼工具',
  },
  'moedict-variants': {
    id: 'moedict-variants',
    name: '中華民國教育部《異體字字典》(kcwu/moedict-variants)',
    url: 'https://github.com/kcwu/moedict-variants',
    license: 'factual-mapping',
    attribution: '中華民國教育部《異體字字典》; index compiled by kcwu/moedict-variants',
  },
  iwds: {
    id: 'iwds',
    name: 'IRG Working Document Series (yi-bai/iwds) disunified pairs',
    url: 'https://github.com/yi-bai/iwds',
    license: 'factual-mapping',
    attribution: 'ISO/IEC JTC1/SC2/WG2/IRG IWDS; structured by yi-bai/iwds',
  },
  chd: {
    id: 'chd',
    name: 'Computer Hanzi Dictionary (疑難字考釋與研究・漢語俗字叢考・大正大藏經・龍龕手鏡研究・可洪音義研究等)',
    url: 'https://github.com/mkpoli/han-variants',
    license: 'unknown',
    attribution: 'Computer Hanzi Dictionary (电脑汉字字典.csv), compiler, origin and terms unknown; its tags name 楊寶忠《疑難字考釋與研究》《疑難字續考》、張涌泉《漢語俗字叢考》、韓小荊《可洪音義研究》、大正大藏經、龍龕手鏡研究、字典考正、中華字海等',
  },
  xinhua12: {
    id: 'xinhua12',
    name: '《新華字典》第12版 繁簡與異體字對照表',
    url: 'https://github.com/mkpoli/han-variants',
    license: 'factual-mapping',
    attribution: '中國社會科學院語言研究所《新華字典》第12版（商務印書館）',
  },
  mcpdict: {
    id: 'mcpdict',
    name: '漢字音典 (MCPDict) 異體字與統一字表',
    url: 'https://github.com/osfans/MCPDict',
    license: 'MIT',
    attribution: '漢字音典 (MCPDict, osfans/MCPDict; Yun Wang (Maigo)), 異體字與開放漢字統一字表; 部分異體關係出自韻典網 (BYVoid/ytenx)',
  },
  hdic: {
    id: 'hdic',
    name: '古辭書異體關係（宋本玉篇・新撰字鏡・新修玉篇）',
    url: 'https://github.com/shikeda/HDIC',
    license: 'CC-BY-SA-4.0',
    attribution: '池田証寿 / HDIC Project (宋本玉篇・新撰字鏡) 及新修玉篇古辭書釋義',
  },
  'kip-sutian': {
    id: 'kip-sutian',
    name: '中華民國教育部《臺灣台語常用詞辭典》異用字',
    url: 'https://sutian.moe.edu.tw/',
    license: 'CC-BY-ND-3.0-TW',
    attribution: '中華民國教育部《臺灣台語常用詞辭典》異用字表',
  },
  'classical-dicts': {
    id: 'classical-dicts',
    name: '古典字書・韻書釋義（康熙字典・洪武正韻・五音集韻・集韻・廣韻・說文解字・類篇・王仁昫切韻）',
    url: 'https://github.com/kanripo',
    license: 'CC-BY-SA-4.0',
    attribution: '漢籍リポジトリ Kanseki Repository (Christian Wittern) 《集韻》《類篇》《五音集韻》《洪武正韻》《御定康熙字典》文淵閣四庫全書本, CC BY-SA 4.0; 青雀古籍 (YingdaZhao) 《說文解字》, CC BY-SA 4.0; nk2028 tshet-uinh-data 《廣韻》《王仁昫切韻》, CC0 1.0',
  },
  'ids-input': {
    id: 'ids-input',
    name: 'IDS Input（IRG撤回字・手寫／規範構字式對應）',
    url: 'https://github.com/mkpoli/ids-input',
    license: 'GPL-2.0-or-later',
    attribution: 'mkpoli/ids-input, IRG withdrawn glyph written/canonical IDS correspondences',
  },
  'han-simplified': {
    id: 'han-simplified',
    name: '簡化字譜 / Simplified Han Compared（1935・1964・1977・1949）',
    url: 'https://hans.glyphatlas.org/',
    license: 'MIT',
    attribution: 'Glyph Atlas / 簡化字譜 (mkpoli/han-simplified), scan-checked simplification schemes',
  },
  'koryo-tripitaka': {
    id: 'koryo-tripitaka',
    name: '《高麗大藏經異體字典》（李圭甲，2000）',
    url: 'https://kabc.dongguk.edu/',
    license: 'Reference',
    attribution: '李圭甲編《高麗大藏經異體字典》（韓國高麗大藏經研究所，2000，ISBN 89-88482-11-5）',
  },
}

/** Relations under which one form may be written for another. */
export const WRITTEN_FOR: ReadonlySet<VariantRelation> = new Set([
  'equivalent',
  'overlap',
  'semantic',
  'specialized-semantic',
  'variant',
  'z',
  'simplified',
  'shinjitai',
  'regional',
  'shuowen',
  'small-seal',
  'compatibility',
  'reduction',
  'cursive',
  'pua',
  'ids-variant',
])

/** Written relations that do not auto-widen by default (e.g. 干/乾/幹, 台/臺/颱). */
export const NOT_WIDENED: ReadonlySet<VariantRelation> = new Set([
  'simplified',
  'specialized-semantic',
])

/** Relations that keep a pair apart from auto-widening even when another source calls it a plain variant. */
export const KEPT_APART: ReadonlySet<VariantRelation> = new Set(['simplified', 'register'])

/** MJ縮退マップ claim kinds that represent actual 正字 / JIS包摂 variant relations (excluding fallback 類推). */
export const REDUCTION_KINDS = ['親字・正字', '誤字俗字・正字', '正字・俗字等', 'JIS包摂規準・UCS統合規則'] as const

const SYMMETRIC_RELATIONS: ReadonlySet<VariantRelation> = new Set([
  'equivalent',
  'yixie',
  'overlap',
  'semantic',
  'z',
  'borrowed',
  'non-cognate',
  'spoofing',
])

export function isSymmetricRelation(relation: VariantRelation): boolean {
  return SYMMETRIC_RELATIONS.has(relation)
}

/** Priority rank for sorting variant links in search and suggestions (lower = stronger). */
export const RELATION_RANK: Record<VariantRelation, number> = {
  equivalent: 0,
  variant: 1,
  yixie: 1,
  z: 2,
  compatibility: 3,
  reduction: 4,
  shinjitai: 5,
  regional: 6,
  'ids-variant': 7,
  cursive: 8,
  pua: 8,
  shuowen: 9,
  'small-seal': 10,
  semantic: 11,
  overlap: 12,
  simplified: 13,
  'specialized-semantic': 14,
  borrowed: 15,
  substitute: 16,
  register: 17,
  spoofing: 18,
  'non-cognate': 19,
}

export function isPuaChar(text: string): boolean {
  const chars = [...text]
  if (chars.length !== 1) return false
  const cp = chars[0].codePointAt(0)!
  return (cp >= 0xe000 && cp <= 0xf8ff) || (cp >= 0xf0000 && cp <= 0xffffd) || (cp >= 0x100000 && cp <= 0x10fffd)
}

export function variantKindOf(target: string): VariantKind {
  if ([...target].length > 1) return 'ids'
  return isPuaChar(target) ? 'pua' : 'char'
}

/** Whether a string is a multi-character Ideographic Description Sequence (starts with an IDC). */
export function isIdsSequence(text: string): boolean {
  const chars = [...text]
  if (chars.length < 2) return false
  const cp = chars[0].codePointAt(0)!
  return (cp >= 0x2ff0 && cp <= 0x2fff) || cp === 0x31ef
}

/** 256-codepoint hex block name for a single character (e.g. 叔 U+53D4 -> "53", 𠦑 U+20991 -> "209"). */
export function variantBlock(char: string): string | null {
  const chars = [...char]
  if (chars.length !== 1) return null
  return (chars[0].codePointAt(0)! >> 8).toString(16)
}

/** Deterministic 2-hex-digit shard bucket ("00".."ff") for an unencoded IDS sequence. */
export function idsBlock(ids: string): string | null {
  if (!isIdsSequence(ids)) return null
  let hash = 0x811c9dc5
  for (let i = 0; i < ids.length; i++) {
    hash ^= ids.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return ((hash >>> 0) & 0xff).toString(16).padStart(2, '0')
}

function encodeFlags(link: Pick<VariantLink, 'written' | 'widens' | 'simplified' | 'kind'>): string {
  let out = ''
  if (link.widens) out += 'W'
  else if (link.written) out += 'w'
  if (link.simplified) out += 's'
  if (link.kind === 'pua') out += 'p'
  else if (link.kind === 'ids') out += 'i'
  return out || '-'
}

export function formatVariantBlock(rows: Map<string, VariantLink[]>): string {
  const lines: string[] = []
  const keys = [...rows.keys()].sort((a, b) => (a.codePointAt(0)! - b.codePointAt(0)!) || a.localeCompare(b))
  for (const key of keys) {
    const links = rows.get(key)!
    for (const link of links) {
      const rels = link.relations.map(r => `${r.dir}:${r.relation}`).join(',')
      const srcs = link.sources.join(',')
      const cols = [key, link.target, encodeFlags(link), rels, srcs]
      if (link.note) cols.push(link.note.replace(/[\t\n\r]/g, ' '))
      lines.push(cols.join('\t'))
    }
  }
  return lines.length ? `${lines.join('\n')}\n` : ''
}

export function parseVariantBlock(text: string): Map<string, VariantLink[]> {
  const rows = new Map<string, VariantLink[]>()
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue
    const [char, target, flags, relsRaw, srcsRaw, note] = line.split('\t')
    if (!char || !target || !flags || !relsRaw) continue
    const widens = flags.includes('W')
    const written = widens || flags.includes('w')
    const simplified = flags.includes('s')
    const kind: VariantKind = flags.includes('i') ? 'ids' : flags.includes('p') ? 'pua' : variantKindOf(target)
    const relations: DirectedRelation[] = relsRaw.split(',').flatMap(part => {
      const sep = part.indexOf(':')
      if (sep !== 1) return []
      const dir = part[0] as VariantDirection
      const relation = part.slice(2) as VariantRelation
      return [{ dir, relation }]
    })
    const sources = srcsRaw ? srcsRaw.split(',').filter(Boolean) : []
    const link: VariantLink = { target, kind, written, widens, simplified, relations, sources, ...(note ? { note } : {}) }
    const list = rows.get(char)
    if (list) list.push(link)
    else rows.set(char, [link])
  }
  return rows
}

export function rankLink(link: VariantLink): number {
  let best = 99
  for (const { relation } of link.relations) {
    const r = RELATION_RANK[relation] ?? 99
    if (r < best) best = r
  }
  return best
}

export type BlockLoader = (block: string) => Promise<string | null>

export type LookupOptions = {
  /** Only return links with `widens === true`. */
  widensOnly?: boolean
  /** Only return links with `written === true`. */
  writtenOnly?: boolean
  /** Include simplified pairs (kept apart from auto-widening by default). */
  includeSimplified?: boolean
  /** Include non-cognate / borrowed / substitute / spoofing relations (excluded by widensOnly/writtenOnly). */
  includeNonWritten?: boolean
  /** Restrict to specific relation types. */
  relations?: readonly VariantRelation[]
  /** Restrict to specific source IDs. */
  sources?: readonly string[]
}

export type LookupResult = {
  char: string
  links: VariantLink[]
  /** Auto-widened variant forms (characters, IDS, PUA), sorted by strength then source count. */
  widened: string[]
  /** Encoded character variants matching the filter. */
  characters: string[]
  /** Unencoded IDS variants matching the filter. */
  ids: string[]
  /** Cursive / PUA variants matching the filter. */
  pua: VariantLink[]
}

export type ExpandOptions = {
  /** Maximum number of variant forms to return (excluding the input character itself). Default: 32. */
  limit?: number
  /** Traversal depth over widened edges (1 or 2). Default: 2. */
  hops?: 1 | 2
  /** Include simplified variants when expanding. Default: false. */
  includeSimplified?: boolean
  /** Include small-seal forms when expanding. Default: true. */
  includeSmallSeal?: boolean
  /** Include unencoded IDS forms when expanding. Default: true. */
  includeIds?: boolean
  /** Include PUA / cursive forms when expanding. Default: true. */
  includePua?: boolean
}

export type VariantStore = {
  lookup(char: string, options?: LookupOptions): Promise<LookupResult>
  expand(char: string, options?: ExpandOptions): Promise<string[]>
  clearCache(): void
}

function compareLinks(a: VariantLink, b: VariantLink): number {
  const widensDiff = Number(b.widens) - Number(a.widens)
  if (widensDiff !== 0) return widensDiff
  const rankDiff = rankLink(a) - rankLink(b)
  if (rankDiff !== 0) return rankDiff
  const srcDiff = b.sources.length - a.sources.length
  if (srcDiff !== 0) return srcDiff
  return a.target.localeCompare(b.target)
}

export type StoreOptions = {
  /** Optional loader for sharded unencoded IDS blocks (`data/ids/<2hex>.tsv`). */
  loadIdsBlock?: BlockLoader
  /** Maximum cached blocks across char and IDS shards. Default: 64. */
  cacheMax?: number
}

export function createVariantStore(loadBlock: BlockLoader, optionsOrMax: number | StoreOptions = 64): VariantStore {
  const cacheMax = typeof optionsOrMax === 'number' ? optionsOrMax : (optionsOrMax.cacheMax ?? 64)
  const loadIdsBlock = typeof optionsOrMax === 'number' ? undefined : optionsOrMax.loadIdsBlock
  const cache = new Map<string, Map<string, VariantLink[]>>()
  const inflight = new Map<string, Promise<Map<string, VariantLink[]> | null>>()
  const EMPTY = new Map<string, VariantLink[]>()

  function remember(key: string, rows: Map<string, VariantLink[]>) {
    cache.delete(key)
    cache.set(key, rows)
    if (cache.size > cacheMax) {
      const oldest = cache.keys().next().value
      if (oldest !== undefined) cache.delete(oldest)
    }
  }

  async function readShard(key: string, loader: BlockLoader, shard: string): Promise<Map<string, VariantLink[]>> {
    const cached = cache.get(key)
    if (cached) {
      remember(key, cached)
      return cached
    }
    const existing = inflight.get(key)
    if (existing) return (await existing) ?? EMPTY
    const promise = (async () => {
      try {
        const text = await loader(shard)
        if (text === null) return EMPTY
        const rows = parseVariantBlock(text)
        remember(key, rows)
        return rows
      } catch {
        return null
      }
    })().finally(() => inflight.delete(key))
    inflight.set(key, promise)
    return (await promise) ?? EMPTY
  }

  async function rawLinks(form: string): Promise<VariantLink[]> {
    const block = variantBlock(form)
    if (block) {
      const rows = await readShard(`c:${block}`, loadBlock, block)
      return rows.get(form) ?? []
    }
    if (loadIdsBlock) {
      const bucket = idsBlock(form)
      if (bucket) {
        const rows = await readShard(`i:${bucket}`, loadIdsBlock, bucket)
        return rows.get(form) ?? []
      }
    }
    return []
  }

  async function lookup(char: string, options: LookupOptions = {}): Promise<LookupResult> {
    const all = await rawLinks(char)
    const relFilter = options.relations ? new Set(options.relations) : null
    const srcFilter = options.sources ? new Set(options.sources) : null
    const links = all.filter(link => {
      if (options.widensOnly && !link.widens && !(options.includeSimplified && link.simplified)) return false
      if (options.writtenOnly && !link.written) return false
      if (options.includeNonWritten === false && !link.written) return false
      if (relFilter && !link.relations.some(r => relFilter.has(r.relation))) return false
      if (srcFilter && !link.sources.some(s => srcFilter.has(s))) return false
      return true
    }).sort(compareLinks)
    const widened = links.filter(l => l.widens || (options.includeSimplified && l.simplified)).map(l => l.target)
    const characters = links.filter(l => l.kind === 'char').map(l => l.target)
    const ids = links.filter(l => l.kind === 'ids').map(l => l.target)
    const pua = links.filter(l => l.kind === 'pua')
    return { char, links, widened, characters, ids, pua }
  }

  async function expand(char: string, options: ExpandOptions = {}): Promise<string[]> {
    const limit = options.limit ?? 32
    const hops = options.hops ?? 2
    const includeSimplified = options.includeSimplified ?? false
    const includeSmallSeal = options.includeSmallSeal ?? true
    const includeIds = options.includeIds ?? true
    const includePua = options.includePua ?? true

    const allow = (link: VariantLink) => {
      if (!link.widens && !(includeSimplified && link.simplified)) return false
      if (!includeIds && link.kind === 'ids') return false
      if (!includePua && link.kind === 'pua') return false
      if (!includeSmallSeal && link.relations.every(r => r.relation === 'small-seal')) return false
      return true
    }

    const seen = new Set<string>([char])
    const found: string[] = []
    const first = (await rawLinks(char)).filter(allow).sort(compareLinks)
    const hopSeeds: string[] = []

    for (const link of first) {
      if (seen.has(link.target)) continue
      seen.add(link.target)
      found.push(link.target)
      if (link.kind === 'char' && hopSeeds.length < 6) hopSeeds.push(link.target)
      if (found.length >= limit) return found
    }

    if (hops >= 2 && hopSeeds.length > 0 && found.length < limit) {
      const nextWaves = await Promise.all(hopSeeds.map(seed => rawLinks(seed)))
      const second: VariantLink[] = []
      for (const links of nextWaves) {
        for (const link of links) {
          if (allow(link) && !seen.has(link.target)) second.push(link)
        }
      }
      second.sort(compareLinks)
      for (const link of second) {
        if (seen.has(link.target)) continue
        seen.add(link.target)
        found.push(link.target)
        if (found.length >= limit) break
      }
    }

    return found
  }

  return {
    lookup,
    expand,
    clearCache() {
      cache.clear()
      inflight.clear()
    },
  }
}
