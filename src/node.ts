// Node/Bun filesystem loader for han-variants sharded character and unencoded IDS block tables.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { createVariantStore, type VariantStore } from './index.js'

export const DEFAULT_BLOCKS_DIR = fileURLToPath(new URL('../data/blocks', import.meta.url))
export const DEFAULT_IDS_DIR = fileURLToPath(new URL('../data/ids', import.meta.url))

async function readTsv(dir: string, name: string): Promise<string | null> {
  try {
    return await readFile(join(dir, `${name}.tsv`), 'utf8')
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === 'ENOENT') return null
    throw err
  }
}

export function createFileStore(
  blocksDir = DEFAULT_BLOCKS_DIR,
  cacheMax = 128,
  idsDir = DEFAULT_IDS_DIR,
): VariantStore {
  return createVariantStore(
    block => readTsv(blocksDir, block),
    { loadIdsBlock: bucket => readTsv(idsDir, bucket), cacheMax },
  )
}
