import { onMounted, onUnmounted, ref } from 'vue'
import {
  finishRest,
  loadRestClock,
  saveRestClock,
  tickRestClock,
  type RestClock,
} from '../logic/restReminder'
import type { AppSession } from '../session/appSession'

const TICK_MS = 1000
const SAVE_EVERY_TICKS = 5

/**
 * 护眼休息提醒：每秒累计孩子真正在看屏幕的时间，满时长后让会话进入 20 秒远眺休息。
 * 计时会写入本机（独立键 ideaNbCn.restClock），刷新或重开 App 不会绕过提醒。
 */
export function useRestReminder(
  session: AppSession,
  options: { storage?: Storage; now?: () => number } = {},
) {
  const storage = options.storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  const now = options.now ?? Date.now

  let clock: RestClock = loadRestClock(storage)
  const playedSeconds = ref(clock.playedSeconds)
  let timer = 0
  let ticksSinceSave = 0

  function isActive(): boolean {
    const visible = typeof document === 'undefined' || document.visibilityState !== 'hidden'
    const s = session.state
    return visible && !s.settingsOpen && !s.masteredViewOpen && !s.resting
  }

  function persistClock() {
    ticksSinceSave = 0
    saveRestClock(storage, clock)
  }

  function tick() {
    const result = tickRestClock(clock, now(), {
      active: isActive(),
      limitMinutes: session.state.restMinutes,
    })
    const changed = result.clock !== clock
    clock = result.clock
    playedSeconds.value = clock.playedSeconds
    if (result.due) {
      session.startRestBreak()
      persistClock()
      return
    }
    if (changed) {
      ticksSinceSave += 1
      if (ticksSinceSave >= SAVE_EVERY_TICKS) persistClock()
    }
  }

  /** 休息结束：清零重新计时 */
  function completeBreak(spoken = true) {
    session.finishRestBreak(spoken)
    clock = finishRest(now())
    playedSeconds.value = 0
    persistClock()
  }

  function onVisibilityChange() {
    tick()
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') persistClock()
  }

  onMounted(() => {
    tick()
    timer = window.setInterval(tick, TICK_MS)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', persistClock)
  })

  onUnmounted(() => {
    if (timer) window.clearInterval(timer)
    timer = 0
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', persistClock)
    persistClock()
  })

  return { playedSeconds, completeBreak, tick }
}
