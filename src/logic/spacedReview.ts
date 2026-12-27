/**
 * 轻量间隔重复（遗忘曲线复习，Leitner 盒子法）。
 *
 * - 每个字一张「记忆卡」：box 表示记牢程度，due 为下次该复习的本地日期序号。
 * - 第一次答对 → box 1，明天复习；到期后再答对 → 升一级，间隔 1→2→4→7→15→30 天。
 * - 答错 → 回到 box 0，今天就再练。
 * - 没到期时提前答对不升级（同一天反复答对不会「刷级」）。
 */

export const SRS_INTERVAL_DAYS = [0, 1, 2, 4, 7, 15, 30] as const
export const SRS_MAX_BOX = SRS_INTERVAL_DAYS.length - 1
/** 到达该级（已扛过 7 天间隔）视为长期记牢，可建议家长标记毕业 */
export const SRS_LONG_TERM_BOX = 5
/** 每局最多有多少比例的题目留给到期复习字 */
export const SRS_ROUND_SHARE = 0.4

export type SrsCard = { box: number; due: number }
export type SrsMap = Record<string, SrsCard>

const DAY_MS = 86_400_000

/** 本地日期序号（按设备时区，跨午夜 +1） */
export function dayIndex(ms: number, tzOffsetMinutes = new Date(ms).getTimezoneOffset()): number {
  return Math.floor((ms - tzOffsetMinutes * 60_000) / DAY_MS)
}

export function intervalForBox(box: number): number {
  const clamped = Math.max(0, Math.min(SRS_MAX_BOX, Math.floor(box)))
  return SRS_INTERVAL_DAYS[clamped]!
}

export type SrsCorrectResult = {
  map: SrsMap
  /** 本次是否是一次「到期复习成功」（用于给孩子/家长的小提示） */
  reviewed: boolean
  /** 下次复习距今天数 */
  nextInDays: number
}

export function recordSrsCorrect(map: SrsMap, id: string, today: number): SrsCorrectResult {
  const card = map[id]
  if (!card) {
    return { map: { ...map, [id]: { box: 1, due: today + 1 } }, reviewed: false, nextInDays: 1 }
  }
  if (card.due > today) {
    return { map, reviewed: false, nextInDays: card.due - today }
  }
  const box = Math.min(SRS_MAX_BOX, card.box + 1)
  const interval = intervalForBox(box)
  return {
    map: { ...map, [id]: { box, due: today + interval } },
    reviewed: card.box >= 1,
    nextInDays: interval,
  }
}

export function recordSrsWrong(map: SrsMap, id: string, today: number): SrsMap {
  const card = map[id]
  if (!card) return map
  if (card.box === 0 && card.due <= today) return map
  return { ...map, [id]: { box: 0, due: today } }
}

/** 今天到期的字：越早过期、越不牢的越靠前 */
export function dueReviewIds(
  map: SrsMap,
  today: number,
  excluded: ReadonlySet<string> = new Set(),
): string[] {
  return Object.entries(map)
    .filter(([id, card]) => card.due <= today && !excluded.has(id))
    .sort((a, b) => a[1].due - b[1].due || a[1].box - b[1].box || a[0].localeCompare(b[0]))
    .map(([id]) => id)
}

export function longTermIds(map: SrsMap, excluded: ReadonlySet<string> = new Set()): string[] {
  return Object.entries(map)
    .filter(([id, card]) => card.box >= SRS_LONG_TERM_BOX && !excluded.has(id))
    .map(([id]) => id)
}

export type SrsStats = {
  due: number
  learning: number
  longTerm: number
  tomorrow: number
}

export function srsStats(map: SrsMap, today: number, excluded: ReadonlySet<string> = new Set()): SrsStats {
  let due = 0
  let learning = 0
  let longTerm = 0
  let tomorrow = 0
  for (const [id, card] of Object.entries(map)) {
    if (excluded.has(id)) continue
    if (card.due <= today) due += 1
    else if (card.due === today + 1) tomorrow += 1
    if (card.box >= SRS_LONG_TERM_BOX) longTerm += 1
    else learning += 1
  }
  return { due, learning, longTerm, tomorrow }
}

/** 每局留给复习字的名额：5 题局 2 个，10 题局 4 个 */
export function reviewCapForRound(count: number): number {
  return Math.max(2, Math.round(count * SRS_ROUND_SHARE))
}

/** 合并「最近答错」与「今天到期」两路复习字，去重保序 */
export function mergeReviewQueue(recentWrong: readonly string[], due: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of [...recentWrong, ...due]) {
    if (seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

export function parseSrsMap(raw: unknown, isValidId: (id: string) => boolean): SrsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: SrsMap = {}
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isValidId(id) || !value || typeof value !== 'object') continue
    const card = value as Record<string, unknown>
    if (
      typeof card.box === 'number' &&
      Number.isInteger(card.box) &&
      typeof card.due === 'number' &&
      Number.isInteger(card.due)
    ) {
      out[id] = { box: Math.max(0, Math.min(SRS_MAX_BOX, card.box)), due: card.due }
    }
  }
  return out
}

export function describeNextReview(days: number): string {
  if (days <= 0) return '今天再练练'
  if (days === 1) return '明天再见'
  return `${days} 天后再见`
}
