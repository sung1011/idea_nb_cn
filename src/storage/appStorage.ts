import { getHanziById, isBankScope, type BankScope } from '../data/hanziBank'
import { isLearnableId } from '../data/masteryCatalog'
import { getTraceById } from '../data/traceBank'
import { isValidFishQuestion, type FishQuestion } from '../logic/fishProblem'
import { isValidMarketQuestion, type MarketQuestion } from '../logic/marketProblem'
import { isValidPictoQuestion, type PictoQuestion } from '../logic/pictoProblem'
import { parseDailyQuest, parseStampDays, type DailyQuest } from '../logic/dailyQuest'
import { isPlayKind, ROUND_SIZE, type PlayKind } from '../logic/playKind'
import { DEFAULT_REST_MINUTES, isRestMinutes, type RestMinutes } from '../logic/restReminder'
import { isValidSandQuestion, type SandQuestion } from '../logic/sandProblem'
import { parseSrsMap, type SrsMap } from '../logic/spacedReview'
import {
  emptyStickerBag,
  isStickerId,
  parseStickerBag,
  parseUnlockedStickers,
  resolveUnlockedStickers,
  type StickerBag,
  type StickerId,
} from '../logic/stickerPool'
import { isValidStoryQuestion, type StoryQuestion } from '../logic/storyProblem'
import { isValidTraceQuestion, type TraceQuestion } from '../logic/traceProblem'
import { parseActivityLog, type ActivityLog } from '../logic/weeklyReport'

export const STORAGE_KEY = 'ideaNbCn.v1'
export const MAX_REVIEW_IDS = 12
export const MAX_FOCUS_IDS = 12

export type RoundSizeOption = 5 | 10

export function isRoundSize(value: unknown): value is RoundSizeOption {
  return value === 5 || value === 10
}

export type TraceSnapshot = {
  phase: 'play' | 'complete'
  questions: TraceQuestion[]
  index: number
  completedStrokes: number
  stickerId?: StickerId
  reviewAllRound?: boolean
}

export type PictoSnapshot = {
  phase: 'play' | 'complete'
  questions: PictoQuestion[]
  index: number
  morphShown: boolean
  stickerId?: StickerId
  reviewAllRound?: boolean
}

export type SandSnapshot = {
  phase: 'play' | 'complete'
  questions: SandQuestion[]
  index: number
  hintShown: boolean
  stickerId?: StickerId
  reviewAllRound?: boolean
}

export type FishSnapshot = {
  phase: 'play' | 'complete'
  questions: FishQuestion[]
  index: number
  hintShown: boolean
  stickerId?: StickerId
  reviewAllRound?: boolean
}

export type MarketSnapshot = {
  phase: 'play' | 'complete'
  questions: MarketQuestion[]
  index: number
  basket: [string | null, string | null]
  hintShown: boolean
  stickerId?: StickerId
  reviewAllRound?: boolean
}

export type StorySnapshot = {
  phase: 'play' | 'complete'
  questions: StoryQuestion[]
  index: number
  hintShown: boolean
  stickerId?: StickerId
  reviewAllRound?: boolean
}

export type PersistedState = {
  version: 1
  showPinyin: boolean
  soundEnabled: boolean
  bankScope: BankScope
  roundSize: RoundSizeOption
  /** 护眼休息提醒分钟数，0 表示关闭 */
  restMinutes: RestMinutes
  activePlay: PlayKind
  stickerBag: StickerBag
  unlockedStickers: StickerId[]
  reviewIds: string[]
  masteredIds: string[]
  focusIds: string[]
  correctStreaks: Record<string, number>
  /** 遗忘曲线记忆卡（每个字的记牢等级与下次复习日） */
  srs: SrsMap
  /** 今日小任务（按本地日期生成） */
  daily: DailyQuest | null
  /** 完成今日小任务、盖过印章的日期序号 */
  stampDays: number[]
  /** 近 35 天每日学习记录（用于家长周报） */
  activityLog: ActivityLog
  trace: TraceSnapshot | null
  picto: PictoSnapshot | null
  sand: SandSnapshot | null
  fish: FishSnapshot | null
  market: MarketSnapshot | null
  story: StorySnapshot | null
}

export function defaultPersistedState(): PersistedState {
  return {
    version: 1,
    showPinyin: true,
    soundEnabled: true,
    bankScope: 'tier1',
    roundSize: 10,
    restMinutes: DEFAULT_REST_MINUTES,
    activePlay: 'trace',
    stickerBag: emptyStickerBag(),
    unlockedStickers: [],
    reviewIds: [],
    masteredIds: [],
    focusIds: [],
    correctStreaks: {},
    srs: {},
    daily: null,
    stampDays: [],
    activityLog: {},
    trace: null,
    picto: null,
    sand: null,
    fish: null,
    market: null,
    story: null,
  }
}

