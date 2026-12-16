import { computed, reactive } from 'vue'
import { getCompoundById, type CompoundEntry, type RadicalPart } from '../data/compoundBank'
import { getHanziById, type BankScope, type HanziEntry } from '../data/hanziBank'
import { getMarketPhraseById, type MarketPhrase } from '../data/marketPhrases'
import { getTraceById, type TraceEntry } from '../data/traceBank'
import { getWheelTargetById, type WheelTarget } from '../data/wheelCombos'
import { clearAcked } from '../logic/appVersion'
import {
  buildBlocksRound,
  evaluateBlockSlots,
  type BlocksQuestion,
} from '../logic/blocksProblem'
import { buildDinoRound, type DinoQuestion } from '../logic/dinoProblem'
import { buildFishRound, type FishQuestion } from '../logic/fishProblem'
import {
  buildMarketRound,
  evaluateBasket,
  type MarketQuestion,
} from '../logic/marketProblem'
import { buildOrchardRound, type OrchardQuestion } from '../logic/orchardProblem'
import { buildPictoRound, type PictoQuestion } from '../logic/pictoProblem'
import { ROUND_SIZE, type PlayKind } from '../logic/playKind'
import { buildSandRound, type SandQuestion } from '../logic/sandProblem'
import { createSoundPlayer, type SoundPlayer } from '../logic/soundEffects'
import { createSpeechEngine, type SpeechEngine } from '../logic/speechEngine'
import {
  dealSticker,
  emptyStickerBag,
  STICKER_META,
  type StickerBag,
  type StickerId,
} from '../logic/stickerPool'
import { buildTraceRound, type TraceQuestion } from '../logic/traceProblem'
import {
  buildWheelRound,
  wrapWheelIndex,
  type WheelQuestion,
} from '../logic/wheelProblem'
import {
  clearAppStorage,
  clearMasteredHanzi,
  defaultPersistedState,
  loadState,
  recordWrongHanzi,
  saveState,
  type BlocksSnapshot,
  type DinoSnapshot,
  type FishSnapshot,
  type MarketSnapshot,
  type OrchardSnapshot,
  type PersistedState,
  type PictoSnapshot,
  type SandSnapshot,
  type TraceSnapshot,
  type WheelSnapshot,
} from '../storage/appStorage'

export type FeedbackMood = 'idle' | 'correct' | 'wrong'

export type TransientFeedback = {
  mood: FeedbackMood
  /** 触发反馈的目标字/格子 ID */
  pickedId: string | null
  /** 柔和文字/词组气泡提示（给家长或孩子顺带认识） */
  note: string
  /** 双槽玩法（超市/拼积木）中弹回的格子索引 */
  wrongSlots: number[]
}

