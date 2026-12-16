# han-variants

Attributed CJK variant character (異體字 / 異寫字) graph, component/layout substitutions, unencoded IDS variants from [Rare Character Compendium (RCC)](https://rare.glyphatlas.org/), and cursive/PUA links, sharded into 256-codepoint TSV blocks for browser, Cloudflare Workers, and Node/Bun runtimes.

## Data sources

- **Rare Character Compendium (珍字集覽, RCC)** (`rare.glyphatlas.org/api/export?format=json`) — attested encoded, char-to-IDS, and IDS-to-IDS variant/unifiable/simplified relations (CC-BY-SA-4.0)
- **GlyphWiki** (`glyphwiki.org`) — unencoded IDS-to-char and encoded variant links (GlyphWiki License)
- **CBETA Gaiji** (`cbeta-org/cbeta_gaiji`) — Buddhist/historical encoded and unencoded IDS variants with MOE variant IDs (CC-BY-SA-4.0)
- **Unicode Han Database (Unihan 18.0.0)** — `Unihan_Variants.txt` (Unicode-3.0)
- **Unicode Character Database & SealSources** — `UnicodeData.txt`, `SealSources.txt` (Unicode-3.0)
- **CJKVI Variants Database** (`cjkvi/cjkvi-variants`) — HYDZD, HYDCD, MOE `twedu`, Koseki, JIS X 0212/0213, Joyo, Jinmei, Hyogai, etc. (Public Domain)
- **Yitizi 異體字** (`nk2028/yitizi`) — `ytenx` and `yitizi.txt` (CC0-1.0)
- **OpenCC** (`BYVoid/OpenCC`) — Traditional/Simplified, Taiwan, Hong Kong, Japan Shinjitai, Seal variants (Apache-2.0)
- **Wikidata** — Property P5475 CJKV variant character (CC0-1.0)
- **MJ縮退マップ & MJ文字情報一覧表** (IPA) — `MJShrinkMap` & `mji` (CC-BY-SA-2.1-JP)
- **通用规范汉字表（2013）** (`tongyong-guifan`) — 规范字与繁体字、异体字对照表 (CC0-1.0)
- **HNG 漢字字体規範史データセット** (`chise/hng-basic-data`) — basic dataset (CC-BY-SA-4.0)
- **Cursive Glyphs** (`mkpoli/cursive-glyphs`) — normalized cursive forms & PUA links (MIT)
- **MOE PUA** (`happyhakka.moe.edu.tw/crechar`) — Ministry of Education PUA-to-Unicode character mappings

## Usage

```ts
import { createVariantStore, variantBlock } from 'han-variants'
import { createFileStore } from 'han-variants/node'

// Node / Bun
const store = createFileStore()
const res = await store.lookup('叔')
const expanded = await store.expand('𠦑', { hops: 2, limit: 32 })

// Browser / Cloudflare Workers
const webStore = createVariantStore(async block => {
  const r = await fetch(`/variants/${block}.tsv`)
  return r.ok ? r.text() : null
})
```

## Build & test

```sh
bun run build:data
bun test
bun run check
```
