import { formatDayLabel, stampStreak } from './dailyQuest'

/**
 * 家长周报（近 7 天学习小结）。
 *
 * 按本地日期序号记录每天的轻量学习统计，最多保留 35 天：
 * - 新认字（首次答对、之前尚无记忆卡的字）
 * - 复习答对次数（命中到期/错题复习队列）
 * - 累计答对题数与每个字的答错次数（用于生成最易错字 Top5）
 */

export const WEEKLY_WINDOW_DAYS = 7
export const MAX_ACTIVITY_DAYS = 35
export const MAX_TOP_WRONG = 5

export type DayActivity = {
  newIds: string[]
  reviews: number
  correct: number
  wrong: Record<string, number>
}

export type ActivityLog = Record<string, DayActivity>

export type WrongStatItem = {
  id: string
  char: string
  word: string
  count: number
}

export type WeeklyDayDot = {
  day: number
  label: string
  active: boolean
  stamped: boolean
}

export type WeeklyReportSummary = {
  startDay: number
  endDay: number
  rangeLabel: string
  newIds: string[]
  newChars: string[]
  newCount: number
  reviewCount: number
  totalCorrect: number
  activeDays: number
  stampedDaysInWeek: number
  streakDays: number
  masteredCount: number
  totalLearnableCount: number
  unlockedStickersCount: number
  totalStickersCount: number
  topWrong: WrongStatItem[]
  dailyDots: WeeklyDayDot[]
}

function emptyDay(): DayActivity {
  return { newIds: [], reviews: 0, correct: 0, wrong: {} }
}

function pruneActivityLog(log: ActivityLog): ActivityLog {
  const entries = Object.entries(log)
    .map(([key, val]) => ({ day: Number(key), key, val }))
    .filter((e) => Number.isInteger(e.day) && e.day > 0)
    .sort((a, b) => a.day - b.day)
    .slice(-MAX_ACTIVITY_DAYS)
  const out: ActivityLog = {}
  for (const e of entries) out[e.key] = e.val
  return out
}

export function recordActivityCorrect(
  log: ActivityLog,
  options: { day: number; id: string; isNew: boolean; wasReview: boolean },
): ActivityLog {
  if (!Number.isInteger(options.day) || options.day <= 0 || !options.id) return log
  const key = String(options.day)
  const prev = log[key] ?? emptyDay()
  const newIds =
    options.isNew && !prev.newIds.includes(options.id) ? [...prev.newIds, options.id] : prev.newIds.slice()
  const next: DayActivity = {
    newIds,
    reviews: Math.min(9999, prev.reviews + (options.wasReview ? 1 : 0)),
    correct: Math.min(9999, prev.correct + 1),
    wrong: { ...prev.wrong },
  }
  return pruneActivityLog({ ...log, [key]: next })
}

export function recordActivityWrong(
  log: ActivityLog,
  options: { day: number; id: string },
): ActivityLog {
  if (!Number.isInteger(options.day) || options.day <= 0 || !options.id) return log
  const key = String(options.day)
  const prev = log[key] ?? emptyDay()
  const nextWrong = {
    ...prev.wrong,
    [options.id]: Math.min(999, (prev.wrong[options.id] ?? 0) + 1),
  }
  const next: DayActivity = {
    newIds: prev.newIds.slice(),
    reviews: prev.reviews,
    correct: prev.correct,
    wrong: nextWrong,
  }
  return pruneActivityLog({ ...log, [key]: next })
}

export function cloneActivityLog(log: ActivityLog): ActivityLog {
  const out: ActivityLog = {}
  for (const [key, day] of Object.entries(log)) {
    out[key] = {
      newIds: day.newIds.slice(),
      reviews: day.reviews,
      correct: day.correct,
      wrong: { ...day.wrong },
    }
  }
  return out
}

export function parseActivityLog(
  raw: unknown,
  isValidId: (id: string) => boolean,
): ActivityLog {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const temp: ActivityLog = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const day = Number(key)
    if (!Number.isInteger(day) || day <= 0 || String(day) !== key) continue
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue
    const obj = value as Record<string, unknown>
    const newIds: string[] = []
    const seen = new Set<string>()
    if (Array.isArray(obj.newIds)) {
      for (const item of obj.newIds) {
        if (typeof item === 'string' && isValidId(item) && !seen.has(item)) {
          seen.add(item)
          newIds.push(item)
        }
      }
    }
    const reviews =
      typeof obj.reviews === 'number' && Number.isInteger(obj.reviews) && obj.reviews > 0
        ? Math.min(9999, obj.reviews)
        : 0
    const correct =
      typeof obj.correct === 'number' && Number.isInteger(obj.correct) && obj.correct > 0
        ? Math.min(9999, obj.correct)
        : 0
    const wrong: Record<string, number> = {}
    if (obj.wrong && typeof obj.wrong === 'object' && !Array.isArray(obj.wrong)) {
      for (const [id, count] of Object.entries(obj.wrong as Record<string, unknown>)) {
        if (isValidId(id) && typeof count === 'number' && Number.isInteger(count) && count > 0) {
          wrong[id] = Math.min(999, count)
        }
      }
    }
    if (newIds.length > 0 || reviews > 0 || correct > 0 || Object.keys(wrong).length > 0) {
      temp[key] = { newIds, reviews, correct, wrong }
    }
  }
  return pruneActivityLog(temp)
}

