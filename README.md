# han-variants

Attributed CJK variant character (異體字 / 異寫字) graph, component/layout substitutions, unencoded IDS variants from [Rare Character Compendium (RCC)](https://rare.glyphatlas.org/), and cursive/PUA links, sharded into 256-codepoint TSV blocks for browser, Cloudflare Workers, and Node/Bun runtimes.

## Data sources

- **Rare Character Compendium (珍字集覽, RCC)** (`rare.glyphatlas.org/api/export?format=json`) — attested encoded, char-to-IDS, and IDS-to-IDS variant/unifiable/simplified relations (CC-BY-SA-4.0)
- **GlyphWiki** (`glyphwiki.org`) — unencoded IDS-to-char and encoded variant links (GlyphWiki License)
- **CBETA Gaiji & IDS v1.2** (`cbeta-org/cbeta_gaiji`, `CBETA難字庫IDS版_1.2`) — Buddhist/historical encoded and unencoded IDS variants with MOE variant IDs (CC-BY-SA-4.0)
- **Unicode Han Database (Unihan 18.0.0)** — `Unihan_Variants.txt` (Unicode-3.0)
- **Unicode Character Database & SealSources** — `UnicodeData.txt`, `SealSources.txt` (Unicode-3.0)
- **CJKVI Variants Database** (`cjkvi/cjkvi-variants`) — HYDZD, HYDCD, MOE `twedu`, Koseki, JIS X 0212/0213, Joyo, Jinmei, Hyogai, etc. (Public Domain)
- **Yitizi 異體字** (`nk2028/yitizi`) — `ytenx` and `yitizi.txt` (CC0-1.0)
- **OpenCC** (`BYVoid/OpenCC`) — Traditional/Simplified, Taiwan, Hong Kong, Japan Shinjitai, Seal variants (Apache-2.0)
- **Wikidata** — Property P5475 CJKV variant character (CC0-1.0)
- **MJ縮退マップ & MJ文字情報一覧表** (IPA) — `MJShrinkMap` & `mji` (CC-BY-SA-2.1-JP)
- **通用规范汉字表（2013）** (`mandel59/tongyongguifanhanzibiao`, via Mojidata) — 规范字与繁体字、异体字对照表 (CC0-1.0)
- **入国管理局正字** (`mandel59/nyukanseiji`, via Mojidata) — 出入国在留管理庁 別表第四 簡体字・異体字・PUA対応表
- **常用漢字表** (`mandel59/joyokanjihyo`, via Mojidata) — 文化庁 常用漢字 新旧字体・許容字体
- **同音の漢字による書きかえ** (`mandel59/doonnokanjiniyorukakikae`, via Mojidata) — 1956 substitution table (CC0-1.0)
- **HNG 漢字字体規範史データセット** (`chise/hng-basic-data`) — basic dataset (CC-BY-SA-4.0)
- **Cursive Glyphs** (`mkpoli/cursive-glyphs`) — normalized cursive forms & PUA links (MIT)
- **MOE PUA** (`happyhakka.moe.edu.tw/crechar`) — Ministry of Education PUA-to-Unicode character mappings
- **MOE 異體字字典** (`kcwu/moedict-variants`) — Taiwan Ministry of Education *Dictionary of Chinese Character Variants* A/B/C tables (incl. Extension B–G code points)
- **IRG IWDS** (`yi-bai/iwds`) — ISO/IEC JTC1/SC2/WG2/IRG disunified character pairs
- **Computer Hanzi Dictionary (`chd`)** — compiler, origin and terms unknown; its tags name 楊寶忠《疑難字考釋與研究》《疑難字續考》、張涌泉《漢語俗字叢考》、韓小荊《可洪音義研究》、大正大藏經、龍龕手鏡研究、字典考正、中華字海、康熙字典、集韻、韓國人名、二簡字等
- **《新華字典》第12版 (`xinhua12`)** — 繁簡與異體字對照表（非自動擴展層）
- **漢字音典 (`mcpdict`)** (`osfans/MCPDict`) — 異體字與開放漢字統一字表，涵蓋Unicode擴展區A–J（倉庫為MIT許可；部分異體關係出自韻典網）
- **古辭書異體關係 (`hdic`)** (`shikeda/HDIC`) — 宋本玉篇・新撰字鏡・新修玉篇古辭書釋義（古作・俗作・正作・今作・或作・亦作・字同）
- **臺灣台語常用詞辭典 (`kip-sutian`)** (`sutian.moe.edu.tw`) — 教育部單字異用字對照表（非自動擴展層）
- **古典字書・韻書釋義 (`classical-dicts`)** — 康熙字典・洪武正韻・五音集韻・集韻・廣韻・說文解字・類篇・王仁昫切韻（含已編碼異體與未編碼構字式）。文本出自漢籍リポジトリ（CC BY-SA 4.0）、青雀古籍（CC BY-SA 4.0）、nk2028 tshet-uinh-data（CC0）
- **IDS Input (`ids-input`)** (`mkpoli/ids-input`) — IRG撤回字手寫／規範構字式對應與審訂構字式覆寫
- **簡化字譜 (`han-simplified`)** (`hans.glyphatlas.org`, `mkpoli/han-simplified`) — 原書校對漢字簡化方案（1934 手頭字第一期字彙、1935 第一批簡體字表、1964 簡化字總表、1977 第二次漢字簡化方案草案、1949 日本當用漢字字體表，含未編碼構字式）（MIT）
- **高麗大藏經異體字典 (`koryo-tripitaka`)** — 李圭甲編《高麗大藏經異體字典》（高麗大藏經研究所，2000），收錄高麗大藏經刻板異體字與未編碼構字式及經號典據
- **Structural Derivation (`han-variants/derive`)** — Editorial tier generating 1-step component-substituted and layout-alternated 異寫字 IDS from `data/components.tsv` and `data/layouts.tsv`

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

## Licence

The code is under the MIT License. The tables in `data` keep the terms of the source each row names: rows from `classical-dicts`, `hdic`, `cbeta`, `rcc`, `hng-basic-data` and `glyph-atlas`, for example, are under CC BY-SA 4.0 and need its credit. [`LICENSE-DATA.md`](LICENSE-DATA.md) lists the terms and credit of every source.
