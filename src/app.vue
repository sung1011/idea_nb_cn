<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import playSwitch from './components/playSwitch.vue'
import roundComplete from './components/roundComplete.vue'
import stickerAlbum from './components/stickerAlbum.vue'
import updatePopover from './components/updatePopover.vue'
import { useAppVersions } from './composables/useAppVersions'
import { useInstallPrompt } from './composables/useInstallPrompt'
import { ROUND_SIZE } from './logic/playKind'
import { createAppSession, type AppSession } from './session/appSession'
import blocksView from './views/blocksView.vue'
import dinoView from './views/dinoView.vue'
import fishView from './views/fishView.vue'
import marketView from './views/marketView.vue'
import orchardView from './views/orchardView.vue'
import parentSettingsView from './views/parentSettingsView.vue'
import pictoView from './views/pictoView.vue'
import sandView from './views/sandView.vue'
import traceView from './views/traceView.vue'
import wheelView from './views/wheelView.vue'

const props = defineProps<{
  session?: AppSession
}>()

const session = props.session ?? createAppSession()
const versions = useAppVersions()
const install = useInstallPrompt()

function onKeydown(event: KeyboardEvent) {
  session.handleKeydown(event)
}

function onFirstGesture() {
  session.unlockAudio()
}

function onBackdropClick(event: MouseEvent) {
  if (!session.state.settingsOpen) return
  if (event.target === event.currentTarget) {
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
        <p v-if="session.state.settingsOpen" class="brand" data-settings-title>设置</p>
        <play-switch v-else :value="session.state.activePlay" @change="session.switchPlay" />

        <div class="gear-wrap">
          <button
            v-if="!session.state.settingsOpen"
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
            v-if="!session.state.settingsOpen"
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
            v-if="!session.state.settingsOpen && versions.pending.value.length > 0"
            :pending="versions.pending.value"
            :updating="versions.updating.value"
            @update="versions.applyUpdate"
          />
        </div>
      </header>

      <parent-settings-view
        v-if="session.state.settingsOpen"
        :show-pinyin="session.state.showPinyin"
        :sound-enabled="session.state.soundEnabled"
        :voice-label="session.state.voiceLabel"
        :bank-scope="session.state.bankScope"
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

      <orchard-view
        v-else-if="
          session.state.activePlay === 'orchard' &&
          session.state.orchard &&
          session.orchardQuestion.value
        "
        :question="session.orchardQuestion.value"
        :index="session.state.orchard.index"
        :total="ROUND_SIZE"
        :hint-shown="session.state.orchard.hintShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :speaking="session.state.speaking"
        :prompt-heard="session.state.promptHeard"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-hint="session.toggleOrchardHint"
        @pick="session.pickOrchardFruit"
      />

      <dino-view
        v-else-if="
          session.state.activePlay === 'dino' &&
          session.state.dino &&
          session.dinoQuestion.value
        "
        :question="session.dinoQuestion.value"
        :index="session.state.dino.index"
        :total="ROUND_SIZE"
        :hint-shown="session.state.dino.hintShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :speaking="session.state.speaking"
        :prompt-heard="session.state.promptHeard"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-hint="session.toggleDinoHint"
        @grab="session.grabDinoCookie"
        @pick="session.pickDinoCookie"
      />

      <sand-view
        v-else-if="
          session.state.activePlay === 'sand' &&
          session.state.sand &&
          session.sandQuestion.value
        "
        :question="session.sandQuestion.value"
        :index="session.state.sand.index"
        :total="ROUND_SIZE"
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
        :total="ROUND_SIZE"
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

      <wheel-view
        v-else-if="
          session.state.activePlay === 'wheel' &&
          session.state.wheel &&
          session.wheelQuestion.value &&
          session.wheelTarget.value
        "
        :question="session.wheelQuestion.value"
        :target="session.wheelTarget.value"
        :left-index="session.state.wheel.leftIndex"
        :right-index="session.state.wheel.rightIndex"
        :index="session.state.wheel.index"
        :total="ROUND_SIZE"
        :hint-shown="session.state.wheel.hintShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :speaking="session.state.speaking"
        :prompt-heard="session.state.promptHeard"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-hint="session.toggleWheelHint"
        @step-left="session.stepWheelLeft"
        @step-right="session.stepWheelRight"
        @pull="session.pullWheelLever"
      />

      <blocks-view
        v-else-if="
          session.state.activePlay === 'blocks' &&
          session.state.blocks &&
          session.blocksQuestion.value &&
          session.blocksCompound.value
        "
        :question="session.blocksQuestion.value"
        :compound="session.blocksCompound.value"
        :slots="session.state.blocks.slots"
        :index="session.state.blocks.index"
        :total="ROUND_SIZE"
        :hint-shown="session.state.blocks.hintShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :speaking="session.state.speaking"
        :prompt-heard="session.state.promptHeard"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-hint="session.toggleBlocksHint"
        @place-part="session.placeBlockPart"
        @tap-tray-part="session.tapTrayPart"
        @remove-slot="session.removeBlockSlot"
        @submit="session.submitBlocks"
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
        :total="ROUND_SIZE"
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
        :total="ROUND_SIZE"
        :morph-shown="session.state.picto.morphShown"
        :show-pinyin="session.state.showPinyin"
        :busy="session.state.busy"
        :feedback="session.state.feedback"
        @speak="session.speakCurrentPrompt(true)"
        @toggle-morph="session.togglePictoMorph"
        @pick="session.pickPictoCard"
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
        :total="ROUND_SIZE"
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
