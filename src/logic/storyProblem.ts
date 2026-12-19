import { getHanziById, HANZI_BANK, hanziForScope, type BankScope, type HanziEntry } from '../data/hanziBank'
import {
  getStorySentenceById,
  STORY_SENTENCES,
  type StorySentence,
} from '../data/storySentences'
import { ROUND_SIZE } from './playKind'

export type StoryQuestion = {
  sentenceId: string
  blankIndex: number
  targetId: string
  optionIds: string[]
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = out[i]!
    out[i] = out[j]!
    out[j] = tmp
  }
  return out
}

function pickDistractors(
  target: HanziEntry,
  sentence: StorySentence,
  rng: () => number,
): string[] {
  const sentenceChars = new Set(sentence.tokens.map((t) => t.char))
  const usedSyllables = new Set<string>([target.syllable])
  const chosen: string[] = []

  // 优先选同主题或临近册次的非同音、非句内重复字
  const primary = shuffle(
    HANZI_BANK.filter(
      (entry) =>
        entry.id !== target.id &&
        !sentenceChars.has(entry.char) &&
        Math.abs(entry.tier - target.tier) <= 2,
    ),
    rng,
  )
  const fallback = shuffle(
    HANZI_BANK.filter((entry) => entry.id !== target.id && !sentenceChars.has(entry.char)),
    rng,
  )

  for (const list of [primary, fallback]) {
    for (const candidate of list) {
      if (chosen.length >= 3) break
      if (chosen.includes(candidate.id)) continue
      if (usedSyllables.has(candidate.syllable)) continue
      usedSyllables.add(candidate.syllable)
      chosen.push(candidate.id)
    }
  }

  for (const candidate of fallback) {
    if (chosen.length >= 3) break
    if (!chosen.includes(candidate.id)) {
      chosen.push(candidate.id)
    }
  }

  return chosen.slice(0, 3)
}

function chooseBlankIndex(
  sentence: StorySentence,
  masteredSet: ReadonlySet<string>,
  focusSet: ReadonlySet<string>,
  reviewSet: ReadonlySet<string>,
  scopeSet: ReadonlySet<string> | null,
): number | null {
  const unmasteredIndices: number[] = []
  for (let i = 0; i < sentence.tokens.length; i += 1) {
    const id = sentence.tokens[i]?.hanziId
    if (id && !masteredSet.has(id)) {
      unmasteredIndices.push(i)
    }
  }
  if (unmasteredIndices.length === 0) return null

  // 优先挖空家长今日重点字
  const focusHit = unmasteredIndices.find((i) => {
    const id = sentence.tokens[i]?.hanziId
    return id ? focusSet.has(id) : false
  })
  if (focusHit !== undefined) return focusHit

  // 其次挖空错题回顾字
  const reviewHit = unmasteredIndices.find((i) => {
    const id = sentence.tokens[i]?.hanziId
    return id ? reviewSet.has(id) : false
  })
  if (reviewHit !== undefined) return reviewHit

  // 其次优先选当前分册范围内的预设或待学字
  if (scopeSet) {
    const defaultId = sentence.tokens[sentence.defaultBlankIndex]?.hanziId
    if (
      unmasteredIndices.includes(sentence.defaultBlankIndex) &&
      defaultId &&
      scopeSet.has(defaultId)
    ) {
      return sentence.defaultBlankIndex
    }
    const scopeHit = unmasteredIndices.find((i) => {
      const id = sentence.tokens[i]?.hanziId
      return id ? scopeSet.has(id) : false
    })
    if (scopeHit !== undefined) return scopeHit
  }

  // 其次使用预设主挖空位
  if (unmasteredIndices.includes(sentence.defaultBlankIndex)) {
    return sentence.defaultBlankIndex
  }

  return unmasteredIndices[0]!
}

function computeKnownRatio(
  sentence: StorySentence,
  blankIndex: number,
  masteredSet: ReadonlySet<string>,
): number {
  let otherLearnable = 0
  let otherKnown = 0
  for (let i = 0; i < sentence.tokens.length; i += 1) {
    if (i === blankIndex) continue
    const id = sentence.tokens[i]?.hanziId
    if (!id) continue
    otherLearnable += 1
    if (masteredSet.has(id)) otherKnown += 1
  }
  return otherLearnable > 0 ? otherKnown / otherLearnable : 0
}

