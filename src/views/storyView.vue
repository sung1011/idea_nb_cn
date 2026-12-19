<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import praiseStamp from '../components/praiseStamp.vue'
import progressLabel from '../components/progressLabel.vue'
import { getHanziById, type HanziEntry } from '../data/hanziBank'
import type { StorySentence } from '../data/storySentences'
import type { StoryQuestion } from '../logic/storyProblem'
import type { TransientFeedback } from '../session/appSession'

const props = defineProps<{
  question: StoryQuestion
  sentence: StorySentence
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
  tapToken: [tokenIndex: number]
  pick: [hanziId: string]
}>()

const poppedTokenIndex = ref<number | null>(null)
const readingTokenIndex = ref<number | null>(null)
let popTimer = 0
let readTimer = 0

function stopReadingWalk() {
  if (readTimer && typeof window !== 'undefined') {
    window.clearInterval(readTimer)
    readTimer = 0
  }
  readingTokenIndex.value = null
}

watch(
  () => props.feedback.mood,
  (mood) => {
    stopReadingWalk()
    if (mood !== 'correct' || typeof window === 'undefined') return
    let step = 0
    readingTokenIndex.value = 0
    readTimer = window.setInterval(() => {
      step += 1
      if (step >= props.sentence.tokens.length) {
        stopReadingWalk()
        return
      }
      readingTokenIndex.value = step
    }, 240)
  },
)

onUnmounted(() => {
  stopReadingWalk()
  if (popTimer && typeof window !== 'undefined') {
    window.clearTimeout(popTimer)
    popTimer = 0
  }
})

const target = computed<HanziEntry | undefined>(() => getHanziById(props.question.targetId))

const options = computed<HanziEntry[]>(() =>
  props.question.optionIds
    .map((id) => getHanziById(id))
    .filter((entry): entry is HanziEntry => entry !== undefined),
)

function onTokenTap(tokenIndex: number) {
  if (tokenIndex === props.question.blankIndex && props.feedback.mood !== 'correct') {
    emit('speak')
    return
  }
  poppedTokenIndex.value = tokenIndex
  if (typeof window !== 'undefined') {
    if (popTimer) window.clearTimeout(popTimer)
    popTimer = window.setTimeout(() => {
      poppedTokenIndex.value = null
      popTimer = 0
    }, 360)
  }
  emit('tapToken', tokenIndex)
}
</script>

<template>
  <section class="story" data-view="story">
    <progress-label :index="index" :total="total" />

    <div class="story-layout">
      <!-- 绘本画页：双插图 + 整句朗读 + 可点读短句米字格 -->
      <div class="book-page" :class="{ solved: feedback.mood === 'correct' }">
        <praise-stamp v-if="feedback.mood === 'correct'" :seed="index" />

        <div class="scene-row">
          <button
            type="button"
            class="scene-stage"
            aria-label="点插图听整句话"
            data-story-scene
            @click="emit('speak')"
          >
            <span class="scene-pic">
              <hanzi-art :hanzi-id="sentence.artIds[0]" />
            </span>
            <span class="scene-dot" aria-hidden="true">·</span>
            <span class="scene-pic">
              <hanzi-art :hanzi-id="sentence.artIds[1]" />
            </span>
          </button>

          <div class="scene-actions">
            <button
              type="button"
              class="pill-btn speak-pill"
              :class="{ speaking: speaking, invite: !promptHeard && !speaking }"
              data-story-speak
              @click="emit('speak')"
            >
              <span aria-hidden="true">🔊</span>
              <span>{{ speaking ? '正在读...' : '读整句' }}</span>
            </button>

            <button
              type="button"
              class="pill-btn hint-pill"
              :class="{ active: hintShown }"
              :aria-pressed="hintShown"
              data-story-hint-btn
              @click="emit('toggleHint')"
            >
              <span aria-hidden="true">💡</span>
              <span>{{ hintShown ? '收起提示' : '看字图' }}</span>
            </button>
          </div>
        </div>

        <!-- 句中每个字都可以点读，挖空位等待补齐，答对后依次跟读高亮 -->
        <div class="sentence-strip" role="group" aria-label="小画书句子" data-story-sentence>
          <button
            v-for="(token, idx) in sentence.tokens"
            :key="`${sentence.id}-${idx}`"
            type="button"
            class="token-tile"
            :class="{
              blank: idx === question.blankIndex && feedback.mood !== 'correct',
              filled: idx === question.blankIndex && feedback.mood === 'correct',
              popped: poppedTokenIndex === idx,
              reading: readingTokenIndex === idx,
              glowing: feedback.mood === 'correct',
            }"
            :data-story-token="idx"
            @click="onTokenTap(idx)"
          >
            <template v-if="idx === question.blankIndex && feedback.mood !== 'correct'">
              <span class="blank-q" aria-label="空缺的字">?</span>
            </template>
            <template v-else>
              <span v-if="showPinyin" class="token-py">{{ token.pinyin }}</span>
              <span class="token-ch">{{ token.char }}</span>
            </template>
          </button>
        </div>

        <div v-if="hintShown && target" class="hint-card" data-story-hint-card>
          <span class="hint-art">
            <hanzi-art :hanzi-id="target.id" />
          </span>
          <p class="hint-caption">
            空里藏着「{{ target.word }}」的字，点上面任一字也能听发音哦！
          </p>
        </div>

        <p
          class="story-note"
          :class="feedback.mood"
          role="status"
          aria-live="polite"
          data-story-feedback
        >
          <template v-if="feedback.mood === 'correct'">📖 {{ feedback.note }}</template>
          <template v-else-if="feedback.mood === 'wrong'">{{ feedback.note }}</template>
          <template v-else>点句子里的字可听读音，把空缺的字补进小画书吧！</template>
        </p>
      </div>

      <!-- 4 块宣纸米字格选字卡 -->
      <div class="choice-grid">
        <button
          v-for="item in options"
          :key="item.id"
          type="button"
          class="choice-tile"
          :class="{
            correct: feedback.mood === 'correct' && feedback.pickedId === item.id,
            wrong: feedback.mood === 'wrong' && feedback.pickedId === item.id,
          }"
          :disabled="busy"
          :data-story-option="item.id"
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
.story {
  display: grid;
  gap: 10px;
}

