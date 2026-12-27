import { createApp, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../app.vue'
import { getLearnableCharById } from '../data/masteryCatalog'
import { createAppSession } from '../session/appSession'
import { loadState, STORAGE_KEY } from '../storage/appStorage'
import { exportProgressCode, importProgressCode } from './progressBackup'
import { dayIndex } from './spacedReview'
import {
  buildWeeklyReport,
  formatWeeklyReportText,
  MAX_ACTIVITY_DAYS,
  parseActivityLog,
  recordActivityCorrect,
  recordActivityWrong,
  type ActivityLog,
} from './weeklyReport'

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

describe('weeklyReport logic', () => {
  it('aggregates last 7 days only, deduplicates new chars, ranks top-5 wrong, and prunes beyond 35 days', () => {
    const today = dayIndex(Date.UTC(2026, 11, 27, 12), 0)
    let log: ActivityLog = {}

    // 8 天前的数据不应计入本周
    log = recordActivityCorrect(log, { day: today - 7, id: 'ri', isNew: true, wasReview: false })
    log = recordActivityWrong(log, { day: today - 7, id: 'ri' })

    // 窗口内（today - 6 到 today）
    log = recordActivityCorrect(log, { day: today - 3, id: 'yue', isNew: true, wasReview: false })
    log = recordActivityCorrect(log, { day: today - 2, id: 'yue', isNew: true, wasReview: true })
    log = recordActivityCorrect(log, { day: today - 1, id: 'shan', isNew: true, wasReview: false })
    log = recordActivityCorrect(log, { day: today, id: 'shui', isNew: true, wasReview: true })

    // 6 个易错字，测 Top5 截断与次数/最近日期排序
    const wrongSequence: [number, string, number][] = [
      [today - 2, 'huo', 3],
      [today - 1, 'feng', 2],
      [today, 'yu_rain', 2], // 与 feng 同次数但更近，应排在 feng 前
      [today - 4, 'yun', 1],
      [today - 1, 'niao', 4],
      [today - 5, 'mu_wood', 1],
    ]
    for (const [d, id, times] of wrongSequence) {
      for (let i = 0; i < times; i += 1) log = recordActivityWrong(log, { day: d, id })
    }

    const report = buildWeeklyReport({
      log,
      today,
      stampDays: [today - 2, today - 1, today],
      masteredCount: 12,
      totalLearnableCount: 160,
      unlockedStickersCount: 5,
      totalStickersCount: 25,
      resolveChar: getLearnableCharById,
    })

    expect(report.newIds).toEqual(['yue', 'shan', 'shui'])
    expect(report.newCount).toBe(3)
    expect(report.reviewCount).toBe(2)
    expect(report.totalCorrect).toBe(4)
    expect(report.streakDays).toBe(3)
    expect(report.stampedDaysInWeek).toBe(3)
    expect(report.dailyDots).toHaveLength(7)
    expect(report.topWrong.map((w) => [w.id, w.count])).toEqual([
      ['niao', 4],
      ['huo', 3],
      ['yu_rain', 2],
      ['feng', 2],
      ['yun', 1],
    ])

    const text = formatWeeklyReportText(report)
    expect(text).toContain('本周学习周报')
    expect(text).toContain('本周新认：3 字（月、山、水）')
    expect(text).toContain('复习巩固：2 次')
    expect(text).toContain('连续打卡：3 天')
    expect(text).toContain('最易错字 Top5')
    expect(text).toContain('鸟(错4次)')

    // 超过 35 天的旧日志会被裁剪
    let large: ActivityLog = {}
    for (let i = 0; i < MAX_ACTIVITY_DAYS + 10; i += 1) {
      large = recordActivityCorrect(large, { day: 1000 + i, id: 'ri', isNew: false, wasReview: false })
    }
    expect(Object.keys(large)).toHaveLength(MAX_ACTIVITY_DAYS)
    expect(large['1000']).toBeUndefined()
    expect(large[String(1000 + MAX_ACTIVITY_DAYS + 9)]).toBeDefined()
  })

  it('formats encouraging text when there are no mistakes and parses malformed logs safely', () => {
    const today = dayIndex(Date.UTC(2026, 11, 27, 12), 0)
    const empty = buildWeeklyReport({
      log: {},
      today,
      stampDays: [],
      masteredCount: 0,
      totalLearnableCount: 160,
      unlockedStickersCount: 0,
      totalStickersCount: 25,
      resolveChar: getLearnableCharById,
    })
    expect(formatWeeklyReportText(empty)).toContain('暂无，表现很棒')

    const parsed = parseActivityLog(
      {
        [String(today)]: {
          newIds: ['ri', 'ri', 'bogus'],
          reviews: 3,
          correct: -5,
          wrong: { shan: 2, bogus: 4, yue: 0 },
        },
        badKey: { reviews: 1 },
        '-3': { reviews: 1 },
      },
      (id) => Boolean(getLearnableCharById(id)),
    )
    expect(parsed).toEqual({
      [String(today)]: {
        newIds: ['ri'],
        reviews: 3,
        correct: 0,
        wrong: { shan: 2 },
      },
    })
  })
})

describe('weekly report in session, backup & settings UI', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
    localStorage.clear()
    document.body.innerHTML = ''
  })

  it('tracks real session answers, round-trips through backup, and stays compatible with legacy state', () => {
    const storage = createMemoryStorage()
    let nowMs = Date.UTC(2026, 11, 26, 4)
    const timers = new Map<number, () => void>()
    let nextId = 1
    const session = createAppSession({
      storage,
      speech: { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn() },
      sound: { play: vi.fn(), unlock: vi.fn() },
      rng: () => 0.25,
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

    session.switchPlay('sand')
    const q1 = session.sandQuestion.value!
    const wrongId = q1.optionIds.find((id) => id !== q1.targetId)!
    session.pickSandTile(wrongId)
    flush()
    // 第一次答对新字：计入新认字与错题，不重复计作复习
    session.pickSandTile(q1.targetId)
    flush()

    expect(session.weeklyReport.value.newCount).toBe(1)
    expect(session.weeklyReport.value.reviewCount).toBe(0)
    expect(session.weeklyReport.value.topWrong).toHaveLength(1)
    expect(session.weeklyReport.value.topWrong[0]!.id).toBe(q1.targetId)
    expect(session.weeklyReport.value.topWrong[0]!.count).toBe(1)

    // 次日：q1.targetId 到期复习，答对后复习次数 +1
    nowMs += DAY
    session.state.sand = null
    session.switchPlay('picto')
    session.switchPlay('sand')
    const dueIdx = session.state.sand!.questions.findIndex((item) => item.targetId === q1.targetId)
    expect(dueIdx).toBeGreaterThanOrEqual(0)
    session.state.sand!.index = dueIdx
    session.pickSandTile(q1.targetId)
    flush()
    expect(session.weeklyReport.value.newCount).toBe(1)
    expect(session.weeklyReport.value.reviewCount).toBe(1)

    // 持久化与备份码往返
    expect(Object.keys(loadState(storage).state.activityLog)).toHaveLength(2)
    const code = session.exportBackupCode()
    const imported = importProgressCode(code)
    expect(imported.ok).toBe(true)
    if (imported.ok) {
      expect(Object.keys(imported.data.activityLog)).toHaveLength(2)
    }

    // 兼容无 activityLog 字段的旧版存档与旧备份码
    const legacy = JSON.parse(storage.getItem(STORAGE_KEY)!) as Record<string, unknown>
    delete legacy.activityLog
    storage.setItem(STORAGE_KEY, JSON.stringify(legacy))
    expect(loadState(storage).state.activityLog).toEqual({})

    const legacyBackup = exportProgressCode({
      showPinyin: true,
      soundEnabled: true,
      bankScope: 'tier1',
      roundSize: 10,
      masteredIds: [],
      focusIds: [],
      reviewIds: [],
      correctStreaks: {},
      unlockedStickers: [],
      stickerBag: { order: [], next: 0 },
    })
    const parsedLegacy = importProgressCode(legacyBackup)
    expect(parsedLegacy.ok).toBe(true)
    if (parsedLegacy.ok) expect(parsedLegacy.data.activityLog).toEqual({})

    // 打开设置页按今天刷新
    session.openSettings()
    expect(session.weeklyReport.value.endDay).toBe(session.today())

    // 重置清空周报记录
    session.confirmReset()
    expect(session.state.activityLog).toEqual({})
    expect(session.weeklyReport.value.newCount).toBe(0)
  })

  it('renders weekly report card in parent settings and copies plain-text summary on click', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    ) as typeof fetch
    const container = document.createElement('div')
    document.body.appendChild(container)
    let nowMs = Date.UTC(2026, 11, 26, 4)
    const timers = new Map<number, () => void>()
    let nextId = 1
    const session = createAppSession({
      speech: { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn(), describeVoice: () => 'Test' },
      sound: { play: vi.fn(), unlock: vi.fn() },
      rng: () => 0.2,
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

    // 第 1 天：答错 1 次后答对 1 个新字；第 2 天：到期复习答对 1 次
    session.switchPlay('sand')
    const q = session.sandQuestion.value!
    const wrongOpt = q.optionIds.find((id) => id !== q.targetId)!
    session.pickSandTile(wrongOpt)
    flush()
    session.pickSandTile(q.targetId)
    flush()

    nowMs += DAY
    session.state.sand = null
    session.switchPlay('picto')
    session.switchPlay('sand')
    const dueIdx = session.state.sand!.questions.findIndex((item) => item.targetId === q.targetId)
    session.state.sand!.index = Math.max(0, dueIdx)
    session.pickSandTile(q.targetId)
    flush()
    session.openSettings()

    const instance = createApp(app, { session })
    instance.mount(container)
    await nextTick()

    expect(container.querySelector('[data-weekly-report]')).not.toBeNull()
    expect(container.querySelector('[data-weekly-new]')?.textContent?.trim()).toBe('1')
    expect(container.querySelector('[data-weekly-reviews]')?.textContent?.trim()).toBe('1')

    ;(container.querySelector('[data-weekly-copy]') as HTMLButtonElement).click()
    await nextTick()
    const output = container.querySelector('[data-weekly-output]') as HTMLTextAreaElement | null
    expect(output).not.toBeNull()
    expect(output!.value).toContain('本周学习周报')
    expect(output!.value).toContain('本周新认：1 字')

    ;(container.querySelector('[data-weekly-focus-btn]') as HTMLButtonElement).click()
    await nextTick()
    expect(session.state.focusIds).toContain(q.targetId)

    instance.unmount()
  })
})
