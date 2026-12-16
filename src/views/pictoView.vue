<script setup lang="ts">
import { computed } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import progressLabel from '../components/progressLabel.vue'
import { getHanziById, type HanziEntry } from '../data/hanziBank'
import type { PictoQuestion } from '../logic/pictoProblem'
import type { TransientFeedback } from '../session/appSession'

const props = defineProps<{
  question: PictoQuestion
  index: number
  total: number
  morphShown: boolean
  showPinyin: boolean
  busy: boolean
  feedback: TransientFeedback
}>()

const emit = defineEmits<{
  speak: []
  toggleMorph: []
  pick: [hanziId: string]
}>()

const target = computed<HanziEntry | undefined>(() => getHanziById(props.question.targetId))

const options = computed<HanziEntry[]>(() =>
  props.question.optionIds
    .map((id) => getHanziById(id))
    .filter((entry): entry is HanziEntry => entry !== undefined),
)
</script>

<template>
  <section class="picto" data-view="picto">
    <progress-label :index="index" :total="total" />

    <div class="layout">
      <!-- 魔术窗主画框 -->
      <div class="window-col">
        <div class="window-frame" :class="{ solved: feedback.mood === 'correct' }">
          <button
            type="button"
            class="window-pane"
            aria-label="点图画听一听"
            data-picto-window
            @click="emit('speak')"
          >
            <div v-if="target" class="art-box">
              <hanzi-art
                :hanzi-id="target.id"
                :show-morph="morphShown || feedback.mood === 'correct'"
              />
            </div>
            <span v-if="feedback.mood === 'correct'" class="win-check" aria-hidden="true">✓</span>
          </button>

          <div class="window-sill">
            <button type="button" class="pill-btn speak-pill" data-picto-speak @click="emit('speak')">
              <span aria-hidden="true">🔊</span>
              <span>听声音</span>
            </button>
            <button
              type="button"
              class="pill-btn morph-pill"
              :class="{ active: morphShown }"
              :aria-pressed="morphShown"
              data-picto-morph-btn
              @click="emit('toggleMorph')"
            >
              <span aria-hidden="true">✨</span>
              <span>{{ morphShown ? '看回图画' : '变一变' }}</span>
            </button>
          </div>
        </div>

        <p
          class="story-bar"
          :class="feedback.mood"
          role="status"
          aria-live="polite"
          data-picto-story
        >
          <template v-if="feedback.mood === 'correct'">🌟 {{ feedback.note }} 🌟</template>
          <template v-else-if="feedback.mood === 'wrong'">{{ feedback.note }}，再看看画吧</template>
          <template v-else-if="morphShown && target?.pictoHint">{{ target.pictoHint }}</template>
          <template v-else>看看图画，猜猜它变成了哪个字？</template>
        </p>
      </div>

      <!-- 4 块木质字牌 -->
      <div class="tile-grid">
        <button
          v-for="item in options"
          :key="item.id"
          type="button"
          class="wood-tile"
          :class="{
            correct: feedback.mood === 'correct' && feedback.pickedId === item.id,
            wrong: feedback.mood === 'wrong' && feedback.pickedId === item.id,
          }"
          :disabled="busy"
          :data-picto-option="item.id"
          @click="emit('pick', item.id)"
        >
          <hanzi-text
            :char="item.char"
            :pinyin="item.pinyin"
            :show-pinyin="showPinyin"
            size="xl"
          />
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.picto {
  display: grid;
  gap: 10px;
}

.layout {
  display: grid;
  gap: 12px;
}

.window-col {
  display: grid;
  gap: 8px;
}

.window-frame {
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 14px 14px 12px;
  border: 3px solid var(--line);
  border-radius: 36px 36px 24px 24px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(176, 127, 74, 0.08) 0px,
      rgba(176, 127, 74, 0.08) 2px,
      transparent 2px,
      transparent 16px
    ),
    linear-gradient(180deg, #f8e4c1 0%, #e7c593 100%);
  box-shadow: var(--bevel-wood);
}

.window-frame.solved {
  box-shadow:
    0 0 0 4px rgba(62, 184, 169, 0.55),
    var(--bevel-wood);
}

.window-pane {
  position: relative;
  width: min(14.5rem, 62vw);
  aspect-ratio: 1.05;
  max-height: 204px;
  display: grid;
  place-items: center;
  padding: 12px;
  border: 3px solid var(--line);
  border-radius: 999px 999px 28px 28px;
  background: radial-gradient(circle at 50% 38%, #fffef9 0%, #fff3dc 72%, #f8e4be 100%);
  box-shadow:
    inset 0 4px 10px rgba(156, 111, 65, 0.18),
    0 3px 0 rgba(255, 255, 255, 0.72);
}

.window-pane:active {
  transform: scale(0.985);
}

.art-box {
  width: 148px;
  height: 148px;
}

.win-check {
  position: absolute;
  bottom: 10px;
  right: 12px;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2.5px solid var(--line);
  background: #2a9d8f;
  color: #fffdf8;
  font-size: 1.35rem;
  font-weight: 900;
}

.window-sill {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
}

.pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 6px 16px 8px;
  border: 2.5px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffdf9 0%, #f7e6cb 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #9f7952;
  font-size: 0.95rem;
  font-weight: 800;
}

.pill-btn:active {
  transform: translateY(2px);
}

.morph-pill.active {
  background: linear-gradient(180deg, #3eb8a9 0%, #269284 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.story-bar {
  margin: 0;
  min-height: 2rem;
  padding: 6px 14px;
  border-radius: 16px;
  text-align: center;
  font-size: 0.93rem;
  font-weight: 800;
  color: var(--muted);
  background: rgba(255, 253, 248, 0.78);
  border: 2px solid rgba(59, 42, 26, 0.14);
}

.story-bar.correct {
  color: var(--teal-dark);
  background: #e1f8f4;
  border-color: var(--teal);
}

.story-bar.wrong {
  color: var(--coral-dark);
  background: #ffefe8;
  border-color: var(--coral);
}

.tile-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.wood-tile {
  display: grid;
  place-items: center;
  min-height: 112px;
  padding: 10px;
  border: 3px solid var(--line);
  border-radius: 24px;
  background:
    linear-gradient(180deg, #fffdf8 0%, #f9ebd3 78%, #eed5ae 100%);
  box-shadow: var(--bevel-wood);
}

.wood-tile:active:not(:disabled) {
  transform: translateY(3px);
  box-shadow:
    inset 0 2px 0 rgba(255, 253, 248, 0.7),
    0 2px 0 #9c6f41;
}

.wood-tile.correct {
  background: linear-gradient(180deg, #e7fbf7 0%, #b9efe5 100%);
  border-color: var(--teal-dark);
  box-shadow:
    0 0 0 3px rgba(62, 184, 169, 0.45),
    0 5px 0 #1b6b61;
  animation: tile-hop 0.48s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.wood-tile.wrong {
  background: linear-gradient(180deg, #fff5f0 0%, #fbdad0 100%);
  animation: tile-shake 0.45s ease;
}

@keyframes tile-hop {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.07) translateY(-4px);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes tile-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-7px);
  }
  55% {
    transform: translateX(7px);
  }
  80% {
    transform: translateX(-4px);
  }
}

@media (max-height: 680px) {
  .window-pane {
    max-height: 158px;
  }

  .art-box {
    width: 118px;
    height: 118px;
  }

  .wood-tile {
    min-height: 92px;
  }
}

@media (min-width: 760px) and (orientation: landscape) {
  .layout {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    align-items: center;
    gap: 18px;
  }

  .wood-tile {
    min-height: 132px;
  }
}
</style>
