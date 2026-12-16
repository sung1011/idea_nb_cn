<script setup lang="ts">
import { computed } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import progressLabel from '../components/progressLabel.vue'
import { getHanziById, type HanziEntry } from '../data/hanziBank'
import type { OrchardQuestion } from '../logic/orchardProblem'
import type { TransientFeedback } from '../session/appSession'

const props = defineProps<{
  question: OrchardQuestion
  index: number
  total: number
  hintShown: boolean
  showPinyin: boolean
  busy: boolean
  speaking?: boolean
  promptHeard?: boolean
  feedback: TransientFeedback
}>()

const emit = defineEmits<{
  speak: []
  toggleHint: []
  pick: [hanziId: string]
}>()

const target = computed<HanziEntry | undefined>(() => getHanziById(props.question.targetId))

const options = computed<HanziEntry[]>(() =>
  props.question.optionIds
    .map((id) => getHanziById(id))
    .filter((entry): entry is HanziEntry => entry !== undefined),
)

const FRUIT_THEMES = ['apple', 'peach', 'amber', 'berry'] as const
</script>

<template>
  <section class="orchard" data-view="orchard">
    <progress-label :index="index" :total="total" />

    <div class="board">
      <!-- 顶部 / 左侧：听声音木牌 + 按需看图提示 -->
      <div class="cue-panel">
        <div class="signboard">
          <button
            type="button"
            class="speaker-btn"
            :class="{
              speaking: speaking,
              invite: !promptHeard && !speaking,
            }"
            aria-label="再听一遍题目"
            data-speak-btn
            @click="emit('speak')"
          >
            <svg class="speaker-svg" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="28" fill="#2a9d8f" stroke="#3b2a1a" stroke-width="3" />
              <path
                d="M19 26 H27 L37 18 V46 L27 38 H19 Z"
                fill="#fffdf8"
                stroke="#3b2a1a"
                stroke-width="2.6"
                stroke-linejoin="round"
              />
              <path
                d="M42 25 Q48 32 42 39"
                fill="none"
                stroke="#fffdf8"
                stroke-width="3.2"
                stroke-linecap="round"
              />
              <path
                d="M47 20 Q56 32 47 44"
                fill="none"
                stroke="#ffd166"
                stroke-width="3"
                stroke-linecap="round"
              />
            </svg>
            <span class="speaker-label">{{ speaking ? '正在朗读...' : '点我听声音' }}</span>
          </button>

          <button
            type="button"
            class="hint-btn"
            :class="{ active: hintShown }"
            :aria-pressed="hintShown"
            data-orchard-hint-btn
            @click="emit('toggleHint')"
          >
            <span aria-hidden="true">🖼️</span>
            <span>{{ hintShown ? '收起图画' : '看图提示' }}</span>
          </button>
        </div>

        <div v-if="hintShown && target" class="hint-card" data-orchard-hint-card>
          <div class="hint-art">
            <hanzi-art :hanzi-id="target.id" />
          </div>
          <p class="hint-caption">听一听，找到它的果子！</p>
        </div>

        <p
          class="feedback-bar"
          :class="feedback.mood"
          role="status"
          aria-live="polite"
          data-feedback-note
        >
          <template v-if="feedback.mood === 'correct'">✨ {{ feedback.note }} ✨</template>
          <template v-else-if="feedback.mood === 'wrong'">{{ feedback.note }}</template>
          <template v-else>听听声音，摘下正确的果子吧</template>
        </p>
      </div>

      <!-- 主果树舞台：4 颗立体字果 -->
      <div class="canopy-stage">
        <div class="canopy-bg" aria-hidden="true">
          <span class="leaf-puff p1" />
          <span class="leaf-puff p2" />
          <span class="leaf-puff p3" />
        </div>

        <div class="fruit-grid">
          <button
            v-for="(item, idx) in options"
            :key="item.id"
            type="button"
            class="fruit-tile"
            :class="[
              `fruit-${FRUIT_THEMES[idx % FRUIT_THEMES.length]}`,
              {
                correct: feedback.mood === 'correct' && feedback.pickedId === item.id,
                wrong: feedback.mood === 'wrong' && feedback.pickedId === item.id,
              },
            ]"
            :disabled="busy"
            :data-fruit-option="item.id"
            @click="emit('pick', item.id)"
          >
            <span class="stem" aria-hidden="true" />
            <span class="leaf" aria-hidden="true" />
            <span class="medallion">
              <hanzi-text
                :char="item.char"
                :pinyin="item.pinyin"
                :show-pinyin="showPinyin"
                size="lg"
              />
            </span>
            <span
              v-if="feedback.mood === 'correct' && feedback.pickedId === item.id"
              class="badge ok"
              aria-hidden="true"
            >
              ✓
            </span>
          </button>
        </div>

        <div class="basket-base" aria-hidden="true">
          <div class="trunk" />
          <div class="woven-basket">
            <span class="basket-rim" />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.orchard {
  display: grid;
  gap: 10px;
}

