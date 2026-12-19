import { describe, expect, it, vi } from 'vitest'
import { emptyStickerBag } from './stickerPool'
import { audioUrlsForScope, precacheScopeAudio } from './offlineAudioCache'
import { exportProgressCode, importProgressCode } from './progressBackup'
import { buildMarketRound } from './marketProblem'
import { buildStoryRound } from './storyProblem'
import { getMarketPhraseById } from '../data/marketPhrases'
import { getHanziById } from '../data/hanziBank'

describe('progressBackup export & import', () => {
  it('round-trips masteredIds, focusIds, stickers, roundSize, and settings cleanly', () => {
    const code = exportProgressCode({
      showPinyin: false,
      soundEnabled: true,
      bankScope: 'tier4',
      roundSize: 5,
      masteredIds: ['ri', 'yue', 'shan'],
      focusIds: ['chun', 'hua'],
      reviewIds: ['mao'],
      correctStreaks: { shan: 3, mao: 1 },
      unlockedStickers: ['star', 'rabbit'],
      stickerBag: { ...emptyStickerBag(), next: 2 },
    })
    expect(code.startsWith('YQR1:')).toBe(true)

    const restored = importProgressCode(code)
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    expect(restored.data.showPinyin).toBe(false)
    expect(restored.data.bankScope).toBe('tier4')
    expect(restored.data.roundSize).toBe(5)
    expect(restored.data.masteredIds).toEqual(['ri', 'yue', 'shan'])
    expect(restored.data.focusIds).toEqual(['chun', 'hua'])
    expect(restored.data.reviewIds).toEqual(['mao'])
    expect(restored.data.unlockedStickers).toContain('star')
    expect(restored.data.unlockedStickers).toContain('rabbit')
  })

  it('rejects empty or corrupted backup codes safely with friendly message', () => {
    expect(importProgressCode('').ok).toBe(false)
    expect(importProgressCode('YQR1:not-valid-base64!!!').ok).toBe(false)
    expect(importProgressCode('{"v":99}').ok).toBe(false)
  })
})

describe('offlineAudioCache precaching', () => {
  it('collects static MP3 URLs for a scope and caches missing entries into ideaNbCn-audio-v1', async () => {
    const urls = audioUrlsForScope('tier1', '/idea_nb_cn/')
    expect(urls.length).toBeGreaterThan(80)
    expect(urls.every((u) => u.startsWith('/idea_nb_cn/audio/') && u.endsWith('.mp3'))).toBe(true)

    const store = new Map<string, Response>()
    const fakeCache = {
      match: vi.fn(async (url: RequestInfo | URL) => store.get(String(url))),
      put: vi.fn(async (url: RequestInfo | URL, res: Response) => {
        store.set(String(url), res)
      }),
    }
    const fakeCaches = {
      open: vi.fn(async () => fakeCache as unknown as Cache),
    }
    const fakeFetch = vi.fn(async () => new Response('mp3', { status: 200 })) as unknown as typeof fetch

    const result = await precacheScopeAudio({
      scope: 'tier1',
      baseUrl: '/idea_nb_cn/',
      cachesImpl: fakeCaches,
      fetchImpl: fakeFetch,
    })

    expect(result.ok).toBe(true)
    expect(result.cached).toBe(urls.length)
    expect(result.failed).toBe(0)
    expect(fakeCaches.open).toHaveBeenCalledWith('ideaNbCn-audio-v1')
    expect(store.size).toBe(urls.length)
  })
})

describe('scope alignment in Market (60 phrases) and Story (36 sentences)', () => {
  it('prefers tier1-tier2 phrases in market when bankScope is tier2', () => {
    const round = buildMarketRound({ scope: 'tier2', count: 5, rng: () => 0.3 })
    expect(round).toHaveLength(5)
    for (const q of round) {
      const phrase = getMarketPhraseById(q.phraseId)!
      expect(getHanziById(phrase.hanziIds[0])!.tier).toBeLessThanOrEqual(2)
      expect(getHanziById(phrase.hanziIds[1])!.tier).toBeLessThanOrEqual(2)
    }
  })

  it('prefers in-scope blank targets in story mode when bankScope is tier1', () => {
    const round = buildStoryRound({ scope: 'tier1', count: 5, rng: () => 0.25 })
    expect(round).toHaveLength(5)
    for (const q of round) {
      expect(getHanziById(q.targetId)!.tier).toBe(1)
    }
  })
})