export type SessionDeps = {
  storage?: Storage
  rng?: () => number
  sound?: SoundPlayer
  speech?: SpeechEngine
  schedule?: (fn: () => void, ms: number) => number
  cancelTimer?: (id: number) => void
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

  const loaded = storage ? loadState(storage) : { state: defaultPersistedState(), message: '' }

  const state = reactive({
    showPinyin: loaded.state.showPinyin,
    soundEnabled: loaded.state.soundEnabled,
    bankScope: loaded.state.bankScope,
    activePlay: loaded.state.activePlay,
    stickerBag: loaded.state.stickerBag as StickerBag,
    unlockedStickers: loaded.state.unlockedStickers as StickerId[],
    reviewIds: loaded.state.reviewIds as string[],
    orchard: loaded.state.orchard as OrchardSnapshot | null,
    picto: loaded.state.picto as PictoSnapshot | null,
    market: loaded.state.market as MarketSnapshot | null,
    dino: loaded.state.dino as DinoSnapshot | null,
    sand: loaded.state.sand as SandSnapshot | null,
    fish: loaded.state.fish as FishSnapshot | null,
    wheel: loaded.state.wheel as WheelSnapshot | null,
    blocks: loaded.state.blocks as BlocksSnapshot | null,
    trace: loaded.state.trace as TraceSnapshot | null,
    settingsOpen: false,
    albumOpen: false,
    resetConfirming: false,
    storageMessage: loaded.message,
    busy: false,
    speaking: false,
    promptHeard: false,
    voiceLabel: '',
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

  function cloneSimpleSnap<Q extends { targetId: string; optionIds: string[] }>(
    snap: {
      phase: 'play' | 'complete'
      questions: Q[]
      index: number
      hintShown: boolean
      stickerId?: StickerId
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
    }
  }

  function persist() {
    if (!storage) return
    const snapshot: PersistedState = {
      version: 1,
      showPinyin: state.showPinyin,
      soundEnabled: state.soundEnabled,
      bankScope: state.bankScope,
      activePlay: state.activePlay,
      stickerBag: { order: state.stickerBag.order.slice(), next: state.stickerBag.next },
      unlockedStickers: state.unlockedStickers.slice(),
      reviewIds: state.reviewIds.slice(),
      orchard: cloneSimpleSnap(state.orchard),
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
          }
        : null,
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
          }
        : null,
      dino: cloneSimpleSnap(state.dino),
      sand: cloneSimpleSnap(state.sand),
      fish: cloneSimpleSnap(state.fish),
      wheel: state.wheel
        ? {
            phase: state.wheel.phase,
            questions: state.wheel.questions.map((q) => ({
              targetId: q.targetId,
              leftWheelIds: q.leftWheelIds.slice(),
              rightWheelIds: q.rightWheelIds.slice(),
              initialLeftIndex: q.initialLeftIndex,
              initialRightIndex: q.initialRightIndex,
            })),
            index: state.wheel.index,
            leftIndex: state.wheel.leftIndex,
            rightIndex: state.wheel.rightIndex,
            hintShown: state.wheel.hintShown,
            stickerId: state.wheel.stickerId,
          }
        : null,
      blocks: state.blocks
        ? {
            phase: state.blocks.phase,
            questions: state.blocks.questions.map((q) => ({
              compoundId: q.compoundId,
              trayParts: q.trayParts.map((part) => ({ ...part })),
            })),
            index: state.blocks.index,
            slots: [state.blocks.slots[0], state.blocks.slots[1]],
            hintShown: state.blocks.hintShown,
            stickerId: state.blocks.stickerId,
          }
        : null,
      trace: state.trace
        ? {
            phase: state.trace.phase,
            questions: state.trace.questions.map((q) => ({ traceId: q.traceId })),
            index: state.trace.index,
            completedStrokes: state.trace.completedStrokes,
            stickerId: state.trace.stickerId,
          }
        : null,
    }
    state.storageMessage = saveState(storage, snapshot)
  }

  // ===== Snapshot factories =====
  function createOrchardSnapshot(): OrchardSnapshot {
    return {
      phase: 'play',
      questions: buildOrchardRound({
        scope: state.bankScope,
        reviewIds: state.reviewIds,
        count: ROUND_SIZE,
        rng,
      }),
      index: 0,
      hintShown: false,
    }
  }

  function createPictoSnapshot(): PictoSnapshot {
    return {
      phase: 'play',
      questions: buildPictoRound({
        reviewIds: state.reviewIds,
        count: ROUND_SIZE,
        rng,
      }),
      index: 0,
      morphShown: false,
    }
  }

  function createMarketSnapshot(): MarketSnapshot {
    return {
      phase: 'play',
      questions: buildMarketRound({
        reviewIds: state.reviewIds,
        count: ROUND_SIZE,
        rng,
      }),
      index: 0,
      basket: [null, null],
      hintShown: false,
    }
  }

  function createDinoSnapshot(): DinoSnapshot {
    return {
      phase: 'play',
      questions: buildDinoRound({
        scope: state.bankScope,
        reviewIds: state.reviewIds,
        count: ROUND_SIZE,
        rng,
      }),
      index: 0,
      hintShown: false,
    }
  }

  function createSandSnapshot(): SandSnapshot {
    return {
      phase: 'play',
      questions: buildSandRound({
        scope: state.bankScope,
        reviewIds: state.reviewIds,
        count: ROUND_SIZE,
        rng,
      }),
      index: 0,
      hintShown: false,
    }
  }

  function createFishSnapshot(): FishSnapshot {
    return {
      phase: 'play',
      questions: buildFishRound({
        scope: state.bankScope,
        reviewIds: state.reviewIds,
        count: ROUND_SIZE,
        rng,
      }),
      index: 0,
      hintShown: false,
    }
  }

  function createWheelSnapshot(): WheelSnapshot {
    const questions = buildWheelRound({
      reviewIds: state.reviewIds,
      count: ROUND_SIZE,
      rng,
    })
    const first = questions[0]!
    return {
      phase: 'play',
      questions,
      index: 0,
      leftIndex: first.initialLeftIndex,
      rightIndex: first.initialRightIndex,
      hintShown: false,
    }
  }

  function createBlocksSnapshot(): BlocksSnapshot {
    return {
      phase: 'play',
      questions: buildBlocksRound({
        count: ROUND_SIZE,
        rng,
      }),
      index: 0,
      slots: [null, null],
      hintShown: false,
    }
  }

  function createTraceSnapshot(): TraceSnapshot {
    return {
      phase: 'play',
      questions: buildTraceRound({
        count: ROUND_SIZE,
        rng,
      }),
      index: 0,
      completedStrokes: 0,
    }
  }

  function ensurePlaySnapshot(play: PlayKind) {
    if (play === 'orchard' && !state.orchard) {
      state.orchard = createOrchardSnapshot()
      persist()
    } else if (play === 'picto' && !state.picto) {
      state.picto = createPictoSnapshot()
      persist()
    } else if (play === 'market' && !state.market) {
      state.market = createMarketSnapshot()
      persist()
    } else if (play === 'dino' && !state.dino) {
      state.dino = createDinoSnapshot()
      persist()
    } else if (play === 'sand' && !state.sand) {
      state.sand = createSandSnapshot()
      persist()
    } else if (play === 'fish' && !state.fish) {
      state.fish = createFishSnapshot()
      persist()
    } else if (play === 'wheel' && !state.wheel) {
      state.wheel = createWheelSnapshot()
      persist()
    } else if (play === 'blocks' && !state.blocks) {
      state.blocks = createBlocksSnapshot()
      persist()
    } else if (play === 'trace' && !state.trace) {
      state.trace = createTraceSnapshot()
      persist()
    }
  }

  ensurePlaySnapshot(state.activePlay)

  // ===== Computed getters for active questions =====
  const orchardQuestion = computed<OrchardQuestion | null>(() =>
    state.orchard?.phase === 'play' ? (state.orchard.questions[state.orchard.index] ?? null) : null,
  )
  const orchardTarget = computed<HanziEntry | null>(() =>
    orchardQuestion.value ? (getHanziById(orchardQuestion.value.targetId) ?? null) : null,
  )

  const pictoQuestion = computed<PictoQuestion | null>(() =>
    state.picto?.phase === 'play' ? (state.picto.questions[state.picto.index] ?? null) : null,
  )
  const pictoTarget = computed<HanziEntry | null>(() =>
    pictoQuestion.value ? (getHanziById(pictoQuestion.value.targetId) ?? null) : null,
  )

  const marketQuestion = computed<MarketQuestion | null>(() =>
    state.market?.phase === 'play' ? (state.market.questions[state.market.index] ?? null) : null,
  )
  const marketPhrase = computed<MarketPhrase | null>(() =>
    marketQuestion.value ? (getMarketPhraseById(marketQuestion.value.phraseId) ?? null) : null,
  )

  const dinoQuestion = computed<DinoQuestion | null>(() =>
    state.dino?.phase === 'play' ? (state.dino.questions[state.dino.index] ?? null) : null,
  )
  const dinoTarget = computed<HanziEntry | null>(() =>
    dinoQuestion.value ? (getHanziById(dinoQuestion.value.targetId) ?? null) : null,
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

  const wheelQuestion = computed<WheelQuestion | null>(() =>
    state.wheel?.phase === 'play' ? (state.wheel.questions[state.wheel.index] ?? null) : null,
  )
  const wheelTarget = computed<WheelTarget | null>(() =>
    wheelQuestion.value ? (getWheelTargetById(wheelQuestion.value.targetId) ?? null) : null,
  )

  const blocksQuestion = computed<BlocksQuestion | null>(() =>
    state.blocks?.phase === 'play' ? (state.blocks.questions[state.blocks.index] ?? null) : null,
  )
  const blocksCompound = computed<CompoundEntry | null>(() =>
    blocksQuestion.value ? (getCompoundById(blocksQuestion.value.compoundId) ?? null) : null,
  )

  const traceQuestion = computed<TraceQuestion | null>(() =>
    state.trace?.phase === 'play' ? (state.trace.questions[state.trace.index] ?? null) : null,
  )
  const traceEntry = computed<TraceEntry | null>(() =>
    traceQuestion.value ? (getTraceById(traceQuestion.value.traceId) ?? null) : null,
  )

  function activeSnapshot() {
    if (state.activePlay === 'orchard') return state.orchard
    if (state.activePlay === 'picto') return state.picto
    if (state.activePlay === 'market') return state.market
    if (state.activePlay === 'dino') return state.dino
    if (state.activePlay === 'sand') return state.sand
    if (state.activePlay === 'fish') return state.fish
    if (state.activePlay === 'wheel') return state.wheel
    if (state.activePlay === 'blocks') return state.blocks
    return state.trace
  }

  const currentPhase = computed<'play' | 'complete'>(() => activeSnapshot()?.phase ?? 'play')
  const currentStickerId = computed<StickerId | undefined>(() => activeSnapshot()?.stickerId)

  // ===== Speech helpers =====
  function speakCurrentPrompt(force = false) {
    if (state.settingsOpen || state.albumOpen) return
    if (force) unlockAudio()
    let spoke = false
    if (state.activePlay === 'orchard' && orchardTarget.value) {
      spoke = speech.speak(`请摘下，${orchardTarget.value.spokenCue}`, {
        audioKey: `cue_${orchardTarget.value.id}`,
        force,
      })
    } else if (state.activePlay === 'dino' && dinoTarget.value) {
      spoke = speech.speak(`小恐龙想吃，${dinoTarget.value.spokenCue}`, {
        audioKey: `cue_${dinoTarget.value.id}`,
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
    } else if (state.activePlay === 'wheel' && wheelTarget.value) {
      spoke = speech.speak(wheelTarget.value.spokenTask, {
        audioKey: `wheel_${wheelTarget.value.id}`,
        force,
      })
    } else if (state.activePlay === 'blocks' && blocksCompound.value) {
      spoke = speech.speak(blocksCompound.value.story, {
        audioKey: `blocks_${blocksCompound.value.id}`,
        force,
      })
    } else if (state.activePlay === 'trace' && traceEntry.value) {
      spoke = speech.speak(`跟着萤火虫画一画，${traceEntry.value.spokenCue}`, {
        audioKey: `trace_${traceEntry.value.id}`,
        force,
      })
    } else if (state.activePlay === 'picto' && pictoTarget.value) {
      spoke = speech.speak(`${pictoTarget.value.spokenCue}`, {
        audioKey: `picto_${pictoTarget.value.id}`,
        force,
      })
    } else if (state.activePlay === 'market' && marketPhrase.value) {
      spoke = speech.speak(marketPhrase.value.spokenTask, {
        audioKey: `market_${marketPhrase.value.id}`,
        force,
      })
    }
    if (spoke && force) state.promptHeard = true
  }

  function testAudio() {
    unlockAudio()
    speech.speak('你好呀，欢迎来到一起认！', { force: true, rate: 0.92 })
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
    const dealt = dealSticker(state.stickerBag, rng)
    state.stickerBag = dealt.bag
    if (!state.unlockedStickers.includes(dealt.id)) {
      state.unlockedStickers = [...state.unlockedStickers, dealt.id]
    }
    const meta = STICKER_META[dealt.id]
    if (meta) {
      speech.speak(`太棒啦！送你${meta.name}贴纸！`, { rate: 0.94 })
    }
    sound.play('complete')
    return dealt.id
  }

  // ===== Shared single-character choice handler for orchard / dino / sand / fish =====
  function handleSimpleHanziPick(options: {
    play: 'orchard' | 'dino' | 'sand' | 'fish'
    snap: OrchardSnapshot | DinoSnapshot | SandSnapshot | FishSnapshot | null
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
      state.reviewIds = clearMasteredHanzi(state.reviewIds, target.id)
      state.feedback = {
        mood: 'correct',
        pickedId: hanziId,
        note: `${target.char} · ${target.word}`,
        wrongSlots: [],
      }
      speech.speak(`${winPrefix}${target.char}，${target.word}！`, { rate: 0.96 })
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
        clearFeedback()
        persist()
        if (state.activePlay === play) speakCurrentPrompt(false)
      }, 1450)
      return
    }

    state.busy = true
    state.reviewIds = recordWrongHanzi(state.reviewIds, target.id)
    state.feedback = {
      mood: 'wrong',
      pickedId: hanziId,
      note: `这是「${picked.char}」(${picked.word})${wrongSuffix}`,
      wrongSlots: [],
    }
    speech.speak(`这是${picked.char}，${picked.word}`, { rate: 0.92 })
    sound.play('wrong')
    persist()

    pendingTimer = schedule(() => {
      pendingTimer = 0
      clearFeedback()
    }, 1050)
  }

  function toggleSimpleHint(
    snap: OrchardSnapshot | DinoSnapshot | SandSnapshot | FishSnapshot | null,
    target: HanziEntry | null,
  ) {
    unlockAudio()
    if (!snap || snap.phase !== 'play' || state.busy) return
    sound.play('pop')
    snap.hintShown = !snap.hintShown
    persist()
    if (snap.hintShown && target) {
      state.promptHeard = true
      speech.speak(target.spokenCue, { force: true })
    }
  }

  // ===== Play 1: 🍎 摘果子 =====
  function toggleOrchardHint() {
    toggleSimpleHint(state.orchard, orchardTarget.value)
  }
  function pickOrchardFruit(hanziId: string) {
    handleSimpleHanziPick({
      play: 'orchard',
      snap: state.orchard,
      target: orchardTarget.value,
      hanziId,
      winPrefix: '对啦！',
      wrongSuffix: '，再找找哦',
    })
  }

  // ===== Play 2: 🦖 喂恐龙 =====
  function toggleDinoHint() {
    toggleSimpleHint(state.dino, dinoTarget.value)
  }
  function grabDinoCookie() {
    unlockAudio()
    sound.play('tap')
  }
  function pickDinoCookie(hanziId: string) {
    handleSimpleHanziPick({
      play: 'dino',
      snap: state.dino,
      target: dinoTarget.value,
      hanziId,
      winPrefix: '真香！',
      wrongSuffix: '，恐龙吐出来啦',
    })
  }

  // ===== Play 3: 🧽 挖沙宝 =====
  function toggleSandHint() {
    toggleSimpleHint(state.sand, sandTarget.value)
  }
  function brushSand() {
    unlockAudio()
    sound.play('tap')
  }
  function uncoverSandTile(hanziId: string) {
    unlockAudio()
    sound.play('pop')
    const entry = getHanziById(hanziId)
    if (entry && state.sand?.phase === 'play' && !state.busy) {
      // 挖出来时只播放清脆木琴声，不剧透读音，等孩子辨认后点选
    }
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

  // ===== Play 5: 🎡 拼词机 =====
  function toggleWheelHint() {
    unlockAudio()
    const snap = state.wheel
    if (!snap || snap.phase !== 'play' || state.busy) return
    sound.play('pop')
    snap.hintShown = !snap.hintShown
    persist()
    if (snap.hintShown && wheelTarget.value) {
      state.promptHeard = true
      speech.speak(wheelTarget.value.spokenTask, { force: true })
    }
  }

  function stepWheelLeft(delta: -1 | 1) {
    unlockAudio()
    const snap = state.wheel
    const q = wheelQuestion.value
    if (!snap || !q || state.busy) return
    snap.leftIndex = wrapWheelIndex(snap.leftIndex + delta, q.leftWheelIds.length)
    sound.play('tap')
    persist()
  }

  function stepWheelRight(delta: -1 | 1) {
    unlockAudio()
    const snap = state.wheel
    const q = wheelQuestion.value
    if (!snap || !q || state.busy) return
    snap.rightIndex = wrapWheelIndex(snap.rightIndex + delta, q.rightWheelIds.length)
    sound.play('tap')
    persist()
  }

  function pullWheelLever() {
    unlockAudio()
    const snap = state.wheel
    const q = wheelQuestion.value
    const target = wheelTarget.value
    if (!snap || !q || !target || state.busy) return

    clearPendingTimer()
    state.promptHeard = true
    const currentLeftId = q.leftWheelIds[snap.leftIndex] ?? ''
    const currentRightId = q.rightWheelIds[snap.rightIndex] ?? ''

    if (currentLeftId === target.leftId && currentRightId === target.rightId) {
      state.busy = true
      state.reviewIds = clearMasteredHanzi(
        clearMasteredHanzi(state.reviewIds, target.leftId),
        target.rightId,
      )
      state.feedback = {
        mood: 'correct',
        pickedId: target.id,
        note: `${target.phrase}！`,
        wrongSlots: [],
      }
      speech.speak(`对啦！${target.phrase}！`, { rate: 0.96 })
      sound.play('correct')
      persist()

      pendingTimer = schedule(() => {
        pendingTimer = 0
        if (!state.wheel || state.wheel.phase !== 'play') {
          clearFeedback()
          return
        }
        if (state.wheel.index + 1 >= state.wheel.questions.length) {
          state.wheel.phase = 'complete'
          state.wheel.stickerId = awardSticker()
          clearFeedback()
          persist()
          return
        }
        state.wheel.index += 1
        const nextQ = state.wheel.questions[state.wheel.index]!
        state.wheel.leftIndex = nextQ.initialLeftIndex
        state.wheel.rightIndex = nextQ.initialRightIndex
        state.wheel.hintShown = false
        state.promptHeard = false
        clearFeedback()
        persist()
        if (state.activePlay === 'wheel') speakCurrentPrompt(false)
      }, 1450)
      return
    }

    state.busy = true
    const wrongSlots: number[] = []
    if (currentLeftId !== target.leftId) {
      wrongSlots.push(0)
      state.reviewIds = recordWrongHanzi(state.reviewIds, target.leftId)
    }
    if (currentRightId !== target.rightId) {
      wrongSlots.push(1)
      state.reviewIds = recordWrongHanzi(state.reviewIds, target.rightId)
    }
    const leftEntry = getHanziById(currentLeftId)
    const rightEntry = getHanziById(currentRightId)
    const dialed = `${leftEntry?.char ?? ''}${rightEntry?.char ?? ''}`
    state.feedback = {
      mood: 'wrong',
      pickedId: dialed,
      note: `现在是「${dialed}」，再转转滚筒找「${target.phrase}」`,
      wrongSlots,
    }
    speech.speak(`这是${dialed}，再转转找${target.phrase}`, { rate: 0.92 })
    sound.play('wrong')
    persist()

    pendingTimer = schedule(() => {
      pendingTimer = 0
      clearFeedback()
    }, 1050)
  }

  // ===== Play 6: 🧩 拼积木 =====
  function toggleBlocksHint() {
    unlockAudio()
    const snap = state.blocks
    if (!snap || snap.phase !== 'play' || state.busy) return
    sound.play('pop')
    snap.hintShown = !snap.hintShown
    persist()
    if (snap.hintShown && blocksCompound.value) {
      state.promptHeard = true
      speech.speak(blocksCompound.value.story, { force: true })
    }
  }

  function placeBlockPart(slotIndex: 0 | 1, partId: string) {
    unlockAudio()
    const snap = state.blocks
    const q = blocksQuestion.value
    if (!snap || !q || state.busy) return
    if (!q.trayParts.some((p) => p.id === partId)) return
    const otherIdx = slotIndex === 0 ? 1 : 0
    if (snap.slots[otherIdx] === partId) {
      snap.slots[otherIdx] = null
    }
    snap.slots[slotIndex] = partId
    sound.play('hop')
    persist()
  }

  function tapTrayPart(partId: string) {
    unlockAudio()
    const snap = state.blocks
    const q = blocksQuestion.value
    if (!snap || !q || state.busy) return
    if (!q.trayParts.some((p) => p.id === partId)) return

    const existingIdx = snap.slots.indexOf(partId)
    if (existingIdx !== -1) {
      snap.slots[existingIdx] = null
      sound.play('tap')
      persist()
      return
    }

    const emptyIdx = snap.slots.indexOf(null)
    if (emptyIdx !== -1) {
      snap.slots[emptyIdx] = partId
      sound.play('hop')
    } else {
      snap.slots[1] = partId
      sound.play('hop')
    }
    persist()
  }

  function removeBlockSlot(slotIndex: 0 | 1) {
    unlockAudio()
    const snap = state.blocks
    if (!snap || snap.phase !== 'play' || state.busy) return
    if (!snap.slots[slotIndex]) return
    snap.slots[slotIndex] = null
    sound.play('tap')
    persist()
  }

  function submitBlocks() {
    unlockAudio()
    const snap = state.blocks
    const q = blocksQuestion.value
    const compound = blocksCompound.value
    if (!snap || !q || !compound || state.busy) return
    if (!snap.slots[0] || !snap.slots[1]) return

    clearPendingTimer()
    state.promptHeard = true
    const partMap = new Map<string, RadicalPart>(q.trayParts.map((p) => [p.id, p]))
    const placed: [RadicalPart | null, RadicalPart | null] = [
      partMap.get(snap.slots[0]) ?? null,
      partMap.get(snap.slots[1]) ?? null,
    ]
    const result = evaluateBlockSlots(compound, placed)

    if (result.ok) {
      state.busy = true
      state.feedback = {
        mood: 'correct',
        pickedId: compound.id,
        note: `${compound.char} · ${compound.word}`,
        wrongSlots: [],
      }
      speech.speak(`拼好啦！${compound.char}，${compound.word}！`, { rate: 0.96 })
      sound.play('correct')
      persist()

      pendingTimer = schedule(() => {
        pendingTimer = 0
        if (!state.blocks || state.blocks.phase !== 'play') {
          clearFeedback()
          return
        }
        if (state.blocks.index + 1 >= state.blocks.questions.length) {
          state.blocks.phase = 'complete'
          state.blocks.stickerId = awardSticker()
          clearFeedback()
          persist()
          return
        }
        state.blocks.index += 1
        state.blocks.slots = [null, null]
        state.blocks.hintShown = false
        state.promptHeard = false
        clearFeedback()
        persist()
        if (state.activePlay === 'blocks') speakCurrentPrompt(false)
      }, 1500)
      return
    }

    state.busy = true
    const firstWrongPart = result.wrongSlots[0] !== undefined ? placed[result.wrongSlots[0]!] : null
    const note = result.swapped
      ? `积木换个位置试试：先「${compound.parts[0].glyph}」再「${compound.parts[1].glyph}」`
      : firstWrongPart
        ? `「${firstWrongPart.glyph}」(${firstWrongPart.meaning})放错啦，再挑一块`
        : '再试着拼一拼哦'
    const spoken = result.swapped
      ? '两块都找对啦，换一下位置试试！'
      : firstWrongPart
        ? `这块是${firstWrongPart.meaning}，再换一块试试`
        : '再试试看哦'

    state.feedback = {
      mood: 'wrong',
      pickedId: firstWrongPart?.id ?? null,
      note,
      wrongSlots: result.wrongSlots,
    }
    speech.speak(spoken, { rate: 0.92 })
    sound.play('wrong')
    persist()

    pendingTimer = schedule(() => {
      pendingTimer = 0
      if (state.blocks && state.blocks.phase === 'play') {
        state.blocks.slots = [result.keptSlots[0]?.id ?? null, result.keptSlots[1]?.id ?? null]
        persist()
      }
      clearFeedback()
    }, 1050)
  }

  // ===== Play 7: 🪄 萤火虫 =====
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
      sound.play(nextCount % 2 === 1 ? 'hop' : 'pop')
      state.feedback = {
        mood: 'idle',
        pickedId: null,
        note: `真棒！还剩 ${entry.strokes.length - nextCount} 笔`,
        wrongSlots: [],
      }
      persist()
      return
    }

    // 全部笔画画完！
    snap.completedStrokes = entry.strokes.length
    state.busy = true
    state.feedback = {
      mood: 'correct',
      pickedId: entry.id,
      note: `写好啦！${entry.char} · ${entry.word}`,
      wrongSlots: [],
    }
    speech.speak(`写好啦！${entry.char}，${entry.word}！`, { rate: 0.96 })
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

  // ===== Play 8: 🖼️ 魔术窗 =====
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
      speech.speak(target.pictoHint ?? target.spokenCue, { force: true, rate: 0.92 })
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
      state.reviewIds = clearMasteredHanzi(state.reviewIds, target.id)
      state.feedback = {
        mood: 'correct',
        pickedId: hanziId,
        note: `${target.char} · ${target.word}`,
        wrongSlots: [],
      }
      speech.speak(`对啦！${target.char}，${target.word}！`, { rate: 0.96 })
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
        clearFeedback()
        persist()
        if (state.activePlay === 'picto') speakCurrentPrompt(false)
      }, 1450)
      return
    }

    state.busy = true
    state.reviewIds = recordWrongHanzi(state.reviewIds, target.id)
    state.feedback = {
      mood: 'wrong',
      pickedId: hanziId,
      note: `这是「${picked.char}」(${picked.word})`,
      wrongSlots: [],
    }
    speech.speak(`这是${picked.char}，${picked.word}`, { rate: 0.92 })
    sound.play('wrong')
    persist()

    pendingTimer = schedule(() => {
      pendingTimer = 0
      clearFeedback()
    }, 1050)
  }

  // ===== Play 9: 🧺 逛超市 =====
  function toggleMarketHint() {
    unlockAudio()
    const snap = state.market
    if (!snap || snap.phase !== 'play' || state.busy) return
    sound.play('pop')
    snap.hintShown = !snap.hintShown
    persist()
    if (snap.hintShown && marketPhrase.value) {
      state.promptHeard = true
      speech.speak(marketPhrase.value.spokenTask, { force: true })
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
      state.reviewIds = clearMasteredHanzi(
        clearMasteredHanzi(state.reviewIds, phrase.hanziIds[0]),
        phrase.hanziIds[1],
      )
      state.feedback = {
        mood: 'correct',
        pickedId: phrase.id,
        note: `${phrase.phrase}！`,
        wrongSlots: [],
      }
      speech.speak(`对啦！${phrase.phrase}！`, { rate: 0.96 })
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
        clearFeedback()
        persist()
        if (state.activePlay === 'market') speakCurrentPrompt(false)
      }, 1450)
      return
    }

    state.busy = true
    const firstTarget = getHanziById(phrase.hanziIds[0])
    const secondTarget = getHanziById(phrase.hanziIds[1])
    for (const slotIdx of result.wrongSlots) {
      const targetId = phrase.hanziIds[slotIdx]
      if (targetId) state.reviewIds = recordWrongHanzi(state.reviewIds, targetId)
    }

    let note = '再检查一下篮子里的字牌哦'
    let spoken = `再找找${phrase.phrase}`
    if (result.swapped && firstTarget && secondTarget) {
      note = `顺序反啦：先「${firstTarget.char}」再「${secondTarget.char}」`
      spoken = `顺序反啦，先放${firstTarget.char}，再放${secondTarget.char}`
    } else if (result.firstWrongId) {
      const wrongEntry = getHanziById(result.firstWrongId)
      if (wrongEntry) {
        note = `这是「${wrongEntry.char}」(${wrongEntry.word})，退回货架再挑`
        spoken = `这是${wrongEntry.char}，${wrongEntry.word}`
      }
    }

    state.feedback = {
      mood: 'wrong',
      pickedId: result.firstWrongId,
      note,
      wrongSlots: result.wrongSlots,
    }
    speech.speak(spoken, { rate: 0.92 })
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

  // ===== Navigation & Settings =====
  function switchPlay(next: PlayKind) {
    unlockAudio()
    if (next === state.activePlay) return
    clearPendingTimer()
    clearFeedback()
    sound.play('tap')
    state.activePlay = next
    state.promptHeard = false
    ensurePlaySnapshot(next)
    persist()
    if (currentPhase.value === 'play') {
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
    if (state.activePlay === 'orchard') state.orchard = createOrchardSnapshot()
    else if (state.activePlay === 'picto') state.picto = createPictoSnapshot()
    else if (state.activePlay === 'market') state.market = createMarketSnapshot()
    else if (state.activePlay === 'dino') state.dino = createDinoSnapshot()
    else if (state.activePlay === 'sand') state.sand = createSandSnapshot()
    else if (state.activePlay === 'fish') state.fish = createFishSnapshot()
    else if (state.activePlay === 'wheel') state.wheel = createWheelSnapshot()
    else if (state.activePlay === 'blocks') state.blocks = createBlocksSnapshot()
    else state.trace = createTraceSnapshot()
    persist()
    speakCurrentPrompt(false)
  }

  function openSettings() {
    unlockAudio()
    clearPendingTimer()
    clearFeedback()
    speech.cancel()
    sound.play('tap')
    state.albumOpen = false
    state.resetConfirming = false
    state.settingsOpen = true
  }

  function closeSettings() {
    unlockAudio()
    sound.play('tap')
    state.resetConfirming = false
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
    persist()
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
    state.activePlay = 'orchard'
    state.stickerBag = emptyStickerBag()
    state.unlockedStickers = []
    state.reviewIds = []
    state.orchard = createOrchardSnapshot()
    state.picto = null
    state.market = null
    state.dino = null
    state.sand = null
    state.fish = null
    state.wheel = null
    state.blocks = null
    state.trace = null
    state.resetConfirming = false
    state.settingsOpen = false
    state.albumOpen = false
    state.promptHeard = false
    state.storageMessage = ''
    persist()
  }

  function handleKeydown(event: KeyboardEvent) {
    unlockAudio()
    if (state.settingsOpen) {
      if (event.key === 'Escape') closeSettings()
      return
    }
    if (state.albumOpen) {
      if (event.key === 'Escape') closeAlbum()
      return
    }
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
      if (state.activePlay === 'orchard') toggleOrchardHint()
      else if (state.activePlay === 'dino') toggleDinoHint()
      else if (state.activePlay === 'sand') toggleSandHint()
      else if (state.activePlay === 'fish') toggleFishHint()
      else if (state.activePlay === 'wheel') toggleWheelHint()
      else if (state.activePlay === 'blocks') toggleBlocksHint()
      else if (state.activePlay === 'picto') togglePictoMorph()
      else if (state.activePlay === 'market') toggleMarketHint()
      return
    }

    const idx = Number(event.key) - 1
    if (state.activePlay === 'orchard') {
      const opt = orchardQuestion.value?.optionIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && opt) pickOrchardFruit(opt)
      return
    }
    if (state.activePlay === 'dino') {
      const opt = dinoQuestion.value?.optionIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && opt) pickDinoCookie(opt)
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
    if (state.activePlay === 'picto') {
      const opt = pictoQuestion.value?.optionIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && opt) pickPictoCard(opt)
      return
    }
    if (state.activePlay === 'wheel') {
      if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') {
        event.preventDefault()
        stepWheelLeft(-1)
      } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
        event.preventDefault()
        stepWheelLeft(1)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        stepWheelRight(-1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        stepWheelRight(1)
      } else if (event.key === 'Enter') {
        event.preventDefault()
        pullWheelLever()
      }
      return
    }
    if (state.activePlay === 'blocks') {
      if (event.key === 'Enter') {
        event.preventDefault()
        submitBlocks()
        return
      }
      if (event.key === 'Backspace' && state.blocks) {
        if (state.blocks.slots[1]) removeBlockSlot(1)
        else if (state.blocks.slots[0]) removeBlockSlot(0)
        return
      }
      const part = blocksQuestion.value?.trayParts[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && part) tapTrayPart(part.id)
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
    speech.cancel()
  }

  return {
    state,
    orchardQuestion,
    orchardTarget,
    pictoQuestion,
    pictoTarget,
    marketQuestion,
    marketPhrase,
    dinoQuestion,
    dinoTarget,
    sandQuestion,
    sandTarget,
    fishQuestion,
    fishTarget,
    wheelQuestion,
    wheelTarget,
    blocksQuestion,
    blocksCompound,
    traceQuestion,
    traceEntry,
    currentPhase,
    currentStickerId,
    unlockAudio,
    testAudio,
    speakCurrentPrompt,
    speakSticker,
    toggleOrchardHint,
    pickOrchardFruit,
    toggleDinoHint,
    grabDinoCookie,
    pickDinoCookie,
    toggleSandHint,
    brushSand,
    uncoverSandTile,
    pickSandTile,
    toggleFishHint,
    hookFish,
    pickFish,
    toggleWheelHint,
    stepWheelLeft,
    stepWheelRight,
    pullWheelLever,
    toggleBlocksHint,
    placeBlockPart,
    tapTrayPart,
    removeBlockSlot,
    submitBlocks,
    completeTraceStroke,
    retryTraceStroke,
    togglePictoMorph,
    pickPictoCard,
    toggleMarketHint,
    tapShelfTile,
    removeBasketSlot,
    submitMarketBasket,
    switchPlay,
    playAgain,
    openSettings,
    closeSettings,
    openAlbum,
    closeAlbum,
    setShowPinyin,
    setSoundEnabled,
    setBankScope,
    askReset,
    cancelReset,
    confirmReset,
    handleKeydown,
    dispose,
  }
}

export type AppSession = ReturnType<typeof createAppSession>
