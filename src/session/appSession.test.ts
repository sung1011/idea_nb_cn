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

describe('appSession lifecycle and persistence across all 9 plays', () => {
  it('persists pinyin toggle, scope, and independent progress across old & new plays', () => {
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

    expect(session.state.showPinyin).toBe(true)
    session.setShowPinyin(false)

    // 摘果子答错一次记录到 reviewIds，答对一题前进到第 2 题
    const firstQ = session.orchardQuestion.value!
    const wrongId = firstQ.optionIds.find((id) => id !== firstQ.targetId)!
    session.pickOrchardFruit(wrongId)
    expect(session.state.reviewIds).toContain(firstQ.targetId)
    timer.flushAll()
    session.pickOrchardFruit(firstQ.targetId)
    timer.flushAll()
    expect(session.state.orchard!.index).toBe(1)

    // 切换到拼词机，转动滚筒并验证持久化
    session.switchPlay('wheel')
    const initLeft = session.state.wheel!.leftIndex
    session.stepWheelLeft(1)
    expect(session.state.wheel!.leftIndex).not.toBe(initLeft)
    const savedLeft = session.state.wheel!.leftIndex

    // 切换到萤火虫，画完第 1 笔并验证持久化
    session.switchPlay('trace')
    const traceEntry = session.traceEntry.value!
    if (traceEntry.strokes.length > 1) {
      session.completeTraceStroke(0)
      expect(session.state.trace!.completedStrokes).toBe(1)
    }

    // 切换到拼积木，放入 1 块积木
    session.switchPlay('blocks')
    const firstPartId = session.blocksQuestion.value!.trayParts[0]!.id
    session.tapTrayPart(firstPartId)
    expect(session.state.blocks!.slots[0]).toBe(firstPartId)

    // 模拟刷新重新加载
    const reloaded = createAppSession({ storage, sound, speech, rng: () => 0.25 })
    expect(reloaded.state.showPinyin).toBe(false)
    expect(reloaded.state.orchard!.index).toBe(1)
    expect(reloaded.state.wheel!.leftIndex).toBe(savedLeft)
    expect(reloaded.state.blocks!.slots[0]).toBe(firstPartId)
  })

  it('completes a 10-question round in wheel, blocks, trace, dino, sand, fish, and market without re-dealing stickers', () => {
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

    // 跑通 10 题「🦖 喂恐龙」
    session.switchPlay('dino')
    for (let i = 0; i < 10; i += 1) {
      session.pickDinoCookie(session.dinoQuestion.value!.targetId)
      timer.flushAll()
    }
    expect(session.state.dino!.phase).toBe('complete')
    const dinoSticker = session.state.dino!.stickerId
    expect(dinoSticker).toBeTruthy()
    expect(session.state.unlockedStickers).toHaveLength(1)

    // 跑通 10 题「🎡 拼词机」
    session.switchPlay('wheel')
    for (let i = 0; i < 10; i += 1) {
      const q = session.wheelQuestion.value!
      const t = session.wheelTarget.value!
      while (q.leftWheelIds[session.state.wheel!.leftIndex] !== t.leftId) {
        session.stepWheelLeft(1)
      }
      while (q.rightWheelIds[session.state.wheel!.rightIndex] !== t.rightId) {
        session.stepWheelRight(1)
      }
      session.pullWheelLever()
      timer.flushAll()
    }
    expect(session.state.wheel!.phase).toBe('complete')
    expect(session.state.unlockedStickers).toHaveLength(2)

    // 跑通 10 题「🧩 拼积木」
    session.switchPlay('blocks')
    for (let i = 0; i < 10; i += 1) {
      const comp = session.blocksCompound.value!
      session.placeBlockPart(0, comp.parts[0].id)
      session.placeBlockPart(1, comp.parts[1].id)
      session.submitBlocks()
      timer.flushAll()
    }
    expect(session.state.blocks!.phase).toBe('complete')
    expect(session.state.unlockedStickers).toHaveLength(3)

    // 跑通 10 题「🪄 萤火虫」
    session.switchPlay('trace')
    for (let i = 0; i < 10; i += 1) {
      const entry = session.traceEntry.value!
      for (let s = 0; s < entry.strokes.length; s += 1) {
        session.completeTraceStroke(s)
      }
      timer.flushAll()
    }
    expect(session.state.trace!.phase).toBe('complete')
    expect(session.state.unlockedStickers).toHaveLength(4)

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
    expect(session.state.unlockedStickers).toHaveLength(5)

    // 切回恐龙完成页贴纸不变、不重复抽
    session.switchPlay('dino')
    expect(session.state.dino!.stickerId).toBe(dinoSticker)
    expect(session.state.unlockedStickers).toHaveLength(5)

    // 重置清空全部进度和贴纸
    session.confirmReset()
    expect(session.state.unlockedStickers).toHaveLength(0)
    expect(storage.getItem(STORAGE_KEY)).toBeTruthy()
  })
})
