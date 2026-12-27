import { getHanziById, isBankScope, type BankScope } from '../data/hanziBank'
import { isLearnableId } from '../data/masteryCatalog'
import {
  parseStickerBag,
  parseUnlockedStickers,
  resolveUnlockedStickers,
  type StickerBag,
  type StickerId,
} from './stickerPool'
import { parseStampDays } from './dailyQuest'
import { parseSrsMap, type SrsMap } from './spacedReview'
import { cloneActivityLog, parseActivityLog, type ActivityLog } from './weeklyReport'
import {
  isRoundSize,
  MAX_FOCUS_IDS,
  MAX_REVIEW_IDS,
  type PersistedState,
  type RoundSizeOption,
} from '../storage/appStorage'

const BACKUP_PREFIX = 'YQR1:'

export type ProgressBackupPayload = {
  v: 1
  showPinyin: boolean
  soundEnabled: boolean
  bankScope: BankScope
  roundSize: RoundSizeOption
  masteredIds: string[]
  focusIds: string[]
  reviewIds: string[]
  correctStreaks: Record<string, number>
  /** 遗忘曲线记忆卡（v0.9.0 起；旧备份码无此字段时为空） */
  srs: SrsMap
  /** 每日小印章打卡日（v0.10.0 起） */
  stampDays: number[]
  /** 近 35 天学习记录（v0.11.0 起，旧备份码无此字段时为空） */
  activityLog: ActivityLog
  unlockedStickers: StickerId[]
  stickerBag: StickerBag
}

export type BackupImportResult =
  | { ok: true; data: ProgressBackupPayload }
  | { ok: false; error: string }

function encodeUtf8Base64(text: string): string {
  if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(text)
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return btoa(binary)
  }
  return Buffer.from(text, 'utf8').toString('base64')
}

function decodeUtf8Base64(b64: string): string {
  if (typeof TextDecoder !== 'undefined' && typeof atob === 'function') {
    const binary = atob(b64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
    return new TextDecoder().decode(bytes)
  }
  return Buffer.from(b64, 'base64').toString('utf8')
}

/**
 * 将核心学习档案（已学会字、今日重点、贴纸册、错题与设置）编码为紧凑备份码，
 * 便于换设备或清理浏览器前一键复制保存。
 */
export function exportProgressCode(
  state: Pick<
    PersistedState,
    | 'showPinyin'
    | 'soundEnabled'
    | 'bankScope'
    | 'roundSize'
    | 'masteredIds'
    | 'focusIds'
    | 'reviewIds'
    | 'correctStreaks'
    | 'unlockedStickers'
    | 'stickerBag'
  > & { srs?: SrsMap; stampDays?: readonly number[]; activityLog?: ActivityLog },
): string {
  const payload: ProgressBackupPayload = {
    v: 1,
    showPinyin: state.showPinyin,
    soundEnabled: state.soundEnabled,
    bankScope: state.bankScope,
    roundSize: state.roundSize,
    masteredIds: state.masteredIds.slice(),
    focusIds: state.focusIds.slice(),
    reviewIds: state.reviewIds.slice(),
    correctStreaks: { ...state.correctStreaks },
    srs: { ...(state.srs ?? {}) },
    stampDays: (state.stampDays ?? []).slice(),
    activityLog: cloneActivityLog(state.activityLog ?? {}),
    unlockedStickers: state.unlockedStickers.slice(),
    stickerBag: {
      order: state.stickerBag.order.slice(),
      next: state.stickerBag.next,
    },
  }
  return `${BACKUP_PREFIX}${encodeUtf8Base64(JSON.stringify(payload))}`
}

/**
 * 解析并严格校验家长粘贴的进度备份码（同时兼容原始 JSON）。
 */
export function importProgressCode(rawInput: string): BackupImportResult {
  const trimmed = rawInput.trim()
  if (!trimmed) {
    return { ok: false, error: '请先粘贴备份码再点恢复哦。' }
  }
  try {
    let jsonText = trimmed
    if (trimmed.startsWith(BACKUP_PREFIX)) {
      jsonText = decodeUtf8Base64(trimmed.slice(BACKUP_PREFIX.length).replace(/\s+/g, ''))
    }
    const parsed = JSON.parse(jsonText) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) {
      return { ok: false, error: '备份码格式不正确，请确认完整复制了 YQR1: 开头的整段文字。' }
    }

    const masteredIds: string[] = []
    const masteredSeen = new Set<string>()
    if (Array.isArray(parsed.masteredIds)) {
      for (const id of parsed.masteredIds) {
        if (isLearnableId(id) && !masteredSeen.has(id)) {
          masteredSeen.add(id)
          masteredIds.push(id)
        }
      }
    }

    const focusIds: string[] = []
    const focusSeen = new Set<string>()
    if (Array.isArray(parsed.focusIds)) {
      for (const id of parsed.focusIds) {
        if (isLearnableId(id) && !masteredSeen.has(id) && !focusSeen.has(id)) {
          focusSeen.add(id)
          focusIds.push(id)
          if (focusIds.length >= MAX_FOCUS_IDS) break
        }
      }
    }

    const reviewIds: string[] = []
    const reviewSeen = new Set<string>()
    if (Array.isArray(parsed.reviewIds)) {
      for (const id of parsed.reviewIds) {
        if (typeof id === 'string' && getHanziById(id) && !masteredSeen.has(id) && !reviewSeen.has(id)) {
          reviewSeen.add(id)
          reviewIds.push(id)
          if (reviewIds.length >= MAX_REVIEW_IDS) break
        }
      }
    }

    const correctStreaks: Record<string, number> = {}
    if (parsed.correctStreaks && typeof parsed.correctStreaks === 'object' && !Array.isArray(parsed.correctStreaks)) {
      for (const [key, val] of Object.entries(parsed.correctStreaks as Record<string, unknown>)) {
        if (isLearnableId(key) && typeof val === 'number' && Number.isInteger(val) && val > 0) {
          correctStreaks[key] = Math.min(99, val)
        }
      }
    }

    const bagObj =
      parsed.stickerBag && typeof parsed.stickerBag === 'object'
        ? (parsed.stickerBag as Record<string, unknown>)
        : {}
    const stickerBag = parseStickerBag(bagObj.order, bagObj.next)
    const unlockedStickers = resolveUnlockedStickers({
      saved: parseUnlockedStickers(parsed.unlockedStickers),
      bag: stickerBag,
      activeIds: [],
    })

    return {
      ok: true,
      data: {
        v: 1,
        showPinyin: typeof parsed.showPinyin === 'boolean' ? parsed.showPinyin : true,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
        bankScope: isBankScope(parsed.bankScope) ? parsed.bankScope : 'tier1',
        roundSize: isRoundSize(parsed.roundSize) ? parsed.roundSize : 10,
        masteredIds,
        focusIds,
        reviewIds,
        correctStreaks,
        srs: parseSrsMap(parsed.srs, isLearnableId),
        stampDays: parseStampDays(parsed.stampDays),
        activityLog: parseActivityLog(parsed.activityLog, isLearnableId),
        unlockedStickers,
        stickerBag,
      },
    }
  } catch {
    return { ok: false, error: '无法解析备份码，请检查有没有漏复制开头或结尾字符。' }
  }
}