.story-layout {
  display: grid;
  gap: 12px;
}

.book-page {
  position: relative;
  display: grid;
  gap: 11px;
  padding: 13px 13px 12px;
  border: 2px solid #a7c6bc;
  border-radius: 26px;
  background:
    radial-gradient(ellipse 84% 46% at 50% 0%, rgba(255, 255, 255, 0.85) 0%, transparent 72%),
    linear-gradient(180deg, #fffefb 0%, #eef5f0 100%);
  box-shadow: var(--bevel-wood);
}

.book-page.solved {
  border-color: var(--teal);
  box-shadow:
    0 0 0 4px rgba(72, 169, 155, 0.28),
    var(--bevel-wood);
}

.scene-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.scene-stage {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  border: 1.8px solid #b9d2c9;
  border-radius: 20px;
  background: linear-gradient(180deg, #fffefb 0%, #f5f9f6 100%);
  box-shadow: inset 0 2px 6px rgba(42, 82, 76, 0.08);
}

.scene-stage:active {
  transform: scale(0.985);
}

.scene-pic {
  width: 66px;
  height: 66px;
  display: grid;
  place-items: center;
}

.scene-dot {
  font-size: 1.2rem;
  font-weight: 900;
  color: var(--teal);
  opacity: 0.65;
}

.scene-actions {
  display: grid;
  gap: 7px;
  flex-shrink: 0;
}

.pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 40px;
  padding: 6px 12px 7px;
  border: 1.8px solid var(--line-paper);
  border-radius: 999px;
  font-size: 0.84rem;
  font-weight: 800;
  white-space: nowrap;
}

.pill-btn:active {
  transform: translateY(2px);
}

.speak-pill {
  border-color: #1f6f64;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.speak-pill.invite {
  animation: gentle-pulse 1.8s ease-in-out infinite;
}

.speak-pill.speaking {
  background: linear-gradient(180deg, #2b8679 0%, #1f6f64 100%);
}

.hint-pill {
  background: linear-gradient(180deg, #fff8e2 0%, #fbe4a4 100%);
  border-color: #d7ad47;
  color: var(--gold-dark);
  box-shadow: 0 3px 0 #d7ad47;
}

.hint-pill.active {
  background: linear-gradient(180deg, #f3c859 0%, #dfa62e 100%);
  color: #fffdf8;
}

.sentence-strip {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
}

.token-tile {
  position: relative;
  min-height: 76px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  padding: 5px 2px;
  border: 1.8px solid #bfd3cc;
  border-radius: 16px;
  background:
    linear-gradient(
      90deg,
      transparent calc(50% - 0.5px),
      rgba(214, 91, 74, 0.16) calc(50% - 0.5px),
      rgba(214, 91, 74, 0.16) calc(50% + 0.5px),
      transparent calc(50% + 0.5px)
    ),
    linear-gradient(
      0deg,
      transparent calc(50% - 0.5px),
      rgba(214, 91, 74, 0.16) calc(50% - 0.5px),
      rgba(214, 91, 74, 0.16) calc(50% + 0.5px),
      transparent calc(50% + 0.5px)
    ),
    linear-gradient(180deg, #fffefb 0%, #f8f5ec 100%);
  box-shadow: 0 3px 0 #c7d9d2;
  color: var(--ink);
  transition: transform 0.16s ease, border-color 0.2s ease;
}

.token-tile:active,
.token-tile.popped {
  transform: scale(0.94);
  border-color: var(--teal);
}

.token-tile.blank {
  border: 2.2px dashed #d65b4a;
  background: linear-gradient(180deg, #fff9f5 0%, #fdede8 100%);
  box-shadow: inset 0 2px 6px rgba(214, 91, 74, 0.12);
}

.token-tile.filled {
  border-color: #1f6f64;
  background: linear-gradient(180deg, #dff5ef 0%, #c0ebe0 100%);
  box-shadow: 0 3px 0 #2b8679;
  animation: tile-land 0.36s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.token-tile.glowing:not(.filled) {
  border-color: #7cc4b7;
}

.token-tile.reading {
  transform: translateY(-4px) scale(1.06);
  border-color: #d65b4a;
  box-shadow:
    0 5px 12px rgba(214, 91, 74, 0.24),
    0 0 0 3px rgba(246, 207, 86, 0.45);
  z-index: 2;
}

.blank-q {
  font-family: var(--font-hanzi);
  font-size: 2rem;
  font-weight: 900;
  color: #cf4d3d;
  animation: q-bob 1.5s ease-in-out infinite;
}

.token-py {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--muted);
  line-height: 1.05;
}

.token-ch {
  font-family: var(--font-hanzi);
  font-size: 1.88rem;
  font-weight: 800;
  line-height: 1.08;
  color: var(--ink);
}

.hint-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 1.6px solid #e7c97c;
  border-radius: 16px;
  background: linear-gradient(180deg, #fffdf5 0%, #fef4d7 100%);
}

.hint-art {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
}

.hint-caption {
  margin: 0;
  font-size: 0.86rem;
  font-weight: 750;
  color: var(--gold-dark);
  line-height: 1.35;
}

.story-note {
  margin: 0;
  text-align: center;
  font-size: 0.88rem;
  font-weight: 750;
  color: var(--muted);
  min-height: 1.35em;
}

.story-note.correct {
  color: var(--teal-dark);
}

.story-note.wrong {
  color: var(--vermilion-dark);
}

.choice-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}

.choice-tile {
  min-height: 98px;
  display: grid;
  place-items: center;
  padding: 10px 8px;
  border: 2px solid var(--line-paper);
  border-radius: 22px;
  background:
    linear-gradient(
      90deg,
      transparent calc(50% - 0.5px),
      rgba(214, 91, 74, 0.15) calc(50% - 0.5px),
      rgba(214, 91, 74, 0.15) calc(50% + 0.5px),
      transparent calc(50% + 0.5px)
    ),
    linear-gradient(
      0deg,
      transparent calc(50% - 0.5px),
      rgba(214, 91, 74, 0.15) calc(50% - 0.5px),
      rgba(214, 91, 74, 0.15) calc(50% + 0.5px),
      transparent calc(50% + 0.5px)
    ),
    linear-gradient(180deg, #fffefb 0%, #f5f2e7 100%);
  box-shadow: var(--bevel-paper);
  color: var(--ink);
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.choice-tile:active:not(:disabled) {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #bfd3cc;
}

.choice-tile.correct {
  border-color: #1f6f64;
  background: linear-gradient(180deg, #dff5ef 0%, #bce9dd 100%);
  box-shadow: var(--bevel-teal);
}

.choice-tile.wrong {
  border-color: var(--vermilion);
  background: linear-gradient(180deg, #fff4f1 0%, #fbdcd5 100%);
  animation: tile-shake 0.34s ease;
}

@keyframes gentle-pulse {
  0%, 100% {
    box-shadow: var(--bevel-teal), 0 0 0 0 rgba(72, 169, 155, 0.35);
  }
  50% {
    box-shadow: var(--bevel-teal), 0 0 0 6px rgba(72, 169, 155, 0);
  }
}

@keyframes q-bob {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-3px);
  }
}

@keyframes tile-land {
  0% {
    transform: scale(0.74);
  }
  60% {
    transform: scale(1.08);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes tile-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-6px); }
  75% { transform: translateX(6px); }
}

@media (max-width: 370px) {
  .scene-pic {
    width: 54px;
    height: 54px;
  }

  .token-tile {
    min-height: 66px;
  }

  .token-ch {
    font-size: 1.6rem;
  }

  .choice-tile {
    min-height: 86px;
  }
}

@media (min-width: 760px) and (orientation: landscape) {
  .story-layout {
    grid-template-columns: 1.15fr 0.85fr;
    align-items: start;
  }

  .choice-tile {
    min-height: 122px;
  }
}
</style>
