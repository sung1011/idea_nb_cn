<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import allMasteredCard from './components/allMasteredCard.vue'
import dailyQuestBar from './components/dailyQuestBar.vue'
import dailyStampCard from './components/dailyStampCard.vue'
import playSwitch from './components/playSwitch.vue'
import restBreak from './components/restBreak.vue'
import roundComplete from './components/roundComplete.vue'
import stickerAlbum from './components/stickerAlbum.vue'
import updatePopover from './components/updatePopover.vue'
import { useAppVersions } from './composables/useAppVersions'
import { useInstallPrompt } from './composables/useInstallPrompt'
import { useRestReminder } from './composables/useRestReminder'
import { ALL_LEARNABLE_CHARS } from './data/masteryCatalog'
import { STICKER_POOL_SIZE } from './logic/stickerPool'
import { createAppSession, type AppSession } from './session/appSession'
import fishView from './views/fishView.vue'
import marketView from './views/marketView.vue'
import masteredWordsView from './views/masteredWordsView.vue'
import parentSettingsView from './views/parentSettingsView.vue'
import pictoView from './views/pictoView.vue'
import sandView from './views/sandView.vue'
import storyView from './views/storyView.vue'
import traceView from './views/traceView.vue'

const PARENT_HOLD_MS = 1000

const props = defineProps<{
  session?: AppSession
}>()

const session = props.session ?? createAppSession()
const versions = useAppVersions()
const install = useInstallPrompt()
// 护眼休息提醒：累计观看满设定时长后弹出 20 秒远眺休息
const restReminder = useRestReminder(session)

const totalLearnableCount = ALL_LEARNABLE_CHARS.length

// 轻家长锁：长按 1 秒打开设置，防止 5 岁孩子随手点进设置页
const settingsHolding = ref(false)
const holdTipVisible = ref(false)
let holdTimer = 0
let holdTipTimer = 0
let holdUnlocked = false

function clearHoldTimers() {
  if (holdTimer) {
    window.clearTimeout(holdTimer)
    holdTimer = 0
  }
  if (holdTipTimer) {
    window.clearTimeout(holdTipTimer)
    holdTipTimer = 0
  }
}

function showHoldTip() {
  holdTipVisible.value = true
  if (holdTipTimer) window.clearTimeout(holdTipTimer)
  holdTipTimer = window.setTimeout(() => {
    holdTipTimer = 0
    holdTipVisible.value = false
  }, 2200)
}

function onSettingsPointerDown(event: PointerEvent) {
  if (event.button !== undefined && event.button !== 0) return
  session.unlockAudio()
  holdUnlocked = false
  holdTipVisible.value = false
  settingsHolding.value = true
  if (holdTimer) window.clearTimeout(holdTimer)
  holdTimer = window.setTimeout(() => {
    holdTimer = 0
    settingsHolding.value = false
    holdUnlocked = true
    session.openSettings()
  }, PARENT_HOLD_MS)
}

function onSettingsPointerEnd(showTipIfShort: boolean) {
  const wasHolding = settingsHolding.value
  settingsHolding.value = false
  if (holdTimer) {
    window.clearTimeout(holdTimer)
    holdTimer = 0
  }
  if (showTipIfShort && wasHolding && !holdUnlocked) {
    showHoldTip()
  }
}

function onSettingsKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    session.openSettings()
  }
}

function onKeydown(event: KeyboardEvent) {
  session.handleKeydown(event)
}

function onFirstGesture() {
  session.unlockAudio()
}

function onBackdropClick(event: MouseEvent) {
  if (event.target !== event.currentTarget) return
  if (session.state.masteredViewOpen) {
    session.closeMasteredView()
    return
  }
  if (session.state.settingsOpen) {
    session.closeSettings()
  }
}

// 跨午夜常开时，定时检查并生成新一天的小任务
let dailyTimer = 0
function onVisibilityForDaily() {
  if (document.visibilityState === 'visible') session.ensureDailyQuest()
}

onMounted(() => {
  dailyTimer = window.setInterval(() => session.ensureDailyQuest(), 60_000)
  document.addEventListener('visibilitychange', onVisibilityForDaily)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('pointerdown', onFirstGesture, { passive: true })
  window.addEventListener('touchstart', onFirstGesture, { passive: true })
})

