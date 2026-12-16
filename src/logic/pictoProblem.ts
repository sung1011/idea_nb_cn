import { getHanziById, pictoHanziPool, type HanziEntry } from '../data/hanziBank'
import { pickDistractorIds, shuffleList } from './orchardProblem'
import { ROUND_SIZE } from './playKind'

export type PictoQuestion = {
  targetId: string
  /** 固定 4 个不重复、且音节不冲突的候选字 ID */
  optionIds: string[]
}

export function buildPictoRound(options?: {
  reviewIds?: readonly string[]
  count?: number
  rng?: () => number
}): PictoQuestion[] {
  const rng = options?.rng ?? Math.random
  const count = options?.count ?? ROUND_SIZE
  const pool = pictoHanziPool()
  const poolIdSet = new Set(pool.map((item) => item.id))

  const reviewTargets: HanziEntry[] = []
  for (const id of options?.reviewIds ?? []) {
    if (reviewTargets.length >= 2) break
    if (!poolIdSet.has(id)) continue
    if (reviewTargets.some((item) => item.id === id)) continue
    const entry = getHanziById(id)
    if (entry) reviewTargets.push(entry)
  }

  const remaining = shuffleList(
    pool.filter((entry) => !reviewTargets.some((rev) => rev.id === entry.id)),
    rng,
  )
  const targets = shuffleList(
    [...reviewTargets, ...remaining.slice(0, Math.max(0, count - reviewTargets.length))],
    rng,
  ).slice(0, count)

  return targets.map((target) => {
    const distractors = pickDistractorIds(target, pool, 3, rng)
    const optionIds = shuffleList([target.id, ...distractors], rng)
    return { targetId: target.id, optionIds }
  })
}

export function isValidPictoQuestion(value: unknown): value is PictoQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.targetId !== 'string') return false
  const target = getHanziById(q.targetId)
  if (!target || !target.picto) return false
  if (!Array.isArray(q.optionIds) || q.optionIds.length !== 4) return false
  const seen = new Set<string>()
  for (const id of q.optionIds) {
    if (typeof id !== 'string' || !getHanziById(id) || seen.has(id)) return false
    seen.add(id)
  }
  return seen.has(q.targetId)
}
