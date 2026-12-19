import { describe, expect, it, vi } from 'vitest'
import { getMarketPhraseById } from '../data/marketPhrases'
import { TRACE_BANK } from '../data/traceBank'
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

  it('tracks consecutive correct streaks, immediately syncs incomplete rounds when mastering chars, and supports all-mastered review', () => {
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
      rng: () => 0.3,
    })

    // 勾选当前萤火虫题目为「已学会」，未完成局立即剔除该字
    const currentTraceId = session.traceQuestion.value!.traceId
    session.toggleMastered(currentTraceId)
    expect(session.state.masteredIds).toContain(currentTraceId)
    expect(session.state.trace!.questions.some((q) => q.traceId === currentTraceId)).toBe(false)

    // 连续答对 3 次进入小星星建议列表，答错则清零连对
    session.switchPlay('picto')
    const targetId = session.pictoQuestion.value!.targetId
    session.state.correctStreaks[targetId] = 2
    session.pickPictoCard(targetId)
    expect(session.state.correctStreaks[targetId]).toBe(3)
    expect(session.suggestedMasteredIds.value).toContain(targetId)
    timer.flushAll()

    // 把全部 40 个萤火虫字标为已学会 -> 切回萤火虫进入全部学会状态，可一键全字巩固玩一局
    session.switchPlay('trace')
    const allTraceIds = TRACE_BANK.map((entry) => entry.id)
    session.markMasteredBatch(allTraceIds)
    expect(session.currentPlayAllMastered.value).toBe(true)
    expect(session.state.trace!.questions).toHaveLength(0)

    session.startReviewAllRound()
    expect(session.currentPlayAllMastered.value).toBe(false)
    expect(session.state.trace!.questions).toHaveLength(10)
    expect(session.state.trace!.reviewAllRound).toBe(true)

    // 重新加载后 masteredIds 持久化保留
    const reloaded = createAppSession({ storage, sound, speech, rng: () => 0.3 })
    expect(reloaded.state.masteredIds).toContain(currentTraceId)
  })

  it('prioritizes focus words across tiers, auto-reveals hint on 2nd miss, and speaks market spokenWin', () => {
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

    // 即使在 tier1 范围，把 tier3 的「红」设为今日重点，挖沙宝也会立刻包含「红」
    session.switchPlay('sand')
    session.toggleFocus('hong')
    expect(session.state.focusIds).toEqual(['hong'])
    expect(session.state.sand!.questions.some((q) => q.targetId === 'hong')).toBe(true)

    // 挖沙宝同一题连续答错 2 次自动展开小图提示
    const sandQ = session.sandQuestion.value!
    const wrongOpt = sandQ.optionIds.find((id) => id !== sandQ.targetId)!
    expect(session.state.sand!.hintShown).toBe(false)
    session.pickSandTile(wrongOpt)
    expect(session.state.sand!.hintShown).toBe(false)
    timer.flushAll()
    session.pickSandTile(wrongOpt)
    expect(session.state.sand!.hintShown).toBe(true)
    timer.flushAll()

    // 逛超市答对时朗读可爱的 phrase.spokenWin 并携带 market_win_<id> 音频键
    session.switchPlay('market')
    const marketQ = session.marketQuestion.value!
    const phrase = getMarketPhraseById(marketQ.phraseId)!
    speech.speak.mockClear()
    session.tapShelfTile(phrase.hanziIds[0])
    session.tapShelfTile(phrase.hanziIds[1])
    session.submitMarketBasket()
    expect(speech.speak).toHaveBeenCalledWith(phrase.spokenWin, {
      audioKey: `market_win_${phrase.id}`,
      rate: 0.96,
    })

    // 持久化重进后 focusIds 仍在，且标为已学会会自动移出 focusIds
    const reloaded = createAppSession({ storage, sound, speech, rng: () => 0.25 })
    expect(reloaded.state.focusIds).toEqual(['hong'])
    reloaded.toggleMastered('hong')
    expect(reloaded.state.focusIds).toEqual([])
  })

  it('plays story mode with token tapping, 2nd-miss auto-hint, full-sentence speech, and persistence', () => {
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
      rng: () => 0.35,
    })

    session.switchPlay('story')
    expect(session.state.story).not.toBeNull()
    expect(session.state.story!.questions).toHaveLength(10)

    const q = session.storyQuestion.value!
    const sentence = session.storySentence.value!

    // 点读句中字播放带音阶步进的 tap
    sound.play.mockClear()
    session.speakStoryToken(0)
    expect(sound.play).toHaveBeenCalledWith('tap', 0)

    // 连错 2 次自动展开字图提示
    const wrongId = q.optionIds.find((id) => id !== q.targetId)!
    session.pickStoryOption(wrongId)
    expect(session.state.story!.hintShown).toBe(false)
    timer.flushAll()
    session.pickStoryOption(wrongId)
    expect(session.state.story!.hintShown).toBe(true)
    timer.flushAll()

    // 选对空缺字：朗读整句并携带 story_<id> 音频键
    speech.speak.mockClear()
    session.pickStoryOption(q.targetId)
    expect(speech.speak).toHaveBeenCalledWith(sentence.spokenFull, {
      audioKey: `story_${sentence.id}`,
      rate: 0.94,
    })
    timer.flushAll()
    expect(session.state.story!.index).toBe(1)

    // 持久化重进后仍停留在小画书第 2 题
    const reloaded = createAppSession({ storage, sound, speech, rng: () => 0.35 })
    expect(reloaded.state.activePlay).toBe('story')
    expect(reloaded.state.story?.index).toBe(1)
  })

  it('supports 5-question short rounds, per-book batch toggle, tricky focus, and backup export/import', () => {
    const storage = createMemoryStorage()
    const speech = { speak: vi.fn(() => true), cancel: vi.fn() }
    const sound = { play: vi.fn() }

    const session = createAppSession({ storage, sound, speech, rng: () => 0.2 })
    expect(session.state.trace!.questions).toHaveLength(10)

    // 切换为 5 题短局，尚未开始答题的当前局立刻更新为 5 题
    session.setRoundSize(5)
    expect(session.state.roundSize).toBe(5)
    expect(session.state.trace!.questions).toHaveLength(5)

    // 批量标记并批量取消
    session.setMasteredBatch(['ri', 'yue', 'shan'], true)
    expect(session.state.masteredIds).toEqual(['ri', 'yue', 'shan'])
    session.setMasteredBatch(['yue'], false)
    expect(session.state.masteredIds).toEqual(['ri', 'shan'])

    // 易错字一键加入今日重点
    const added = session.focusTrickyWords(['mao', 'gou'])
    expect(added).toBe(2)
    expect(session.state.focusIds).toEqual(['mao', 'gou'])

    // 导出备份码并恢复到全新设备存储
    const code = session.exportBackupCode()
    const freshStorage = createMemoryStorage()
    const deviceB = createAppSession({ storage: freshStorage, sound, speech, rng: () => 0.2 })
    const res = deviceB.importBackupCode(code)
    expect(res.ok).toBe(true)
    expect(deviceB.state.roundSize).toBe(5)
    expect(deviceB.state.masteredIds).toEqual(['ri', 'shan'])
    expect(deviceB.state.focusIds).toEqual(['mao', 'gou'])
  })
})