onUnmounted(() => {
  clearHoldTimers()
  if (dailyTimer) window.clearInterval(dailyTimer)
  document.removeEventListener('visibilitychange', onVisibilityForDaily)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('pointerdown', onFirstGesture)
  window.removeEventListener('touchstart', onFirstGesture)
  if (!props.session) session.dispose()
})
</script>

<template>
  <div class="page" @click="onBackdropClick">
    <!-- 水墨青绿远山底纹（极淡绘本氛围，不干扰认字） -->
    <svg
      class="ink-landscape"
      viewBox="0 0 1200 220"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hill-far" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#a7cfc4" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#c9e2da" stop-opacity="0.06" />
        </linearGradient>
        <linearGradient id="hill-near" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#7eb3a6" stop-opacity="0.24" />
          <stop offset="100%" stop-color="#b9d9cf" stop-opacity="0.1" />
        </linearGradient>
      </defs>
      <path
        d="M0 165 Q170 92 360 138 T760 112 T1200 144 L1200 220 L0 220 Z"
        fill="url(#hill-far)"
      />
      <path
        d="M0 184 Q240 126 490 166 T960 142 T1200 168 L1200 220 L0 220 Z"
        fill="url(#hill-near)"
      />
      <ellipse cx="220" cy="128" rx="88" ry="12" fill="#ffffff" opacity="0.45" />
      <ellipse cx="940" cy="116" rx="108" ry="14" fill="#ffffff" opacity="0.4" />
    </svg>

    <main class="shell">
      <header class="top">
        <div class="brand-lockup">
          <span class="seal-stamp" aria-hidden="true">认</span>
          <div class="brand-copy">
            <h1 v-if="session.state.masteredViewOpen" class="brand-title" data-mastered-title>
              字库与重点字
            </h1>
            <h1 v-else-if="session.state.settingsOpen" class="brand-title" data-settings-title>
              家长设置
            </h1>
            <h1 v-else class="brand-title">一起认</h1>
            <span
              v-if="!session.state.settingsOpen && !session.state.masteredViewOpen"
              class="brand-sub"
            >
              汉字绘本小游园
            </span>
          </div>
        </div>

        <div class="gear-wrap">
          <button
            v-if="!session.state.settingsOpen && !session.state.masteredViewOpen"
            type="button"
            class="album-trigger"
            aria-label="我的汉字贴纸册"
            data-top-album
            @click="session.openAlbum"
          >
            <svg class="star-icon" viewBox="0 0 24 24" aria-hidden="true">
              <polygon
                points="12,2.5 14.9,8.4 21.4,9.3 16.7,13.9 17.8,20.4 12,17.3 6.2,20.4 7.3,13.9 2.6,9.3 9.1,8.4"
                fill="#f5be4f"
                stroke="#9c6a12"
                stroke-width="1.8"
                stroke-linejoin="round"
              />
            </svg>
            <span class="album-count">{{ session.state.unlockedStickers.length }}/{{ STICKER_POOL_SIZE }}</span>
          </button>

          <button
            v-if="!session.state.settingsOpen && !session.state.masteredViewOpen"
            type="button"
            class="gear"
            :class="{ holding: settingsHolding }"
            aria-label="长按打开家长设置"
            data-open-settings
            @pointerdown="onSettingsPointerDown"
            @pointerup="onSettingsPointerEnd(true)"
            @pointerleave="onSettingsPointerEnd(false)"
            @pointercancel="onSettingsPointerEnd(false)"
            @contextmenu.prevent
            @keydown="onSettingsKeydown"
          >
            <span class="gear-fill" aria-hidden="true" />
            <svg class="gear-icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="2.1" />
              <path
                d="M12 2.8 V5.2 M12 18.8 V21.2 M2.8 12 H5.2 M18.8 12 H21.2 M5.5 5.5 L7.2 7.2 M16.8 16.8 L18.5 18.5 M18.5 5.5 L16.8 7.2 M7.2 16.8 L5.5 18.5"
                stroke="currentColor"
                stroke-width="2.1"
                stroke-linecap="round"
              />
            </svg>
            <span class="gear-text">{{ settingsHolding ? '按住...' : '设置' }}</span>
          </button>

          <p v-if="holdTipVisible && !session.state.settingsOpen" class="hold-tip" role="status" data-hold-tip>
            长按 1 秒打开家长设置
          </p>

          <update-popover
            v-if="
              !session.state.settingsOpen &&
              !session.state.masteredViewOpen &&
              versions.pending.value.length > 0
            "
            :pending="versions.pending.value"
            :updating="versions.updating.value"
            @update="versions.applyUpdate"
          />
        </div>
      </header>

      <!-- 可视化绘本玩法书签栏（5 大玩法一键直切，彻底区别于原下拉菜单） -->
      <play-switch
        v-if="!session.state.settingsOpen && !session.state.masteredViewOpen"
        class="play-dock"
        :value="session.state.activePlay"
        @change="session.switchPlay"
      />

      <!-- 今日小任务：3 个小目标从正常游戏中自动累计，集齐盖当日小印章 -->
      <daily-quest-bar
        v-if="!session.state.settingsOpen && !session.state.masteredViewOpen && session.state.daily"
        :quest="session.state.daily"
        :streak="session.dailyStreak.value"
        @tap="session.tapDailyTask"
      />

      <mastered-words-view
        v-if="session.state.masteredViewOpen"
        :mastered-ids="session.state.masteredIds"
        :focus-ids="session.state.focusIds"
        :correct-streaks="session.state.correctStreaks"
        :suggested-ids="session.suggestedMasteredIds.value"
        :show-pinyin="session.state.showPinyin"
        :back-label="session.state.masteredReturnTo === 'settings' ? '返回设置' : '返回游戏'"
        @close="session.closeMasteredView"
        @toggle="session.toggleMastered"
        @toggle-focus="session.toggleFocus"
        @clear-focus="session.clearAllFocus"
        @accept-suggested="session.markMasteredBatch"
        @batch-mastered="session.setMasteredBatch"
        @clear-all="session.clearAllMastered"
      />

      <parent-settings-view
        v-else-if="session.state.settingsOpen"
        :show-pinyin="session.state.showPinyin"
        :sound-enabled="session.state.soundEnabled"
        :voice-label="session.state.voiceLabel"
        :bank-scope="session.state.bankScope"
        :round-size="session.state.roundSize"
        :rest-minutes="session.state.restMinutes"
        :played-minutes="Math.floor(restReminder.playedSeconds.value / 60)"
        :mastered-count="session.state.masteredIds.length"
        :focus-count="session.state.focusIds.length"
        :total-learnable-count="totalLearnableCount"
        :suggested-count="session.suggestedMasteredIds.value.length"
        :review-ids="session.state.reviewIds"
        :review-stats="session.reviewStats.value"
        :due-review-ids="session.dueReviewList.value"
        :weekly-report="session.weeklyReport.value"
        :storage-message="session.state.storageMessage"
        :reset-confirming="session.state.resetConfirming"
        :build-version="versions.buildVersion"
        :pending="versions.pending.value"
        :history="versions.history.value"
        :updating="versions.updating.value"
        :show-install="install.showInstall.value"
        :install-kind="install.kind.value"
        :install-guide="install.guide.value"
        :install-busy="install.prompting.value"
        :export-backup="session.exportBackupCode"
        :import-backup="session.importBackupCode"
        @close="session.closeSettings"
        @pinyin="session.setShowPinyin"
        @sound="session.setSoundEnabled"
        @test-audio="session.testAudio"
        @scope="session.setBankScope"
        @round-size="session.setRoundSize"
        @rest-minutes="session.setRestMinutes"
        @open-mastered="session.openMasteredView('settings')"
        @focus-tricky="session.focusTrickyWords"
        @reset-ask="session.askReset"
        @reset-cancel="session.cancelReset"
        @reset-confirm="session.confirmReset"
        @update="versions.applyUpdate"
        @install="install.requestInstall"
      />

      <round-complete
        v-else-if="session.currentPhase.value === 'complete' && session.currentStickerId.value"
        :sticker-id="session.currentStickerId.value"
        :unlocked-count="session.state.unlockedStickers.length"
        :show-pinyin="session.state.showPinyin"
        @again="session.playAgain"
        @album="session.openAlbum"
        @speak-sticker="session.speakSticker"
      />

      <all-mastered-card
        v-else-if="session.currentPlayAllMastered.value"
        :play="session.state.activePlay"
        :bank-scope="session.state.bankScope"
        :mastered-count="session.state.masteredIds.length"
        @manage-mastered="session.openMasteredView('game')"
        @review-all="session.startReviewAllRound"
        @open-settings="session.openSettings"
      />

      <trace-view
        v-else-if="
          session.state.activePlay === 'trace' &&
          session.state.trace &&
          session.traceQuestion.value &&
          session.traceEntry.value
        "
        :question="session.traceQuestion.value"
        :entry="session.traceEntry.value"
        :completed-strokes="session.state.trace.completedStrokes"
        :index="session.state.trace.index"
        :total="session.state.trace.questions.length"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :speaking="session.state.speaking"
        :prompt-heard="session.state.promptHeard"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @stroke-done="session.completeTraceStroke"
        @stroke-retry="session.retryTraceStroke"
      />

      <picto-view
        v-else-if="
          session.state.activePlay === 'picto' &&
          session.state.picto &&
          session.pictoQuestion.value
        "
        :question="session.pictoQuestion.value"
        :index="session.state.picto.index"
        :total="session.state.picto.questions.length"
        :morph-shown="session.state.picto.morphShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-morph="session.togglePictoMorph"
        @pick="session.pickPictoCard"
      />

      <sand-view
        v-else-if="
          session.state.activePlay === 'sand' &&
          session.state.sand &&
          session.sandQuestion.value
        "
        :question="session.sandQuestion.value"
        :index="session.state.sand.index"
        :total="session.state.sand.questions.length"
        :hint-shown="session.state.sand.hintShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :speaking="session.state.speaking"
        :prompt-heard="session.state.promptHeard"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-hint="session.toggleSandHint"
        @brush="session.brushSand"
        @uncover="session.uncoverSandTile"
        @pick="session.pickSandTile"
      />

      <fish-view
        v-else-if="
          session.state.activePlay === 'fish' &&
          session.state.fish &&
          session.fishQuestion.value
        "
        :question="session.fishQuestion.value"
        :index="session.state.fish.index"
        :total="session.state.fish.questions.length"
        :hint-shown="session.state.fish.hintShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :speaking="session.state.speaking"
        :prompt-heard="session.state.promptHeard"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-hint="session.toggleFishHint"
        @hook="session.hookFish"
        @pick="session.pickFish"
      />

      <market-view
        v-else-if="
          session.state.activePlay === 'market' &&
          session.state.market &&
          session.marketQuestion.value &&
          session.marketPhrase.value
        "
        :question="session.marketQuestion.value"
        :phrase="session.marketPhrase.value"
        :basket="session.state.market.basket"
        :index="session.state.market.index"
        :total="session.state.market.questions.length"
        :hint-shown="session.state.market.hintShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-hint="session.toggleMarketHint"
        @tap-shelf="session.tapShelfTile"
        @remove-slot="session.removeBasketSlot"
        @submit="session.submitMarketBasket"
      />

      <story-view
        v-else-if="
          session.state.activePlay === 'story' &&
          session.state.story &&
          session.storyQuestion.value &&
          session.storySentence.value
        "
        :question="session.storyQuestion.value"
        :sentence="session.storySentence.value"
        :index="session.state.story.index"
        :total="session.state.story.questions.length"
        :hint-shown="session.state.story.hintShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :speaking="session.state.speaking"
        :prompt-heard="session.state.promptHeard"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-hint="session.toggleStoryHint"
        @tap-token="session.speakStoryToken"
        @pick="session.pickStoryOption"
      />
    </main>

    <sticker-album
      v-if="session.state.albumOpen"
      :unlocked="session.state.unlockedStickers"
      :mastered-ids="session.state.masteredIds"
      :stamp-days="session.state.stampDays"
      :today="session.today()"
      :show-pinyin="session.state.showPinyin"
      @close="session.closeAlbum"
      @speak="session.speakSticker"
    />

    <daily-stamp-card
      v-if="session.state.dailyCelebrate && session.state.daily && !session.state.resting"
      :day="session.state.daily.day"
      :streak="session.dailyStreak.value"
      :stamp-days="session.state.stampDays"
      @close="session.dismissDailyCelebrate"
    />

    <rest-break
      v-if="session.state.resting"
      :played-minutes="session.state.restMinutes"
      @done="restReminder.completeBreak(true)"
      @skip="restReminder.completeBreak(false)"
    />
  </div>
