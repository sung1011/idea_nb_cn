import { createApp, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../app.vue'
import { createAppSession } from '../session/appSession'
import { defaultPersistedState, loadState, STORAGE_KEY } from '../storage/appStorage'
import {
  DEFAULT_REST_MINUTES,
  emptyRestClock,
  finishRest,
  IDLE_RESET_SECONDS,
  isRestDue,
  isRestMinutes,
  loadRestClock,
  MAX_TICK_SECONDS,
  parseRestClock,
  REST_BREAK_SECONDS,
  REST_CLOCK_KEY,
  saveRestClock,
  tickRestClock,
} from './restReminder'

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

describe('restReminder clock logic', () => {
  it('only counts active seconds and caps each tick', () => {
    let clock = emptyRestClock()
    let r = tickRestClock(clock, 1_000, { active: true, limitMinutes: 15 })
    expect(r.clock.playedSeconds).toBe(0)
    clock = r.clock
    r = tickRestClock(clock, 2_000, { active: true, limitMinutes: 15 })
    expect(r.clock.playedSeconds).toBe(1)
    clock = r.clock
    // 定时器被挂起 60 秒后恢复：单次最多只计 MAX_TICK_SECONDS
    r = tickRestClock(clock, 62_000, { active: true, limitMinutes: 15 })
    expect(r.clock.playedSeconds).toBe(1 + MAX_TICK_SECONDS)
    clock = r.clock
    // 家长设置页 / 后台：不计时，也不改动 lastTickAt
    r = tickRestClock(clock, 63_000, { active: false, limitMinutes: 15 })
    expect(r.clock).toBe(clock)
    expect(r.due).toBe(false)
  })

  it('resets after leaving for 5+ minutes (natural break)', () => {
    const clock = { playedSeconds: 600, lastTickAt: 0 }
    const r = tickRestClock(clock, IDLE_RESET_SECONDS * 1000, { active: true, limitMinutes: 15 })
    expect(r.clock.playedSeconds).toBe(0)
    const r2 = tickRestClock(clock, (IDLE_RESET_SECONDS - 10) * 1000, { active: true, limitMinutes: 15 })
    expect(r2.clock.playedSeconds).toBe(600 + MAX_TICK_SECONDS)
  })

  it('becomes due at the limit and never when disabled', () => {
    const clock = { playedSeconds: 15 * 60 - 1, lastTickAt: 0 }
    expect(tickRestClock(clock, 1_000, { active: true, limitMinutes: 15 }).due).toBe(true)
    expect(tickRestClock(clock, 1_000, { active: true, limitMinutes: 20 }).due).toBe(false)
    expect(tickRestClock(clock, 1_000, { active: true, limitMinutes: 0 }).due).toBe(false)
    expect(isRestDue({ playedSeconds: 600, lastTickAt: 0 }, 10)).toBe(true)
    expect(finishRest(5_000)).toEqual({ playedSeconds: 0, lastTickAt: 5_000 })
  })

  it('parses, saves and loads the clock robustly', () => {
    expect(parseRestClock(null)).toEqual(emptyRestClock())
    expect(parseRestClock('not json')).toEqual(emptyRestClock())
    expect(parseRestClock('{"playedSeconds":-5,"lastTickAt":"x"}')).toEqual({ playedSeconds: 0, lastTickAt: null })
    const storage = createMemoryStorage()
    saveRestClock(storage, { playedSeconds: 123.6, lastTickAt: 42 })
    expect(storage.getItem(REST_CLOCK_KEY)).toBe('{"playedSeconds":124,"lastTickAt":42}')
    expect(loadRestClock(storage)).toEqual({ playedSeconds: 124, lastTickAt: 42 })
    expect(REST_CLOCK_KEY.startsWith('ideaNbCn.')).toBe(true)
  })

  it('validates rest minute options', () => {
    expect([0, 10, 15, 20].every(isRestMinutes)).toBe(true)
    expect(isRestMinutes(5)).toBe(false)
    expect(isRestMinutes('15')).toBe(false)
    expect(DEFAULT_REST_MINUTES).toBe(15)
  })
})

describe('restMinutes persistence and session', () => {
  it('defaults to 15 minutes and migrates old saves', () => {
    expect(defaultPersistedState().restMinutes).toBe(15)
    const storage = createMemoryStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, roundSize: 5 }))
    expect(loadState(storage).state.restMinutes).toBe(15)
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, restMinutes: 0 }))
    expect(loadState(storage).state.restMinutes).toBe(0)
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, restMinutes: 99 }))
    expect(loadState(storage).state.restMinutes).toBe(15)
  })

  it('sets rest minutes, starts and finishes breaks with voice', () => {
    const storage = createMemoryStorage()
    const speech = { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn() }
    const sound = { play: vi.fn(), unlock: vi.fn() }
    const session = createAppSession({ storage, speech, sound, rng: () => 0.3 })
    session.setRestMinutes(10)
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).restMinutes).toBe(10)

    session.state.albumOpen = true
    session.startRestBreak()
    expect(session.state.resting).toBe(true)
    expect(session.state.albumOpen).toBe(false)
    expect(speech.speak).toHaveBeenLastCalledWith(
      expect.stringContaining('休息'),
      expect.objectContaining({ audioKey: 'rest_start' }),
    )
    // 休息中不朗读题目、不响应键盘
    speech.speak.mockClear()
    session.speakCurrentPrompt(true)
    expect(speech.speak).not.toHaveBeenCalled()

    session.finishRestBreak(true)
    expect(session.state.resting).toBe(false)
    expect(speech.speak).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ audioKey: 'rest_done' }),
    )
  })
})