/**
 * 构建「小画书」一轮题目（默认 10 句，支持 5 题短局）：
 * - 核心策略「以熟带生」：优先挑选句中其他字大多已学会、只挖空 1 个重点/待学字的句子
 * - 若传入 scope，优先选择目标字落在当前分册范围内的句子，避免初学者频繁遇到高册生字
 * - 若某句中所有关联汉字均已标记「已学会」，则跳过该句
 */
export function buildStoryRound(options: {
  scope?: BankScope
  masteredIds?: readonly string[]
  focusIds?: readonly string[]
  reviewIds?: readonly string[]
  count?: number
  rng?: () => number
} = {}): StoryQuestion[] {
  const rng = options.rng ?? Math.random
  const count = options.count ?? ROUND_SIZE
  const masteredSet = new Set(options.masteredIds ?? [])
  const focusSet = new Set((options.focusIds ?? []).filter((id) => !masteredSet.has(id)))
  const reviewSet = new Set((options.reviewIds ?? []).filter((id) => !masteredSet.has(id)))
  const scopeSet = options.scope ? new Set(hanziForScope(options.scope).map((e) => e.id)) : null

  type Candidate = {
    sentence: StorySentence
    blankIndex: number
    targetId: string
    priority: number
    inScope: number
    knownRatio: number
    tie: number
  }

  const candidates: Candidate[] = []
  for (const sentence of STORY_SENTENCES) {
    const blankIndex = chooseBlankIndex(sentence, masteredSet, focusSet, reviewSet, scopeSet)
    if (blankIndex === null) continue
    const targetId = sentence.tokens[blankIndex]?.hanziId
    if (!targetId || !getHanziById(targetId)) continue

    let priority = 1
    if (focusSet.has(targetId)) priority = 3
    else if (reviewSet.has(targetId)) priority = 2

    const inScope = scopeSet ? (scopeSet.has(targetId) ? 1 : 0) : 1

    candidates.push({
      sentence,
      blankIndex,
      targetId,
      priority,
      inScope,
      knownRatio: computeKnownRatio(sentence, blankIndex, masteredSet),
      tie: rng(),
    })
  }

  if (candidates.length === 0) return []

  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority
    if (b.inScope !== a.inScope) return b.inScope - a.inScope
    // 以熟带生：周边熟字比例越高越靠前（带一点随机抖动避免每次完全同序）
    const scoreA = a.knownRatio + a.tie * 0.25
    const scoreB = b.knownRatio + b.tie * 0.25
    return scoreB - scoreA
  })

  const picked = candidates.slice(0, Math.min(count, candidates.length))
  return picked.map((item) => {
    const target = getHanziById(item.targetId)!
    const distractors = pickDistractors(target, item.sentence, rng)
    return {
      sentenceId: item.sentence.id,
      blankIndex: item.blankIndex,
      targetId: item.targetId,
      optionIds: shuffle([item.targetId, ...distractors], rng),
    }
  })
}

export function isValidStoryQuestion(value: unknown): value is StoryQuestion {
  if (!value || typeof value !== 'object') return false
  const q = value as Record<string, unknown>
  if (typeof q.sentenceId !== 'string' || typeof q.targetId !== 'string') return false
  if (typeof q.blankIndex !== 'number' || !Number.isInteger(q.blankIndex)) return false
  const sentence = getStorySentenceById(q.sentenceId)
  if (!sentence) return false
  if (q.blankIndex < 0 || q.blankIndex >= sentence.tokens.length) return false
  if (sentence.tokens[q.blankIndex]?.hanziId !== q.targetId) return false
  if (!getHanziById(q.targetId)) return false
  if (!Array.isArray(q.optionIds) || q.optionIds.length !== 4) return false
  const seen = new Set<string>()
  for (const id of q.optionIds) {
    if (typeof id !== 'string' || !getHanziById(id) || seen.has(id)) return false
    seen.add(id)
  }
  return seen.has(q.targetId)
}
