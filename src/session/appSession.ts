import { computed, reactive } from 'vue'
import { getHanziById, hanziForScope, pictoHanziPool, type BankScope, type HanziEntry } from '../data/hanziBank'
import { getMarketPhraseById, MARKET_PHRASES, type MarketPhrase } from '../data/marketPhrases'
import {
  ALL_LEARNABLE_CHARS,
  getLearnableCharById,
  isLearnableId,
  SUGGEST_MASTERED_STREAK,
} from '../data/masteryCatalog'
import {
  getStorySentenceById,
  STORY_SENTENCES,
  type StorySentence,
} from '../data/storySentences'
import { getTraceById, TRACE_BANK, type TraceEntry } from '../data/traceBank'
import { clearAcked } from '../logic/appVersion'
import {
  addStampDay,
  advanceDailyQuest,
  buildDailyQuest,
  recommendedPlayForTask,
  stampStreak,
  type DailyQuest,
  type DailyTaskKind,
} from '../logic/dailyQuest'
import { buildFishRound, type FishQuestion } from '../logic/fishProblem'
import {
  buildMarketRound,
  evaluateBasket,
  type MarketQuestion,
} from '../logic/marketProblem'
import { buildPictoRound, type PictoQuestion } from '../logic/pictoProblem'
import { ROUND_SIZE, type PlayKind } from '../logic/playKind'
import { exportProgressCode, importProgressCode } from '../logic/progressBackup'
import { DEFAULT_REST_MINUTES, type RestMinutes } from '../logic/restReminder'
import { buildSandRound, type SandQuestion } from '../logic/sandProblem'
import {
  dayIndex,
  describeNextReview,
  dueReviewIds,
  longTermIds,
  mergeReviewQueue,
  recordSrsCorrect,
  recordSrsWrong,
  reviewCapForRound,
  srsStats,
  type SrsMap,
  type SrsStats,
} from '../logic/spacedReview'
import { createSoundPlayer, type SoundPlayer } from '../logic/soundEffects'
import { createSpeechEngine, type SpeechEngine } from '../logic/speechEngine'
import {
  dealSticker,
  emptyStickerBag,
  STICKER_META,
  STICKER_POOL_SIZE,
  type StickerBag,
  type StickerId,
} from '../logic/stickerPool'
import { buildStoryRound, type StoryQuestion } from '../logic/storyProblem'
import { buildTraceRound, type TraceQuestion } from '../logic/traceProblem'
import {
  buildWeeklyReport,
  cloneActivityLog,
  recordActivityCorrect,
  recordActivityWrong,
  type ActivityLog,
  type WeeklyReportSummary,
} from '../logic/weeklyReport'
import {
  clearAppStorage,
  clearMasteredHanzi,
  defaultPersistedState,
  loadState,
  MAX_FOCUS_IDS,
  recordWrongHanzi,
  saveState,
  type FishSnapshot,
  type MarketSnapshot,
  type PersistedState,
  type PictoSnapshot,
  type RoundSizeOption,
  type SandSnapshot,
  type StorySnapshot,
  type TraceSnapshot,
} from '../storage/appStorage'

export type FeedbackMood = 'idle' | 'correct' | 'wrong'

export type TransientFeedback = {
  mood: FeedbackMood
  /** 触发反馈的目标字/格子 ID */
  pickedId: string | null
  /** 柔和文字/词组气泡提示（给家长或孩子顺带认识） */
  note: string
  /** 逛超市中弹回的格子索引 */
  wrongSlots: number[]
}

export type SessionDeps = {
  storage?: Storage
  rng?: () => number
  sound?: SoundPlayer
  speech?: SpeechEngine
  schedule?: (fn: () => void, ms: number) => number
  cancelTimer?: (id: number) => void
  /** 当前时间（毫秒），便于测试遗忘曲线跨天 */
  now?: () => number
}

function defaultSchedule(fn: () => void, ms: number): number {
  return typeof window !== 'undefined' ? window.setTimeout(fn, ms) : Number(setTimeout(fn, ms))
}

function defaultCancelTimer(id: number): void {
  if (typeof window !== 'undefined') window.clearTimeout(id)
  else clearTimeout(id)
}