describe('rest break overlay in app', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    vi.useRealTimers()
    globalThis.fetch = originalFetch
    localStorage.clear()
    document.body.innerHTML = ''
  })

  function mountWithClock(playedSeconds: number) {
    vi.useFakeTimers()
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    ) as typeof fetch
    localStorage.setItem(REST_CLOCK_KEY, JSON.stringify({ playedSeconds, lastTickAt: Date.now() }))
    const container = document.createElement('div')
    document.body.appendChild(container)
    const speech = { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn(), describeVoice: () => 'Test' }
    const sound = { play: vi.fn(), unlock: vi.fn() }
    const session = createAppSession({ speech, sound, rng: () => 0.2 })
    const instance = createApp(app, { session })
    instance.mount(container)
    return { container, session, instance }
  }

  it('pops the 20s rest after 15 minutes and lets the child continue only after the countdown', async () => {
    const { container, session, instance } = mountWithClock(15 * 60 - 2)
    await nextTick()
    expect(container.querySelector('[data-rest-break]')).toBeNull()

    vi.advanceTimersByTime(3_000)
    await nextTick()
    expect(session.state.resting).toBe(true)
    const overlay = container.querySelector('[data-rest-break]')
    expect(overlay).not.toBeNull()
    const continueBtn = container.querySelector('[data-rest-continue]') as HTMLButtonElement
    expect(continueBtn.disabled).toBe(true)
    expect(container.querySelector('[data-rest-remaining]')?.textContent).toBe(String(REST_BREAK_SECONDS))

    // 休息期间不累计时长
    vi.advanceTimersByTime(REST_BREAK_SECONDS * 1000)
    await nextTick()
    expect(continueBtn.disabled).toBe(false)
    continueBtn.click()
    await nextTick()
    expect(session.state.resting).toBe(false)
    expect(container.querySelector('[data-rest-break]')).toBeNull()
    expect(JSON.parse(localStorage.getItem(REST_CLOCK_KEY)!).playedSeconds).toBe(0)
    instance.unmount()
  })

  it('lets a parent long-press skip the break', async () => {
    const { container, session, instance } = mountWithClock(15 * 60)
    vi.advanceTimersByTime(1_000)
    await nextTick()
    expect(session.state.resting).toBe(true)
    const skip = container.querySelector('[data-rest-skip]') as HTMLButtonElement
    skip.dispatchEvent(new Event('pointerdown'))
    vi.advanceTimersByTime(400)
    skip.dispatchEvent(new Event('pointerup'))
    await nextTick()
    expect(session.state.resting).toBe(true)

    skip.dispatchEvent(new Event('pointerdown'))
    vi.advanceTimersByTime(1_050)
    await nextTick()
    expect(session.state.resting).toBe(false)
    instance.unmount()
  })

  it('does not interrupt when the reminder is disabled', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, restMinutes: 0 }))
    const { session, instance } = mountWithClock(60 * 60)
    vi.advanceTimersByTime(3_000)
    await nextTick()
    expect(session.state.resting).toBe(false)
    instance.unmount()
  })
})
