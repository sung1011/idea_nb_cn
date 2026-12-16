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
): string[] {
  const blockedIds = new Set<string>([target.id, ...extraBlockedIds])
  const blockedSyllables = new Set<string>([target.syllable, ...extraBlockedSyllables])
  const candidates = shuffleList(
    pool.filter((entry) => !blockedIds.has(entry.id) && !blockedSyllables.has(entry.syllable)),
    rng,
  )
  const picked: string[] = []
  for (const item of candidates) {
    if (blockedSyllables.has(item.syllable)) continue
    blockedSyllables.add(item.syllable)
    picked.push(item.id)
    if (picked.length >= count) break
  }
  return picked
}
