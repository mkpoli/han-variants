import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  formatVariantBlock,
  parseVariantBlock,
  RELATION_RANK,
  SOURCES,
  variantBlock,
  variantKindOf,
} from '../src/index'
import { createFileStore } from '../src/node'
import { parseComponentVariants, parseLayoutVariants } from '../src/components'
import { buildComponentIndex, deriveIdsVariants } from '../src/derive'

const store = createFileStore()

describe('han-variants', () => {
  test('computes 256-codepoint hex blocks', () => {
    expect(variantBlock('叔')).toBe('53')
    expect(variantBlock('𠦑')).toBe('209')
    expect(variantBlock('\u{F0000}')).toBe('f00')
    expect(variantBlock('ab')).toBeNull()
    expect(variantKindOf('叔')).toBe('char')
    expect(variantKindOf('\u{F0000}')).toBe('pua')
    expect(variantKindOf('⿰尗刂')).toBe('ids')
  })

  test('finds 𠦑 and full attributed variant set for 叔', async () => {
    const res = await store.lookup('叔')
    expect(res.widened).toContain('𠦑')
    expect(res.widened).toContain('尗')
    expect(res.widened).toContain('𡬟')
    expect(res.widened).toContain('𡬧')
    expect(res.widened).toContain('𡭫')
    expect(res.widened).toContain('𭐳')
    expect(res.widened).toContain('𽢦')
    const link = res.links.find(l => l.target === '𠦑')!
    expect(link.widens).toBe(true)
    expect(link.sources).toContain('cjkvi-variants')
    expect(link.sources).toContain('mj-shrink-map')
    expect(link.sources).toContain('wikidata')
    // Borrowed characters (e.g. 菽) are recorded as non-written and excluded from widened
    const borrowed = res.links.find(l => l.target === '菽')
    expect(borrowed?.widens).toBe(false)
    expect(res.widened).not.toContain('菽')
  })

  test('runs 新字体 links from the older form to the 新字体, as the registers and the 常用漢字表 give them', async () => {
    const dirs = async (from: string, to: string) =>
      (await store.lookup(from)).links.find(l => l.target === to)!.relations.filter(r => r.relation === 'shinjitai').map(r => r.dir)
    for (const [older, newer] of [...'乘乗 亂乱 亞亜'.split(' ')]) {
      expect([older + newer, await dirs(older, newer)]).toEqual([older + newer, ['>']])
      expect([newer + older, await dirs(newer, older)]).toEqual([newer + older, ['<']])
    }
  })

  const relationsOf = async (from: string, to: string) =>
    (await store.lookup(from)).links.find(l => l.target === to)!

  test('calls one character with its components in other places 異寫字', async () => {
    const both = async (pair: string) => {
      const [a, b] = [...pair]
      return [await relationsOf(a, b), await relationsOf(b, a)]
    }
    for (const pair of '嶋島 嶌島 曻昇'.split(' ')) {
      for (const link of await both(pair)) {
        const relations = link.relations.map(r => r.relation)
        expect([pair, relations.includes('yixie'), relations.includes('shinjitai'), link.widens]).toEqual([pair, true, false, true])
      }
    }
    // OpenCC, CJKVI and the mainland tables call these 新字体 or simplified themselves; 異寫字 ranks first, and nothing widens.
    for (const pair of '峯峰 羣群 畧略'.split(' ')) {
      for (const link of await both(pair)) {
        const relations = link.relations.map(r => r.relation)
        expect([pair, relations.includes('yixie'), link.widens]).toEqual([pair, true, false])
      }
    }
    expect(RELATION_RANK.yixie).toBeLessThan(RELATION_RANK.shinjitai)
  })

  test('joins no pair that only the family register files together', async () => {
    for (const [a, b] of [...'誥詰 逑述 抂狂 碚培'.split(' ')]) {
      const link = await relationsOf(a, b)
      expect([a + b, link.relations.some(r => r.relation === 'register'), link.widens]).toEqual([a + b, true, false])
    }
  })

  test('keeps a disputed pair related and widens only where no dictionary is quoted against it', async () => {
    const pairs = [['做作', true], ['桌卓', true], ['昜易', false], ['剌刺', false], ['鉃鉄', false], ['甪角', false], ['槑某', false], ['皀香', false], ['赿越', false]] as const
    for (const [pair, widens] of pairs) {
      const [a, b] = [...pair]
      const link = await relationsOf(a, b)
      expect([pair, link.widens, link.relations.some(r => r.relation === 'non-cognate')]).toEqual([pair, widens, !widens])
      expect([pair, link.sources.includes('mj-shrink-map')]).toEqual([pair, true])
    }
  })

  test('bidirectional lookup and 2-hop expansion from 𠦑 reaches 叔 and sibling variants', async () => {
    const direct = await store.lookup('𠦑')
    expect(direct.widened).toContain('叔')

    const expanded = await store.expand('𠦑', { hops: 2, limit: 28 })
    expect(expanded).toContain('叔')
    expect(expanded).toContain('尗')
    expect(expanded).toContain('𡬟')
    expect(expanded).toContain('⿻⿻丶廾小')
  })

  test('keeps simplified pairs apart from auto-widening by default (干/乾/幹)', async () => {
    const res = await store.lookup('干')
    const qian = res.links.find(l => l.target === '乾')
    expect(qian).toBeDefined()
    expect(qian?.simplified).toBe(true)
    expect(qian?.widens).toBe(false)
    expect(res.widened).not.toContain('乾')

    const withSimp = await store.expand('干', { includeSimplified: true, hops: 1 })
    expect(withSimp).toContain('乾')
  })

  test('connects cursive-glyphs PUA forms bidirectionally', async () => {
    const res = await store.lookup('事')
    expect(res.pua.length).toBeGreaterThanOrEqual(3)
    const ru = res.pua.find(l => l.target === '\u{F0000}')
    expect(ru?.sources).toContain('cursive-glyphs')
    expect(ru?.widens).toBe(true)
    expect(ru?.note).toContain('ru')

    const reverse = await store.lookup('\u{F0000}')
    expect(reverse.widened).toContain('事')
  })

  test('round-trips block serialization and parsing', () => {
    const map = new Map([
      ['叔', [
        {
          target: '𠦑',
          kind: 'char' as const,
          written: true,
          widens: true,
          simplified: false,
          relations: [{ dir: '>' as const, relation: 'variant' as const }],
          sources: ['cjkvi-variants', 'wikidata'],
        },
        {
          target: '⿰尗刂',
          kind: 'ids' as const,
          written: true,
          widens: true,
          simplified: false,
          relations: [{ dir: '>' as const, relation: 'ids-variant' as const }],
          sources: ['rare-db'],
          note: 'unencoded variant',
        },
      ]],
    ])
    const tsv = formatVariantBlock(map)
    const parsed = parseVariantBlock(tsv)
    expect(parsed.get('叔')).toEqual(map.get('叔'))
  })

  test('includes RCC (Rare Character Compendium) encoded and unencoded IDS variants', async () => {
    // R+0003 (崠 U+5D20) has RCC variant claims to 𮱪, 𱎶, 崬
    const res = await store.lookup('崠')
    const rccLinks = res.links.filter(l => l.sources.includes('rcc'))
    expect(rccLinks.length).toBeGreaterThanOrEqual(2)
    expect(rccLinks.some(l => l.note?.includes('R+0003'))).toBe(true)
    expect(SOURCES.rcc.url).toBe('https://rare.glyphatlas.org/')
  })

  test('connects MOE PUA mappings bidirectionally', async () => {
    const res = await store.lookup('雞')
    const moe = res.pua.find(l => l.sources.includes('moe-pua'))
    expect(moe).toBeDefined()
    expect(moe?.widens).toBe(true)
    const rev = await store.lookup(moe!.target)
    expect(rev.widened).toContain('雞')
  })

  test('supports unencoded IDS-only lookups and 2-hop expansion (GlyphWiki, CBETA, RCC)', async () => {
    // 叔 now includes unencoded IDS variants from GlyphWiki & RCC
    const shu = await store.lookup('叔')
    expect(shu.ids).toContain('⿰尗刂')
    expect(shu.ids).toContain('⿰𰍪又')
    expect(shu.ids).toContain('⿰𣏔又')
    expect(shu.ids).toContain('⿰𱼀木')

    // Reverse lookup directly from an unencoded IDS sequence (⿰尗刂)
    const unenc = await store.lookup('⿰尗刂')
    expect(unenc.widened).toContain('叔')
    expect(unenc.links.some(l => l.sources.includes('glyphwiki'))).toBe(true)

    // 2-hop expansion from unencoded IDS ⿰尗刂 reaches 叔, 𠦑, 尗, and sibling unencoded IDS
    const expanded = await store.expand('⿰尗刂', { hops: 2, limit: 32 })
    expect(expanded).toContain('叔')
    expect(expanded).toContain('𠦑')
    expect(expanded).toContain('尗')

    // CBETA unencoded IDS (CB00042: [八/異] -> ⿱八異 -> 兾 / 冀)
    const cbeta = await store.lookup('⿱八異')
    expect(cbeta.widened).toContain('兾')
    expect(cbeta.links.some(l => l.sources.includes('cbeta'))).toBe(true)
  })

  test('includes Taiwan MOE 異體字字典 (moedict-variants) and IRG IWDS disunified pairs', async () => {
    const shu = await store.lookup('叔')
    const moe = shu.links.find(l => l.target === '𠦑')
    expect(moe?.sources).toContain('moedict-variants')
    expect(moe?.note).toContain('A00474-002')

    const ren = await store.lookup('任')
    const iwds = ren.links.find(l => l.target === '仼')
    expect(iwds?.sources).toContain('iwds')
    expect(iwds?.widens).toBe(true)
  })

  test('includes Computer Hanzi Dictionary monographs (chd) and Xinhua 12th ed. (xinhua12)', async () => {
    // 大正大藏經 links 尗 <-> 𰍪 (Ext G)
    const shu = await store.lookup('尗')
    const taisho = shu.links.find(l => l.target === '𰍪')
    expect(taisho?.sources).toContain('chd')
    expect(taisho?.note).toContain('大正大藏經')
    expect(taisho?.widens).toBe(true)

    // 疑難字考釋與研究 links 導 <-> 檤
    const dao = await store.lookup('導')
    const yinan = dao.links.find(l => l.target === '檤')
    expect(yinan?.sources).toContain('chd')
    expect(yinan?.note).toContain('疑難字考釋與研究')

    // 《新華字典》第12版 links 发 <-> 發 as non-widening simplified
    const fa = await store.lookup('发')
    const xh = fa.links.find(l => l.target === '發')
    expect(xh?.sources).toContain('xinhua12')
    expect(xh?.simplified).toBe(true)
    expect(xh?.widens).toBe(false)
  })

  test('includes MCPDict (mcpdict), CBETA IDS v1.2, HDIC classical dictionaries (hdic), and KipSutian (kip-sutian)', async () => {
    // MCPDict adds Unicode Ext-H/I/J variants (e.g. 漆 <-> 𱦙)
    const qi = await store.lookup('漆')
    const mcp = qi.links.find(l => l.target === '𱦙')
    expect(mcp?.sources).toContain('mcpdict')
    expect(mcp?.widens).toBe(true)

    // CBETA IDS v1.2 adds unencoded IDS variants (e.g. 冀 <-> ⿱⺈異)
    const ji = await store.lookup('冀')
    const cbIds = ji.links.find(l => l.target === '⿱⺈異')
    expect(cbIds?.sources).toContain('cbeta')
    expect(cbIds?.kind).toBe('ids')

    // HDIC classical dictionaries (宋本玉篇/新撰字鏡/新修玉篇) link 耄 <-> 𠅸 (新撰字鏡:古作)
    const mao = await store.lookup('耄')
    const hdic = mao.links.find(l => l.target === '𠅸')
    expect(hdic?.sources).toContain('hdic')
    expect(hdic?.note).toContain('新撰字鏡')

    // KipSutian 異用字 links 啉 <-> 飲 as non-widening substitute
    const lin = await store.lookup('啉')
    const kip = lin.links.find(l => l.target === '飲')
    expect(kip?.sources).toContain('kip-sutian')
    expect(kip?.widens).toBe(false)
  })

  test('includes recovered GlyphWiki suffixed IDS, classical-dicts, and ids-input IDS pairs (v0.7.0)', async () => {
    // GlyphWiki suffixed IDS name recovered (袁 <-> ⿱土𧘇)
    const yuan = await store.lookup('袁')
    const gw = yuan.links.find(l => l.target === '⿱土𧘇')
    expect(gw?.sources).toContain('glyphwiki')
    expect(gw?.kind).toBe('ids')

    // Classical dictionaries encoded + arity-parsed IDS (王仁昫切韻: 穽 <-> ⿰穽攴)
    const jing = await store.lookup('穽')
    const cl = jing.links.find(l => l.target === '⿰穽攴')
    expect(cl?.sources).toContain('classical-dicts')
    expect(cl?.note).toContain('王仁昫切韻')

    // ids-input IRG withdrawn written <-> canonical IDS (⿰桐亍 <-> ⿲木同亍)
    const tong = await store.lookup('⿰桐亍')
    const ii = tong.links.find(l => l.target === '⿲木同亍')
    expect(ii?.sources).toContain('ids-input')
    expect(ii?.kind).toBe('ids')

    // han-simplified scan-checked schemes (1935 鹽->𥂁, 1964 鹽->盐, 1949 國->国, 1977 雕->⿰刁鸟)
    const yan = await store.lookup('鹽')
    const yan1935 = yan.links.find(l => l.target === '𥂁')
    expect(yan1935?.sources).toContain('han-simplified')
    expect(yan1935?.simplified).toBe(true)
    expect(yan1935?.widens).toBe(false)
    expect(yan1935?.note).toContain('cn-1935')

    const diao = await store.lookup('雕')
    const diao1977 = diao.links.find(l => l.target === '⿰刁鸟')
    expect(diao1977?.sources).toContain('han-simplified')
    expect(diao1977?.kind).toBe('ids')
    expect(diao1977?.note).toContain('cn-1977')
    expect(SOURCES['han-simplified'].url).toBe('https://hans.glyphatlas.org/')
  })

  test('derives structural 異寫字 IDS variants from components.tsv and layouts.tsv', () => {
    const comps = parseComponentVariants(readFileSync(join(import.meta.dir, '../data/components.tsv'), 'utf8'))
    const layouts = parseLayoutVariants(readFileSync(join(import.meta.dir, '../data/layouts.tsv'), 'utf8'))
    const index = buildComponentIndex(comps)
    const derived = deriveIdsVariants('⿰禾火', index, layouts)
    expect(derived.length).toBeGreaterThan(0)
    // flip_lr on 禾 derives ⿰火禾 (秋 <-> 秌)
    expect(derived.some(d => d.kind === 'layout' && d.ids === '⿰火禾')).toBe(true)
    expect(derived.some(d => d.kind === 'component')).toBe(true)

    // Strict anchor position and directionality: ⿰山⬚ -> ⿱山⬚ matches ⿰山木 (and reverse ⿱山木), NOT ⿰木山
    const shanLeft = deriveIdsVariants('⿰山木', index, layouts)
    expect(shanLeft.some(d => d.kind === 'layout' && d.ids === '⿱山木' && d.from === '⿰山⬚' && d.to === '⿱山⬚')).toBe(true)
    const shanTop = deriveIdsVariants('⿱山木', index, layouts)
    expect(shanTop.some(d => d.kind === 'layout' && d.ids === '⿰山木' && d.from === '⿱山⬚' && d.to === '⿰山⬚')).toBe(true)
    const shanRight = deriveIdsVariants('⿰木山', index, layouts)
    expect(shanRight.some(d => d.kind === 'layout' && d.ids === '⿱木山')).toBe(false)
  })

  test('parses component and layout variant tables and exposes source metadata', () => {
    const comps = parseComponentVariants(readFileSync(join(import.meta.dir, '../data/components.tsv'), 'utf8'))
    const layouts = parseLayoutVariants(readFileSync(join(import.meta.dir, '../data/layouts.tsv'), 'utf8'))
    expect(comps.length).toBeGreaterThan(1000)
    expect(layouts.length).toBeGreaterThan(50)
    expect(SOURCES.yitizi.license).toBe('CC0-1.0')
    expect(SOURCES['cjkvi-variants'].license).toBe('PD')
    expect(SOURCES.chd.license).toBe('unknown')
    expect(SOURCES['classical-dicts'].license).toBe('CC-BY-SA-4.0')
    expect(SOURCES.mcpdict.license).toBe('MIT')
    const terms = readFileSync(new URL('../LICENSE-DATA.md', import.meta.url), 'utf8')
    for (const s of Object.values(SOURCES)) expect(terms).toContain(`| \`${s.id}\` | ${s.license} | ${s.attribution}`)
  })

  test('includes han-simplified character and component entries', async () => {
    const store = createFileStore(join(import.meta.dir, '../data/blocks'))
    const bi = await store.lookup('鼻')
    const cn1977 = bi.links.find(l => l.target === '𢍂' && l.sources.includes('han-simplified'))
    expect(cn1977).toBeDefined()
    expect(cn1977?.simplified).toBe(true)

    const fa = await store.lookup('發')
    const cn1934 = fa.links.find(l => l.target === '癹' && l.sources.includes('han-simplified'))
    expect(cn1934).toBeDefined()
    expect(cn1934?.simplified).toBe(true)
  })

  test('includes Koryo Tripitaka Variants (koryo-tripitaka) encoded and unencoded IDS entries', async () => {
    const zhang = await store.lookup('丈')
    const zhangVar = zhang.links.find(l => l.target === '𠀋' && l.sources.includes('koryo-tripitaka'))
    expect(zhangVar).toBeDefined()
    expect(zhangVar?.note).toContain('K-1259')
    expect(zhangVar?.widens).toBe(true)

    const gai = await store.lookup('丐')
    const gaiIds = gai.links.find(l => l.target === '⿰正乚' && l.sources.includes('koryo-tripitaka'))
    expect(gaiIds).toBeDefined()
    expect(gaiIds?.kind).toBe('ids')
    expect(SOURCES['koryo-tripitaka'].name).toContain('高麗大藏經異體字典')
  })
})
