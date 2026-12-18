import { getHanziById, hanziForScope, type BankScope, type HanziEntry } from '../data/hanziBank'
import { pickDistractorIds, shuffleList } from './hanziSelection'
import { ROUND_SIZE } from './playKind'

export type SandQuestion = {
  targetId: string
  /** 固定 4 个不重复、且音节不冲突的埋藏字 ID */
  optionIds: string[]
}

export const BRUSH_COMPLETE = 100

export function buildSandRound(options: {
  scope: BankScope
  reviewIds?: readonly string[]
  masteredIds?: readonly string[]
  count?: number
  rng?: () => number
}): SandQuestion[] {
  const rng = options.rng ?? Math.random
  const count = options.count ?? ROUND_SIZE
  const fullPool = hanziForScope(options.scope)
  const masteredSet = new Set(options.masteredIds ?? [])
  const activePool = fullPool.filter((item) => !masteredSet.has(item.id))
  if (activePool.length === 0) return []

  const activeIdSet = new Set(activePool.map((item) => item.id))

  // 温和混入最多 2 道属于当前范围且未毕业的最近错字
  const reviewTargets: HanziEntry[] = []
  for (const id of options.reviewIds ?? []) {
    if (reviewTargets.length >= 2) break
    if (!activeIdSet.has(id)) continue
    if (reviewTargets.some((item) => item.id === id)) continue
    const entry = getHanziById(id)
    if (entry) reviewTargets.push(entry)
  }

  const remainingPool = shuffleList(
    activePool.filter((entry) => !reviewTargets.some((rev) => rev.id === entry.id)),
    rng,
  )
  const targetCount = Math.min(count, activePool.length)
  const targets = shuffleList(
    [...reviewTargets, ...remainingPool.slice(0, Math.max(0, targetCount - reviewTargets.length))],
    rng,
  ).slice(0, targetCount)

  return targets.map((target) => {
    const distractors = pickDistractorIds(target, fullPool, 3, rng, [], [], activePool)
    const optionIds = shuffleList([target.id, ...distractors], rng)
    return { targetId: target.id, optionIds }
  })
}

export function isValidSandQuestion(value: unknown): value is SandQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.targetId !== 'string' || !getHanziById(q.targetId)) return false
  if (!Array.isArray(q.optionIds) || q.optionIds.length !== 4) return false
  const seen = new Set<string>()
  const syllables = new Set<string>()
  for (const id of q.optionIds) {
    if (typeof id !== 'string' || seen.has(id)) return false
    const entry = getHanziById(id)
    if (!entry || syllables.has(entry.syllable)) return false
    seen.add(id)
    syllables.add(entry.syllable)
  }
  return seen.has(q.targetId)
}

export function advanceBrushProgress(current: number, delta: number): number {
  const base = Number.isFinite(current) ? current : 0
  const step = Number.isFinite(delta) ? delta : 0
  return Math.min(BRUSH_COMPLETE, Math.max(0, base + step))
}

export function isFullyUncovered(progress: number): boolean {
  return Number.isFinite(progress) && progress >= BRUSH_COMPLETE
}