</template>

<style scoped>
.page {
  position: relative;
  min-height: 100dvh;
  display: grid;
  justify-items: center;
  align-content: start;
  overflow-x: clip;
}

.ink-landscape {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: min(210px, 28vh);
  pointer-events: none;
  z-index: 0;
}

.shell {
  position: relative;
  z-index: 1;
  width: min(29.5rem, 100%);
  padding: max(10px, env(safe-area-inset-top)) 14px max(20px, env(safe-area-inset-bottom));
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.brand-lockup {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.seal-stamp {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 11px;
  background: linear-gradient(155deg, #e56a58 0%, #c84b3b 100%);
  border: 1.5px solid #9c3428;
  box-shadow:
    inset 0 1px 0 rgba(255, 240, 232, 0.4),
    0 3px 8px rgba(200, 75, 59, 0.28);
  font-family: var(--font-hanzi);
  font-size: 1.28rem;
  font-weight: 800;
  color: #fffdf8;
  line-height: 1;
  transform: rotate(-4deg);
}

.brand-copy {
  display: grid;
  gap: 1px;
  min-width: 0;
}

.brand-title {
  margin: 0;
  font-family: var(--font-hanzi);
  font-size: 1.38rem;
  font-weight: 800;
  color: var(--ink);
  letter-spacing: 0.04em;
  line-height: 1.1;
}

.brand-sub {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--muted);
  letter-spacing: 0.06em;
  line-height: 1.1;
}

.play-dock {
  margin-bottom: 10px;
}

.gear-wrap {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 7px;
}

.album-trigger {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 42px;
  padding: 5px 11px 6px 9px;
  border: 1.8px solid var(--line-paper);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffefb 0%, #f3f7f2 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.84rem;
  font-weight: 800;
  color: var(--ink);
}

.album-trigger:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #bfd3cc;
}

.star-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.album-count {
  font-variant-numeric: tabular-nums;
  color: var(--gold-dark);
}

.gear {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 42px;
  padding: 5px 13px 6px 10px;
  border: 1.8px solid var(--line-paper);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffefb 0%, #f0f6f3 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.92rem;
  font-weight: 800;
  color: var(--ink);
  user-select: none;
  -webkit-user-select: none;
}

.gear:active {
  transform: translateY(1px);
}

.gear.holding {
  border-color: var(--teal);
  color: var(--teal-dark);
}

.gear-fill {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(72, 169, 155, 0.28) 0%, rgba(47, 139, 126, 0.45) 100%);
  transform-origin: left center;
  transform: scaleX(0);
  pointer-events: none;
}

