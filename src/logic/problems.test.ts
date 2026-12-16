import { describe, expect, it } from 'vitest'
import { getHanziById } from '../data/hanziBank'
import { getMarketPhraseById } from '../data/marketPhrases'
import {
  buildMarketRound,
  evaluateBasket,
  isValidMarketQuestion,
} from './marketProblem'
import { buildOrchardRound, isValidOrchardQuestion } from './orchardProblem'
import { buildPictoRound, isValidPictoQuestion } from './pictoProblem'

function seededRng(seed = 42): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 0x100000000
    return state / 0x100000000
  }
}

describe('orchardProblem', () => {
  it('generates 10 valid questions with no homophone syllable clashes among 4 options', () => {
    const round = buildOrchardRound({ scope: 'all', rng: seededRng(7) })
    expect(round).toHaveLength(10)

    const targetIds = new Set<string>()
    for (const q of round) {
      expect(isValidOrchardQuestion(q)).toBe(true)
      expect(targetIds.has(q.targetId)).toBe(false)
      targetIds.add(q.targetId)

      const syllables = q.optionIds.map((id) => getHanziById(id)!.syllable)
      expect(new Set(syllables).size).toBe(4)
    }
  })

  it('gently mixes at most 2 review characters that belong to the selected scope', () => {
    const round = buildOrchardRound({
      scope: 'tier1',
      reviewIds: ['hua', 'shan', 'shui', 'hong'], // hong is tier3 so ignored in tier1
      rng: seededRng(11),
    })
    const targets = new Set(round.map((q) => q.targetId))
    expect(targets.has('hua')).toBe(true)
    expect(targets.has('shan')).toBe(true)
    expect(targets.has('hong')).toBe(false)
  })
})

describe('pictoProblem', () => {
  it('generates 10 valid pictograph questions with distinct syllables', () => {
    const round = buildPictoRound({ reviewIds: ['ri', 'yue'], rng: seededRng(19) })
    expect(round).toHaveLength(10)
    const targets = new Set<string>()
    for (const q of round) {
      expect(isValidPictoQuestion(q)).toBe(true)
      targets.add(q.targetId)
      const syllables = q.optionIds.map((id) => getHanziById(id)!.syllable)
      expect(new Set(syllables).size).toBe(4)
    }
    expect(targets.has('ri')).toBe(true)
    expect(targets.has('yue')).toBe(true)
  })
})

describe('marketProblem', () => {
  it('generates 10 valid market rounds with 6-tile non-clashing shelves', () => {
    const round = buildMarketRound({ reviewIds: ['hua'], rng: seededRng(29) })
    expect(round).toHaveLength(10)
    const phrases = new Set<string>()
    for (const q of round) {
      expect(isValidMarketQuestion(q)).toBe(true)
      expect(phrases.has(q.phraseId)).toBe(false)
      phrases.add(q.phraseId)

      const phrase = getMarketPhraseById(q.phraseId)!
      expect(q.shelfIds).toContain(phrase.hanziIds[0])
      expect(q.shelfIds).toContain(phrase.hanziIds[1])
      expect(new Set(q.shelfIds).size).toBe(6)
    }
  })

  it('evaluates exact matches, partial matches keeping right slot, and swapped order', () => {
    expect(evaluateBasket(['hong', 'hua'], ['hong', 'hua'])).toEqual({ ok: true })

    const partial = evaluateBasket(['hong', 'hua'], ['hong', 'cao'])
    expect(partial.ok).toBe(false)
    if (!partial.ok) {
      expect(partial.swapped).toBe(false)
      expect(partial.wrongSlots).toEqual([1])
      expect(partial.keptBasket).toEqual(['hong', null])
      expect(partial.firstWrongId).toBe('cao')
    }

    const swapped = evaluateBasket(['hong', 'hua'], ['hua', 'hong'])
    expect(swapped.ok).toBe(false)
    if (!swapped.ok) {
      expect(swapped.swapped).toBe(true)
      expect(swapped.wrongSlots).toEqual([0, 1])
      expect(swapped.keptBasket).toEqual([null, null])
    }
  })
})
