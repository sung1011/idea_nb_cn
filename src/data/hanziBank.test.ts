import { describe, expect, it } from 'vitest'
import {
  getHanziById,
  HANZI_BANK,
  hanziForScope,
  pictoHanziPool,
} from './hanziBank'
import { MARKET_PHRASES } from './marketPhrases'

describe('hanziBank and marketPhrases integrity', () => {
  it('contains 150 unique characters across 6 progressive tiers', () => {
    expect(HANZI_BANK).toHaveLength(150)
    expect(hanziForScope('tier1')).toHaveLength(24)
    expect(hanziForScope('tier2')).toHaveLength(48)
    expect(hanziForScope('tier3')).toHaveLength(60)
    expect(hanziForScope('tier4')).toHaveLength(90)
    expect(hanziForScope('tier5')).toHaveLength(120)
    expect(hanziForScope('all')).toHaveLength(150)

    const ids = new Set(HANZI_BANK.map((e) => e.id))
    const chars = new Set(HANZI_BANK.map((e) => e.char))
    expect(ids.size).toBe(150)
    expect(chars.size).toBe(150)
  })

  it('provides 24 pictograph characters with kid-friendly morph hints', () => {
    const picto = pictoHanziPool()
    expect(picto).toHaveLength(24)
    for (const item of picto) {
      expect(item.pictoHint && item.pictoHint.length > 4).toBe(true)
    }
  })

  it('builds every market phrase strictly from characters inside HANZI_BANK', () => {
    expect(MARKET_PHRASES.length).toBeGreaterThanOrEqual(25)
    const ids = new Set<string>()
    for (const item of MARKET_PHRASES) {
      expect(ids.has(item.id)).toBe(false)
      ids.add(item.id)
      const first = getHanziById(item.hanziIds[0])
      const second = getHanziById(item.hanziIds[1])
      expect(first).toBeDefined()
      expect(second).toBeDefined()
      expect(`${first!.char}${second!.char}`).toBe(item.phrase)
      expect(item.hanziIds[0]).not.toBe(item.hanziIds[1])
    }
  })
})
