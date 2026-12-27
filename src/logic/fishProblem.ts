import { getHanziById, hanziForScope, type BankScope, type HanziEntry } from '../data/hanziBank'
import { pickDistractorIds, shuffleList } from './hanziSelection'
import { ROUND_SIZE } from './playKind'

export type FishQuestion = {
  targetId: string
  /** 固定 4 个不重复、且音节不冲突的池塘字鱼 ID */
  optionIds: string[]
}

export type FishPosition = {
  x: number
  y: number
}

export function buildFishRound(options: {
  scope: BankScope
  reviewIds?: readonly string[]
  /** 每局最多混入的复习字数（最近错字 + 遗忘曲线到期字），默认 2 */
  reviewCap?: number
  masteredIds?: readonly string[]
  focusIds?: readonly string[]
  count?: number
  rng?: () => number
}): FishQuestion[] {
  const rng = options.rng ?? Math.random
  const reviewCap = Math.max(0, Math.floor(options.reviewCap ?? 2))
  const count = options.count ?? ROUND_SIZE
  const scopePool = hanziForScope(options.scope)
  const masteredSet = new Set(options.masteredIds ?? [])
  const focusSet = new Set(options.focusIds ?? [])

  const extraFocusEntries: HanziEntry[] = []
  const scopeIdSet = new Set(scopePool.map((item) => item.id))
  for (const id of focusSet) {
    if (masteredSet.has(id) || scopeIdSet.has(id)) continue
    const entry = getHanziById(id)
    if (entry) extraFocusEntries.push(entry)
  }

  const fullPool = [...scopePool, ...extraFocusEntries]
  const activePool = fullPool.filter((item) => !masteredSet.has(item.id))
  if (activePool.length === 0) return []

  const targetCount = Math.min(count, activePool.length)
  const activeIdSet = new Set(activePool.map((item) => item.id))

  const focusTargets = shuffleList(
    activePool.filter((entry) => focusSet.has(entry.id)),
    rng,
  ).slice(0, targetCount)
  const chosenIds = new Set(focusTargets.map((entry) => entry.id))

  // 温和混入最多 2 道最近答错且未毕业的字
  const reviewTargets: HanziEntry[] = []
  for (const id of options.reviewIds ?? []) {
    if (reviewTargets.length >= reviewCap) break
    if (!activeIdSet.has(id) || chosenIds.has(id)) continue
    const entry = getHanziById(id)
    if (entry) {
      reviewTargets.push(entry)
      chosenIds.add(entry.id)
    }
  }

  const remainingPool = shuffleList(
    activePool.filter((entry) => !chosenIds.has(entry.id)),
    rng,
  )
  const priority = [...focusTargets, ...reviewTargets].slice(0, targetCount)
  const targets = shuffleList(
    [...priority, ...remainingPool.slice(0, Math.max(0, targetCount - priority.length))],
    rng,
  ).slice(0, targetCount)

  return targets.map((target) => {
    const distractors = pickDistractorIds(target, fullPool, 3, rng, [], [], activePool)
    const optionIds = shuffleList([target.id, ...distractors], rng)
    return { targetId: target.id, optionIds }
  })
}

export function isValidFishQuestion(value: unknown): value is FishQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.targetId !== 'string' || !getHanziById(q.targetId)) return false
  if (!Array.isArray(q.optionIds) || q.optionIds.length !== 4) return false
  const seen = new Set<string>()
  const syllables = new Set<string>()
  for (const id of q.optionIds) {
    if (typeof id !== 'string' || seen.has(id)) return false
    const entry = getHanziById(id)
    if (!entry) return false
    if (syllables.has(entry.syllable)) return false
    seen.add(id)
    syllables.add(entry.syllable)
  }
  return seen.has(q.targetId)
}

export function findClosestFishIndex(
  hookX: number,
  hookY: number,
  fishPositions: readonly FishPosition[],
  snapRadius: number,
): number {
  if (snapRadius < 0 || fishPositions.length === 0) return -1
  let bestIdx = -1
  let bestDistSq = snapRadius * snapRadius
  for (let i = 0; i < fishPositions.length; i += 1) {
    const fish = fishPositions[i]!
    const dx = hookX - fish.x
    const dy = hookY - fish.y
    const distSq = dx * dx + dy * dy
    if (distSq <= bestDistSq) {
      bestDistSq = distSq
      bestIdx = i
    }
  }
  return bestIdx
}
