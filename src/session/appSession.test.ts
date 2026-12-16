import { describe, expect, it, vi } from 'vitest'
import { getMarketPhraseById } from '../data/marketPhrases'
import { STORAGE_KEY } from '../storage/appStorage'
import { createAppSession } from './appSession'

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

function makeManualTimer() {
  let nextId = 1
  const queue = new Map<number, () => void>()
  return {
    schedule(fn: () => void) {
      const id = nextId++
      queue.set(id, fn)
      return id
    },
    cancel(id: number) {
      queue.delete(id)
    },
    flushAll() {
      const entries = Array.from(queue.entries())
      queue.clear()
      for (const [, fn] of entries) fn()
    },
  }
}

describe('appSession lifecycle and persistence across all 5 plays', () => {
  it('defaults to trace, gracefully migrates removed saved activePlay, and persists progress across modes', () => {
    const storage = createMemoryStorage()
    // 模拟旧存档停留在已移除的 orchard 玩法
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        showPinyin: true,
        soundEnabled: true,
        bankScope: 'tier1',
        activePlay: 'orchard',
        unlockedStickers: ['star'],
      }),
    )

    const timer = makeManualTimer()
    const speech = { speak: vi.fn(() => true), cancel: vi.fn() }
    const sound = { play: vi.fn() }

    const session = createAppSession({
      storage,
      sound,
      speech,
      schedule: timer.schedule,
      cancelTimer: timer.cancel,
      rng: () => 0.25,
    })

    // 自动回退到首位玩法「萤火虫」，且保留已有贴纸
    expect(session.state.activePlay).toBe('trace')
    expect(session.state.unlockedStickers).toEqual(['star'])

    session.setShowPinyin(false)

    // 切换到魔术窗答错记录 reviewIds，答对前进到第 2 题
    session.switchPlay('picto')
    const firstQ = session.pictoQuestion.value!
    const wrongId = firstQ.optionIds.find((id) => id !== firstQ.targetId)!
    session.pickPictoCard(wrongId)
    expect(session.state.reviewIds).toContain(firstQ.targetId)
    timer.flushAll()
    session.pickPictoCard(firstQ.targetId)
    timer.flushAll()
    expect(session.state.picto!.index).toBe(1)
    expect(session.state.reviewIds).not.toContain(firstQ.targetId)

    // 切回萤火虫画一笔，并切去逛超市放 1 块木牌
    session.switchPlay('trace')
    const traceEntry = session.traceEntry.value!
    if (traceEntry.strokes.length > 1) {
      session.completeTraceStroke(0)
      expect(session.state.trace!.completedStrokes).toBe(1)
    }

    session.switchPlay('market')
    const shelfFirst = session.marketQuestion.value!.shelfIds[0]!
    session.tapShelfTile(shelfFirst)
    expect(session.state.market!.basket[0]).toBe(shelfFirst)

    // 模拟刷新重新加载
    const reloaded = createAppSession({ storage, sound, speech, rng: () => 0.25 })
    expect(reloaded.state.showPinyin).toBe(false)
    expect(reloaded.state.picto!.index).toBe(1)
    expect(reloaded.state.market!.basket[0]).toBe(shelfFirst)
  })

  it('completes 10-question rounds in trace, sand, fish, and market without re-dealing stickers', () => {
    const storage = createMemoryStorage()
    const timer = makeManualTimer()
    const speech = { speak: vi.fn(() => true), cancel: vi.fn() }
    const sound = { play: vi.fn() }

    const session = createAppSession({
      storage,
      sound,
      speech,
      schedule: timer.schedule,
      cancelTimer: timer.cancel,
      rng: () => 0.4,
    })

    // 跑通 10 题「🪄 萤火虫」
    expect(session.state.activePlay).toBe('trace')
    for (let i = 0; i < 10; i += 1) {
      const entry = session.traceEntry.value!
      for (let s = 0; s < entry.strokes.length; s += 1) {
        session.completeTraceStroke(s)
      }
      timer.flushAll()
    }
    expect(session.state.trace!.phase).toBe('complete')
    const traceSticker = session.state.trace!.stickerId
    expect(traceSticker).toBeTruthy()
    expect(session.state.unlockedStickers).toHaveLength(1)

    // 跑通 10 题「🧽 挖沙宝」
    session.switchPlay('sand')
    for (let i = 0; i < 10; i += 1) {
      session.pickSandTile(session.sandQuestion.value!.targetId)
      timer.flushAll()
    }
    expect(session.state.sand!.phase).toBe('complete')
    expect(session.state.unlockedStickers).toHaveLength(2)

    // 跑通 10 题「🎣 钓字鱼」
    session.switchPlay('fish')
    for (let i = 0; i < 10; i += 1) {
      session.pickFish(session.fishQuestion.value!.targetId)
      timer.flushAll()
    }
    expect(session.state.fish!.phase).toBe('complete')
    expect(session.state.unlockedStickers).toHaveLength(3)

    // 跑通 10 题「🧺 逛超市」
    session.switchPlay('market')
    for (let i = 0; i < 10; i += 1) {
      const q = session.marketQuestion.value!
      const phrase = getMarketPhraseById(q.phraseId)!
      session.tapShelfTile(phrase.hanziIds[0])
      session.tapShelfTile(phrase.hanziIds[1])
      session.submitMarketBasket()
      timer.flushAll()
    }
    expect(session.state.market!.phase).toBe('complete')
    expect(session.state.unlockedStickers).toHaveLength(4)

    // 切回萤火虫完成页贴纸不变、不重复抽
    session.switchPlay('trace')
    expect(session.state.trace!.stickerId).toBe(traceSticker)
    expect(session.state.unlockedStickers).toHaveLength(4)

    // 重置清空全部进度和贴纸并回到默认玩法 trace
    session.confirmReset()
    expect(session.state.activePlay).toBe('trace')
    expect(session.state.unlockedStickers).toHaveLength(0)
    expect(storage.getItem(STORAGE_KEY)).toBeTruthy()
  })
})
