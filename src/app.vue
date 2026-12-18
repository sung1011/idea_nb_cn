<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import allMasteredCard from './components/allMasteredCard.vue'
import playSwitch from './components/playSwitch.vue'
import roundComplete from './components/roundComplete.vue'
import stickerAlbum from './components/stickerAlbum.vue'
import updatePopover from './components/updatePopover.vue'
import { useAppVersions } from './composables/useAppVersions'
import { useInstallPrompt } from './composables/useInstallPrompt'
import { ALL_LEARNABLE_CHARS } from './data/masteryCatalog'
import { createAppSession, type AppSession } from './session/appSession'
import fishView from './views/fishView.vue'
import marketView from './views/marketView.vue'
import masteredWordsView from './views/masteredWordsView.vue'
import parentSettingsView from './views/parentSettingsView.vue'
import pictoView from './views/pictoView.vue'
import sandView from './views/sandView.vue'
import traceView from './views/traceView.vue'

const props = defineProps<{
  session?: AppSession
}>()

const session = props.session ?? createAppSession()
const versions = useAppVersions()
const install = useInstallPrompt()

const totalLearnableCount = ALL_LEARNABLE_CHARS.length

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

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('pointerdown', onFirstGesture, { passive: true })
  window.addEventListener('touchstart', onFirstGesture, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('pointerdown', onFirstGesture)
  window.removeEventListener('touchstart', onFirstGesture)
  if (!props.session) session.dispose()
})
</script>

<template>
  <div class="page" @click="onBackdropClick">
    <main class="shell">
      <header class="top">
        <p v-if="session.state.masteredViewOpen" class="brand" data-mastered-title>已学会的字</p>
        <p v-else-if="session.state.settingsOpen" class="brand" data-settings-title>设置</p>
        <play-switch v-else :value="session.state.activePlay" @change="session.switchPlay" />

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
                fill="#f6c453"
                stroke="#3b2a1a"
                stroke-width="2"
                stroke-linejoin="round"
              />
            </svg>
          </button>

          <button
            v-if="!session.state.settingsOpen && !session.state.masteredViewOpen"
            type="button"
            class="gear"
            aria-label="设置"
            data-open-settings
            @click="session.openSettings"
          >
            <svg class="gear-icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="3.4" fill="none" stroke="#3b2a1a" stroke-width="2.2" />
              <path
                d="M12 2.8 V5.2 M12 18.8 V21.2 M2.8 12 H5.2 M18.8 12 H21.2 M5.5 5.5 L7.2 7.2 M16.8 16.8 L18.5 18.5 M18.5 5.5 L16.8 7.2 M7.2 16.8 L5.5 18.5"
                stroke="#3b2a1a"
                stroke-width="2.2"
                stroke-linecap="round"
              />
            </svg>
            <span>设置</span>
          </button>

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

      <mastered-words-view
        v-if="session.state.masteredViewOpen"
        :mastered-ids="session.state.masteredIds"
        :correct-streaks="session.state.correctStreaks"
        :suggested-ids="session.suggestedMasteredIds.value"
        :show-pinyin="session.state.showPinyin"
        :back-label="session.state.masteredReturnTo === 'settings' ? '返回设置' : '返回游戏'"
        @close="session.closeMasteredView"
        @toggle="session.toggleMastered"
        @accept-suggested="session.markMasteredBatch"
        @clear-all="session.clearAllMastered"
      />

      <parent-settings-view
        v-else-if="session.state.settingsOpen"
        :show-pinyin="session.state.showPinyin"
        :sound-enabled="session.state.soundEnabled"
        :voice-label="session.state.voiceLabel"
        :bank-scope="session.state.bankScope"
        :mastered-count="session.state.masteredIds.length"
        :total-learnable-count="totalLearnableCount"
        :suggested-count="session.suggestedMasteredIds.value.length"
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
        @close="session.closeSettings"
        @pinyin="session.setShowPinyin"
        @sound="session.setSoundEnabled"
        @test-audio="session.testAudio"
        @scope="session.setBankScope"
        @open-mastered="session.openMasteredView('settings')"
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
    </main>

    <sticker-album
      v-if="session.state.albumOpen"
      :unlocked="session.state.unlockedStickers"
      :show-pinyin="session.state.showPinyin"
      @close="session.closeAlbum"
      @speak="session.speakSticker"
    />
  </div>
</template>

<style scoped>
.page {
  min-height: 100dvh;
  display: grid;
  justify-items: center;
  align-content: start;
}

.shell {
  width: min(29rem, 100%);
  padding: max(12px, env(safe-area-inset-top)) 14px max(18px, env(safe-area-inset-bottom));
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.brand {
  margin: 0;
  display: inline-flex;
  align-items: center;
  min-height: 46px;
  padding: 6px 18px;
  border: 2.5px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #fff9ef 0%, #f2dec0 100%);
  box-shadow: inset 0 2px 0 #ffffff, 0 3px 0 #b18a61;
  font-size: 1.15rem;
  font-weight: 800;
}

.gear-wrap {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.album-trigger {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  padding: 0;
  border: 2.5px solid var(--line);
  border-radius: 50%;
  background: linear-gradient(180deg, #fffdf9 0%, #f6e4c8 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    inset 0 -2px 0 #e5caa3,
    0 4px 0 #9f7952,
    0 6px 12px rgba(59, 42, 26, 0.1);
}

.album-trigger:active {
  transform: translateY(2px);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 2px 0 #9f7952;
}

.star-icon {
  width: 24px;
  height: 24px;
}

.gear {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 50px;
  min-width: 56px;
  padding: 6px 15px 8px 12px;
  border: 2.5px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffdf9 0%, #f6e4c8 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    inset 0 -2px 0 #e5caa3,
    0 4px 0 #9f7952,
    0 6px 12px rgba(59, 42, 26, 0.1);
  font-size: 1.02rem;
  font-weight: 800;
}

.gear:active {
  transform: translateY(2px);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 2px 0 #9f7952;
}

.gear-icon {
  width: 19px;
  height: 19px;
  flex-shrink: 0;
}

@media (max-height: 680px) {
  .shell {
    padding-top: max(6px, env(safe-area-inset-top));
    padding-bottom: max(8px, env(safe-area-inset-bottom));
  }

  .top {
    margin-bottom: 5px;
  }

  .album-trigger {
    width: 42px;
    height: 42px;
  }

  .gear {
    min-height: 42px;
    padding: 4px 12px 6px 10px;
    font-size: 0.94rem;
  }
}

@media (min-width: 760px) and (orientation: landscape) {
  .shell {
    width: min(50rem, 96vw);
  }
}
</style>
