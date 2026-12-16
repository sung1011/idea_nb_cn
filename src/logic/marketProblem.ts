import { getHanziById, HANZI_BANK } from '../data/hanziBank'
import { getMarketPhraseById, MARKET_PHRASES, type MarketPhrase } from '../data/marketPhrases'
import { shuffleList } from './hanziSelection'
import { ROUND_SIZE } from './playKind'

export type MarketQuestion = {
  phraseId: string
  /** 货架上的 6 块汉字木牌 ID（含目标 2 字 + 4 个不冲突干扰字） */
  shelfIds: string[]
}

export type BasketEval =
  | { ok: true }
  | {
      ok: false
      /** 哪些格放错了（0 或 1） */
      wrongSlots: number[]
      /** 放对的格保留（对应位置保留原 ID，放错位置置 null） */
      keptBasket: [string | null, string | null]
      /** 第一个放错的字 ID，便于温和朗读 */
      firstWrongId: string | null
      /** 是否属于两个字都拿对了但顺序颠倒 */
      swapped: boolean
    }

function pickShelfIds(phrase: MarketPhrase, rng: () => number): string[] {
  const [firstId, secondId] = phrase.hanziIds
  const first = getHanziById(firstId)
  const second = getHanziById(secondId)
  const blockedIds = new Set<string>([firstId, secondId])
  const blockedSyllables = new Set<string>([
    ...(first ? [first.syllable] : []),
    ...(second ? [second.syllable] : []),
  ])

  const candidates = shuffleList(
    HANZI_BANK.filter((item) => !blockedIds.has(item.id) && !blockedSyllables.has(item.syllable)),
    rng,
  )

  const distractors: string[] = []
  for (const item of candidates) {
    if (blockedSyllables.has(item.syllable)) continue
    blockedSyllables.add(item.syllable)
    distractors.push(item.id)
    if (distractors.length >= 4) break
  }

  return shuffleList([firstId, secondId, ...distractors], rng)
}

export function buildMarketRound(options?: {
  reviewIds?: readonly string[]
  count?: number
  rng?: () => number
}): MarketQuestion[] {
  const rng = options?.rng ?? Math.random
  const count = options?.count ?? ROUND_SIZE
  const reviewSet = new Set(options?.reviewIds ?? [])

  const reviewPhrases = shuffleList(
    MARKET_PHRASES.filter(
      (item) => reviewSet.has(item.hanziIds[0]) || reviewSet.has(item.hanziIds[1]),
    ),
    rng,
  ).slice(0, 2)

  const usedIds = new Set(reviewPhrases.map((p) => p.id))
  const rest = shuffleList(
    MARKET_PHRASES.filter((item) => !usedIds.has(item.id)),
    rng,
  )

  const picked = shuffleList(
    [...reviewPhrases, ...rest.slice(0, Math.max(0, count - reviewPhrases.length))],
    rng,
  ).slice(0, count)

  return picked.map((phrase) => ({
    phraseId: phrase.id,
    shelfIds: pickShelfIds(phrase, rng),
  }))
}

export function evaluateBasket(
  targetIds: readonly [string, string],
  basket: readonly [string | null, string | null],
): BasketEval {
  const [t0, t1] = targetIds
  const [b0, b1] = basket
  if (b0 === t0 && b1 === t1) {
    return { ok: true }
  }
  const swapped = b0 === t1 && b1 === t0
  const wrongSlots: number[] = []
  const keptBasket: [string | null, string | null] = [null, null]
  let firstWrongId: string | null = null

  if (b0 === t0) {
    keptBasket[0] = b0
  } else {
    wrongSlots.push(0)
    if (b0) firstWrongId = b0
  }

  if (b1 === t1) {
    keptBasket[1] = b1
  } else {
    wrongSlots.push(1)
    if (!firstWrongId && b1) firstWrongId = b1
  }

  return {
    ok: false,
    wrongSlots,
    keptBasket,
    firstWrongId,
    swapped,
  }
}

export function isValidMarketQuestion(value: unknown): value is MarketQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.phraseId !== 'string') return false
  const phrase = getMarketPhraseById(q.phraseId)
  if (!phrase) return false
  if (!Array.isArray(q.shelfIds) || q.shelfIds.length !== 6) return false
  const seen = new Set<string>()
  for (const id of q.shelfIds) {
    if (typeof id !== 'string' || !getHanziById(id) || seen.has(id)) return false
    seen.add(id)
  }
  return seen.has(phrase.hanziIds[0]) && seen.has(phrase.hanziIds[1])
}
