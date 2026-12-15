// Attested Han component substitutions and layout alternations (異構字).

export type ComponentSubstitution = {
  a: string
  b: string
  count: number
  predicted: number
  agreed: number
  pairs: string[]
}

export type LayoutAlternation = {
  rule: string
  anchor: string
  a: string
  b: string
  count: number
  predicted: number
  agreed: number
  pairs: string[]
}

export function parseComponentVariants(text: string): ComponentSubstitution[] {
  const out: ComponentSubstitution[] = []
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#') || line.startsWith('a\t')) continue
    const [a, b, count, predicted, agreed, pairs] = line.split('\t')
    if (!a || !b) continue
    out.push({
      a,
      b,
      count: Number(count) || 0,
      predicted: Number(predicted) || 0,
      agreed: Number(agreed) || 0,
      pairs: pairs ? pairs.split(' ').filter(Boolean) : [],
    })
  }
  return out
}

export function parseLayoutVariants(text: string): LayoutAlternation[] {
  const out: LayoutAlternation[] = []
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#') || line.startsWith('rule\t')) continue
    const [rule, anchor, a, b, count, predicted, agreed, pairs] = line.split('\t')
    if (!rule || !a || !b) continue
    out.push({
      rule,
      anchor,
      a,
      b,
      count: Number(count) || 0,
      predicted: Number(predicted) || 0,
      agreed: Number(agreed) || 0,
      pairs: pairs ? pairs.split(' ').filter(Boolean) : [],
    })
  }
  return out
}
