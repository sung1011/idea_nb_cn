import type { HanziEntry } from '../data/hanziBank'

function unitRng(rng: () => number): number {
  const raw = rng()
  return raw >= 0 && raw < 1 ? raw : 0
}

export function shuffleList<T>(items: readonly T[], rng: () => number): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(unitRng(rng) * (i + 1))
    const cur = out[i]!
    out[i] = out[j]!
    out[j] = cur
  }
  return out
}

export function pickDistractorIds(
  target: HanziEntry,
  pool: readonly HanziEntry[],
  count: number,
  rng: () => number,
  extraBlockedIds: readonly string[] = [],
  extraBlockedSyllables: readonly string[] = [],
  preferredPool?: readonly HanziEntry[],
): string[] {
  const blockedIds = new Set<string>([target.id, ...extraBlockedIds])
  const blockedSyllables = new Set<string>([target.syllable, ...extraBlockedSyllables])
  const picked: string[] = []

  const takeFrom = (source: readonly HanziEntry[]) => {
    const candidates = shuffleList(
      source.filter((entry) => !blockedIds.has(entry.id) && !blockedSyllables.has(entry.syllable)),
      rng,
    )
    for (const item of candidates) {
      if (blockedIds.has(item.id) || blockedSyllables.has(item.syllable)) continue
      blockedIds.add(item.id)
      blockedSyllables.add(item.syllable)
      picked.push(item.id)
      if (picked.length >= count) break
    }
  }

  // 优先从在学字里抽干扰项，不足时从全池借用已学会字凑齐 4 选 1（绝不报错或少选项）
  if (preferredPool && preferredPool.length > 0) {
    takeFrom(preferredPool)
  }
  if (picked.length < count) {
    takeFrom(pool)
  }

  return picked
}