.gear.holding .gear-fill {
  animation: gear-hold-fill 1s linear forwards;
}

.gear-icon,
.gear-text {
  position: relative;
  z-index: 1;
}

.gear-icon {
  width: 17px;
  height: 17px;
  color: var(--teal-dark);
  flex-shrink: 0;
}

.hold-tip {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 45;
  margin: 0;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1.5px solid #93c8be;
  background: rgba(252, 251, 246, 0.96);
  box-shadow: 0 6px 16px rgba(34, 62, 58, 0.16);
  font-size: 0.78rem;
  font-weight: 800;
  color: var(--teal-dark);
  white-space: nowrap;
  pointer-events: none;
  animation: tip-pop 0.22s ease;
}

@keyframes gear-hold-fill {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@keyframes tip-pop {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-height: 680px) {
  .shell {
    padding-top: max(6px, env(safe-area-inset-top));
    padding-bottom: max(10px, env(safe-area-inset-bottom));
  }

  .top {
    margin-bottom: 6px;
  }

  .play-dock {
    margin-bottom: 6px;
  }

  .seal-stamp {
    width: 34px;
    height: 34px;
    font-size: 1.15rem;
  }

  .brand-title {
    font-size: 1.24rem;
  }

  .album-trigger,
  .gear {
    min-height: 38px;
    font-size: 0.84rem;
  }
}

@media (min-width: 760px) and (orientation: landscape) {
  .shell {
    width: min(50rem, 96vw);
  }
}
</style>
