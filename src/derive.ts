// Structural 異寫字 (editorial / derived tier) engine: generates 1-step component-substituted
// and layout-alternated IDS forms from attested `components.tsv` and `layouts.tsv` rules.
// Kept strictly separate from attested variant blocks to preserve source fidelity.
import type { ComponentSubstitution, LayoutAlternation } from './components.js'

export type DerivedVariant = {
  /** Derived IDS string. */
  ids: string
  /** Whether produced by a component swap or a layout alternation. */
  kind: 'component' | 'layout'
  /** Substituted source component or layout pattern. */
  from: string
  /** Replacement component or layout pattern. */
  to: string
  /** Number of attested pairs backing this substitution rule. */
  count: number
}

export type ComponentIndex = Map<string, { to: string; count: number }[]>

/** Builds a bidirectional component substitution lookup index from parsed `components.tsv` rows. */
export function buildComponentIndex(subs: readonly ComponentSubstitution[], minCount = 2): ComponentIndex {
  const index: ComponentIndex = new Map()
  const add = (from: string, to: string, count: number) => {
    let list = index.get(from)
    if (!list) index.set(from, list = [])
    if (!list.some(item => item.to === to)) list.push({ to, count })
  }
  for (const row of subs) {
    if (row.count < minCount) continue
    add(row.a, row.b, row.count)
    add(row.b, row.a, row.count)
  }
  for (const list of index.values()) list.sort((x, y) => y.count - x.count || x.to.localeCompare(y.to))
  return index
}

const ARITY_2 = new Set([...'⿰⿱⿴⿵⿶⿷⿸⿹⿺⿻⿼⿽'])
const ARITY_3 = new Set([...'⿲⿳'])

type IdsNode = string | { op: string; parts: IdsNode[] }

function parseTree(chars: string[], at = 0): { node: IdsNode; next: number } | null {
  if (at >= chars.length) return null
  const ch = chars[at]
  const arity = ARITY_2.has(ch) ? 2 : ARITY_3.has(ch) ? 3 : 0
  if (!arity) return { node: ch, next: at + 1 }
  const parts: IdsNode[] = []
  let cursor = at + 1
  for (let i = 0; i < arity; i++) {
    const child = parseTree(chars, cursor)
    if (!child) return null
    parts.push(child.node)
    cursor = child.next
  }
  return { node: { op: ch, parts }, next: cursor }
}

function serializeTree(node: IdsNode): string {
  return typeof node === 'string' ? node : node.op + node.parts.map(serializeTree).join('')
}

/**
 * Generates 1-step structural 異寫字 variants of an IDS sequence using attested component
 * substitutions and layout alternations (`flip_lr`, `flip_tb`, `lr_to_tb`).
 */
export function deriveIdsVariants(
  ids: string,
  componentIndex: ComponentIndex,
  layouts: readonly LayoutAlternation[] = [],
  limit = 24,
): DerivedVariant[] {
  const chars = [...ids.trim()]
  const parsed = parseTree(chars, 0)
  if (!parsed || parsed.next !== chars.length || typeof parsed.node === 'string') return []

  const seen = new Set<string>([ids.trim()])
  const out: DerivedVariant[] = []

  const push = (entry: DerivedVariant) => {
    if (seen.has(entry.ids)) return
    seen.add(entry.ids)
    out.push(entry)
  }

  // 1. Component substitutions at any leaf or matching subtree
  const walk = (node: IdsNode, rebuild: (replacement: IdsNode) => IdsNode) => {
    const key = serializeTree(node)
    const swaps = componentIndex.get(key)
    if (swaps) {
      for (const swap of swaps) {
        const nextIds = serializeTree(rebuild(swap.to))
        push({ ids: nextIds, kind: 'component', from: key, to: swap.to, count: swap.count })
      }
    }
    if (typeof node !== 'string') {
      node.parts.forEach((child, idx) => {
        walk(child, rep => rebuild({ op: node.op, parts: node.parts.map((p, i) => i === idx ? rep : p) }))
      })
    }
  }
  walk(parsed.node, n => n)

  // 2. Top-level layout alternations matched strictly against rule.a / rule.b pattern slots (`⬚` wildcard)
  const matchBinaryPattern = (pattern: string, op: string, leftStr: string, rightStr: string): string | null => {
    const p = [...pattern]
    if (p.length !== 3 || p[0] !== op) return null
    if (p[1] === '⬚' && p[2] === rightStr) return leftStr
    if (p[2] === '⬚' && p[1] === leftStr) return rightStr
    return null
  }
  const applyBinaryPattern = (pattern: string, captured: string): string | null => {
    const p = [...pattern]
    if (p.length !== 3) return null
    if (p[1] === '⬚') return `${p[0]}${captured}${p[2]}`
    if (p[2] === '⬚') return `${p[0]}${p[1]}${captured}`
    return null
  }

  if (typeof parsed.node !== 'string' && parsed.node.parts.length === 2) {
    const [left, right] = parsed.node.parts
    const leftStr = serializeTree(left)
    const rightStr = serializeTree(right)
    for (const rule of layouts) {
      const capA = matchBinaryPattern(rule.a, parsed.node.op, leftStr, rightStr)
      if (capA !== null) {
        const nextIds = applyBinaryPattern(rule.b, capA)
        if (nextIds) push({ ids: nextIds, kind: 'layout', from: rule.a, to: rule.b, count: rule.count })
      }
      const capB = matchBinaryPattern(rule.b, parsed.node.op, leftStr, rightStr)
      if (capB !== null) {
        const nextIds = applyBinaryPattern(rule.a, capB)
        if (nextIds) push({ ids: nextIds, kind: 'layout', from: rule.b, to: rule.a, count: rule.count })
      }
    }
  }

  out.sort((a, b) => b.count - a.count || a.ids.localeCompare(b.ids))
  return out.slice(0, limit)
}
