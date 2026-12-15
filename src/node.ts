// Node/Bun filesystem loader for han-variants sharded block tables.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { createVariantStore, type VariantStore } from './index'

export const DEFAULT_BLOCKS_DIR = fileURLToPath(new URL('../data/blocks', import.meta.url))

export function createFileStore(blocksDir = DEFAULT_BLOCKS_DIR, cacheMax = 128): VariantStore {
  return createVariantStore(async block => {
    try {
      return await readFile(join(blocksDir, `${block}.tsv`), 'utf8')
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'ENOENT') return null
      throw err
    }
  }, cacheMax)
}
