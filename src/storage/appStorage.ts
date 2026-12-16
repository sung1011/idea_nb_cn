import { getHanziById, isBankScope, type BankScope } from '../data/hanziBank'
import { isValidMarketQuestion, type MarketQuestion } from '../logic/marketProblem'
import { isValidOrchardQuestion, type OrchardQuestion } from '../logic/orchardProblem'
import { isValidPictoQuestion, type PictoQuestion } from '../logic/pictoProblem'
import { isPlayKind, ROUND_SIZE, type PlayKind } from '../logic/playKind'
import {
  emptyStickerBag,
  isStickerId,
  parseStickerBag,
  parseUnlockedStickers,
  resolveUnlockedStickers,
  type StickerBag,
  type StickerId,
} from '../logic/stickerPool'

export const STORAGE_KEY = 'ideaNbCn.v1'
export const MAX_REVIEW_IDS = 12

export type OrchardSnapshot = {
  phase: 'play' | 'complete'
  questions: OrchardQuestion[]
  index: number
  hintShown: boolean
  stickerId?: StickerId
}

export type PictoSnapshot = {
  phase: 'play' | 'complete'
  questions: PictoQuestion[]
  index: number
  morphShown: boolean
  stickerId?: StickerId
}

export type MarketSnapshot = {
  phase: 'play' | 'complete'
  questions: MarketQuestion[]
  index: number
  basket: [string | null, string | null]
  hintShown: boolean
  stickerId?: StickerId
}

export type PersistedState = {
  version: 1
  showPinyin: boolean
  soundEnabled: boolean
  bankScope: BankScope
  activePlay: PlayKind
  stickerBag: StickerBag
  unlockedStickers: StickerId[]
  reviewIds: string[]
  orchard: OrchardSnapshot | null
  picto: PictoSnapshot | null
  market: MarketSnapshot | null
}

export function defaultPersistedState(): PersistedState {
  return {
    version: 1,
    showPinyin: true,
    soundEnabled: true,
    bankScope: 'tier1',
    activePlay: 'orchard',
    stickerBag: emptyStickerBag(),
    unlockedStickers: [],
    reviewIds: [],
    orchard: null,
    picto: null,
    market: null,
  }
}

function parseOrchardSnapshot(raw: unknown): OrchardSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  if (s.phase !== 'play' && s.phase !== 'complete') return null
  if (!Array.isArray(s.questions) || s.questions.length !== ROUND_SIZE) return null
  if (!s.questions.every(isValidOrchardQuestion)) return null
  if (typeof s.index !== 'number' || !Number.isInteger(s.index) || s.index < 0 || s.index >= ROUND_SIZE) {
    return null
  }
  const stickerId = isStickerId(s.stickerId) ? s.stickerId : undefined
  if (s.phase === 'complete' && !stickerId) return null
  return {
    phase: s.phase,
    questions: s.questions,
    index: s.index,
    hintShown: Boolean(s.hintShown),
    stickerId,
  }
}

function parsePictoSnapshot(raw: unknown): PictoSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  if (s.phase !== 'play' && s.phase !== 'complete') return null
  if (!Array.isArray(s.questions) || s.questions.length !== ROUND_SIZE) return null
  if (!s.questions.every(isValidPictoQuestion)) return null
  if (typeof s.index !== 'number' || !Number.isInteger(s.index) || s.index < 0 || s.index >= ROUND_SIZE) {
    return null
  }
  const stickerId = isStickerId(s.stickerId) ? s.stickerId : undefined
  if (s.phase === 'complete' && !stickerId) return null
  return {
    phase: s.phase,
    questions: s.questions,
    index: s.index,
    morphShown: Boolean(s.morphShown),
    stickerId,
  }
}

function parseMarketSnapshot(raw: unknown): MarketSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Record<string, unknown>
  if (s.phase !== 'play' && s.phase !== 'complete') return null
  if (!Array.isArray(s.questions) || s.questions.length !== ROUND_SIZE) return null
  if (!s.questions.every(isValidMarketQuestion)) return null
  if (typeof s.index !== 'number' || !Number.isInteger(s.index) || s.index < 0 || s.index >= ROUND_SIZE) {
    return null
  }
  const stickerId = isStickerId(s.stickerId) ? s.stickerId : undefined
  if (s.phase === 'complete' && !stickerId) return null

  const currentQuestion = s.questions[s.index] as MarketQuestion
  const shelfSet = new Set(currentQuestion.shelfIds)
  let basket: [string | null, string | null] = [null, null]
  if (Array.isArray(s.basket) && s.basket.length === 2) {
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
    const orchard = parseOrchardSnapshot(parsed.orchard)
    const picto = parsePictoSnapshot(parsed.picto)
    const market = parseMarketSnapshot(parsed.market)
    const unlockedStickers = resolveUnlockedStickers({
      saved: parseUnlockedStickers(parsed.unlockedStickers),
      bag: stickerBag,
      activeIds: [orchard?.stickerId, picto?.stickerId, market?.stickerId],
    })

    return {
      state: {
        version: 1,
        showPinyin: typeof parsed.showPinyin === 'boolean' ? parsed.showPinyin : true,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
        bankScope: isBankScope(parsed.bankScope) ? parsed.bankScope : 'tier1',
        activePlay: isPlayKind(parsed.activePlay) ? parsed.activePlay : 'orchard',
        stickerBag,
        unlockedStickers,
        reviewIds: parseReviewIds(parsed.reviewIds),
        orchard,
        picto,
        market,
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
