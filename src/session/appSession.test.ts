import { describe, expect, it, vi } from 'vitest'
import { getMarketPhraseById } from '../data/marketPhrases'
import { createAppSession } from './appSession'
import { STORAGE_KEY } from '../storage/appStorage'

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

describe('appSession lifecycle and persistence', () => {
  it('persists pinyin toggle, scope, and independent progress across all 3 plays', () => {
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
      rng: () => 0.25,
    })

    // 默认开启拼音
    expect(session.state.showPinyin).toBe(true)
    session.setShowPinyin(false)
    expect(session.state.showPinyin).toBe(false)

    // 摘果子答错一次记录到 reviewIds，答对一题前进到第 2 题
    const firstQ = session.orchardQuestion.value!
    const wrongId = firstQ.optionIds.find((id) => id !== firstQ.targetId)!
    session.pickOrchardFruit(wrongId)
    expect(session.state.reviewIds).toContain(firstQ.targetId)
    expect(session.state.orchard!.index).toBe(0)
    timer.flushAll()

    session.pickOrchardFruit(firstQ.targetId)
    timer.flushAll()
    expect(session.state.orchard!.index).toBe(1)
    expect(session.state.reviewIds).not.toContain(firstQ.targetId)

    // 切换到逛超市，放 1 块木牌进篮子
    session.switchPlay('market')
    const shelfFirst = session.marketQuestion.value!.shelfIds[0]!
    session.tapShelfTile(shelfFirst)
    expect(session.state.market!.basket[0]).toBe(shelfFirst)

    // 切回摘果子，再模拟刷新重新加载
    session.switchPlay('orchard')
    const reloaded = createAppSession({ storage, sound, speech, rng: () => 0.25 })
    expect(reloaded.state.showPinyin).toBe(false)
    expect(reloaded.state.orchard!.index).toBe(1)
    expect(reloaded.state.market!.basket[0]).toBe(shelfFirst)
  })

  it('completes a 10-question market round and awards a persistent sticker', () => {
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
    const earned = session.state.market!.stickerId
    expect(earned).toBeTruthy()
    expect(session.state.unlockedStickers).toContain(earned!)

    // 切去魔术窗再切回超市，贴纸不重抽
    session.switchPlay('picto')
    session.switchPlay('market')
    expect(session.state.market!.phase).toBe('complete')
    expect(session.state.market!.stickerId).toBe(earned)
    expect(session.state.unlockedStickers).toHaveLength(1)

    // 重置本应用数据清空存储与贴纸
    session.confirmReset()
    expect(session.state.unlockedStickers).toHaveLength(0)
    expect(session.state.showPinyin).toBe(true)
    expect(storage.getItem(STORAGE_KEY)).toBeTruthy()
  })
})