export function createAppSession(deps: SessionDeps = {}) {
  const storage = deps.storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  const rng = deps.rng ?? Math.random
  const schedule = deps.schedule ?? defaultSchedule
  const cancelTimer = deps.cancelTimer ?? defaultCancelTimer
  const now = deps.now ?? Date.now
  const today = () => dayIndex(now())

  const loaded = storage ? loadState(storage) : { state: defaultPersistedState(), message: '' }

  const state = reactive({
    showPinyin: loaded.state.showPinyin,
    soundEnabled: loaded.state.soundEnabled,
    bankScope: loaded.state.bankScope,
    roundSize: loaded.state.roundSize as RoundSizeOption,
    restMinutes: loaded.state.restMinutes as RestMinutes,
    resting: false,
    activePlay: loaded.state.activePlay,
    stickerBag: loaded.state.stickerBag as StickerBag,
    unlockedStickers: loaded.state.unlockedStickers as StickerId[],
    reviewIds: loaded.state.reviewIds as string[],
    masteredIds: loaded.state.masteredIds as string[],
    focusIds: loaded.state.focusIds as string[],
    correctStreaks: { ...loaded.state.correctStreaks } as Record<string, number>,
    srs: { ...loaded.state.srs } as SrsMap,
    daily: loaded.state.daily as DailyQuest | null,
    stampDays: loaded.state.stampDays.slice() as number[],
    activityLog: cloneActivityLog(loaded.state.activityLog) as ActivityLog,
    dailyCelebrate: false,
    trace: loaded.state.trace as TraceSnapshot | null,
    picto: loaded.state.picto as PictoSnapshot | null,
    sand: loaded.state.sand as SandSnapshot | null,
    fish: loaded.state.fish as FishSnapshot | null,
    market: loaded.state.market as MarketSnapshot | null,
    story: loaded.state.story as StorySnapshot | null,
    settingsOpen: false,
    masteredViewOpen: false,
    masteredReturnTo: 'settings' as 'settings' | 'game',
    albumOpen: false,
    resetConfirming: false,
    storageMessage: loaded.message,
    busy: false,
    speaking: false,
    promptHeard: false,
    voiceLabel: '',
    wrongAttemptsOnCurrent: 0,
    feedback: {
      mood: 'idle' as FeedbackMood,
      pickedId: null as string | null,
      note: '',
      wrongSlots: [] as number[],
    } as TransientFeedback,
  })

  const sound = deps.sound ?? createSoundPlayer(() => state.soundEnabled)
  const speech =
    deps.speech ??
    createSpeechEngine({
      isEnabled: () => state.soundEnabled,
      onSpeakingChange: (speaking) => {
        state.speaking = speaking
        if (speaking) state.promptHeard = true
      },
    })

  function refreshVoiceLabel() {
    state.voiceLabel = speech.describeVoice?.() ?? ''
  }

  refreshVoiceLabel()

  let pendingTimer = 0

  function clearPendingTimer() {
    if (pendingTimer) {
      cancelTimer(pendingTimer)
      pendingTimer = 0
    }
  }

  function clearFeedback() {
    state.busy = false
    state.feedback = { mood: 'idle', pickedId: null, note: '', wrongSlots: [] }
  }

  function unlockAudio() {
    sound.unlock?.()
    speech.unlock?.()
    refreshVoiceLabel()
  }

  /**
   * 答对：累计连对次数并推进遗忘曲线记忆卡。
   * 若本次是一次「到期复习成功」，返回给反馈气泡用的小尾巴文案。
   */
  function bumpStreak(id: string): string {
    if (!isLearnableId(id)) return ''
    const day = today()
    const before = state.srs[id]
    const wasReview = state.reviewIds.includes(id) || Boolean(before && before.due <= day)
    state.correctStreaks[id] = Math.min(99, (state.correctStreaks[id] ?? 0) + 1)
    const result = recordSrsCorrect(state.srs, id, day)
    state.srs = result.map
    state.activityLog = recordActivityCorrect(state.activityLog, {
      day,
      id,
      isNew: !before,
      wasReview,
    })
    recordDailyAnswer({ wasReview, isNew: !before, play: state.activePlay })
    return result.reviewed ? ` · 🔁 复习成功，${describeNextReview(result.nextInDays)}` : ''
  }

  // ===== 今日小任务 =====
  let dailyCelebrateTimer = 0

  function countNewAvailable(): number {
    const masteredSet = new Set(state.masteredIds)
    return ALL_LEARNABLE_CHARS.filter((item) => !masteredSet.has(item.id) && !state.srs[item.id]).length
  }

  function storyHasUnmastered(): boolean {
    const masteredSet = new Set(state.masteredIds)
    return STORY_SENTENCES.some((s) => s.tokens.some((t) => t.hanziId && !masteredSet.has(t.hanziId)))
  }

  /** 跨天（或首次）自动生成今天的小任务；返回是否新生成 */
  function ensureDailyQuest(): boolean {
    const day = today()
    if (state.daily && state.daily.day === day) return false
    state.daily = buildDailyQuest({
      day,
      reviewAvailable: reviewQueue().length,
      newAvailable: countNewAvailable(),
      storyAvailable: storyHasUnmastered(),
    })
    persist()
    return true
  }

  function recordDailyAnswer(event: { wasReview: boolean; isNew: boolean; play: PlayKind }) {
    ensureDailyQuest()
    if (!state.daily) return
    const result = advanceDailyQuest(state.daily, event)
    if (!result.changed) return
    state.daily = result.quest
    if (result.justCompleted) {
      state.stampDays = addStampDay(state.stampDays, result.quest.day)
      // 等本题夸奖说完再盖章庆祝，避免语音互相打断
      if (dailyCelebrateTimer) cancelTimer(dailyCelebrateTimer)
      dailyCelebrateTimer = schedule(() => {
        dailyCelebrateTimer = 0
        state.dailyCelebrate = true
        sound.play('complete')
        speech.speak('今日小任务全部完成！盖上今天的小印章！', { audioKey: 'daily_done', rate: 0.94 })
      }, 1700)
    }
  }

  function dismissDailyCelebrate() {
    unlockAudio()
    sound.play('tap')
    state.dailyCelebrate = false
  }

  function tapDailyTask(kind: DailyTaskKind) {
    unlockAudio()
    const target = recommendedPlayForTask(kind, state.activePlay)
    if (target !== state.activePlay) switchPlay(target)
    else sound.play('pop')
  }

  function resetStreak(id: string) {
    if (!isLearnableId(id)) return
    const day = today()
    if (state.correctStreaks[id]) {
      delete state.correctStreaks[id]
    }
    state.srs = recordSrsWrong(state.srs, id, day)
    state.activityLog = recordActivityWrong(state.activityLog, { day, id })
  }

  /** 复习队列：最近答错优先，其次是今天到期的遗忘曲线字（已学会的字永不出现） */
  function reviewQueue(): string[] {
    const masteredSet = new Set(state.masteredIds)
    return mergeReviewQueue(
      state.reviewIds.filter((id) => !masteredSet.has(id)),
      dueReviewIds(state.srs, today(), masteredSet),
    )
  }

  function reviewCap(): number {
    return reviewCapForRound(state.roundSize)
  }

  function cloneSimpleSnap<Q extends { targetId: string; optionIds: string[] }>(
    snap: {
      phase: 'play' | 'complete'
      questions: Q[]
      index: number
      hintShown: boolean
      stickerId?: StickerId
      reviewAllRound?: boolean
    } | null,
  ) {
    if (!snap) return null
    return {
      phase: snap.phase,
      questions: snap.questions.map((q) => ({
        targetId: q.targetId,
        optionIds: q.optionIds.slice(),
      })) as Q[],
      index: snap.index,
      hintShown: snap.hintShown,
      stickerId: snap.stickerId,
      reviewAllRound: snap.reviewAllRound,
    }
  }

  function persist() {
    if (!storage) return
    const snapshot: PersistedState = {
      version: 1,
      showPinyin: state.showPinyin,
      soundEnabled: state.soundEnabled,
      bankScope: state.bankScope,
      roundSize: state.roundSize,
      restMinutes: state.restMinutes,
      activePlay: state.activePlay,
      stickerBag: { order: state.stickerBag.order.slice(), next: state.stickerBag.next },
      unlockedStickers: state.unlockedStickers.slice(),
      reviewIds: state.reviewIds.slice(),
      masteredIds: state.masteredIds.slice(),
      focusIds: state.focusIds.slice(),
      correctStreaks: { ...state.correctStreaks },
      srs: { ...state.srs },
      daily: state.daily
        ? {
            day: state.daily.day,
            tasks: state.daily.tasks.map((t) => ({ kind: t.kind, need: t.need, done: t.done })),
            stamped: state.daily.stamped,
          }
        : null,
      stampDays: state.stampDays.slice(),
      activityLog: cloneActivityLog(state.activityLog),
      trace: state.trace
        ? {
            phase: state.trace.phase,
            questions: state.trace.questions.map((q) => ({ traceId: q.traceId })),
            index: state.trace.index,
            completedStrokes: state.trace.completedStrokes,
            stickerId: state.trace.stickerId,
            reviewAllRound: state.trace.reviewAllRound,
          }
        : null,
      picto: state.picto
        ? {
            phase: state.picto.phase,
            questions: state.picto.questions.map((q) => ({
              targetId: q.targetId,
              optionIds: q.optionIds.slice(),
            })),
            index: state.picto.index,
            morphShown: state.picto.morphShown,
            stickerId: state.picto.stickerId,
            reviewAllRound: state.picto.reviewAllRound,
          }
        : null,
      sand: cloneSimpleSnap(state.sand),
      fish: cloneSimpleSnap(state.fish),
      market: state.market
        ? {
            phase: state.market.phase,
            questions: state.market.questions.map((q) => ({
              phraseId: q.phraseId,
              shelfIds: q.shelfIds.slice(),
            })),
            index: state.market.index,
            basket: [state.market.basket[0], state.market.basket[1]],
            hintShown: state.market.hintShown,
            stickerId: state.market.stickerId,
            reviewAllRound: state.market.reviewAllRound,
          }
        : null,
      story: state.story
        ? {
            phase: state.story.phase,
            questions: state.story.questions.map((q) => ({
              sentenceId: q.sentenceId,
              blankIndex: q.blankIndex,
              targetId: q.targetId,
              optionIds: q.optionIds.slice(),
            })),
            index: state.story.index,
            hintShown: state.story.hintShown,
            stickerId: state.story.stickerId,
            reviewAllRound: state.story.reviewAllRound,
          }
        : null,
    }
    state.storageMessage = saveState(storage, snapshot)
  }

  // ===== Snapshot factories =====
  function createTraceSnapshot(ignoreMastered = false): TraceSnapshot {
    return {
      phase: 'play',
      questions: buildTraceRound({
        masteredIds: ignoreMastered ? [] : state.masteredIds,
        focusIds: ignoreMastered ? [] : state.focusIds,
        reviewIds: ignoreMastered ? [] : reviewQueue(),
        reviewCap: reviewCap(),
        count: state.roundSize,
        rng,
      }),
      index: 0,
      completedStrokes: 0,
      reviewAllRound: ignoreMastered ? true : undefined,
    }
  }

  function createPictoSnapshot(ignoreMastered = false): PictoSnapshot {
    return {
      phase: 'play',
      questions: buildPictoRound({
        reviewIds: reviewQueue(),
        reviewCap: reviewCap(),
        masteredIds: ignoreMastered ? [] : state.masteredIds,
        focusIds: ignoreMastered ? [] : state.focusIds,
        count: state.roundSize,
        rng,
      }),
      index: 0,
      morphShown: false,
      reviewAllRound: ignoreMastered ? true : undefined,
    }
  }

  function createSandSnapshot(ignoreMastered = false): SandSnapshot {
    return {
      phase: 'play',
      questions: buildSandRound({
        scope: state.bankScope,
        reviewIds: reviewQueue(),
        reviewCap: reviewCap(),
        masteredIds: ignoreMastered ? [] : state.masteredIds,
        focusIds: ignoreMastered ? [] : state.focusIds,
        count: state.roundSize,
        rng,
      }),
      index: 0,
      hintShown: false,
      reviewAllRound: ignoreMastered ? true : undefined,
    }
  }

  function createFishSnapshot(ignoreMastered = false): FishSnapshot {
    return {
      phase: 'play',
      questions: buildFishRound({
        scope: state.bankScope,
        reviewIds: reviewQueue(),
        reviewCap: reviewCap(),
        masteredIds: ignoreMastered ? [] : state.masteredIds,
        focusIds: ignoreMastered ? [] : state.focusIds,
        count: state.roundSize,
        rng,
      }),
      index: 0,
      hintShown: false,
      reviewAllRound: ignoreMastered ? true : undefined,
    }
  }

  function createMarketSnapshot(ignoreMastered = false): MarketSnapshot {
    return {
      phase: 'play',
      questions: buildMarketRound({
        scope: state.bankScope,
        reviewIds: reviewQueue(),
        reviewCap: reviewCap(),
        masteredIds: ignoreMastered ? [] : state.masteredIds,
        focusIds: ignoreMastered ? [] : state.focusIds,
        count: state.roundSize,
        rng,
      }),
      index: 0,
      basket: [null, null],
      hintShown: false,
      reviewAllRound: ignoreMastered ? true : undefined,
    }
  }

  function createStorySnapshot(ignoreMastered = false): StorySnapshot {
    return {
      phase: 'play',
      questions: buildStoryRound({
        scope: state.bankScope,
        reviewIds: reviewQueue().slice(0, reviewCap() + 2),
        masteredIds: ignoreMastered ? [] : state.masteredIds,
        focusIds: ignoreMastered ? [] : state.focusIds,
        count: state.roundSize,
        rng,
      }),
      index: 0,
      hintShown: false,
      reviewAllRound: ignoreMastered ? true : undefined,
    }
  }

  function ensurePlaySnapshot(play: PlayKind) {
    if (play === 'trace' && !state.trace) {
      state.trace = createTraceSnapshot()
      persist()
    } else if (play === 'picto' && !state.picto) {
      state.picto = createPictoSnapshot()
      persist()
    } else if (play === 'sand' && !state.sand) {
      state.sand = createSandSnapshot()
      persist()
    } else if (play === 'fish' && !state.fish) {
      state.fish = createFishSnapshot()
      persist()
    } else if (play === 'market' && !state.market) {
      state.market = createMarketSnapshot()
      persist()
    } else if (play === 'story' && !state.story) {
      state.story = createStorySnapshot()
      persist()
    }
  }

  /**
   * 勾选/取消「已学会的字」后立即生效：
   * 只刷新受影响的未完成局（包含新毕业字、原本为空但现在放回字、或原短局放回更多字），
   * 已完成局与贴纸保持原样，未受影响的进行中局进度也保持原样。
   */
  function syncInProgressRoundsWithMastered() {
    const masteredSet = new Set(state.masteredIds)
    state.reviewIds = state.reviewIds.filter((id) => !masteredSet.has(id))
    state.focusIds = state.focusIds.filter((id) => !masteredSet.has(id))
    const targetLen = state.roundSize || ROUND_SIZE

    const traceEligible = TRACE_BANK.filter((e) => !masteredSet.has(e.id)).length
    if (state.trace && state.trace.phase === 'play' && !state.trace.reviewAllRound) {
      const hasMastered = state.trace.questions
        .slice(state.trace.index)
        .some((q) => masteredSet.has(q.traceId))
      const canExpand =
        state.trace.questions.length < Math.min(targetLen, traceEligible)
      if (hasMastered || canExpand) {
        state.trace = createTraceSnapshot()
      }
    }

    const pictoEligible = pictoHanziPool().filter((e) => !masteredSet.has(e.id)).length
    if (state.picto && state.picto.phase === 'play' && !state.picto.reviewAllRound) {
      const hasMastered = state.picto.questions
        .slice(state.picto.index)
        .some((q) => masteredSet.has(q.targetId))
      const canExpand =
        state.picto.questions.length < Math.min(targetLen, pictoEligible)
      if (hasMastered || canExpand) {
        state.picto = createPictoSnapshot()
      }
    }

    const scopeSet = new Set(hanziForScope(state.bankScope).map((e) => e.id))
    for (const fid of state.focusIds) {
      if (getHanziById(fid)) scopeSet.add(fid)
    }
    const scopeEligible = Array.from(scopeSet).filter((id) => !masteredSet.has(id)).length
    if (state.sand && state.sand.phase === 'play' && !state.sand.reviewAllRound) {
      const hasMastered = state.sand.questions
        .slice(state.sand.index)
        .some((q) => masteredSet.has(q.targetId))
      const canExpand =
        state.sand.questions.length < Math.min(targetLen, scopeEligible)
      if (hasMastered || canExpand) {
        state.sand = createSandSnapshot()
      }
    }

    if (state.fish && state.fish.phase === 'play' && !state.fish.reviewAllRound) {
      const hasMastered = state.fish.questions
        .slice(state.fish.index)
        .some((q) => masteredSet.has(q.targetId))
      const canExpand =
        state.fish.questions.length < Math.min(targetLen, scopeEligible)
      if (hasMastered || canExpand) {
        state.fish = createFishSnapshot()
      }
    }

    const marketEligible = MARKET_PHRASES.filter(
      (p) => !masteredSet.has(p.hanziIds[0]) || !masteredSet.has(p.hanziIds[1]),
    ).length
    if (state.market && state.market.phase === 'play' && !state.market.reviewAllRound) {
      const hasMastered = state.market.questions.slice(state.market.index).some((q) => {
        const phrase = getMarketPhraseById(q.phraseId)
        if (!phrase) return true
        return masteredSet.has(phrase.hanziIds[0]) && masteredSet.has(phrase.hanziIds[1])
      })
      const canExpand =
        state.market.questions.length < Math.min(targetLen, marketEligible)
      if (hasMastered || canExpand) {
        state.market = createMarketSnapshot()
      }
    }

    const storyEligible = STORY_SENTENCES.filter((s) =>
      s.tokens.some((t) => t.hanziId && !masteredSet.has(t.hanziId)),
    ).length
    if (state.story && state.story.phase === 'play' && !state.story.reviewAllRound) {
      const hasMastered = state.story.questions
        .slice(state.story.index)
        .some((q) => masteredSet.has(q.targetId))
      const canExpand =
        state.story.questions.length < Math.min(targetLen, storyEligible)
      if (hasMastered || canExpand) {
        state.story = createStorySnapshot()
      }
    }
  }

  /**
   * 家长调整「今日重点字」后，立即刷新尚未完成的进行中局（已完成局和贴纸保留），
   * 返回游戏马上就能练到刚选中的重点字。
   */
  function syncInProgressRoundsWithFocus() {
    if (state.trace && state.trace.phase === 'play' && !state.trace.reviewAllRound) {
      state.trace = createTraceSnapshot()
    }
    if (state.picto && state.picto.phase === 'play' && !state.picto.reviewAllRound) {
      state.picto = createPictoSnapshot()
    }
    if (state.sand && state.sand.phase === 'play' && !state.sand.reviewAllRound) {
      state.sand = createSandSnapshot()
    }
    if (state.fish && state.fish.phase === 'play' && !state.fish.reviewAllRound) {
      state.fish = createFishSnapshot()
    }
    if (state.market && state.market.phase === 'play' && !state.market.reviewAllRound) {
      state.market = createMarketSnapshot()
    }
    if (state.story && state.story.phase === 'play' && !state.story.reviewAllRound) {
      state.story = createStorySnapshot()
    }
    state.wrongAttemptsOnCurrent = 0
  }

  ensurePlaySnapshot(state.activePlay)
  ensureDailyQuest()

  // ===== Computed getters for active questions =====
  const traceQuestion = computed<TraceQuestion | null>(() =>
    state.trace?.phase === 'play' ? (state.trace.questions[state.trace.index] ?? null) : null,
  )
  const traceEntry = computed<TraceEntry | null>(() =>
    traceQuestion.value ? (getTraceById(traceQuestion.value.traceId) ?? null) : null,
  )

  const pictoQuestion = computed<PictoQuestion | null>(() =>
    state.picto?.phase === 'play' ? (state.picto.questions[state.picto.index] ?? null) : null,
  )
  const pictoTarget = computed<HanziEntry | null>(() =>
    pictoQuestion.value ? (getHanziById(pictoQuestion.value.targetId) ?? null) : null,
  )

  const sandQuestion = computed<SandQuestion | null>(() =>
    state.sand?.phase === 'play' ? (state.sand.questions[state.sand.index] ?? null) : null,
  )
  const sandTarget = computed<HanziEntry | null>(() =>
    sandQuestion.value ? (getHanziById(sandQuestion.value.targetId) ?? null) : null,
  )

  const fishQuestion = computed<FishQuestion | null>(() =>
    state.fish?.phase === 'play' ? (state.fish.questions[state.fish.index] ?? null) : null,
  )
  const fishTarget = computed<HanziEntry | null>(() =>
    fishQuestion.value ? (getHanziById(fishQuestion.value.targetId) ?? null) : null,
  )

  const marketQuestion = computed<MarketQuestion | null>(() =>
    state.market?.phase === 'play' ? (state.market.questions[state.market.index] ?? null) : null,
  )
  const marketPhrase = computed<MarketPhrase | null>(() =>
    marketQuestion.value ? (getMarketPhraseById(marketQuestion.value.phraseId) ?? null) : null,
  )

  const storyQuestion = computed<StoryQuestion | null>(() =>
    state.story?.phase === 'play' ? (state.story.questions[state.story.index] ?? null) : null,
  )
  const storySentence = computed<StorySentence | null>(() =>
    storyQuestion.value ? (getStorySentenceById(storyQuestion.value.sentenceId) ?? null) : null,
  )
  const storyTarget = computed<HanziEntry | null>(() =>
    storyQuestion.value ? (getHanziById(storyQuestion.value.targetId) ?? null) : null,
  )

  function activeSnapshot() {
    if (state.activePlay === 'trace') return state.trace
    if (state.activePlay === 'picto') return state.picto
    if (state.activePlay === 'sand') return state.sand
    if (state.activePlay === 'fish') return state.fish
    if (state.activePlay === 'market') return state.market
    return state.story
  }

  const currentPhase = computed<'play' | 'complete'>(() => activeSnapshot()?.phase ?? 'play')
  const currentStickerId = computed<StickerId | undefined>(() => activeSnapshot()?.stickerId)
  const currentPlayAllMastered = computed<boolean>(() => {
    const snap = activeSnapshot()
    return Boolean(snap && snap.phase === 'play' && snap.questions.length === 0)
  })

  const suggestedMasteredIds = computed<string[]>(() => {
    const masteredSet = new Set(state.masteredIds)
    const longTermSet = new Set(longTermIds(state.srs, masteredSet))
    return ALL_LEARNABLE_CHARS.filter(
      (item) =>
        !masteredSet.has(item.id) &&
        ((state.correctStreaks[item.id] ?? 0) >= SUGGEST_MASTERED_STREAK || longTermSet.has(item.id)),
    ).map((item) => item.id)
  })

  /** 遗忘曲线概况（家长设置页展示） */
  // 依赖 settingsOpen：App 跨夜常开时，每次打开设置都会按新的一天重新计算
  const reviewStats = computed<SrsStats>(() => {
    void state.settingsOpen
    return srsStats(state.srs, today(), new Set(state.masteredIds))
  })
  /** 今天到期待复习的字（按最该复习的排序） */
  const dailyStreak = computed<number>(() => {
    void state.daily
    return stampStreak(state.stampDays, today())
  })

  const dueReviewList = computed<string[]>(() => {
    void state.settingsOpen
    return dueReviewIds(state.srs, today(), new Set(state.masteredIds))
  })

  /** 家长周报（近 7 天学习小结，每次打开设置页实时按今天刷新） */
  const weeklyReport = computed<WeeklyReportSummary>(() => {
    void state.settingsOpen
    return buildWeeklyReport({
      log: state.activityLog,
      today: today(),
      stampDays: state.stampDays,
      masteredCount: state.masteredIds.length,
      totalLearnableCount: ALL_LEARNABLE_CHARS.length,
      unlockedStickersCount: state.unlockedStickers.length,
      totalStickersCount: STICKER_POOL_SIZE,
      resolveChar: getLearnableCharById,
    })
  })

  // ===== Speech helpers =====
  function speakCurrentPrompt(force = false) {
    if (state.settingsOpen || state.masteredViewOpen || state.albumOpen || state.resting) return
    if (currentPlayAllMastered.value) return
    if (force) unlockAudio()
    let spoke = false
    if (state.activePlay === 'trace' && traceEntry.value) {
      spoke = speech.speak(`跟着萤火虫画一画，${traceEntry.value.spokenCue}`, {
        audioKey: `cue_${traceEntry.value.id}`,
        force,
      })
    } else if (state.activePlay === 'picto' && pictoTarget.value) {
      spoke = speech.speak(`${pictoTarget.value.spokenCue}`, {
        audioKey: `cue_${pictoTarget.value.id}`,
        force,
      })
    } else if (state.activePlay === 'sand' && sandTarget.value) {
      spoke = speech.speak(`快挖出，${sandTarget.value.spokenCue}`, {
        audioKey: `cue_${sandTarget.value.id}`,
        force,
      })
    } else if (state.activePlay === 'fish' && fishTarget.value) {
      spoke = speech.speak(`小猫想钓，${fishTarget.value.spokenCue}`, {
        audioKey: `cue_${fishTarget.value.id}`,
        force,
      })
    } else if (state.activePlay === 'market' && marketPhrase.value) {
      spoke = speech.speak(marketPhrase.value.spokenTask, {
        audioKey: `market_${marketPhrase.value.id}`,
        force,
      })
    } else if (state.activePlay === 'story' && storySentence.value) {
      spoke = speech.speak(storySentence.value.spokenFull, {
        audioKey: `story_${storySentence.value.id}`,
        force,
      })
    }
    if (spoke && force) state.promptHeard = true
  }

  function testAudio() {
    unlockAudio()
    speech.speak('你好呀，欢迎来到一起认！', { audioKey: 'test_welcome', force: true, rate: 0.92 })
    sound.play('correct')
  }

  function speakSticker(id: StickerId) {
    unlockAudio()
    const meta = STICKER_META[id]
    if (!meta) return
    speech.speak(`${meta.char}，${meta.name}`, { audioKey: `sticker_${id}`, force: true })
    sound.play('pop')
  }

  function awardSticker(): StickerId {
    const dealt = dealSticker(state.stickerBag, rng, state.unlockedStickers)
    state.stickerBag = dealt.bag
    if (!state.unlockedStickers.includes(dealt.id)) {
      state.unlockedStickers = [...state.unlockedStickers, dealt.id]
    }
    const meta = STICKER_META[dealt.id]
    if (meta) {
      speech.speak(`太棒啦！送你${meta.name}贴纸！`, {
        audioKey: `sticker_award_${dealt.id}`,
        rate: 0.94,
      })
    }
    sound.play('complete')
    return dealt.id
  }

  // ===== Shared single-character choice handler for sand / fish =====
  function handleSimpleHanziPick(options: {
    play: 'sand' | 'fish'
    snap: SandSnapshot | FishSnapshot | null
    target: HanziEntry | null
    hanziId: string
    winPrefix: string
    wrongSuffix: string
  }) {
    unlockAudio()
    const { play, snap, target, hanziId, winPrefix, wrongSuffix } = options
    if (!snap || snap.phase !== 'play' || !target || state.busy) return
    const picked = getHanziById(hanziId)
    if (!picked) return

    clearPendingTimer()
    state.promptHeard = true

    if (hanziId === target.id) {
      state.busy = true
      state.wrongAttemptsOnCurrent = 0
      state.reviewIds = clearMasteredHanzi(state.reviewIds, target.id)
      const srsNote = bumpStreak(target.id)
      state.feedback = {
        mood: 'correct',
        pickedId: hanziId,
        note: `${target.char} · ${target.word}${srsNote}`,
        wrongSlots: [],
      }
      speech.speak(`${winPrefix}${target.char}，${target.word}！`, {
        audioKey: `win_${target.id}`,
        rate: 0.96,
      })
      sound.play('correct')
      persist()

      pendingTimer = schedule(() => {
        pendingTimer = 0
        if (!snap || snap.phase !== 'play') {
          clearFeedback()
          return
        }
        if (snap.index + 1 >= snap.questions.length) {
          snap.phase = 'complete'
          snap.stickerId = awardSticker()
          clearFeedback()
          persist()
          return
        }
        snap.index += 1
        snap.hintShown = false
        state.promptHeard = false
        state.wrongAttemptsOnCurrent = 0
        clearFeedback()
        persist()
        if (state.activePlay === play) speakCurrentPrompt(false)
      }, 1450)
      return
    }

    state.busy = true
    state.wrongAttemptsOnCurrent += 1
    state.reviewIds = recordWrongHanzi(state.reviewIds, target.id)
    resetStreak(target.id)

    // 同一题连续答错 2 次自动柔和展开小图提示，降低零识字盲猜挫败感
    const autoRevealed = state.wrongAttemptsOnCurrent >= 2 && !snap.hintShown
    if (autoRevealed) {
      snap.hintShown = true
    }

    state.feedback = {
      mood: 'wrong',
      pickedId: hanziId,
      note: autoRevealed
        ? `这是「${picked.char}」(${picked.word})，看看上面的小图提示吧`
        : `这是「${picked.char}」(${picked.word})${wrongSuffix}`,
      wrongSlots: [],
    }
    speech.speak(`这是${picked.char}，${picked.word}`, {
      audioKey: `wrong_${picked.id}`,
      rate: 0.92,
    })
    sound.play('wrong')
    persist()

    pendingTimer = schedule(() => {
      pendingTimer = 0
      clearFeedback()
    }, 1050)
  }

  function toggleSimpleHint(
    snap: SandSnapshot | FishSnapshot | null,
    target: HanziEntry | null,
  ) {
    unlockAudio()
    if (!snap || snap.phase !== 'play' || state.busy) return
    sound.play('pop')
    snap.hintShown = !snap.hintShown
    persist()
    if (snap.hintShown && target) {
      state.promptHeard = true
      speech.speak(target.spokenCue, { audioKey: `cue_${target.id}`, force: true })
    }
  }

  // ===== Play 1: 🪄 萤火虫 =====
  function completeTraceStroke(strokeIndex: number) {
    unlockAudio()
    const snap = state.trace
    const entry = traceEntry.value
    if (!snap || snap.phase !== 'play' || !entry || state.busy) return
    if (strokeIndex !== snap.completedStrokes) return

    clearPendingTimer()
    state.promptHeard = true
    const nextCount = snap.completedStrokes + 1

    if (nextCount < entry.strokes.length) {
      snap.completedStrokes = nextCount
      sound.play('hop', strokeIndex)
      state.feedback = {
        mood: 'idle',
        pickedId: null,
        note: `真棒！还剩 ${entry.strokes.length - nextCount} 笔`,
        wrongSlots: [],
      }
      persist()
      return
    }

    snap.completedStrokes = entry.strokes.length
    state.wrongAttemptsOnCurrent = 0
    const srsNote = bumpStreak(entry.id)
    state.busy = true
    state.feedback = {
      mood: 'correct',
      pickedId: entry.id,
      note: `写好啦！${entry.char} · ${entry.word}${srsNote}`,
      wrongSlots: [],
    }
    speech.speak(`写好啦！${entry.char}，${entry.word}！`, {
      audioKey: `win_${entry.id}`,
      rate: 0.96,
    })
    sound.play('correct')
    persist()

    pendingTimer = schedule(() => {
      pendingTimer = 0
      if (!state.trace || state.trace.phase !== 'play') {
        clearFeedback()
        return
      }
      if (state.trace.index + 1 >= state.trace.questions.length) {
        state.trace.phase = 'complete'
        state.trace.stickerId = awardSticker()
        clearFeedback()
        persist()
        return
      }
      state.trace.index += 1
      state.trace.completedStrokes = 0
      state.promptHeard = false
      state.wrongAttemptsOnCurrent = 0
      clearFeedback()
      persist()
      if (state.activePlay === 'trace') speakCurrentPrompt(false)
    }, 1500)
  }

  function retryTraceStroke() {
    unlockAudio()
    if (state.busy) return
    sound.play('tap')
    state.feedback = {
      mood: 'wrong',
      pickedId: null,
      note: '顺着小萤火虫发光的方向再画一次哦',
      wrongSlots: [],
    }
    clearPendingTimer()
    pendingTimer = schedule(() => {
      pendingTimer = 0
      if (state.feedback.mood === 'wrong') clearFeedback()
    }, 900)
  }

  // ===== Play 2: 🖼️ 魔术窗 =====
  function togglePictoMorph() {
    unlockAudio()
    const snap = state.picto
    const target = pictoTarget.value
    if (!snap || snap.phase !== 'play' || !target || state.busy) return
    sound.play('pop')
    snap.morphShown = !snap.morphShown
    persist()
    if (snap.morphShown) {
      state.promptHeard = true
      speech.speak(target.pictoHint ?? target.spokenCue, {
        audioKey: target.pictoHint ? `picto_${target.id}` : `cue_${target.id}`,
        force: true,
        rate: 0.92,
      })
    }
  }

  function pickPictoCard(hanziId: string) {
    unlockAudio()
    const snap = state.picto
    const q = pictoQuestion.value
    const target = pictoTarget.value
    if (!snap || !q || !target || state.busy) return
    const picked = getHanziById(hanziId)
    if (!picked) return

    clearPendingTimer()
    state.promptHeard = true

    if (hanziId === target.id) {
      state.busy = true
      state.wrongAttemptsOnCurrent = 0
      state.reviewIds = clearMasteredHanzi(state.reviewIds, target.id)
      const srsNote = bumpStreak(target.id)
      state.feedback = {
        mood: 'correct',
        pickedId: hanziId,
        note: `${target.char} · ${target.word}${srsNote}`,
        wrongSlots: [],
      }
      speech.speak(`对啦！${target.char}，${target.word}！`, {
        audioKey: `win_${target.id}`,
        rate: 0.96,
      })
      sound.play('correct')
      persist()

      pendingTimer = schedule(() => {
        pendingTimer = 0
        if (!state.picto || state.picto.phase !== 'play') {
          clearFeedback()
          return
        }
        if (state.picto.index + 1 >= state.picto.questions.length) {
          state.picto.phase = 'complete'
          state.picto.stickerId = awardSticker()
          clearFeedback()
          persist()
          return
        }
        state.picto.index += 1
        state.picto.morphShown = false
        state.promptHeard = false
        state.wrongAttemptsOnCurrent = 0
        clearFeedback()
        persist()
        if (state.activePlay === 'picto') speakCurrentPrompt(false)
      }, 1450)
      return
    }

    state.busy = true
    state.wrongAttemptsOnCurrent += 1
    state.reviewIds = recordWrongHanzi(state.reviewIds, target.id)
    resetStreak(target.id)

    const autoMorphed = state.wrongAttemptsOnCurrent >= 2 && !snap.morphShown
    if (autoMorphed) {
      snap.morphShown = true
    }

    state.feedback = {
      mood: 'wrong',
      pickedId: hanziId,
      note: autoMorphed
        ? `这是「${picked.char}」(${picked.word})，魔术窗帮你变出字形啦`
        : `这是「${picked.char}」(${picked.word})`,
      wrongSlots: [],
    }
    speech.speak(`这是${picked.char}，${picked.word}`, {
      audioKey: `wrong_${picked.id}`,
      rate: 0.92,
    })
    sound.play('wrong')
    persist()

    pendingTimer = schedule(() => {
      pendingTimer = 0
      clearFeedback()
    }, 1050)
  }

  // ===== Play 3: 🧽 挖沙宝 =====
  function toggleSandHint() {
    toggleSimpleHint(state.sand, sandTarget.value)
  }
  function brushSand() {
    unlockAudio()
    sound.play('tap')
  }
  function uncoverSandTile(_hanziId: string) {
    unlockAudio()
    sound.play('pop')
  }
  function pickSandTile(hanziId: string) {
    handleSimpleHanziPick({
      play: 'sand',
      snap: state.sand,
      target: sandTarget.value,
      hanziId,
      winPrefix: '挖到啦！',
      wrongSuffix: '，再挖挖别的沙堆',
    })
  }

  // ===== Play 4: 🎣 钓字鱼 =====
  function toggleFishHint() {
    toggleSimpleHint(state.fish, fishTarget.value)
  }
  function hookFish() {
    unlockAudio()
    sound.play('pop')
  }
  function pickFish(hanziId: string) {
    handleSimpleHanziPick({
      play: 'fish',
      snap: state.fish,
      target: fishTarget.value,
      hanziId,
      winPrefix: '钓到啦！',
      wrongSuffix: '，小鱼游回去啦',
    })
  }

  // ===== Play 5: 🧺 逛超市 =====
  function toggleMarketHint() {
    unlockAudio()
    const snap = state.market
    if (!snap || snap.phase !== 'play' || state.busy) return
    sound.play('pop')
    snap.hintShown = !snap.hintShown
    persist()
    if (snap.hintShown && marketPhrase.value) {
      state.promptHeard = true
      speech.speak(marketPhrase.value.spokenTask, {
        audioKey: `market_${marketPhrase.value.id}`,
        force: true,
      })
    }
  }

  function tapShelfTile(hanziId: string) {
    unlockAudio()
    const snap = state.market
    const q = marketQuestion.value
    if (!snap || !q || state.busy) return
    if (!q.shelfIds.includes(hanziId)) return

    const existingIdx = snap.basket.indexOf(hanziId)
    if (existingIdx !== -1) {
      snap.basket[existingIdx] = null
      sound.play('tap')
      persist()
      return
    }

    const emptyIdx = snap.basket.indexOf(null)
    if (emptyIdx !== -1) {
      snap.basket[emptyIdx] = hanziId
      sound.play('hop')
    } else {
      snap.basket[1] = hanziId
      sound.play('hop')
    }
    persist()
  }

  function removeBasketSlot(slotIndex: 0 | 1) {
    unlockAudio()
    const snap = state.market
    if (!snap || snap.phase !== 'play' || state.busy) return
    if (!snap.basket[slotIndex]) return
    snap.basket[slotIndex] = null
    sound.play('tap')
    persist()
  }

  function submitMarketBasket() {
    unlockAudio()
    const snap = state.market
    const phrase = marketPhrase.value
    if (!snap || !phrase || state.busy) return
    if (!snap.basket[0] || !snap.basket[1]) return

    clearPendingTimer()
    state.promptHeard = true
    const result = evaluateBasket(phrase.hanziIds, snap.basket)

    if (result.ok) {
      state.busy = true
      state.wrongAttemptsOnCurrent = 0
      state.reviewIds = clearMasteredHanzi(
        clearMasteredHanzi(state.reviewIds, phrase.hanziIds[0]),
        phrase.hanziIds[1],
      )
      const srsNoteA = bumpStreak(phrase.hanziIds[0])
      const srsNoteB = bumpStreak(phrase.hanziIds[1])
      state.feedback = {
        mood: 'correct',
        pickedId: phrase.id,
        note: `${phrase.spokenWin}${srsNoteA || srsNoteB}`,
        wrongSlots: [],
      }
      speech.speak(phrase.spokenWin, {
        audioKey: `market_win_${phrase.id}`,
        rate: 0.96,
      })
      sound.play('correct')
      persist()

      pendingTimer = schedule(() => {
        pendingTimer = 0
        if (!state.market || state.market.phase !== 'play') {
          clearFeedback()
          return
        }
        if (state.market.index + 1 >= state.market.questions.length) {
          state.market.phase = 'complete'
          state.market.stickerId = awardSticker()
          clearFeedback()
          persist()
          return
        }
        state.market.index += 1
        state.market.basket = [null, null]
        state.market.hintShown = false
        state.promptHeard = false
        state.wrongAttemptsOnCurrent = 0
        clearFeedback()
        persist()
        if (state.activePlay === 'market') speakCurrentPrompt(false)
      }, 1650)
      return
    }

    state.busy = true
    state.wrongAttemptsOnCurrent += 1
    const firstTarget = getHanziById(phrase.hanziIds[0])
    const secondTarget = getHanziById(phrase.hanziIds[1])
    for (const slotIdx of result.wrongSlots) {
      const targetId = phrase.hanziIds[slotIdx]
      if (targetId) {
        state.reviewIds = recordWrongHanzi(state.reviewIds, targetId)
        resetStreak(targetId)
      }
    }

    const autoRevealed = state.wrongAttemptsOnCurrent >= 2 && !snap.hintShown
    if (autoRevealed) {
      snap.hintShown = true
    }

    let note = '再检查一下篮子里的字牌哦'
    let spoken = `再找找${phrase.phrase}`
    let wrongAudioKey: string | undefined
    if (result.swapped && firstTarget && secondTarget) {
      note = `顺序反啦：先「${firstTarget.char}」再「${secondTarget.char}」`
      spoken = `顺序反啦，先放${firstTarget.char}，再放${secondTarget.char}`
    } else if (result.firstWrongId) {
      const wrongEntry = getHanziById(result.firstWrongId)
      if (wrongEntry) {
        note = autoRevealed
          ? `这是「${wrongEntry.char}」(${wrongEntry.word})，货架已亮出小图提示`
          : `这是「${wrongEntry.char}」(${wrongEntry.word})，退回货架再挑`
        spoken = `这是${wrongEntry.char}，${wrongEntry.word}`
        wrongAudioKey = `wrong_${wrongEntry.id}`
      }
    }

    state.feedback = {
      mood: 'wrong',
      pickedId: result.firstWrongId,
      note,
      wrongSlots: result.wrongSlots,
    }
    speech.speak(spoken, { audioKey: wrongAudioKey, rate: 0.92 })
    sound.play('wrong')
    persist()

    pendingTimer = schedule(() => {
      pendingTimer = 0
      if (state.market && state.market.phase === 'play') {
        state.market.basket = result.keptBasket
        persist()
      }
      clearFeedback()
    }, 1050)
  }

  // ===== Play 6: 📖 小画书（以熟带生读短句） =====
  function toggleStoryHint() {
    unlockAudio()
    const snap = state.story
    const target = storyTarget.value
    if (!snap || snap.phase !== 'play' || state.busy) return
    sound.play('pop')
    snap.hintShown = !snap.hintShown
    persist()
    if (snap.hintShown && target) {
      state.promptHeard = true
      speech.speak(target.spokenCue, { audioKey: `cue_${target.id}`, force: true })
    }
  }

  function speakStoryToken(tokenIndex: number) {
    unlockAudio()
    const sentence = storySentence.value
    if (!sentence) return
    const token = sentence.tokens[tokenIndex]
    if (!token) return
    sound.play('tap', tokenIndex)
    const entry = token.hanziId ? getHanziById(token.hanziId) : undefined
    if (entry) {
      speech.speak(entry.spokenCue, { audioKey: `cue_${entry.id}`, force: true })
    } else {
      speech.speak(token.char, { force: true, rate: 0.9 })
    }
  }

  function pickStoryOption(hanziId: string) {
    unlockAudio()
    const snap = state.story
    const sentence = storySentence.value
    const target = storyTarget.value
    if (!snap || snap.phase !== 'play' || !sentence || !target || state.busy) return
    const picked = getHanziById(hanziId)
    if (!picked) return

    clearPendingTimer()
    state.promptHeard = true

    if (hanziId === target.id) {
      state.busy = true
      state.wrongAttemptsOnCurrent = 0
      state.reviewIds = clearMasteredHanzi(state.reviewIds, target.id)
      const srsNote = bumpStreak(target.id)
      state.feedback = {
        mood: 'correct',
        pickedId: hanziId,
        note: `${sentence.spokenFull}！${srsNote}`,
        wrongSlots: [],
      }
      speech.speak(sentence.spokenFull, {
        audioKey: `story_${sentence.id}`,
        rate: 0.94,
      })
      sound.play('correct')
      persist()

      pendingTimer = schedule(() => {
        pendingTimer = 0
        if (!state.story || state.story.phase !== 'play') {
          clearFeedback()
          return
        }
        if (state.story.index + 1 >= state.story.questions.length) {
          state.story.phase = 'complete'
          state.story.stickerId = awardSticker()
          clearFeedback()
          persist()
          return
        }
        state.story.index += 1
        state.story.hintShown = false
        state.promptHeard = false
        state.wrongAttemptsOnCurrent = 0
        clearFeedback()
        persist()
        if (state.activePlay === 'story') speakCurrentPrompt(false)
      }, 1700)
      return
    }

    state.busy = true
    state.wrongAttemptsOnCurrent += 1
    state.reviewIds = recordWrongHanzi(state.reviewIds, target.id)
    resetStreak(target.id)

    const autoRevealed = state.wrongAttemptsOnCurrent >= 2 && !snap.hintShown
    if (autoRevealed) {
      snap.hintShown = true
    }

    state.feedback = {
      mood: 'wrong',
      pickedId: hanziId,
      note: autoRevealed
        ? `这是「${picked.char}」(${picked.word})，看看上面的字图提示吧`
        : `这是「${picked.char}」(${picked.word})，再听整句试试`,
      wrongSlots: [],
    }
    speech.speak(`这是${picked.char}，${picked.word}`, {
      audioKey: `wrong_${picked.id}`,
      rate: 0.92,
    })
    sound.play('wrong')
    persist()

    pendingTimer = schedule(() => {
      pendingTimer = 0
      clearFeedback()
    }, 1050)
  }

  // ===== Mastered characters management =====
  function openMasteredView(returnTo: 'settings' | 'game' = 'settings') {
    unlockAudio()
    clearPendingTimer()
    clearFeedback()
    speech.cancel()
    sound.play('tap')
    state.albumOpen = false
    state.resetConfirming = false
    state.masteredReturnTo = returnTo
    state.masteredViewOpen = true
  }

  function closeMasteredView() {
    unlockAudio()
    sound.play('tap')
    state.masteredViewOpen = false
    if (state.masteredReturnTo === 'settings') {
      state.settingsOpen = true
    } else {
      state.settingsOpen = false
    }
  }

  function toggleMastered(id: string) {
    unlockAudio()
    if (!isLearnableId(id)) return
    const exists = state.masteredIds.includes(id)
    if (exists) {
      state.masteredIds = state.masteredIds.filter((item) => item !== id)
      sound.play('tap')
    } else {
      state.masteredIds = [...state.masteredIds, id]
      sound.play('pop')
    }
    syncInProgressRoundsWithMastered()
    persist()
  }

  function markMasteredBatch(ids: readonly string[]) {
    unlockAudio()
    const nextSet = new Set(state.masteredIds)
    let changed = false
    for (const id of ids) {
      if (isLearnableId(id) && !nextSet.has(id)) {
        nextSet.add(id)
        changed = true
      }
    }
    if (!changed) return
    state.masteredIds = Array.from(nextSet)
    sound.play('correct')
    syncInProgressRoundsWithMastered()
    persist()
  }

  function clearAllMastered() {
    unlockAudio()
    if (state.masteredIds.length === 0) return
    state.masteredIds = []
    sound.play('tap')
    syncInProgressRoundsWithMastered()
    persist()
  }

  function toggleFocus(id: string) {
    unlockAudio()
    if (!isLearnableId(id)) return
    if (state.masteredIds.includes(id)) {
      // 如果家长对已毕业的字点了“设为重点”，顺手放回在学并加入今日重点
      state.masteredIds = state.masteredIds.filter((item) => item !== id)
    }
    const exists = state.focusIds.includes(id)
    if (exists) {
      state.focusIds = state.focusIds.filter((item) => item !== id)
      sound.play('tap')
    } else {
      if (state.focusIds.length >= MAX_FOCUS_IDS) {
        sound.play('wrong')
        return
      }
      state.focusIds = [...state.focusIds, id]
      sound.play('pop')
    }
    syncInProgressRoundsWithFocus()
    persist()
  }

  function clearAllFocus() {
    unlockAudio()
    if (state.focusIds.length === 0) return
    state.focusIds = []
    sound.play('tap')
    syncInProgressRoundsWithFocus()
    persist()
  }

  function startReviewAllRound() {
    unlockAudio()
    clearPendingTimer()
    clearFeedback()
    sound.play('pop')
    state.promptHeard = false
    state.wrongAttemptsOnCurrent = 0
    if (state.activePlay === 'trace') state.trace = createTraceSnapshot(true)
    else if (state.activePlay === 'picto') state.picto = createPictoSnapshot(true)
    else if (state.activePlay === 'sand') state.sand = createSandSnapshot(true)
    else if (state.activePlay === 'fish') state.fish = createFishSnapshot(true)
    else if (state.activePlay === 'market') state.market = createMarketSnapshot(true)
    else state.story = createStorySnapshot(true)
    persist()
    speakCurrentPrompt(false)
  }

  // ===== Navigation & Settings =====
  function switchPlay(next: PlayKind) {
    unlockAudio()
    if (next === state.activePlay) return
    clearPendingTimer()
    clearFeedback()
    sound.play('tap')
    state.activePlay = next
    state.promptHeard = false
    state.wrongAttemptsOnCurrent = 0
    ensurePlaySnapshot(next)
    persist()
    if (currentPhase.value === 'play' && !currentPlayAllMastered.value) {
      speakCurrentPrompt(false)
    } else {
      speech.cancel()
    }
  }

  function playAgain() {
    unlockAudio()
    clearPendingTimer()
    clearFeedback()
    sound.play('tap')
    state.promptHeard = false
    state.wrongAttemptsOnCurrent = 0
    if (state.activePlay === 'trace') state.trace = createTraceSnapshot()
    else if (state.activePlay === 'picto') state.picto = createPictoSnapshot()
    else if (state.activePlay === 'sand') state.sand = createSandSnapshot()
    else if (state.activePlay === 'fish') state.fish = createFishSnapshot()
    else if (state.activePlay === 'market') state.market = createMarketSnapshot()
    else state.story = createStorySnapshot()
    persist()
    if (!currentPlayAllMastered.value) {
      speakCurrentPrompt(false)
    }
  }

  function openSettings() {
    unlockAudio()
    clearPendingTimer()
    clearFeedback()
    speech.cancel()
    sound.play('tap')
    state.albumOpen = false
    state.masteredViewOpen = false
    state.resetConfirming = false
    state.settingsOpen = true
  }

  function closeSettings() {
    unlockAudio()
    sound.play('tap')
    state.resetConfirming = false
    state.masteredViewOpen = false
    state.settingsOpen = false
  }

  function openAlbum() {
    unlockAudio()
    speech.cancel()
    sound.play('tap')
    state.albumOpen = true
  }

  function closeAlbum() {
    unlockAudio()
    speech.cancel()
    sound.play('tap')
    state.albumOpen = false
  }

  function setShowPinyin(enabled: boolean) {
    unlockAudio()
    if (state.showPinyin === enabled) return
    sound.play('tap')
    state.showPinyin = enabled
    persist()
  }

  function setSoundEnabled(enabled: boolean) {
    unlockAudio()
    if (state.soundEnabled === enabled) return
    state.soundEnabled = enabled
    if (enabled) sound.play('tap')
    else speech.cancel()
    persist()
  }

  function setBankScope(scope: BankScope) {
    unlockAudio()
    if (state.bankScope === scope) return
    sound.play('tap')
    state.bankScope = scope
    // 若挖沙宝/钓字鱼之前因为旧范围全部学会而处于空题状态，放宽范围后自动补出新局
    if (state.sand && state.sand.phase === 'play' && state.sand.questions.length === 0) {
      state.sand = createSandSnapshot()
    }
    if (state.fish && state.fish.phase === 'play' && state.fish.questions.length === 0) {
      state.fish = createFishSnapshot()
    }
    persist()
  }

  function setRoundSize(size: RoundSizeOption) {
    unlockAudio()
    if (state.roundSize === size) return
    sound.play('tap')
    state.roundSize = size
    // 尚未开始答题（index === 0）的进行中局立刻切换题量，答到一半的旧局保持原样
    if (state.trace && state.trace.phase === 'play' && state.trace.index === 0 && state.trace.completedStrokes === 0) {
      state.trace = createTraceSnapshot()
    }
    if (state.picto && state.picto.phase === 'play' && state.picto.index === 0) {
      state.picto = createPictoSnapshot()
    }
    if (state.sand && state.sand.phase === 'play' && state.sand.index === 0) {
      state.sand = createSandSnapshot()
    }
    if (state.fish && state.fish.phase === 'play' && state.fish.index === 0) {
      state.fish = createFishSnapshot()
    }
    if (state.market && state.market.phase === 'play' && state.market.index === 0 && !state.market.basket[0] && !state.market.basket[1]) {
      state.market = createMarketSnapshot()
    }
    if (state.story && state.story.phase === 'play' && state.story.index === 0) {
      state.story = createStorySnapshot()
    }
    persist()
  }

  function setRestMinutes(minutes: RestMinutes) {
    unlockAudio()
    if (state.restMinutes === minutes) return
    sound.play('tap')
    state.restMinutes = minutes
    persist()
  }

  /** 护眼休息开始：停下当前反馈与朗读，温柔提醒孩子看看远处 */
  function startRestBreak() {
    if (state.resting) return
    clearPendingTimer()
    clearFeedback()
    speech.cancel()
    state.albumOpen = false
    state.resting = true
    sound.play('complete')
    speech.speak('小眼睛累啦，我们休息一下，看看窗外远远的地方吧！', {
      audioKey: 'rest_start',
      rate: 0.92,
    })
  }

  /** 休息结束（倒计时走完或家长长按跳过） */
  function finishRestBreak(spoken = true) {
    if (!state.resting) return
    unlockAudio()
    state.resting = false
    sound.play('correct')
    if (spoken) {
      speech.speak('休息好啦，小眼睛亮晶晶，继续玩吧！', { audioKey: 'rest_done', rate: 0.94 })
    } else {
      speech.cancel()
    }
  }

  function setMasteredBatch(ids: readonly string[], mastered: boolean) {
    if (mastered) {
      markMasteredBatch(ids)
      return
    }
    unlockAudio()
    const removeSet = new Set(ids)
    const next = state.masteredIds.filter((id) => !removeSet.has(id))
    if (next.length === state.masteredIds.length) return
    state.masteredIds = next
    sound.play('tap')
    syncInProgressRoundsWithMastered()
    persist()
  }

  function focusTrickyWords(ids: readonly string[]) {
    unlockAudio()
    const masteredSet = new Set(state.masteredIds)
    const next = state.focusIds.slice()
    let added = 0
    for (const id of ids) {
      if (next.length >= MAX_FOCUS_IDS) break
      if (isLearnableId(id) && !masteredSet.has(id) && !next.includes(id)) {
        next.push(id)
        added += 1
      }
    }
    if (added === 0) return 0
    state.focusIds = next
    sound.play('pop')
    syncInProgressRoundsWithFocus()
    persist()
    return added
  }

  function exportBackupCode(): string {
    return exportProgressCode({
      showPinyin: state.showPinyin,
      soundEnabled: state.soundEnabled,
      bankScope: state.bankScope,
      roundSize: state.roundSize,
      masteredIds: state.masteredIds,
      focusIds: state.focusIds,
      reviewIds: state.reviewIds,
      correctStreaks: state.correctStreaks,
      srs: state.srs,
      stampDays: state.stampDays,
      activityLog: state.activityLog,
      unlockedStickers: state.unlockedStickers,
      stickerBag: state.stickerBag,
    })
  }

  function importBackupCode(raw: string): { ok: boolean; message: string } {
    unlockAudio()
    const parsed = importProgressCode(raw)
    if (!parsed.ok) {
      sound.play('wrong')
      return { ok: false, message: parsed.error }
    }
    clearPendingTimer()
    clearFeedback()
    speech.cancel()
    const data = parsed.data
    state.showPinyin = data.showPinyin
    state.soundEnabled = data.soundEnabled
    state.bankScope = data.bankScope
    state.roundSize = data.roundSize
    state.masteredIds = data.masteredIds
    state.focusIds = data.focusIds
    state.reviewIds = data.reviewIds
    state.correctStreaks = { ...data.correctStreaks }
    state.srs = { ...data.srs }
    state.stampDays = data.stampDays.slice()
    state.activityLog = cloneActivityLog(data.activityLog)
    state.daily = null
    state.unlockedStickers = data.unlockedStickers
    state.stickerBag = data.stickerBag
    state.wrongAttemptsOnCurrent = 0
    // 重置未完成旧局，确保恢复的已学会字、重点字与题量立刻生效
    state.trace = state.activePlay === 'trace' ? createTraceSnapshot() : null
    state.picto = state.activePlay === 'picto' ? createPictoSnapshot() : null
    state.sand = state.activePlay === 'sand' ? createSandSnapshot() : null
    state.fish = state.activePlay === 'fish' ? createFishSnapshot() : null
    state.market = state.activePlay === 'market' ? createMarketSnapshot() : null
    state.story = state.activePlay === 'story' ? createStorySnapshot() : null
    sound.play('correct')
    persist()
    return {
      ok: true,
      message: `已恢复 ${data.masteredIds.length} 个已学会字、${data.unlockedStickers.length} 枚贴纸与设置！`,
    }
  }

  function askReset() {
    unlockAudio()
    sound.play('tap')
    state.resetConfirming = true
  }

  function cancelReset() {
    unlockAudio()
    sound.play('tap')
    state.resetConfirming = false
  }

  function confirmReset() {
    clearPendingTimer()
    clearFeedback()
    speech.cancel()
    if (storage) {
      clearAppStorage(storage)
      clearAcked(storage)
    }
    state.showPinyin = true
    state.soundEnabled = true
    state.bankScope = 'tier1'
    state.roundSize = 10
    state.restMinutes = DEFAULT_REST_MINUTES
    state.resting = false
    state.activePlay = 'trace'
    state.stickerBag = emptyStickerBag()
    state.unlockedStickers = []
    state.reviewIds = []
    state.masteredIds = []
    state.focusIds = []
    state.correctStreaks = {}
    state.srs = {}
    state.daily = null
    state.stampDays = []
    state.activityLog = {}
    state.dailyCelebrate = false
    state.wrongAttemptsOnCurrent = 0
    state.trace = createTraceSnapshot()
    state.picto = null
    state.sand = null
    state.fish = null
    state.market = null
    state.story = null
    state.resetConfirming = false
    state.masteredViewOpen = false
    state.settingsOpen = false
    state.albumOpen = false
    state.promptHeard = false
    state.storageMessage = ''
    persist()
  }

  function handleKeydown(event: KeyboardEvent) {
    unlockAudio()
    if (state.resting) return
    if (state.masteredViewOpen) {
      if (event.key === 'Escape') closeMasteredView()
      return
    }
    if (state.settingsOpen) {
      if (event.key === 'Escape') closeSettings()
      return
    }
    if (state.albumOpen) {
      if (event.key === 'Escape') closeAlbum()
      return
    }
    if (currentPlayAllMastered.value) return
    if (currentPhase.value === 'complete') {
      if (event.key === 'Enter') {
        event.preventDefault()
        playAgain()
      }
      return
    }
    if (event.key === ' ') {
      event.preventDefault()
      speakCurrentPrompt(true)
      return
    }
    if (event.key === 'h' || event.key === 'H') {
      if (state.activePlay === 'picto') togglePictoMorph()
      else if (state.activePlay === 'sand') toggleSandHint()
      else if (state.activePlay === 'fish') toggleFishHint()
      else if (state.activePlay === 'market') toggleMarketHint()
      else if (state.activePlay === 'story') toggleStoryHint()
      return
    }

    const idx = Number(event.key) - 1
    if (state.activePlay === 'picto') {
      const opt = pictoQuestion.value?.optionIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && opt) pickPictoCard(opt)
      return
    }
    if (state.activePlay === 'sand') {
      const opt = sandQuestion.value?.optionIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && opt) pickSandTile(opt)
      return
    }
    if (state.activePlay === 'fish') {
      const opt = fishQuestion.value?.optionIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && opt) pickFish(opt)
      return
    }
    if (state.activePlay === 'story') {
      const opt = storyQuestion.value?.optionIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && opt) pickStoryOption(opt)
      return
    }
    if (state.activePlay === 'market') {
      if (event.key === 'Enter') {
        event.preventDefault()
        submitMarketBasket()
        return
      }
      if (event.key === 'Backspace' && state.market) {
        if (state.market.basket[1]) removeBasketSlot(1)
        else if (state.market.basket[0]) removeBasketSlot(0)
        return
      }
      const shelfId = marketQuestion.value?.shelfIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 6 && shelfId) tapShelfTile(shelfId)
    }
  }

  function dispose() {
    clearPendingTimer()
    if (dailyCelebrateTimer) cancelTimer(dailyCelebrateTimer)
    speech.cancel()
  }

  return {
    state,
    traceQuestion,
    traceEntry,
    pictoQuestion,
    pictoTarget,
    sandQuestion,
    sandTarget,
    fishQuestion,
    fishTarget,
    marketQuestion,
    marketPhrase,
    storyQuestion,
    storySentence,
    storyTarget,
    currentPhase,
    currentStickerId,
    currentPlayAllMastered,
    suggestedMasteredIds,
    reviewStats,
    dueReviewList,
    weeklyReport,
    dailyStreak,
    today,
    ensureDailyQuest,
    dismissDailyCelebrate,
    tapDailyTask,
    unlockAudio,
    testAudio,
    speakCurrentPrompt,
    speakSticker,
    completeTraceStroke,
    retryTraceStroke,
    togglePictoMorph,
    pickPictoCard,
    toggleSandHint,
    brushSand,
    uncoverSandTile,
    pickSandTile,
    toggleFishHint,
    hookFish,
    pickFish,
    toggleMarketHint,
    tapShelfTile,
    removeBasketSlot,
    submitMarketBasket,
    toggleStoryHint,
    speakStoryToken,
    pickStoryOption,
    openMasteredView,
    closeMasteredView,
    toggleMastered,
    markMasteredBatch,
    setMasteredBatch,
    clearAllMastered,
    toggleFocus,
    focusTrickyWords,
    clearAllFocus,
    startReviewAllRound,
    switchPlay,
    playAgain,
    openSettings,
    closeSettings,
    openAlbum,
    closeAlbum,
    setShowPinyin,
    setSoundEnabled,
    setBankScope,
    setRoundSize,
    setRestMinutes,
    startRestBreak,
    finishRestBreak,
    exportBackupCode,
    importBackupCode,
    askReset,
    cancelReset,
    confirmReset,
    handleKeydown,
    dispose,
  }
}

export type AppSession = ReturnType<typeof createAppSession>
