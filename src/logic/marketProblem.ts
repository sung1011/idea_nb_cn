import { getHanziById, HANZI_BANK, hanziForScope, type BankScope } from '../data/hanziBank'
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

function pickShelfIds(
  phrase: MarketPhrase,
  masteredSet: ReadonlySet<string>,
  rng: () => number,
): string[] {
  const [firstId, secondId] = phrase.hanziIds
  const first = getHanziById(firstId)
  const second = getHanziById(secondId)
  const blockedIds = new Set<string>([firstId, secondId])
  const blockedSyllables = new Set<string>([
    ...(first ? [first.syllable] : []),
    ...(second ? [second.syllable] : []),
  ])

  const distractors: string[] = []
  const takeFrom = (candidates: typeof HANZI_BANK) => {
    for (const item of shuffleList(candidates, rng)) {
      if (blockedIds.has(item.id) || blockedSyllables.has(item.syllable)) continue
      blockedIds.add(item.id)
      blockedSyllables.add(item.syllable)
      distractors.push(item.id)
      if (distractors.length >= 4) break
    }
  }

  // 优先从未学会的字里选货架干扰牌，不够时借用全字库补齐 6 块
  takeFrom(HANZI_BANK.filter((item) => !masteredSet.has(item.id)))
  if (distractors.length < 4) {
    takeFrom(HANZI_BANK)
  }

  return shuffleList([firstId, secondId, ...distractors], rng)
}

export function buildMarketRound(options?: {
  scope?: BankScope
  reviewIds?: readonly string[]
  /** 每局最多混入的复习词组数，默认 2 */
  reviewCap?: number
  masteredIds?: readonly string[]
  focusIds?: readonly string[]
  count?: number
  rng?: () => number
}): MarketQuestion[] {
  const rng = options?.rng ?? Math.random
  const reviewCap = Math.max(0, Math.floor(options?.reviewCap ?? 2))
  const count = options?.count ?? ROUND_SIZE
  const masteredSet = new Set(options?.masteredIds ?? [])
  const focusSet = new Set((options?.focusIds ?? []).filter((id) => !masteredSet.has(id)))
  const scopeSet = options?.scope
    ? new Set(hanziForScope(options.scope).map((item) => item.id))
    : null

  // 以熟带生：只要双字词里至少有一个字还在学就保留；两字都已学会才跳过
  const eligiblePhrases = MARKET_PHRASES.filter(
    (item) => !masteredSet.has(item.hanziIds[0]) || !masteredSet.has(item.hanziIds[1]),
  )
  if (eligiblePhrases.length === 0) return []

  const targetCount = Math.min(count, eligiblePhrases.length)
  const focusPhrases = shuffleList(
    eligiblePhrases.filter(
      (item) => focusSet.has(item.hanziIds[0]) || focusSet.has(item.hanziIds[1]),
    ),
    rng,
  ).slice(0, targetCount)
  const usedIds = new Set(focusPhrases.map((p) => p.id))

  const reviewSet = new Set((options?.reviewIds ?? []).filter((id) => !masteredSet.has(id)))
  const reviewPhrases = shuffleList(
    eligiblePhrases.filter(
      (item) =>
        !usedIds.has(item.id) &&
        (reviewSet.has(item.hanziIds[0]) || reviewSet.has(item.hanziIds[1])),
    ),
    rng,
  ).slice(0, reviewCap)
  for (const p of reviewPhrases) usedIds.add(p.id)

  const remaining = eligiblePhrases.filter((item) => !usedIds.has(item.id))
  // 优先推送当前分册范围内的词组（不足时温和补齐其他词组，保证不空局）
  const inScope = scopeSet
    ? shuffleList(
        remaining.filter(
          (item) => scopeSet.has(item.hanziIds[0]) && scopeSet.has(item.hanziIds[1]),
        ),
        rng,
      )
    : []
  const inScopeSet = new Set(inScope.map((p) => p.id))
  const outScope = shuffleList(
    remaining.filter((item) => !inScopeSet.has(item.id)),
    rng,
  )
  const rest = [...inScope, ...outScope]

  const priority = [...focusPhrases, ...reviewPhrases].slice(0, targetCount)
  const picked = shuffleList(
    [...priority, ...rest.slice(0, Math.max(0, targetCount - priority.length))],
    rng,
  ).slice(0, targetCount)

  return picked.map((phrase) => ({
    phraseId: phrase.id,
    shelfIds: pickShelfIds(phrase, masteredSet, rng),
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
