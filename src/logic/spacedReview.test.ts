import { describe, expect, it, vi } from 'vitest'
import { getHanziById } from '../data/hanziBank'
import { createAppSession } from '../session/appSession'
import { loadState, STORAGE_KEY } from '../storage/appStorage'
import { buildSandRound } from './sandProblem'
import { buildTraceRound } from './traceProblem'
import { exportProgressCode, importProgressCode } from './progressBackup'
import { emptyStickerBag } from './stickerPool'
import {
  dayIndex,
  dueReviewIds,
  longTermIds,
  mergeReviewQueue,
  parseSrsMap,
  recordSrsCorrect,
  recordSrsWrong,
  reviewCapForRound,
  srsStats,
  SRS_LONG_TERM_BOX,
  SRS_MAX_BOX,
  type SrsMap,
} from './spacedReview'

const DAY = 86_400_000

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => Array.from(store.keys())[index] ?? null,
    removeItem: (key) => {
      store.delete(key)
    },
    setItem: (key, value) => {
      store.set(key, value)
    },
  }
}

describe('spacedReview Leitner schedule', () => {
  it('climbs 1→2→4→7→15→30 days only when cards are due', () => {
    let map: SrsMap = {}
    let today = 100
    let r = recordSrsCorrect(map, 'ri', today)
    expect(r.map.ri).toEqual({ box: 1, due: 101 })
    expect(r.reviewed).toBe(false)
    map = r.map

    // 同一天再答对不刷级
    r = recordSrsCorrect(map, 'ri', today)
    expect(r.map).toBe(map)
    expect(r.nextInDays).toBe(1)

    const expected = [2, 4, 7, 15, 30, 30]
    for (const interval of expected) {
      today = map.ri!.due
      r = recordSrsCorrect(map, 'ri', today)
      expect(r.reviewed).toBe(true)
      expect(r.nextInDays).toBe(interval)
      map = r.map
    }
    expect(map.ri!.box).toBe(SRS_MAX_BOX)
  })

  it('drops back to today on a wrong answer and restarts the ladder', () => {
    let map: SrsMap = { shan: { box: 4, due: 90 } }
    map = recordSrsWrong(map, 'shan', 100)
    expect(map.shan).toEqual({ box: 0, due: 100 })
    expect(recordSrsWrong(map, 'shan', 100)).toBe(map)
    const r = recordSrsCorrect(map, 'shan', 100)
    expect(r.map.shan).toEqual({ box: 1, due: 101 })
    expect(r.reviewed).toBe(false)
  })

  it('lists due ids by overdue first and excludes mastered', () => {
    const map: SrsMap = {
      a: { box: 2, due: 98 },
      b: { box: 1, due: 100 },
      c: { box: 3, due: 95 },
      d: { box: 1, due: 101 },
      e: { box: 5, due: 99 },
    }
    expect(dueReviewIds(map, 100)).toEqual(['c', 'a', 'e', 'b'])
    expect(dueReviewIds(map, 100, new Set(['c']))).toEqual(['a', 'e', 'b'])
    expect(longTermIds(map)).toEqual(['e'])
    expect(srsStats(map, 100)).toEqual({ due: 4, learning: 4, longTerm: 1, tomorrow: 1 })
    expect(SRS_LONG_TERM_BOX).toBe(5)
  })

  it('computes local day index, round caps, merged queue and parses safely', () => {
    expect(dayIndex(0, 0)).toBe(0)
    expect(dayIndex(DAY - 1, 0)).toBe(0)
    expect(dayIndex(DAY, 0)).toBe(1)
    // UTC+8：UTC 16:00 已是本地次日 0 点
    expect(dayIndex(16 * 3600_000, -480)).toBe(1)
    expect(reviewCapForRound(5)).toBe(2)
    expect(reviewCapForRound(10)).toBe(4)
    expect(mergeReviewQueue(['a', 'b'], ['b', 'c'])).toEqual(['a', 'b', 'c'])
    expect(parseSrsMap({ ri: { box: 9, due: 3 }, bad: { box: 1, due: 2 }, yue: { box: 'x' } }, (id) => id !== 'bad'))
      .toEqual({ ri: { box: SRS_MAX_BOX, due: 3 } })
    expect(parseSrsMap(null, () => true)).toEqual({})
  })
})

