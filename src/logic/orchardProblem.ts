import { getHanziById, hanziForScope, type BankScope, type HanziEntry } from '../data/hanziBank'
import { ROUND_SIZE } from './playKind'

export type OrchardQuestion = {
  targetId: string
  /** 固定 4 个不重复、且音节不冲突的候选字 ID */
  optionIds: string[]
}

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

export function buildOrchardRound(options: {
  scope: BankScope
  reviewIds?: readonly string[]
  count?: number
  rng?: () => number
}): OrchardQuestion[] {
  const rng = options.rng ?? Math.random
  const count = options.count ?? ROUND_SIZE
  const pool = hanziForScope(options.scope)
  const poolIdSet = new Set(pool.map((item) => item.id))

  // 温和混入最多 2 道最近答错过的字
  const reviewTargets: HanziEntry[] = []
  for (const id of options.reviewIds ?? []) {
    if (reviewTargets.length >= 2) break
    if (!poolIdSet.has(id)) continue
    if (reviewTargets.some((item) => item.id === id)) continue
    const entry = getHanziById(id)
    if (entry) reviewTargets.push(entry)
  }

  const remainingPool = shuffleList(
    pool.filter((entry) => !reviewTargets.some((rev) => rev.id === entry.id)),
    rng,
  )
  const targets = shuffleList(
    [...reviewTargets, ...remainingPool.slice(0, Math.max(0, count - reviewTargets.length))],
    rng,
  ).slice(0, count)

  return targets.map((target) => {
    const distractors = pickDistractorIds(target, pool, 3, rng)
    const optionIds = shuffleList([target.id, ...distractors], rng)
    return { targetId: target.id, optionIds }
  })
}

export function isValidOrchardQuestion(value: unknown): value is OrchardQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.targetId !== 'string' || !getHanziById(q.targetId)) return false
  if (!Array.isArray(q.optionIds) || q.optionIds.length !== 4) return false
  const seen = new Set<string>()
  for (const id of q.optionIds) {
    if (typeof id !== 'string' || !getHanziById(id) || seen.has(id)) return false
    seen.add(id)
  }
  return seen.has(q.targetId)
}
