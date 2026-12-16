import {
  COMPOUND_BANK,
  DISTRACTOR_PARTS,
  getCompoundById,
  type CompoundEntry,
  type RadicalPart,
} from '../data/compoundBank'
import { shuffleList } from './orchardProblem'
import { ROUND_SIZE } from './playKind'

export type BlocksQuestion = {
  compoundId: string
  /** 积木盘上的 4 块彩色木积木（2 块正确偏旁 + 2 块字形不冲突的干扰偏旁） */
  trayParts: RadicalPart[]
}

export type BlocksEval =
  | { ok: true }
  | {
      ok: false
      /** 放错或未填的槽位索引（0 或 1） */
      wrongSlots: number[]
      /** 放对的槽位保留原积木，放错位置置 null */
      keptSlots: [RadicalPart | null, RadicalPart | null]
      /** 是否属于两块偏旁都找对了但位置颠倒 */
      swapped: boolean
    }

function clonePart(part: RadicalPart): RadicalPart {
  return {
    id: part.id,
    glyph: part.glyph,
    meaning: part.meaning,
    color: part.color,
  }
}

function buildTrayParts(compound: CompoundEntry, rng: () => number): RadicalPart[] {
  const [part0, part1] = compound.parts
  const blockedGlyphs = new Set<string>([part0.glyph, part1.glyph])
  const blockedIds = new Set<string>([part0.id, part1.id])

  const candidates = shuffleList(
    DISTRACTOR_PARTS.filter(
      (item) => !blockedGlyphs.has(item.glyph) && !blockedIds.has(item.id),
    ),
    rng,
  )

  const distractors: RadicalPart[] = []
  for (const item of candidates) {
    if (blockedGlyphs.has(item.glyph) || blockedIds.has(item.id)) continue
    blockedGlyphs.add(item.glyph)
    blockedIds.add(item.id)
    distractors.push(clonePart(item))
    if (distractors.length >= 2) break
  }

  return shuffleList([clonePart(part0), clonePart(part1), ...distractors], rng)
}

export function buildBlocksRound(options?: {
  count?: number
  rng?: () => number
}): BlocksQuestion[] {
  const rng = options?.rng ?? Math.random
  const count = Math.max(0, Math.min(options?.count ?? ROUND_SIZE, COMPOUND_BANK.length))
  const picked = shuffleList(COMPOUND_BANK, rng).slice(0, count)

  return picked.map((compound) => ({
    compoundId: compound.id,
    trayParts: buildTrayParts(compound, rng),
  }))
}

export function evaluateBlockSlots(
  compound: CompoundEntry,
  slots: readonly [RadicalPart | null, RadicalPart | null],
): BlocksEval {
  const [target0, target1] = compound.parts
  const [slot0, slot1] = slots

  const match0 = slot0 !== null && slot0.glyph === target0.glyph
  const match1 = slot1 !== null && slot1.glyph === target1.glyph

  if (match0 && match1) {
    return { ok: true }
  }

  const swapped =
    slot0 !== null &&
    slot1 !== null &&
    target0.glyph !== target1.glyph &&
    slot0.glyph === target1.glyph &&
    slot1.glyph === target0.glyph

  const wrongSlots: number[] = []
  const keptSlots: [RadicalPart | null, RadicalPart | null] = [null, null]

  if (match0) {
    keptSlots[0] = slot0
  } else {
    wrongSlots.push(0)
  }

  if (match1) {
    keptSlots[1] = slot1
  } else {
    wrongSlots.push(1)
  }

  return {
    ok: false,
    wrongSlots,
    keptSlots,
    swapped,
  }
}

function isRadicalPart(value: unknown): value is RadicalPart {
  if (!value || typeof value !== 'object') return false
  const p = value as Record<string, unknown>
  return (
    typeof p.id === 'string' &&
    p.id.length > 0 &&
    typeof p.glyph === 'string' &&
    p.glyph.length > 0 &&
    typeof p.meaning === 'string' &&
    p.meaning.length > 0 &&
    typeof p.color === 'string' &&
    p.color.length > 0
  )
}

export function isValidBlocksQuestion(value: unknown): value is BlocksQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.compoundId !== 'string') return false
  const compound = getCompoundById(q.compoundId)
  if (!compound) return false
  if (!Array.isArray(q.trayParts) || q.trayParts.length !== 4) return false

  const byId = new Map<string, RadicalPart>()
  for (const rawPart of q.trayParts) {
    if (!isRadicalPart(rawPart) || byId.has(rawPart.id)) return false
    byId.set(rawPart.id, rawPart)
  }

  const [req0, req1] = compound.parts
  const found0 = byId.get(req0.id)
  const found1 = byId.get(req1.id)
  if (!found0 || !found1) return false
  if (found0.glyph !== req0.glyph || found1.glyph !== req1.glyph) return false

  const requiredGlyphs = new Set<string>([req0.glyph, req1.glyph])
  const distractorGlyphs = new Set<string>()
  for (const part of byId.values()) {
    if (part.id === req0.id || part.id === req1.id) continue
    if (requiredGlyphs.has(part.glyph) || distractorGlyphs.has(part.glyph)) return false
    distractorGlyphs.add(part.glyph)
  }

  return distractorGlyphs.size === 2
}