.board {
  display: grid;
  gap: 12px;
}

.cue-panel {
  display: grid;
  gap: 8px;
}

.signboard {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border: 2.8px solid var(--line);
  border-radius: 22px;
  background: linear-gradient(180deg, #fffdf8 0%, #f5e2c2 100%);
  box-shadow: var(--bevel-wood);
}

.speaker-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 14px 4px 4px;
  border: 2.5px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffdf9 0%, #e4f7f4 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #1f746a;
  font-weight: 800;
  color: var(--teal-dark);
}

.speaker-btn:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #1f746a;
}

.speaker-btn.invite {
  animation: speaker-invite 1.8s ease-in-out infinite;
}

.speaker-btn.speaking {
  background: linear-gradient(180deg, #dcf8f3 0%, #b5ece3 100%);
  box-shadow:
    0 0 0 4px rgba(42, 157, 143, 0.35),
    0 3px 0 #1f746a;
}

@keyframes speaker-invite {
  0%,
  100% {
    box-shadow:
      0 0 0 0 rgba(42, 157, 143, 0.45),
      inset 0 2px 0 #ffffff,
      0 3px 0 #1f746a;
  }
  50% {
    box-shadow:
      0 0 0 7px rgba(42, 157, 143, 0),
      inset 0 2px 0 #ffffff,
      0 3px 0 #1f746a;
  }
}

.speaker-svg {
  width: 44px;
  height: 44px;
  display: block;
  flex-shrink: 0;
}

.speaker-label {
  font-size: 1rem;
  white-space: nowrap;
}

.hint-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 48px;
  padding: 6px 14px 8px;
  border: 2.5px solid var(--line);
  border-radius: 16px;
  background: linear-gradient(180deg, #fffdf8 0%, #f6e4c8 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #9f7952;
  font-size: 0.94rem;
  font-weight: 800;
  white-space: nowrap;
}

.hint-btn.active {
  background: linear-gradient(180deg, #ffe7b3 0%, #f5be6b 100%);
  box-shadow:
    inset 0 2px 0 #fffdf8,
    0 3px 0 #b87c35;
}

.hint-btn:active {
  transform: translateY(2px);
}

.hint-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 8px 14px;
  border: 2.5px solid var(--line);
  border-radius: 20px;
  background: radial-gradient(circle at 50% 40%, #fffef9 0%, #fcebd0 100%);
  box-shadow: var(--bevel-paper);
  animation: fade-pop 0.25s ease;
}

.hint-art {
  width: 78px;
  height: 78px;
  flex-shrink: 0;
}

.hint-caption {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--muted);
}

.feedback-bar {
  margin: 0;
  min-height: 2rem;
  padding: 5px 14px;
  border-radius: 999px;
  text-align: center;
  font-size: 0.94rem;
  font-weight: 800;
  color: var(--muted);
  background: rgba(255, 253, 248, 0.72);
  border: 2px solid rgba(59, 42, 26, 0.12);
}

.feedback-bar.correct {
  color: var(--teal-dark);
  background: #e1f8f4;
  border-color: var(--teal);
}

.feedback-bar.wrong {
  color: var(--coral-dark);
  background: #ffefe8;
  border-color: var(--coral);
}

.canopy-stage {
  position: relative;
  padding: 18px 16px 0;
  border: 3px solid var(--line);
  border-radius: 30px;
  background: linear-gradient(180deg, #d7f0c7 0%, #a5dc94 62%, #86c77a 100%);
  box-shadow:
    inset 0 4px 0 rgba(255, 255, 255, 0.58),
    inset 0 -8px 0 rgba(64, 126, 58, 0.22),
    0 6px 0 #5b874e,
    0 12px 24px rgba(59, 42, 26, 0.14);
  overflow: hidden;
}

.canopy-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.leaf-puff {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
}

.leaf-puff.p1 {
  width: 120px;
  height: 120px;
  top: -36px;
  left: -24px;
}

.leaf-puff.p2 {
  width: 140px;
  height: 140px;
  top: -48px;
  right: -28px;
}

.leaf-puff.p3 {
  width: 96px;
  height: 96px;
  bottom: 24px;
  left: 42%;
}

.fruit-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  justify-items: center;
  gap: 18px 16px;
  max-width: 22rem;
  margin: 0 auto 14px;
}

.fruit-tile {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  max-width: 144px;
  min-height: 126px;
  padding: 12px;
  border: 3px solid var(--line);
  border-radius: 46% 46% 49% 49% / 44% 44% 52% 52%;
  box-shadow:
    inset 0 4px 0 rgba(255, 255, 255, 0.48),
    inset 0 -5px 0 rgba(59, 42, 26, 0.16),
    0 6px 0 rgba(59, 42, 26, 0.28);
}

.fruit-tile:active:not(:disabled) {
  transform: translateY(3px) scale(0.98);
}

.fruit-apple {
  background: radial-gradient(circle at 32% 24%, #ff9982 0%, #e76f51 70%, #cf573a 100%);
}

.fruit-peach {
  background: radial-gradient(circle at 32% 24%, #ffe599 0%, #f4a261 72%, #d9823d 100%);
}

.fruit-amber {
  background: radial-gradient(circle at 32% 24%, #ffdf80 0%, #ebae38 72%, #c98c1e 100%);
}

.fruit-berry {
  background: radial-gradient(circle at 32% 24%, #ffa8be 0%, #e26d88 72%, #c24c68 100%);
}

.stem {
  position: absolute;
  top: -10px;
  left: 50%;
  width: 6px;
  height: 14px;
  transform: translateX(-50%) rotate(-8deg);
  border-radius: 4px;
  background: #6f4628;
  border: 2px solid var(--line);
}

.leaf {
  position: absolute;
  top: -11px;
  left: calc(50% + 4px);
  width: 20px;
  height: 12px;
  border-radius: 12px 2px 12px 2px;
  background: #6ab570;
  border: 2px solid var(--line);
  transform: rotate(-16deg);
}

.medallion {
  display: grid;
  place-items: center;
  width: 90px;
  height: 90px;
  border-radius: 50%;
  border: 2.5px solid var(--line);
  background: radial-gradient(circle at 50% 35%, #fffef9 0%, #faebd2 100%);
  box-shadow: inset 0 2px 0 #ffffff, 0 2px 6px rgba(59, 42, 26, 0.14);
}

.fruit-tile.correct {
  animation: fruit-win 0.55s cubic-bezier(0.22, 1.35, 0.36, 1);
  box-shadow:
    0 0 0 4px #68e0cf,
    0 6px 0 #1b6b61;
}

.fruit-tile.wrong {
  animation: fruit-wiggle 0.45s ease;
}

.badge.ok {
  position: absolute;
  top: 6px;
  right: 8px;
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2.4px solid var(--line);
  background: #2a9d8f;
  color: #fffdf8;
  font-size: 1.15rem;
  font-weight: 900;
}

.basket-base {
  position: relative;
  height: 34px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.trunk {
  position: absolute;
  bottom: 0;
  width: 68px;
  height: 34px;
  background: linear-gradient(90deg, #9b683b 0%, #ba8350 48%, #8f5e34 100%);
  border-left: 3px solid var(--line);
  border-right: 3px solid var(--line);
}

.woven-basket {
  position: relative;
  z-index: 1;
  width: 112px;
  height: 22px;
  border-radius: 8px 8px 0 0;
  border: 2.8px solid var(--line);
  border-bottom: 0;
  background: repeating-linear-gradient(
    90deg,
    #e6bc84 0px,
    #e6bc84 10px,
    #cf9e63 10px,
    #cf9e63 18px
  );
}

.basket-rim {
  position: absolute;
  top: -5px;
  left: -6px;
  right: -6px;
  height: 8px;
  border-radius: 999px;
  border: 2.5px solid var(--line);
  background: #f0cea0;
}

@keyframes fruit-win {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.1) translateY(-6px);
  }
  100% {
    transform: scale(1.03);
  }
}

@keyframes fruit-wiggle {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-7px) rotate(-3deg);
  }
  45% {
    transform: translateX(7px) rotate(3deg);
  }
  70% {
    transform: translateX(-4px) rotate(-2deg);
  }
}

@keyframes fade-pop {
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
  .fruit-tile {
    min-height: 108px;
    padding: 8px;
  }

  .medallion {
    width: 78px;
    height: 78px;
  }

  .hint-art {
    width: 62px;
    height: 62px;
  }
}

@media (min-width: 760px) and (orientation: landscape) {
  .board {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
    align-items: center;
    gap: 18px;
  }

  .signboard {
    flex-direction: column;
    align-items: stretch;
  }

  .speaker-btn,
  .hint-btn {
    justify-content: center;
  }
}
</style>
