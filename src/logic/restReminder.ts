/**
 * 护眼休息提醒（纯逻辑，便于单测）。
 *
 * - 只累计「孩子真正在看屏幕」的时间：页面可见且不在家长设置/字库页。
 * - 累计满家长设定的分钟数后，弹出 20 秒远眺休息（20-20-20 护眼法）。
 * - 离开 App 超过 5 分钟视为自然休息，重新计时。
 */

export type RestMinutes = 0 | 10 | 15 | 20

export const REST_MINUTE_OPTIONS: readonly RestMinutes[] = [0, 10, 15, 20]
export const DEFAULT_REST_MINUTES: RestMinutes = 15
/** 远眺休息倒计时秒数 */
export const REST_BREAK_SECONDS = 20
/** 离开超过该秒数视为已经自然休息 */
export const IDLE_RESET_SECONDS = 5 * 60
/** 单次 tick 最多计入的秒数（防止定时器被系统挂起后一次性跳很多） */
export const MAX_TICK_SECONDS = 5

export const REST_CLOCK_KEY = 'ideaNbCn.restClock'

export function isRestMinutes(value: unknown): value is RestMinutes {
  return value === 0 || value === 10 || value === 15 || value === 20
}

export type RestClock = {
  /** 本次累计观看秒数 */
  playedSeconds: number
  /** 上一次 tick 的时间戳（毫秒），null 表示刚启动 */
  lastTickAt: number | null
}

export function emptyRestClock(): RestClock {
  return { playedSeconds: 0, lastTickAt: null }
}

export function isRestDue(clock: RestClock, limitMinutes: RestMinutes): boolean {
  return limitMinutes > 0 && clock.playedSeconds >= limitMinutes * 60
}

/**
 * 推进计时器。
 * @param active 当前是否算作孩子在看屏幕（可见、非家长页、非休息中）
 *
 * 非活跃 tick 不改动计时器：`lastTickAt` 始终是「最后一次在看屏幕」的时刻，
 * 这样后台被系统节流的定时器也不会影响「离开 5 分钟」的判断。
 */
export function tickRestClock(
  clock: RestClock,
  nowMs: number,
  options: { active: boolean; limitMinutes: RestMinutes },
): { clock: RestClock; due: boolean } {
  if (!options.active) return { clock, due: false }
  let played = clock.playedSeconds
  if (clock.lastTickAt !== null) {
    const gapSeconds = (nowMs - clock.lastTickAt) / 1000
    if (gapSeconds >= IDLE_RESET_SECONDS) {
      played = 0
    } else if (gapSeconds > 0) {
      played += Math.min(MAX_TICK_SECONDS, gapSeconds)
    }
  }
  const next: RestClock = { playedSeconds: played, lastTickAt: nowMs }
  return { clock: next, due: isRestDue(next, options.limitMinutes) }
}

/** 休息结束：计时清零重新开始 */
export function finishRest(nowMs: number): RestClock {
  return { playedSeconds: 0, lastTickAt: nowMs }
}

export function parseRestClock(raw: string | null): RestClock {
  if (!raw) return emptyRestClock()
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const played =
      typeof parsed.playedSeconds === 'number' && Number.isFinite(parsed.playedSeconds)
        ? Math.max(0, Math.min(24 * 3600, parsed.playedSeconds))
        : 0
    const last =
      typeof parsed.lastTickAt === 'number' && Number.isFinite(parsed.lastTickAt)
        ? parsed.lastTickAt
        : null
    return { playedSeconds: played, lastTickAt: last }
  } catch {
    return emptyRestClock()
  }
}

export function loadRestClock(storage: Pick<Storage, 'getItem'> | undefined): RestClock {
  try {
    return parseRestClock(storage?.getItem(REST_CLOCK_KEY) ?? null)
  } catch {
    return emptyRestClock()
  }
}

export function saveRestClock(storage: Pick<Storage, 'setItem'> | undefined, clock: RestClock): void {
  try {
    storage?.setItem(
      REST_CLOCK_KEY,
      JSON.stringify({ playedSeconds: Math.round(clock.playedSeconds), lastTickAt: clock.lastTickAt }),
    )
  } catch {
    // ignore
  }
}

export function restMinutesLabel(minutes: RestMinutes): string {
  return minutes === 0 ? '关闭' : `${minutes} 分钟`
}
