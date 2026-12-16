import { getHanziById, hanziForScope, type BankScope, type HanziEntry } from '../data/hanziBank'
import { pickDistractorIds, shuffleList } from './orchardProblem'
import { ROUND_SIZE } from './playKind'

export type DinoQuestion = {
  targetId: string
  /** 固定 4 个不重复、且音节不冲突的饼干候选字 ID */
  optionIds: string[]
}

export function buildDinoRound(options: {
  scope: BankScope
  reviewIds?: readonly string[]
  count?: number
  rng?: () => number
}): DinoQuestion[] {
  const rng = options.rng ?? Math.random
  const count = Math.max(0, options.count ?? ROUND_SIZE)
  const pool = hanziForScope(options.scope)
  const poolIdSet = new Set(pool.map((item) => item.id))

  // 温和混入最多 2 道最近答错过且属于当前字库范围的字
  const maxReviews = Math.min(2, count)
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

export function isValidDinoQuestion(value: unknown): value is DinoQuestion {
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

/**
 * 计算恐龙张嘴程度（0..1）：拖动的饼干越靠近嘴巴（约 220px 内），嘴巴越兴奋地张大。
 */
export function computeMouthOpenness(distancePx: number, maxDistancePx = 220): number {
  const minDistancePx = 32
  if (!Number.isFinite(distancePx) || !Number.isFinite(maxDistancePx) || maxDistancePx <= minDistancePx) {
    return 0
  }
  if (distancePx >= maxDistancePx) return 0
  if (distancePx <= minDistancePx) return 1
  const t = 1 - (distancePx - minDistancePx) / (maxDistancePx - minDistancePx)
  return Number((1 - (1 - t) * (1 - t)).toFixed(3))
}

/**
 * 计算恐龙眼珠偏移量，使双眼平滑跟随手指/饼干方向且不超出眼白范围。
 */
export function computePupilOffset(
  dx: number,
  dy: number,
  maxRadius = 4.2,
): { x: number; y: number } {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || maxRadius <= 0) {
    return { x: 0, y: 0 }
  }
  const dist = Math.hypot(dx, dy)
  if (dist < 0.001) return { x: 0, y: 0 }
  const strength = Math.min(1, dist / 120)
  const r = maxRadius * strength
  return {
    x: Number(((dx / dist) * r).toFixed(2)),
    y: Number(((dy / dist) * r).toFixed(2)),
  }
}
