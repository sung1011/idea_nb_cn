import { createApp, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../app.vue'
import { createAppSession } from '../session/appSession'
import { loadState, STORAGE_KEY } from '../storage/appStorage'
import {
  addStampDay,
  advanceDailyQuest,
  buildDailyQuest,
  DAILY_ANY_NEED,
  formatDayLabel,
  isDailyQuestComplete,
  parseDailyQuest,
  parseStampDays,
  recentStampWindow,
  recommendedPlayForTask,
  stampStreak,
} from './dailyQuest'
import { dayIndex } from './spacedReview'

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

describe('dailyQuest logic', () => {
  it('builds adaptive tasks: review when available, else answer-any fallback', () => {
    const q = buildDailyQuest({ day: 10, reviewAvailable: 7, newAvailable: 50, storyAvailable: true })
    expect(q.tasks.map((t) => [t.kind, t.need])).toEqual([
      ['review', 3],
      ['new', 2],
      ['story', 1],
    ])
    const fresh = buildDailyQuest({ day: 10, reviewAvailable: 0, newAvailable: 1, storyAvailable: false })
    expect(fresh.tasks.map((t) => [t.kind, t.need])).toEqual([
      ['any', DAILY_ANY_NEED],
      ['new', 1],
    ])
    const allDone = buildDailyQuest({ day: 10, reviewAvailable: 2, newAvailable: 0, storyAvailable: false })
    expect(allDone.tasks.map((t) => t.kind)).toEqual(['review', 'any'])
  })

  it('advances matching tasks and stamps exactly once when all are complete', () => {
    let q = buildDailyQuest({ day: 3, reviewAvailable: 1, newAvailable: 1, storyAvailable: true })
    let r = advanceDailyQuest(q, { wasReview: false, isNew: true, play: 'story' })
    expect(r.changed).toBe(true)
    expect(r.justCompleted).toBe(false)
    q = r.quest
    expect(q.tasks.map((t) => t.done)).toEqual([0, 1, 1])
    r = advanceDailyQuest(q, { wasReview: false, isNew: false, play: 'sand' })
    expect(r.changed).toBe(false)
    r = advanceDailyQuest(q, { wasReview: true, isNew: false, play: 'fish' })
    expect(r.justCompleted).toBe(true)
    expect(r.quest.stamped).toBe(true)
    expect(isDailyQuestComplete(r.quest)).toBe(true)
    expect(advanceDailyQuest(r.quest, { wasReview: true, isNew: true, play: 'story' }).changed).toBe(false)
  })

  it('tracks stamp streaks and windows', () => {
    let days: number[] = []
    for (const d of [5, 7, 8, 9]) days = addStampDay(days, d)
    expect(addStampDay(days, 9)).toEqual([5, 7, 8, 9])
    expect(stampStreak(days, 9)).toBe(3)
    expect(stampStreak(days, 10)).toBe(3)
    expect(stampStreak(days, 11)).toBe(0)
    expect(recentStampWindow(days, 9, 3)).toEqual([
      { day: 7, stamped: true },
      { day: 8, stamped: true },
      { day: 9, stamped: true },
    ])
    expect(formatDayLabel(dayIndex(Date.UTC(2026, 11, 26, 12), 0))).toBe('12·26')
    expect(recommendedPlayForTask('story', 'trace')).toBe('story')
    expect(recommendedPlayForTask('new', 'story')).toBe('sand')
    expect(recommendedPlayForTask('review', 'fish')).toBe('fish')
  })

  it('parses persisted quests and stamp days defensively', () => {
    expect(parseDailyQuest(null)).toBeNull()
    expect(parseDailyQuest({ day: 1, tasks: [{ kind: 'bogus', need: 1 }] })).toBeNull()
    expect(parseDailyQuest({ day: 2, tasks: [{ kind: 'new', need: 2, done: 9 }], stamped: 1 })).toEqual({
      day: 2,
      tasks: [{ kind: 'new', need: 2, done: 2 }],
      stamped: true,
    })
    expect(parseStampDays([3, 1, 3, 'x', -1, 2.5])).toEqual([1, 3])
  })
})

describe('daily quest in session', () => {
  it('generates today\'s quest, counts real answers, stamps and celebrates, then rolls over next day', () => {
    const storage = createMemoryStorage()
    let nowMs = Date.UTC(2026, 11, 26, 4)
    const timers = new Map<number, () => void>()
    let nextId = 1
    const speech = { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn() }
    const session = createAppSession({
      storage,
      speech,
      sound: { play: vi.fn(), unlock: vi.fn() },
      rng: () => 0.35,
      now: () => nowMs,
      schedule: (fn) => {
        const id = nextId++
        timers.set(id, fn)
        return id
      },
      cancelTimer: (id) => {
        timers.delete(id)
      },
    })
    const flush = () => {
      const fns = Array.from(timers.values())
      timers.clear()
      fns.forEach((fn) => fn())
    }

    const quest = session.state.daily!
    expect(quest.day).toBe(session.today())
    expect(quest.tasks.map((t) => t.kind)).toEqual(['any', 'new', 'story'])
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).daily.day).toBe(quest.day)

    // 挖沙宝答对 2 个新字
    session.switchPlay('sand')
    for (let i = 0; i < 2; i += 1) {
      const q = session.sandQuestion.value!
      session.pickSandTile(q.targetId)
      flush()
    }
    expect(session.state.daily!.tasks.find((t) => t.kind === 'new')!.done).toBe(2)

    // 再答对 2 题凑满「答对 5 题」的前 4 个
    for (let i = 0; i < 2; i += 1) {
      const q = session.sandQuestion.value!
      session.pickSandTile(q.targetId)
      flush()
    }
    expect(session.state.daily!.stamped).toBe(false)

    // 小画书读对 1 句：集齐全部任务
    session.switchPlay('story')
    const sq = session.storyQuestion.value!
    session.pickStoryOption(sq.targetId)
    expect(session.state.daily!.stamped).toBe(true)
    expect(session.state.stampDays).toEqual([quest.day])
    expect(session.state.dailyCelebrate).toBe(false)
    flush()
    expect(session.state.dailyCelebrate).toBe(true)
    expect(speech.speak).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ audioKey: 'daily_done' }))
    expect(session.dailyStreak.value).toBe(1)
    session.dismissDailyCelebrate()
    expect(session.state.dailyCelebrate).toBe(false)
    expect(loadState(storage).state.stampDays).toEqual([quest.day])

    // 第二天：生成新任务，昨天答对的字今天到期进入复习任务
    nowMs += DAY
    expect(session.ensureDailyQuest()).toBe(true)
    expect(session.state.daily!.day).toBe(quest.day + 1)
    expect(session.state.daily!.tasks[0]!.kind).toBe('review')
    expect(session.state.daily!.stamped).toBe(false)
    expect(session.dailyStreak.value).toBe(1)
  })
})

describe('daily quest bar UI', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
    localStorage.clear()
    document.body.innerHTML = ''
  })

  it('shows 3 task chips above the game and jumps to story on tap', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    ) as typeof fetch
    const container = document.createElement('div')
    document.body.appendChild(container)
    const session = createAppSession({
      speech: { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn(), describeVoice: () => 'Test' },
      sound: { play: vi.fn(), unlock: vi.fn() },
      rng: () => 0.2,
    })
    const instance = createApp(app, { session })
    instance.mount(container)
    await nextTick()
    const bar = container.querySelector('[data-daily-quest]')
    expect(bar).not.toBeNull()
    expect(container.querySelectorAll('[data-daily-task]').length).toBe(3)
    ;(container.querySelector('[data-daily-task="story"]') as HTMLButtonElement).click()
    await nextTick()
    expect(session.state.activePlay).toBe('story')
    expect(container.querySelector('[data-view="story"]')).not.toBeNull()
    instance.unmount()
  })
})
