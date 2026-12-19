import { describe, expect, it } from 'vitest'
import { HANZI_BANK, hanziForScope, pictoHanziPool } from './hanziBank'
import { getMarketPhraseById, MARKET_PHRASES } from './marketPhrases'
import {
  ALL_LEARNABLE_CHARS,
  isLearnableId,
  LEARNABLE_GROUPS,
} from './masteryCatalog'
import { TRACE_BANK } from './traceBank'
import { buildFishRound } from '../logic/fishProblem'
import { buildMarketRound } from '../logic/marketProblem'
import { buildPictoRound } from '../logic/pictoProblem'
import { buildSandRound } from '../logic/sandProblem'
import { buildTraceRound } from '../logic/traceProblem'

function seededRng(seed = 17): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 0x100000000
    return state / 0x100000000
  }
}

describe('masteryCatalog and masteredIds filtering across all 6 modes', () => {
  it('unifies all 160 unique learnable characters across HANZI_BANK (150) and TRACE_BANK (40)', () => {
    expect(ALL_LEARNABLE_CHARS).toHaveLength(160)
    expect(LEARNABLE_GROUPS.map((g) => g.items.length)).toEqual([10, 24, 24, 12, 30, 30, 30])

    const idSet = new Set(ALL_LEARNABLE_CHARS.map((item) => item.id))
    expect(idSet.size).toBe(160)

    for (const h of HANZI_BANK) expect(isLearnableId(h.id)).toBe(true)
    for (const t of TRACE_BANK) expect(isLearnableId(t.id)).toBe(true)
  })

  it('excludes masteredIds from trace, picto, sand, and fish targets while keeping 4 valid options via distractor borrowing', () => {
    // 萤火虫只留 3 个未学会字 -> 返回 3 题，全部排除则返空
    const traceAllIds = TRACE_BANK.map((t) => t.id)
    const traceMastered = traceAllIds.slice(0, traceAllIds.length - 3)
    const traceShort = buildTraceRound({ masteredIds: traceMastered, rng: seededRng(3) })
    expect(traceShort).toHaveLength(3)
    for (const q of traceShort) expect(traceMastered).not.toContain(q.traceId)
    expect(buildTraceRound({ masteredIds: traceAllIds, rng: seededRng(3) })).toEqual([])

    // 魔术窗只留 2 个未学会字 -> 返回 2 题，且每题仍能借用已学会字凑满 4 个不冲突选项
    const pictoAllIds = pictoHanziPool().map((p) => p.id)
    const pictoMastered = pictoAllIds.slice(0, pictoAllIds.length - 2)
    const pictoShort = buildPictoRound({ masteredIds: pictoMastered, rng: seededRng(5) })
    expect(pictoShort).toHaveLength(2)
    for (const q of pictoShort) {
      expect(pictoMastered).not.toContain(q.targetId)
      expect(q.optionIds).toHaveLength(4)
      expect(q.optionIds).toContain(q.targetId)
    }
    expect(buildPictoRound({ masteredIds: pictoAllIds, rng: seededRng(5) })).toEqual([])

    // 挖沙宝 & 钓字鱼只留 2 个启蒙字 -> 返回 2 题，每题仍有 4 个有效选项
    const tier1Ids = hanziForScope('tier1').map((h) => h.id)
    const tier1Mastered = tier1Ids.slice(0, tier1Ids.length - 2)
    const sandShort = buildSandRound({
      scope: 'tier1',
      masteredIds: tier1Mastered,
      rng: seededRng(9),
    })
    const fishShort = buildFishRound({
      scope: 'tier1',
      masteredIds: tier1Mastered,
      rng: seededRng(11),
    })
    expect(sandShort).toHaveLength(2)
    expect(fishShort).toHaveLength(2)
    for (const q of [...sandShort, ...fishShort]) {
      expect(tier1Mastered).not.toContain(q.targetId)
      expect(q.optionIds).toHaveLength(4)
    }
    expect(buildSandRound({ scope: 'tier1', masteredIds: tier1Ids, rng: seededRng(9) })).toEqual([])
    expect(buildFishRound({ scope: 'tier1', masteredIds: tier1Ids, rng: seededRng(11) })).toEqual([])
  })

  it('applies familiar-carries-new rule in market: skips phrase only when BOTH chars are mastered', () => {
    // 把除 'hua' 以外的 59 字全部标为已学会：只剩含 'hua' 的双字词（红花、黄花、花草）
    const masteredExceptHua = HANZI_BANK.filter((h) => h.id !== 'hua').map((h) => h.id)
    const round = buildMarketRound({ masteredIds: masteredExceptHua, rng: seededRng(13) })
    const expectedCount = MARKET_PHRASES.filter((p) => p.hanziIds.includes('hua')).length
    expect(round).toHaveLength(expectedCount)
    expect(expectedCount).toBeGreaterThan(0)
    for (const q of round) {
      const phrase = getMarketPhraseById(q.phraseId)!
      expect(phrase.hanziIds).toContain('hua')
      expect(q.shelfIds).toHaveLength(6)
    }

    // 全部 60 字都学会时返回空数组
    const allIds = HANZI_BANK.map((h) => h.id)
    expect(buildMarketRound({ masteredIds: allIds, rng: seededRng(13) })).toEqual([])
  })
})
