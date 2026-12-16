import { getHanziById } from '../data/hanziBank'
import {
  getWheelModifier,
  getWheelTargetById,
  WHEEL_MODIFIERS,
  WHEEL_OBJECT_IDS,
  WHEEL_TARGETS,
  type WheelTarget,
} from '../data/wheelCombos'
import { shuffleList } from './orchardProblem'
import { ROUND_SIZE } from './playKind'

export const WHEEL_DRUM_SIZE = 5

export type WheelQuestion = {
  targetId: string
  leftWheelIds: string[]
  rightWheelIds: string[]
  initialLeftIndex: number
  initialRightIndex: number
}

function unitRng(rng: () => number): number {
  const raw = rng()
  return raw >= 0 && raw < 1 ? raw : 0
}

export function wrapWheelIndex(index: number, length: number): number {
  if (!Number.isFinite(length) || length <= 0) return 0
  const len = Math.trunc(length)
  if (len <= 0) return 0
  const wrapped = ((Math.trunc(index) % len) + len) % len
  return wrapped === 0 ? 0 : wrapped
}

function buildLeftWheelIds(targetLeftId: string, rng: () => number): string[] {
  const targetMod = getWheelModifier(targetLeftId)
  const sizeIds = WHEEL_MODIFIERS.filter((m) => m.effectKind === 'size').map((m) => m.id)
  const colorIds = WHEEL_MODIFIERS.filter((m) => m.effectKind === 'color').map((m) => m.id)

  const extras: string[] = []
  if (targetMod?.effectKind === 'size') {
    const oppositeSize = sizeIds.find((id) => id !== targetLeftId)
    if (oppositeSize) extras.push(oppositeSize)
    const colors = shuffleList(colorIds, rng)
    for (const id of colors) {
      if (extras.length >= WHEEL_DRUM_SIZE - 1) break
      extras.push(id)
    }
  } else {
    const oneSize = shuffleList(sizeIds, rng)[0]
    if (oneSize) extras.push(oneSize)
    const remaining = shuffleList(
      WHEEL_MODIFIERS.map((m) => m.id).filter((id) => id !== targetLeftId && !extras.includes(id)),
      rng,
    )
    for (const id of remaining) {
      if (extras.length >= WHEEL_DRUM_SIZE - 1) break
      extras.push(id)
    }
  }

  return shuffleList([targetLeftId, ...extras.slice(0, WHEEL_DRUM_SIZE - 1)], rng)
}

function buildRightWheelIds(targetRightId: string, rng: () => number): string[] {
  const distractors = shuffleList(
    WHEEL_OBJECT_IDS.filter((id) => id !== targetRightId),
    rng,
  ).slice(0, WHEEL_DRUM_SIZE - 1)
  return shuffleList([targetRightId, ...distractors], rng)
}

function pickNonTargetIndex(wheelIds: readonly string[], targetId: string, rng: () => number): number {
  const candidates: number[] = []
  for (let i = 0; i < wheelIds.length; i += 1) {
    if (wheelIds[i] !== targetId) candidates.push(i)
  }
  if (candidates.length === 0) return 0
  const pick = Math.floor(unitRng(rng) * candidates.length)
  return candidates[pick] ?? candidates[0]!
}

function createWheelQuestion(target: WheelTarget, rng: () => number): WheelQuestion {
  const leftWheelIds = buildLeftWheelIds(target.leftId, rng)
  const rightWheelIds = buildRightWheelIds(target.rightId, rng)
  const initialLeftIndex = pickNonTargetIndex(leftWheelIds, target.leftId, rng)
  const initialRightIndex = pickNonTargetIndex(rightWheelIds, target.rightId, rng)
  return {
    targetId: target.id,
    leftWheelIds,
    rightWheelIds,
    initialLeftIndex,
    initialRightIndex,
  }
}

export function buildWheelRound(options?: {
  reviewIds?: readonly string[]
  count?: number
  rng?: () => number
}): WheelQuestion[] {
  const rng = options?.rng ?? Math.random
  const count = Math.max(0, options?.count ?? ROUND_SIZE)
  if (count === 0) return []

  const reviewSet = new Set(options?.reviewIds ?? [])
  const maxReviews = Math.min(2, count)

  const reviewTargets = shuffleList(
    WHEEL_TARGETS.filter(
      (item) =>
        reviewSet.has(item.leftId) || reviewSet.has(item.rightId) || reviewSet.has(item.id),
    ),
    rng,
  ).slice(0, maxReviews)

  const usedIds = new Set(reviewTargets.map((item) => item.id))
  const rest = shuffleList(
    WHEEL_TARGETS.filter((item) => !usedIds.has(item.id)),
    rng,
  )

  const picked = shuffleList(
    [...reviewTargets, ...rest.slice(0, Math.max(0, count - reviewTargets.length))],
    rng,
  ).slice(0, count)

  return picked.map((target) => createWheelQuestion(target, rng))
}

function isValidWheelDrum(drum: unknown, requiredId: string): drum is string[] {
  if (!Array.isArray(drum) || drum.length !== WHEEL_DRUM_SIZE) return false
  const seen = new Set<string>()
  for (const id of drum) {
    if (typeof id !== 'string' || !getHanziById(id) || seen.has(id)) return false
    seen.add(id)
  }
  return seen.has(requiredId)
}

export function isValidWheelQuestion(value: unknown): value is WheelQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.targetId !== 'string') return false
  const target = getWheelTargetById(q.targetId)
  if (!target) return false
  if (!isValidWheelDrum(q.leftWheelIds, target.leftId)) return false
  if (!isValidWheelDrum(q.rightWheelIds, target.rightId)) return false
  if (
    typeof q.initialLeftIndex !== 'number' ||
    !Number.isInteger(q.initialLeftIndex) ||
    q.initialLeftIndex < 0 ||
    q.initialLeftIndex >= WHEEL_DRUM_SIZE
  ) {
    return false
  }
  if (
    typeof q.initialRightIndex !== 'number' ||
    !Number.isInteger(q.initialRightIndex) ||
    q.initialRightIndex < 0 ||
    q.initialRightIndex >= WHEEL_DRUM_SIZE
  ) {
    return false
  }
  const initialLeftId = q.leftWheelIds[q.initialLeftIndex]
  const initialRightId = q.rightWheelIds[q.initialRightIndex]
  return !(initialLeftId === target.leftId && initialRightId === target.rightId)
}
