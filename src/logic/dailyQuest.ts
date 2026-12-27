import type { PlayKind } from './playKind'

/**
 * 今日小任务（3–5 分钟的每日推荐组合）。
 *
 * 每天按孩子当下的学习状态生成 3 个小任务，进度从正常游戏中自动累计：
 * - 🔁 复习：答对今天到期 / 最近答错的字（没有复习字时换成「答对 5 题」）
 * - ✨ 新字：第一次答对从没认过的字
 * - 📖 小画书：在小画书里读对句子
 * 3 个都完成后盖一枚当日朱砂小印章，可在贴纸册里看到连续打卡。
 */

export type DailyTaskKind = 'review' | 'new' | 'story' | 'any'

export type DailyTask = {
  kind: DailyTaskKind
  need: number
  done: number
}

export type DailyQuest = {
  day: number
  tasks: DailyTask[]
  stamped: boolean
}

export const DAILY_REVIEW_NEED = 3
export const DAILY_NEW_NEED = 2
export const DAILY_STORY_NEED = 1
export const DAILY_ANY_NEED = 5
export const MAX_STAMP_DAYS = 400

export const DAILY_TASK_META: Record<DailyTaskKind, { icon: string; short: string; label: (need: number) => string }> = {
  review: { icon: '🔁', short: '复习', label: (n) => `复习 ${n} 个字` },
  new: { icon: '✨', short: '新字', label: (n) => `认 ${n} 个新字` },
  story: { icon: '📖', short: '小画书', label: (n) => `读 ${n} 句小画书` },
  any: { icon: '⭐', short: '答对', label: (n) => `答对 ${n} 题` },
}

export function buildDailyQuest(options: {
  day: number
  reviewAvailable: number
  newAvailable: number
  storyAvailable: boolean
}): DailyQuest {
  const tasks: DailyTask[] = []
  const reviewNeed = Math.min(DAILY_REVIEW_NEED, Math.max(0, Math.floor(options.reviewAvailable)))
  if (reviewNeed > 0) tasks.push({ kind: 'review', need: reviewNeed, done: 0 })
  else tasks.push({ kind: 'any', need: DAILY_ANY_NEED, done: 0 })

  const newNeed = Math.min(DAILY_NEW_NEED, Math.max(0, Math.floor(options.newAvailable)))
  if (newNeed > 0) tasks.push({ kind: 'new', need: newNeed, done: 0 })
  else if (!tasks.some((t) => t.kind === 'any')) tasks.push({ kind: 'any', need: DAILY_ANY_NEED, done: 0 })

  if (options.storyAvailable) tasks.push({ kind: 'story', need: DAILY_STORY_NEED, done: 0 })
  else if (!tasks.some((t) => t.kind === 'any')) tasks.push({ kind: 'any', need: DAILY_ANY_NEED, done: 0 })

  return { day: options.day, tasks, stamped: false }
}

export type DailyAnswerEvent = {
  /** 答对的字今天是否在复习队列里（到期或最近答错） */
  wasReview: boolean
  /** 是否第一次答对这个字 */
  isNew: boolean
  play: PlayKind
}

export function isDailyQuestComplete(quest: DailyQuest): boolean {
  return quest.tasks.length > 0 && quest.tasks.every((t) => t.done >= t.need)
}

/**
 * 记录一次答对，返回新任务状态；`justCompleted` 表示这一下刚好集齐全部任务（该盖章了）。
 */
export function advanceDailyQuest(
  quest: DailyQuest,
  event: DailyAnswerEvent,
): { quest: DailyQuest; changed: boolean; justCompleted: boolean } {
  if (quest.stamped) return { quest, changed: false, justCompleted: false }
  let changed = false
  const tasks = quest.tasks.map((task) => {
    if (task.done >= task.need) return task
    const hit =
      task.kind === 'any' ||
      (task.kind === 'review' && event.wasReview) ||
      (task.kind === 'new' && event.isNew) ||
      (task.kind === 'story' && event.play === 'story')
    if (!hit) return task
    changed = true
    return { ...task, done: task.done + 1 }
  })
  if (!changed) return { quest, changed: false, justCompleted: false }
  const next: DailyQuest = { ...quest, tasks }
  const justCompleted = isDailyQuestComplete(next)
  if (justCompleted) next.stamped = true
  return { quest: next, changed: true, justCompleted }
}

/** 记录盖章日（去重、升序、最多保留 MAX_STAMP_DAYS 天） */
export function addStampDay(days: readonly number[], day: number): number[] {
  if (days.includes(day)) return days.slice()
  return [...days, day].sort((a, b) => a - b).slice(-MAX_STAMP_DAYS)
}

/** 连续打卡天数：以今天（或昨天，今天还没完成时）为终点往前数 */
export function stampStreak(days: readonly number[], today: number): number {
  const set = new Set(days)
  let cursor = set.has(today) ? today : today - 1
  let streak = 0
  while (set.has(cursor)) {
    streak += 1
    cursor -= 1
  }
  return streak
}

/** 最近 N 天的打卡情况（从早到晚） */
export function recentStampWindow(days: readonly number[], today: number, size = 14): { day: number; stamped: boolean }[] {
  const set = new Set(days)
  const out: { day: number; stamped: boolean }[] = []
  for (let d = today - size + 1; d <= today; d += 1) out.push({ day: d, stamped: set.has(d) })
  return out
}

/** 本地日期序号 → 「12·26」 */
export function formatDayLabel(day: number): string {
  const date = new Date(day * 86_400_000)
  return `${date.getUTCMonth() + 1}·${date.getUTCDate()}`
}

/** 点任务时推荐去的玩法 */
export function recommendedPlayForTask(kind: DailyTaskKind, current: PlayKind): PlayKind {
  if (kind === 'story') return 'story'
  if (kind === 'new') return current === 'story' || current === 'market' ? 'sand' : current
  return current
}

function isDailyTaskKind(value: unknown): value is DailyTaskKind {
  return value === 'review' || value === 'new' || value === 'story' || value === 'any'
}

export function parseDailyQuest(raw: unknown): DailyQuest | null {
  if (!raw || typeof raw !== 'object') return null
  const q = raw as Record<string, unknown>
  if (typeof q.day !== 'number' || !Number.isInteger(q.day)) return null
  if (!Array.isArray(q.tasks) || q.tasks.length === 0 || q.tasks.length > 4) return null
  const tasks: DailyTask[] = []
  for (const item of q.tasks) {
    if (!item || typeof item !== 'object') return null
    const t = item as Record<string, unknown>
    if (!isDailyTaskKind(t.kind)) return null
    if (typeof t.need !== 'number' || !Number.isInteger(t.need) || t.need < 1 || t.need > 20) return null
    const done = typeof t.done === 'number' && Number.isInteger(t.done) ? Math.max(0, Math.min(t.need, t.done)) : 0
    tasks.push({ kind: t.kind, need: t.need, done })
  }
  return { day: q.day, tasks, stamped: Boolean(q.stamped) }
}

export function parseStampDays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return []
  const set = new Set<number>()
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && item > 0) set.add(item)
  }
  return Array.from(set).sort((a, b) => a - b).slice(-MAX_STAMP_DAYS)
}