describe('due review chars enter rounds', () => {
  it('sand round mixes up to reviewCap due chars from the active scope', () => {
    const due = ['ri', 'yue', 'shan', 'shui', 'huo']
    const round = buildSandRound({ scope: 'tier1', reviewIds: due, reviewCap: 4, count: 10, rng: () => 0.5 })
    const targets = new Set(round.map((q) => q.targetId))
    const hits = due.filter((id) => targets.has(id))
    expect(hits.length).toBeGreaterThanOrEqual(4)
    expect(due.every((id) => getHanziById(id))).toBe(true)
  })

  it('trace round includes due trace chars and skips mastered ones', () => {
    const round = buildTraceRound({ reviewIds: ['shi_ten', 'kou'], masteredIds: ['kou'], reviewCap: 2, count: 5, rng: () => 0.9 })
    const ids = round.map((q) => q.traceId)
    expect(ids).toHaveLength(5)
    expect(ids).toContain('shi_ten')
    expect(ids).not.toContain('kou')
  })
})

describe('session spaced review integration', () => {
  it('records cards on answers, persists them, and feeds due chars into new rounds the next day', () => {
    const storage = createMemoryStorage()
    let nowMs = Date.UTC(2026, 11, 20, 4)
    const speech = { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn() }
    const sound = { play: vi.fn(), unlock: vi.fn() }
    const timers: Array<() => void> = []
    const session = createAppSession({
      storage,
      speech,
      sound,
      rng: () => 0.4,
      now: () => nowMs,
      schedule: (fn) => {
        timers.push(fn)
        return timers.length
      },
      cancelTimer: () => {},
    })
    session.switchPlay('sand')
    const q = session.sandQuestion.value!
    session.pickSandTile(q.targetId)
    expect(session.state.srs[q.targetId]).toMatchObject({ box: 1 })
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).srs[q.targetId]).toMatchObject({ box: 1 })
    expect(session.reviewStats.value.due).toBe(0)

    // 次日：该字到期，进入待复习并优先出现在新局
    nowMs += DAY
    session.openSettings()
    expect(session.dueReviewList.value).toContain(q.targetId)
    expect(session.reviewStats.value.due).toBeGreaterThanOrEqual(1)
    session.closeSettings()
    timers.splice(0).forEach((fn) => fn())
    session.state.sand = null
    session.switchPlay('picto')
    session.switchPlay('sand')
    const newTargets = session.state.sand!.questions.map((item) => item.targetId)
    expect(newTargets).toContain(q.targetId)

    // 到期后答对 → 复习成功小尾巴
    const idx = newTargets.indexOf(q.targetId)
    session.state.sand!.index = idx
    session.pickSandTile(q.targetId)
    expect(session.state.feedback.note).toContain('复习成功')
    expect(session.state.srs[q.targetId]).toMatchObject({ box: 2 })

    // 旧存档无 srs 字段时安全迁移
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1 }))
    expect(loadState(storage).state.srs).toEqual({})
  })

  it('long-term cards show up as graduation suggestions and survive backup', () => {
    const storage = createMemoryStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, srs: { mao: { box: 5, due: 1 } } }))
    const session = createAppSession({
      storage,
      speech: { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn() },
      sound: { play: vi.fn(), unlock: vi.fn() },
      rng: () => 0.4,
    })
    expect(session.suggestedMasteredIds.value).toContain('mao')
    expect(session.reviewStats.value.longTerm).toBe(1)

    const code = exportProgressCode({
      showPinyin: true,
      soundEnabled: true,
      bankScope: 'tier1',
      roundSize: 10,
      masteredIds: [],
      focusIds: [],
      reviewIds: [],
      correctStreaks: {},
      srs: { mao: { box: 5, due: 1 } },
      unlockedStickers: [],
      stickerBag: emptyStickerBag(),
    })
    const restored = importProgressCode(code)
    expect(restored.ok && restored.data.srs.mao).toEqual({ box: 5, due: 1 })
  })
})
