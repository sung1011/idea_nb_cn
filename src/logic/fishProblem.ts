import { getHanziById, hanziForScope, type BankScope, type HanziEntry } from '../data/hanziBank'
import { pickDistractorIds, shuffleList } from './hanziSelection'
import { ROUND_SIZE } from './playKind'

export type FishQuestion = {
  targetId: string
  /** 固定 4 个不重复、且音节不冲突的候选字 ID */
  optionIds: string[]
}

export type FishPosition = {
  x: number
  y: number
}

export function buildFishRound(options: {
  scope: BankScope
  reviewIds?: readonly string[]
  count?: number
  rng?: () => number
}): FishQuestion[] {
  const rng = options.rng ?? Math.random
  const count = Math.max(0, options.count ?? ROUND_SIZE)
  if (count === 0) return []

  const pool = hanziForScope(options.scope)
  const poolIdSet = new Set(pool.map((item) => item.id))

  // 温和混入最多 2 道当前字池内答错过的字
  const maxReview = Math.min(2, count)
  const reviewTargets: HanziEntry[] = []
  for (const id of options.reviewIds ?? []) {
    if (reviewTargets.length >= maxReview) break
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

export function isValidFishQuestion(value: unknown): value is FishQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.targetId !== 'string' || !getHanziById(q.targetId)) return false
  if (!Array.isArray(q.optionIds) || q.optionIds.length !== 4) return false

  const seenIds = new Set<string>()
  const seenSyllables = new Set<string>()
  for (const id of q.optionIds) {
    if (typeof id !== 'string') return false
    const entry = getHanziById(id)
    if (!entry || seenIds.has(id) || seenSyllables.has(entry.syllable)) return false
    seenIds.add(id)
    seenSyllables.add(entry.syllable)
  }
  return seenIds.has(q.targetId)
}

export function findClosestFishIndex(
  hookX: number,
  hookY: number,
  fishPositions: readonly { x: number; y: number }[],
  snapRadius: number,
): number {
  if (
    !Number.isFinite(hookX) ||
    !Number.isFinite(hookY) ||
    !Number.isFinite(snapRadius) ||
    snapRadius < 0
  ) {
    return -1
  }

  const maxDistSq = snapRadius * snapRadius
  let bestIndex = -1
  let bestDistSq = Infinity

  for (let i = 0; i < fishPositions.length; i += 1) {
    const pos = fishPositions[i]!
    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) continue
    const dx = pos.x - hookX
    const dy = pos.y - hookY
    const distSq = dx * dx + dy * dy
    if (distSq <= maxDistSq && distSq < bestDistSq) {
      bestDistSq = distSq
      bestIndex = i
    }
  }

  return bestIndex
}
