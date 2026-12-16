import { computed, reactive } from 'vue'
import { getHanziById, type BankScope, type HanziEntry } from '../data/hanziBank'
import { getMarketPhraseById, type MarketPhrase } from '../data/marketPhrases'
import { clearAcked } from '../logic/appVersion'
import {
  buildMarketRound,
  evaluateBasket,
  type MarketQuestion,
} from '../logic/marketProblem'
import { buildOrchardRound, type OrchardQuestion } from '../logic/orchardProblem'
import { buildPictoRound, type PictoQuestion } from '../logic/pictoProblem'
import { ROUND_SIZE, type PlayKind } from '../logic/playKind'
import { createSoundPlayer, type SoundPlayer } from '../logic/soundEffects'
import { createSpeechEngine, type SpeechEngine } from '../logic/speechEngine'
import {
  dealSticker,
  emptyStickerBag,
  STICKER_META,
  type StickerBag,
  type StickerId,
} from '../logic/stickerPool'
import {
  clearAppStorage,
  clearMasteredHanzi,
  loadState,
  recordWrongHanzi,
  saveState,
  type MarketSnapshot,
  type OrchardSnapshot,
  type PersistedState,
  type PictoSnapshot,
} from '../storage/appStorage'

export type FeedbackMood = 'idle' | 'correct' | 'wrong'