export function buildWeeklyReport(options: {
  log: ActivityLog
  today: number
  stampDays: readonly number[]
  masteredCount: number
  totalLearnableCount: number
  unlockedStickersCount: number
  totalStickersCount: number
  resolveChar: (id: string) => { char: string; word: string } | undefined
}): WeeklyReportSummary {
  const endDay = options.today
  const startDay = endDay - WEEKLY_WINDOW_DAYS + 1
  const stampSet = new Set(options.stampDays)

  const newSeen = new Set<string>()
  const newIds: string[] = []
  const newChars: string[] = []
  let reviewCount = 0
  let totalCorrect = 0
  let activeDays = 0
  let stampedDaysInWeek = 0
  const wrongTotals = new Map<string, { count: number; latestDay: number }>()
  const dailyDots: WeeklyDayDot[] = []

  for (let d = startDay; d <= endDay; d += 1) {
    const entry = options.log[String(d)]
    const stamped = stampSet.has(d)
    if (stamped) stampedDaysInWeek += 1

    const hasLog =
      Boolean(entry) &&
      (entry!.newIds.length > 0 ||
        entry!.reviews > 0 ||
        entry!.correct > 0 ||
        Object.keys(entry!.wrong).length > 0)
    const active = stamped || hasLog
    if (active) activeDays += 1
    dailyDots.push({ day: d, label: formatDayLabel(d), active, stamped })

    if (!entry) continue
    reviewCount += entry.reviews
    totalCorrect += entry.correct
    for (const id of entry.newIds) {
      if (newSeen.has(id)) continue
      const resolved = options.resolveChar(id)
      if (!resolved) continue
      newSeen.add(id)
      newIds.push(id)
      newChars.push(resolved.char)
    }
    for (const [id, count] of Object.entries(entry.wrong)) {
      if (count <= 0) continue
      const prev = wrongTotals.get(id)
      wrongTotals.set(id, {
        count: (prev?.count ?? 0) + count,
        latestDay: d,
      })
    }
  }

  const topWrong: WrongStatItem[] = Array.from(wrongTotals.entries())
    .sort((a, b) => b[1].count - a[1].count || b[1].latestDay - a[1].latestDay || a[0].localeCompare(b[0]))
    .map(([id, info]) => {
      const resolved = options.resolveChar(id)
      if (!resolved) return null
      return { id, char: resolved.char, word: resolved.word, count: info.count }
    })
    .filter((item): item is WrongStatItem => item !== null)
    .slice(0, MAX_TOP_WRONG)

  return {
    startDay,
    endDay,
    rangeLabel: `${formatDayLabel(startDay)} – ${formatDayLabel(endDay)}`,
    newIds,
    newChars,
    newCount: newIds.length,
    reviewCount,
    totalCorrect,
    activeDays,
    stampedDaysInWeek,
    streakDays: stampStreak(options.stampDays, endDay),
    masteredCount: options.masteredCount,
    totalLearnableCount: options.totalLearnableCount,
    unlockedStickersCount: options.unlockedStickersCount,
    totalStickersCount: options.totalStickersCount,
    topWrong,
    dailyDots,
  }
}

export function formatWeeklyReportText(summary: WeeklyReportSummary): string {
  const lines: string[] = [`📖「一起认」本周学习周报（${summary.rangeLabel}）`]

  const newPreview =
    summary.newChars.length > 0
      ? `（${summary.newChars.slice(0, 12).join('、')}${summary.newChars.length > 12 ? ' 等' : ''}）`
      : ''
  lines.push(`✨ 本周新认：${summary.newCount} 字${newPreview}`)

  const correctTail = summary.totalCorrect > 0 ? `（共答对 ${summary.totalCorrect} 题）` : ''
  lines.push(`🔁 复习巩固：${summary.reviewCount} 次${correctTail}`)

  lines.push(
    `📅 连续打卡：${summary.streakDays} 天（近 7 天盖章 ${summary.stampedDaysInWeek} 天，学习 ${summary.activeDays} 天）`,
  )

  lines.push(
    `🏆 累计进度：已学会 ${summary.masteredCount}/${summary.totalLearnableCount} 字 · 贴纸 ${summary.unlockedStickersCount}/${summary.totalStickersCount} 枚`,
  )

  if (summary.topWrong.length > 0) {
    const wrongStr = summary.topWrong.map((w) => `${w.char}(错${w.count}次)`).join('、')
    lines.push(`🧭 最易错字 Top${summary.topWrong.length}：${wrongStr}`)
    lines.push('💡 小建议：可以把易错字设为「今日重点」，每天轻松玩 5–10 分钟就够啦。')
  } else {
    lines.push('🧭 本周易错字：暂无，表现很棒！')
    lines.push('💡 小建议：保持每天 5–10 分钟的轻松节奏，慢慢积累最有效。')
  }

  return lines.join('\n')
}