function isValidRoundIndex(questionsLength: number, index: unknown): index is number {
  if (typeof index !== 'number' || !Number.isInteger(index)) return false
  if (questionsLength === 0) return index === 0
  return index >= 0 && index < questionsLength
}

function parseSimpleHintSnapshot<Q>(
  raw: unknown,
  validator: (value: unknown) => value is Q,
): {
  phase: 'play' | 'complete'
  questions: Q[]
  index: number
  hintShown: boolean
  stickerId?: StickerId
  reviewAllRound?: boolean
} | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  if (s.phase !== 'play' && s.phase !== 'complete') return null
  if (!Array.isArray(s.questions) || s.questions.length > ROUND_SIZE) return null
  if (s.phase === 'complete' && s.questions.length === 0) return null
  if (!s.questions.every(validator)) return null
  if (!isValidRoundIndex(s.questions.length, s.index)) return null
  const stickerId = isStickerId(s.stickerId) ? s.stickerId : undefined
  if (s.phase === 'complete' && !stickerId) return null
  return {
    phase: s.phase,
    questions: s.questions,
    index: s.index,
    hintShown: Boolean(s.hintShown),
    stickerId,
    reviewAllRound: s.reviewAllRound ? true : undefined,
  }
}

function parsePictoSnapshot(raw: unknown): PictoSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  if (s.phase !== 'play' && s.phase !== 'complete') return null
  if (!Array.isArray(s.questions) || s.questions.length > ROUND_SIZE) return null
  if (s.phase === 'complete' && s.questions.length === 0) return null
  if (!s.questions.every(isValidPictoQuestion)) return null
  if (!isValidRoundIndex(s.questions.length, s.index)) return null
  const stickerId = isStickerId(s.stickerId) ? s.stickerId : undefined
  if (s.phase === 'complete' && !stickerId) return null
  return {
    phase: s.phase,
    questions: s.questions,
    index: s.index,
    morphShown: Boolean(s.morphShown),
    stickerId,
    reviewAllRound: s.reviewAllRound ? true : undefined,
  }
}

function parseMarketSnapshot(raw: unknown): MarketSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  if (s.phase !== 'play' && s.phase !== 'complete') return null
  if (!Array.isArray(s.questions) || s.questions.length > ROUND_SIZE) return null
  if (s.phase === 'complete' && s.questions.length === 0) return null
  if (!s.questions.every(isValidMarketQuestion)) return null
  if (!isValidRoundIndex(s.questions.length, s.index)) return null
  const stickerId = isStickerId(s.stickerId) ? s.stickerId : undefined
  if (s.phase === 'complete' && !stickerId) return null

  let basket: [string | null, string | null] = [null, null]
  if (s.questions.length > 0 && Array.isArray(s.basket) && s.basket.length === 2) {
    const currentQuestion = s.questions[s.index] as MarketQuestion
    const shelfSet = new Set(currentQuestion.shelfIds)
    const b0 = typeof s.basket[0] === 'string' && shelfSet.has(s.basket[0]) ? s.basket[0] : null
    const b1 =
      typeof s.basket[1] === 'string' && shelfSet.has(s.basket[1]) && s.basket[1] !== b0
        ? s.basket[1]
        : null
    basket = [b0, b1]
  }

  return {
    phase: s.phase,
    questions: s.questions,
    index: s.index,
    basket,
    hintShown: Boolean(s.hintShown),
    stickerId,
    reviewAllRound: s.reviewAllRound ? true : undefined,
  }
}

function parseTraceSnapshot(raw: unknown): TraceSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  if (s.phase !== 'play' && s.phase !== 'complete') return null
  if (!Array.isArray(s.questions) || s.questions.length > ROUND_SIZE) return null
  if (s.phase === 'complete' && s.questions.length === 0) return null
  if (!s.questions.every(isValidTraceQuestion)) return null
  if (!isValidRoundIndex(s.questions.length, s.index)) return null
  const stickerId = isStickerId(s.stickerId) ? s.stickerId : undefined
  if (s.phase === 'complete' && !stickerId) return null

  let completedStrokes = 0
  if (s.questions.length > 0) {
    const q = s.questions[s.index] as TraceQuestion
    const maxStrokes = getTraceById(q.traceId)?.strokes.length ?? 1
    if (
      typeof s.completedStrokes === 'number' &&
      Number.isInteger(s.completedStrokes) &&
      s.completedStrokes >= 0 &&
      s.completedStrokes < maxStrokes
    ) {
      completedStrokes = s.completedStrokes
    }
  }

  return {
    phase: s.phase,
    questions: s.questions,
    index: s.index,
    completedStrokes,
    stickerId,
    reviewAllRound: s.reviewAllRound ? true : undefined,
  }
}

function parseReviewIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of raw) {
    if (typeof item === 'string' && getHanziById(item) && !seen.has(item)) {
      seen.add(item)
      out.push(item)
      if (out.length >= MAX_REVIEW_IDS) break
    }
  }
  return out
}

function parseMasteredIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of raw) {
    if (isLearnableId(item) && !seen.has(item)) {
      seen.add(item)
      out.push(item)
    }
  }
  return out
}

function parseFocusIds(raw: unknown, masteredSet: ReadonlySet<string>): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of raw) {
    if (isLearnableId(item) && !masteredSet.has(item) && !seen.has(item)) {
      seen.add(item)
      out.push(item)
      if (out.length >= MAX_FOCUS_IDS) break
    }
  }
  return out
}

function parseCorrectStreaks(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, number> = {}
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (isLearnableId(key) && typeof val === 'number' && Number.isInteger(val) && val > 0) {
      out[key] = Math.min(99, val)
    }
  }
  return out
}

export function loadState(storage: Pick<Storage, 'getItem'>): {
  state: PersistedState
  message: string
} {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return { state: defaultPersistedState(), message: '' }
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') {
      return { state: defaultPersistedState(), message: '' }
    }

    const bagObj =
      parsed.stickerBag && typeof parsed.stickerBag === 'object'
        ? (parsed.stickerBag as Record<string, unknown>)
        : {}
    const stickerBag = parseStickerBag(bagObj.order, bagObj.next)
    const trace = parseTraceSnapshot(parsed.trace)
    const picto = parsePictoSnapshot(parsed.picto)
    const sand = parseSimpleHintSnapshot(parsed.sand, isValidSandQuestion)
    const fish = parseSimpleHintSnapshot(parsed.fish, isValidFishQuestion)
    const market = parseMarketSnapshot(parsed.market)
    const story = parseSimpleHintSnapshot(parsed.story, isValidStoryQuestion)
    const masteredIds = parseMasteredIds(parsed.masteredIds)
    const masteredSet = new Set(masteredIds)
    const focusIds = parseFocusIds(parsed.focusIds, masteredSet)
    const reviewIds = parseReviewIds(parsed.reviewIds).filter((id) => !masteredSet.has(id))

    const unlockedStickers = resolveUnlockedStickers({
      saved: parseUnlockedStickers(parsed.unlockedStickers),
      bag: stickerBag,
      activeIds: [
        trace?.stickerId,
        picto?.stickerId,
        sand?.stickerId,
        fish?.stickerId,
        market?.stickerId,
        story?.stickerId,
      ],
    })

    return {
      state: {
        version: 1,
        showPinyin: typeof parsed.showPinyin === 'boolean' ? parsed.showPinyin : true,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
        bankScope: isBankScope(parsed.bankScope) ? parsed.bankScope : 'tier1',
        roundSize: isRoundSize(parsed.roundSize) ? parsed.roundSize : 10,
        restMinutes: isRestMinutes(parsed.restMinutes) ? parsed.restMinutes : DEFAULT_REST_MINUTES,
        activePlay: isPlayKind(parsed.activePlay) ? parsed.activePlay : 'trace',
        stickerBag,
        unlockedStickers,
        reviewIds,
        masteredIds,
        focusIds,
        correctStreaks: parseCorrectStreaks(parsed.correctStreaks),
        srs: parseSrsMap(parsed.srs, isLearnableId),
        daily: parseDailyQuest(parsed.daily),
        stampDays: parseStampDays(parsed.stampDays),
        activityLog: parseActivityLog(parsed.activityLog, isLearnableId),
        trace,
        picto,
        sand,
        fish,
        market,
        story,
      },
      message: '',
    }
  } catch {
    return {
      state: defaultPersistedState(),
      message: '读取本机记录失败，已从新的一轮开始。',
    }
  }
}

export function saveState(storage: Pick<Storage, 'setItem'>, state: PersistedState): string {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
    return ''
  } catch {
    return '本机存储不可用，刷新后进度可能不会保留。'
  }
}

export function clearAppStorage(storage: Pick<Storage, 'removeItem'>): void {
  try {
    storage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

export function recordWrongHanzi(list: readonly string[], hanziId: string): string[] {
  if (!getHanziById(hanziId)) return list.slice()
  const filtered = list.filter((id) => id !== hanziId)
  return [hanziId, ...filtered].slice(0, MAX_REVIEW_IDS)
}

export function clearMasteredHanzi(list: readonly string[], hanziId: string): string[] {
  return list.filter((id) => id !== hanziId)
}