export type TransientFeedback = {
  mood: FeedbackMood
  /** 触发反馈的目标字/格子 ID */
  pickedId: string | null
  /** 柔和文字/词组气泡提示（给家长或孩子顺带认识） */
  note: string
  /** 超市玩法中弹回的格子索引 */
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

  const loaded = storage
    ? loadState(storage)
    : {
        state: {
          version: 1 as const,
          showPinyin: true,
          soundEnabled: true,
          bankScope: 'tier1' as BankScope,
          activePlay: 'orchard' as PlayKind,
          stickerBag: emptyStickerBag(),
          unlockedStickers: [] as StickerId[],
          reviewIds: [] as string[],
          orchard: null,
          picto: null,
          market: null,
        },
        message: '',
      }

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
      orchard: state.orchard
        ? {
            phase: state.orchard.phase,
            questions: state.orchard.questions.map((q) => ({
              targetId: q.targetId,
              optionIds: q.optionIds.slice(),
            })),
            index: state.orchard.index,
            hintShown: state.orchard.hintShown,
            stickerId: state.orchard.stickerId,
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
    }
    state.storageMessage = saveState(storage, snapshot)
  }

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
    }
  }

  ensurePlaySnapshot(state.activePlay)

  // ===== Computed getters for active questions =====
  const orchardQuestion = computed<OrchardQuestion | null>(() => {
    const snap = state.orchard
    if (!snap || snap.phase !== 'play') return null
    return snap.questions[snap.index] ?? null
  })

  const orchardTarget = computed<HanziEntry | null>(() => {
    const q = orchardQuestion.value
    return q ? (getHanziById(q.targetId) ?? null) : null
  })

  const pictoQuestion = computed<PictoQuestion | null>(() => {
    const snap = state.picto
    if (!snap || snap.phase !== 'play') return null
    return snap.questions[snap.index] ?? null
  })

  const pictoTarget = computed<HanziEntry | null>(() => {
    const q = pictoQuestion.value
    return q ? (getHanziById(q.targetId) ?? null) : null
  })

  const marketQuestion = computed<MarketQuestion | null>(() => {
    const snap = state.market
    if (!snap || snap.phase !== 'play') return null
    return snap.questions[snap.index] ?? null
  })

  const marketPhrase = computed<MarketPhrase | null>(() => {
    const q = marketQuestion.value
    return q ? (getMarketPhraseById(q.phraseId) ?? null) : null
  })

  const currentPhase = computed<'play' | 'complete'>(() => {
    if (state.activePlay === 'orchard') return state.orchard?.phase ?? 'play'
    if (state.activePlay === 'picto') return state.picto?.phase ?? 'play'
    return state.market?.phase ?? 'play'
  })

  const currentStickerId = computed<StickerId | undefined>(() => {
    if (state.activePlay === 'orchard') return state.orchard?.stickerId
    if (state.activePlay === 'picto') return state.picto?.stickerId
    return state.market?.stickerId
  })

  // ===== Speech helpers =====
  function speakCurrentPrompt(force = false) {
    if (state.settingsOpen || state.albumOpen) return
    if (force) unlockAudio()
    let spoke = false
    if (state.activePlay === 'orchard') {
      const target = orchardTarget.value
      if (target) {
        spoke = speech.speak(`请摘下，${target.spokenCue}`, {
          audioKey: `cue_${target.id}`,
          force,
        })
      }
    } else if (state.activePlay === 'picto') {
      const target = pictoTarget.value
      if (target) {
        spoke = speech.speak(`${target.spokenCue}`, {
          audioKey: `picto_${target.id}`,
          force,
        })
      }
    } else if (state.activePlay === 'market') {
      const phrase = marketPhrase.value
      if (phrase) {
        spoke = speech.speak(phrase.spokenTask, {
          audioKey: `market_${phrase.id}`,
          force,
        })
      }
    }
    if (spoke && force) state.promptHeard = true
  }

  function testAudio() {
    unlockAudio()
    sound.play('correct')
    speech.speak('你好呀，欢迎来到一起认！', { force: true, rate: 0.92 })
  }

  function speakSticker(id: StickerId) {
    unlockAudio()
    const meta = STICKER_META[id]
    if (!meta) return
    sound.play('pop')
    speech.speak(`${meta.char}，${meta.name}`, { audioKey: `sticker_${id}`, force: true })
  }

  function awardSticker(): StickerId {
    const dealt = dealSticker(state.stickerBag, rng)
    state.stickerBag = dealt.bag
    if (!state.unlockedStickers.includes(dealt.id)) {
      state.unlockedStickers = [...state.unlockedStickers, dealt.id]
    }
    sound.play('complete')
    const meta = STICKER_META[dealt.id]
    if (meta) {
      speech.speak(`太棒啦！送你${meta.name}贴纸！`, { rate: 0.94 })
    }
    return dealt.id
  }

  // ===== Play 1: 🍎 听音摘果子 =====
  function toggleOrchardHint() {
    unlockAudio()
    const snap = state.orchard
    if (!snap || snap.phase !== 'play' || state.busy) return
    sound.play('pop')
    snap.hintShown = !snap.hintShown
    persist()
    if (snap.hintShown && orchardTarget.value) {
      state.promptHeard = true
      speech.speak(orchardTarget.value.spokenCue, { force: true })
    }
  }

  function pickOrchardFruit(hanziId: string) {
    unlockAudio()
    const snap = state.orchard
    const q = orchardQuestion.value
    const target = orchardTarget.value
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
      // 先同步触发语音（保留 iOS 用户手势最高优先级），再播轻木琴音；简短夸奖确保在 1450ms 切题前说完
      speech.speak(`对啦！${target.char}，${target.word}！`, { rate: 0.96 })
      sound.play('correct')
      persist()

      pendingTimer = schedule(() => {
        pendingTimer = 0
        if (!state.orchard || state.orchard.phase !== 'play') {
          clearFeedback()
          return
        }
        if (state.orchard.index + 1 >= state.orchard.questions.length) {
          state.orchard.phase = 'complete'
          state.orchard.stickerId = awardSticker()
          clearFeedback()
          persist()
          return
        }
        state.orchard.index += 1
        state.orchard.hintShown = false
        state.promptHeard = false
        clearFeedback()
        persist()
        if (state.activePlay === 'orchard') speakCurrentPrompt(false)
      }, 1450)
      return
    }

    // 答错：简短温和读出她点到的字，不跳题不扣分
    state.busy = true
    state.reviewIds = recordWrongHanzi(state.reviewIds, target.id)
    state.feedback = {
      mood: 'wrong',
      pickedId: hanziId,
      note: `这是「${picked.char}」(${picked.word})，再找找哦`,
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

  // ===== Play 2: 🖼️ 象形魔术窗 =====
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

  // ===== Play 3: 🧺 小熊逛超市 =====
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
        clearFeedback()
        persist()
        if (state.activePlay === 'market') speakCurrentPrompt(false)
      }, 1450)
      return
    }

    // 答错：放对的那格保留在篮中，放错的那格轻晃读出后退回货架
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
    if (state.activePlay === 'orchard') {
      state.orchard = createOrchardSnapshot()
    } else if (state.activePlay === 'picto') {
      state.picto = createPictoSnapshot()
    } else {
      state.market = createMarketSnapshot()
    }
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
      else if (state.activePlay === 'picto') togglePictoMorph()
      else toggleMarketHint()
      return
    }
    if (state.activePlay === 'orchard') {
      const idx = Number(event.key) - 1
      const opt = orchardQuestion.value?.optionIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && opt) {
        pickOrchardFruit(opt)
      }
      return
    }
    if (state.activePlay === 'picto') {
      const idx = Number(event.key) - 1
      const opt = pictoQuestion.value?.optionIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 4 && opt) {
        pickPictoCard(opt)
      }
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
      const idx = Number(event.key) - 1
      const shelfId = marketQuestion.value?.shelfIds[idx]
      if (Number.isInteger(idx) && idx >= 0 && idx < 6 && shelfId) {
        tapShelfTile(shelfId)
      }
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
    currentPhase,
    currentStickerId,
    unlockAudio,
    testAudio,
    speakCurrentPrompt,
    speakSticker,
    toggleOrchardHint,
    pickOrchardFruit,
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
