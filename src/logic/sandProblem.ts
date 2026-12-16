import { getHanziById, hanziForScope, type BankScope, type HanziEntry } from '../data/hanziBank'
import { pickDistractorIds, shuffleList } from './orchardProblem'
import { ROUND_SIZE } from './playKind'

export type SandQuestion = {
  targetId: string
  /** 固定 4 个不重复、且音节不冲突的埋藏字牌 ID */
  optionIds: string[]
}

export const BRUSH_COMPLETE = 100

export function buildSandRound(options: {
  scope: BankScope
  reviewIds?: readonly string[]
  count?: number
  rng?: () => number
}): SandQuestion[] {
  const rng = options.rng ?? Math.random
  const rawCount = options.count ?? ROUND_SIZE
  const count = Number.isFinite(rawCount) ? Math.max(0, Math.floor(rawCount)) : ROUND_SIZE
  if (count === 0) return []

  const pool = hanziForScope(options.scope)
  const poolIdSet = new Set(pool.map((item) => item.id))
  const maxReviews = Math.min(2, count)

  // 温和混入最多 2 道当前词库内最近答错过的字
  const reviewTargets: HanziEntry[] = []
  for (const id of options.reviewIds ?? []) {
    if (reviewTargets.length >= maxReviews) break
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

export function isValidSandQuestion(value: unknown): value is SandQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.targetId !== 'string' || !getHanziById(q.targetId)) return false
  if (!Array.isArray(q.optionIds) || q.optionIds.length !== 4) return false

  const seenIds = new Set<string>()
  const seenSyllables = new Set<string>()
  for (const id of q.optionIds) {
    if (typeof id !== 'string' || seenIds.has(id)) return false
    const entry = getHanziById(id)
    if (!entry || seenSyllables.has(entry.syllable)) return false
    seenIds.add(id)
    seenSyllables.add(entry.syllable)
  }
  return seenIds.has(q.targetId)
}

export function advanceBrushProgress(current: number, delta: number): number {
  const base = Number.isFinite(current) ? current : 0
  const step = Number.isFinite(delta) ? delta : 0
  const next = base + step
  if (next <= 0) return 0
  if (next >= BRUSH_COMPLETE) return BRUSH_COMPLETE
  return next
}

export function isFullyUncovered(progress: number): boolean {
  return Number.isFinite(progress) && progress >= BRUSH_COMPLETE
}
