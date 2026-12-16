<script setup lang="ts">
import { computed, onUnmounted, reactive, ref } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import progressLabel from '../components/progressLabel.vue'
import { getHanziById, type HanziEntry } from '../data/hanziBank'
import {
  getWheelModifier,
  type WheelModifier,
  type WheelTarget,
} from '../data/wheelCombos'
import { wrapWheelIndex, type WheelQuestion } from '../logic/wheelProblem'

const props = defineProps<{
  question: WheelQuestion
  target: WheelTarget
  leftIndex: number
  rightIndex: number
  index: number
  total: number
  hintShown: boolean
  showPinyin: boolean
  busy: boolean
  speaking?: boolean
  promptHeard?: boolean
  feedback: {
    mood: 'idle' | 'correct' | 'wrong'
    pickedId: string | null
    note: string
    wrongSlots: number[]
  }
}>()

const emit = defineEmits<{
  speak: []
  toggleHint: []
  stepLeft: [delta: -1 | 1]
  stepRight: [delta: -1 | 1]
  pull: []
}>()

type DrumSide = 'left' | 'right'

const DRAG_STEP_PX = 32
const LEVER_DRAG_PX = 48
const LEVER_TRIGGER_RATIO = 0.72

const safeLeftIndex = computed(() =>
  wrapWheelIndex(props.leftIndex, props.question.leftWheelIds.length),
)
const safeRightIndex = computed(() =>
  wrapWheelIndex(props.rightIndex, props.question.rightWheelIds.length),
)

function entryAt(ids: readonly string[], idx: number): HanziEntry | undefined {
  if (ids.length === 0) return undefined
  const id = ids[wrapWheelIndex(idx, ids.length)]
  return id ? getHanziById(id) : undefined
}

const leftPrevEntry = computed(() => entryAt(props.question.leftWheelIds, safeLeftIndex.value - 1))
const leftCurrEntry = computed(() => entryAt(props.question.leftWheelIds, safeLeftIndex.value))
const leftNextEntry = computed(() => entryAt(props.question.leftWheelIds, safeLeftIndex.value + 1))

const rightPrevEntry = computed(() =>
  entryAt(props.question.rightWheelIds, safeRightIndex.value - 1),
)
const rightCurrEntry = computed(() => entryAt(props.question.rightWheelIds, safeRightIndex.value))
const rightNextEntry = computed(() =>
  entryAt(props.question.rightWheelIds, safeRightIndex.value + 1),
)

const currentLeftId = computed(
  () => props.question.leftWheelIds[safeLeftIndex.value] ?? props.target.leftId,
)
const currentRightId = computed(
  () => props.question.rightWheelIds[safeRightIndex.value] ?? props.target.rightId,
)

const currentModifier = computed<WheelModifier | undefined>(() =>
  getWheelModifier(currentLeftId.value),
)

const isColorModifier = computed(() => currentModifier.value?.effectKind === 'color')
const isSizeModifier = computed(() => currentModifier.value?.effectKind === 'size')
const isBigModifier = computed(
  () => isSizeModifier.value && (currentModifier.value?.scale ?? 1) >= 1,
)
const isSmallModifier = computed(
  () => isSizeModifier.value && (currentModifier.value?.scale ?? 1) < 1,
)

const showcaseScale = computed(() => {
  if (!isSizeModifier.value) return 1
  return currentModifier.value?.scale ?? 1
})

const showcaseTint = computed(() => currentModifier.value?.tint ?? '#f4a261')

const badgeUsesDarkText = computed(
  () => currentLeftId.value === 'bai' || currentLeftId.value === 'huang',
)

const showcaseStyle = computed<Record<string, string>>(() => ({
  '--aura-color': showcaseTint.value,
  '--showcase-scale': String(showcaseScale.value),
}))

const hintMessage = computed(() => {
  const leftMatched = currentLeftId.value === props.target.leftId
  const rightMatched = currentRightId.value === props.target.rightId
  if (leftMatched && rightMatched) return '两个滚轮都对齐啦！快往下拉红色拉杆吧！'
  if (leftMatched) return '左边滚轮对啦！再转转右边滚轮找找看～'
  if (rightMatched) return '右边滚轮对啦！再转转左边滚轮找找看～'
  return '对照上面的图画提示，分别转动左右两个木滚轮！'
})

// ===== Wooden drum drag & step interaction =====
type DrumDragState = {
  active: boolean
  pointerId: number
  lastStepY: number
  visualOffset: number
  didDrag: boolean
}

const drumDrag = reactive<Record<DrumSide, DrumDragState>>({
  left: { active: false, pointerId: -1, lastStepY: 0, visualOffset: 0, didDrag: false },
  right: { active: false, pointerId: -1, lastStepY: 0, visualOffset: 0, didDrag: false },
})

const activeTimers = new Set<ReturnType<typeof setTimeout>>()

function scheduleTimer(fn: () => void, ms: number) {
  const id = setTimeout(() => {
    activeTimers.delete(id)
    fn()
  }, ms)
  activeTimers.add(id)
  return id
}

function emitStep(side: DrumSide, delta: -1 | 1) {
  if (props.busy) return
  if (side === 'left') emit('stepLeft', delta)
  else emit('stepRight', delta)
}

function onDrumPointerDown(side: DrumSide, event: PointerEvent) {
  if (props.busy) return
  const drag = drumDrag[side]
  drag.active = true
  drag.pointerId = event.pointerId
  drag.lastStepY = event.clientY
  drag.visualOffset = 0
  drag.didDrag = false
  ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
}

function onDrumPointerMove(side: DrumSide, event: PointerEvent) {
  const drag = drumDrag[side]
  if (!drag.active || drag.pointerId !== event.pointerId || props.busy) return
  let diff = event.clientY - drag.lastStepY

  while (diff <= -DRAG_STEP_PX) {
    emitStep(side, 1)
    drag.lastStepY -= DRAG_STEP_PX
    diff = event.clientY - drag.lastStepY
    drag.didDrag = true
  }
  while (diff >= DRAG_STEP_PX) {
    emitStep(side, -1)
    drag.lastStepY += DRAG_STEP_PX
    diff = event.clientY - drag.lastStepY
    drag.didDrag = true
  }

  drag.visualOffset = Math.max(-14, Math.min(14, diff * 0.45))
}

function onDrumPointerEnd(side: DrumSide, event: PointerEvent) {
  const drag = drumDrag[side]
  if (!drag.active || drag.pointerId !== event.pointerId) return
  ;(event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId)
  drag.active = false
  drag.pointerId = -1
  drag.visualOffset = 0
  if (drag.didDrag) {
    scheduleTimer(() => {
      drag.didDrag = false
    }, 0)
  }
}

function onSlatTap(side: DrumSide, delta: -1 | 1) {
  if (props.busy || drumDrag[side].didDrag) return
  emitStep(side, delta)
}

// ===== Chunky red-ball wooden pull lever =====
const leverProgress = ref(0)
const leverDragging = ref(false)
const leverState = {
  dragging: false,
  pointerId: -1,
  startY: 0,
  moved: false,
  triggered: false,
  suppressClick: false,
}

function springLeverBack(delayMs = 240) {
  scheduleTimer(() => {
    leverProgress.value = 0
  }, delayMs)
}

function onLeverPointerDown(event: PointerEvent) {
  if (props.busy) return
  leverState.dragging = true
  leverState.pointerId = event.pointerId
  leverState.startY = event.clientY
  leverState.moved = false
  leverState.triggered = false
  leverState.suppressClick = false
  leverDragging.value = true
  ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
}

function onLeverPointerMove(event: PointerEvent) {
  if (!leverState.dragging || leverState.pointerId !== event.pointerId || props.busy) return
  const dy = event.clientY - leverState.startY
  if (Math.abs(dy) > 8) leverState.moved = true

  const progress = Math.max(0, Math.min(1, dy / LEVER_DRAG_PX))
  leverProgress.value = progress

  if (progress >= LEVER_TRIGGER_RATIO && !leverState.triggered) {
    leverState.triggered = true
    leverState.suppressClick = true
    leverDragging.value = false
    leverProgress.value = 1
    emit('pull')
    springLeverBack(260)
  }
}

function onLeverPointerEnd(event: PointerEvent) {
  if (!leverState.dragging || leverState.pointerId !== event.pointerId) return
  ;(event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId)
  leverState.dragging = false
  leverState.pointerId = -1
  leverDragging.value = false

  if (!leverState.triggered) {
    leverProgress.value = 0
    if (leverState.moved) {
      leverState.suppressClick = true
      scheduleTimer(() => {
        leverState.suppressClick = false
      }, 0)
    }
  } else {
    scheduleTimer(() => {
      leverState.suppressClick = false
    }, 0)
  }
}

function onLeverClick() {
  if (props.busy) return
  if (leverState.suppressClick) {
    leverState.suppressClick = false
    return
  }
  leverProgress.value = 1
  emit('pull')
  springLeverBack(220)
}

onUnmounted(() => {
  for (const id of activeTimers) {
    clearTimeout(id)
  }
  activeTimers.clear()
})
</script>

<template>
  <section class="wheel" data-view="wheel">
    <progress-label :index="index" :total="total" />

    <div class="wheel-layout">
      <!-- 顶部/左栏：目标心愿木牌 + 魔法实时预览魔镜窗 -->
      <div class="stage-col">
        <!-- 目标心愿木牌 -->
        <div class="wishlist-plaque" :class="{ celebrating: feedback.mood === 'correct' }">
          <button
            type="button"
            class="speaker-btn"
            :class="{
              speaking: speaking,
              invite: !promptHeard && !speaking,
            }"
            aria-label="点我听目标"
            data-wheel-speak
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
            <span class="speaker-label">{{ speaking ? '正在读...' : '点我听目标' }}</span>
          </button>

          <button
            type="button"
            class="target-pair"
            aria-label="点目标图画听语音"
            data-wheel-wishlist
            @click="emit('speak')"
          >
            <span class="target-pic">
              <hanzi-art :hanzi-id="target.leftId" />
            </span>
            <span class="target-plus" aria-hidden="true">+</span>
            <span class="target-pic">
              <hanzi-art :hanzi-id="target.rightId" />
            </span>
          </button>

          <button
            type="button"
            class="hint-btn"
            :class="{ active: hintShown }"
            :aria-pressed="hintShown"
            data-wheel-hint-btn
            @click="emit('toggleHint')"
          >
            <span aria-hidden="true">💡</span>
            <span>{{ hintShown ? '收起' : '提示' }}</span>
          </button>
        </div>

        <p v-if="hintShown" class="hint-strip" data-wheel-hint-card>
          ✨ {{ hintMessage }}
        </p>

        <!-- 魔法实时展示橱窗 -->
        <div
          class="showcase-frame"
          :class="[
            isColorModifier ? `effect-color color-${currentLeftId}` : '',
            isBigModifier ? 'effect-size size-big' : '',
            isSmallModifier ? 'effect-size size-small' : '',
            {
              win: feedback.mood === 'correct',
              wobble: feedback.mood === 'wrong',
            },
          ]"
          :style="showcaseStyle"
          data-wheel-showcase
        >
          <!-- 顶部装饰牌：颜料滴徽章 / 大小魔法徽章 -->
          <div class="showcase-header">
            <span
              v-if="currentModifier"
              class="effect-badge"
              :class="{
                'badge-color': isColorModifier,
                'badge-size-big': isBigModifier,
                'badge-size-small': isSmallModifier,
                'dark-ink': badgeUsesDarkText,
              }"
            >
              <svg
                v-if="isColorModifier"
                class="splash-icon"
                viewBox="0 0 28 28"
                aria-hidden="true"
              >
                <path
                  d="M14 3 C14 3 22 11 22 17 A8 8 0 1 1 6 17 C6 11 14 3 14 3 Z"
                  :fill="showcaseTint"
                  stroke="#3b2a1a"
                  stroke-width="2.2"
                />
                <circle cx="11" cy="16" r="2.2" fill="#ffffff" opacity="0.7" />
              </svg>
              <span v-else class="size-glyph" aria-hidden="true">
                {{ isBigModifier ? '⬆️' : '⬇️' }}
              </span>
              <span>{{ currentModifier.badgeLabel }}</span>
            </span>

            <span class="magic-tag" aria-hidden="true">✨ 魔法橱窗</span>
          </div>

          <!-- 实时动态魔法舞台 -->
          <div class="showcase-stage">
            <!-- 颜色光环与彩点飞溅 -->
            <template v-if="isColorModifier">
              <span class="color-aura-ring" aria-hidden="true" />
              <span class="paint-dot d1" aria-hidden="true" />
              <span class="paint-dot d2" aria-hidden="true" />
              <span class="paint-dot d3" aria-hidden="true" />
              <span class="paint-dot d4" aria-hidden="true" />
            </template>

            <!-- 大小魔法闪烁箭头 -->
            <template v-if="isSizeModifier">
              <span class="size-aura-ring" aria-hidden="true" />
              <span class="size-arrow tl" aria-hidden="true">{{ isBigModifier ? '↖' : '↘' }}</span>
              <span class="size-arrow tr" aria-hidden="true">{{ isBigModifier ? '↗' : '↙' }}</span>
              <span class="size-arrow bl" aria-hidden="true">{{ isBigModifier ? '↙' : '↗' }}</span>
              <span class="size-arrow br" aria-hidden="true">{{ isBigModifier ? '↘' : '↖' }}</span>
            </template>

            <div class="showcase-art-box">
              <hanzi-art :hanzi-id="currentRightId" />
            </div>
          </div>

          <!-- 实时拼出的词组铭牌 -->
          <div
            class="combo-pill"
            :class="{ matched: feedback.mood === 'correct' }"
            data-wheel-combo
          >
            <hanzi-text
              v-if="leftCurrEntry"
              :char="leftCurrEntry.char"
              :pinyin="leftCurrEntry.pinyin"
              :show-pinyin="showPinyin"
              size="sm"
            />
            <span class="combo-dot" aria-hidden="true">·</span>
            <hanzi-text
              v-if="rightCurrEntry"
              :char="rightCurrEntry.char"
              :pinyin="rightCurrEntry.pinyin"
              :show-pinyin="showPinyin"
              size="sm"
            />
          </div>
        </div>

        <p
          class="feedback-bar"
          :class="feedback.mood"
          role="status"
          aria-live="polite"
          data-wheel-feedback
        >
          <template v-if="feedback.mood === 'correct'">🎉 {{ feedback.note }}</template>
          <template v-else-if="feedback.mood === 'wrong'">{{ feedback.note }}</template>
          <template v-else>转动木滚轮，拉下红色拉杆变魔法！</template>
        </p>
      </div>

      <!-- 下方/右栏：实体木质拼词滚轮机 + 红色球头木质拉杆 -->
      <div class="machine-col">
        <div class="machine-cabinet">
          <span class="rivet r-tl" aria-hidden="true" />
          <span class="rivet r-tr" aria-hidden="true" />
          <span class="rivet r-bl" aria-hidden="true" />
          <span class="rivet r-br" aria-hidden="true" />

          <div class="machine-controls">
            <!-- 左滚轮：颜色 / 大小 -->
            <div
              class="drum-unit"
              :class="{
                shake: feedback.mood === 'wrong' && feedback.wrongSlots.includes(0),
                matched: feedback.mood === 'correct',
              }"
              data-wheel-left
            >
              <button
                type="button"
                class="step-btn"
                aria-label="左边滚轮向上转"
                :disabled="busy"
                data-wheel-left-prev
                @click="emitStep('left', -1)"
              >
                ▲
              </button>

              <div
                class="drum-barrel"
                :class="{ dragging: drumDrag.left.active }"
                @pointerdown="onDrumPointerDown('left', $event)"
                @pointermove="onDrumPointerMove('left', $event)"
                @pointerup="onDrumPointerEnd('left', $event)"
                @pointercancel="onDrumPointerEnd('left', $event)"
              >
                <div
                  class="drum-track"
                  :style="{ transform: `translateY(${drumDrag.left.visualOffset}px)` }"
                >
                  <button
                    type="button"
                    class="drum-slat peek prev"
                    tabindex="-1"
                    :disabled="busy"
                    @click="onSlatTap('left', -1)"
                  >
                    <span>{{ leftPrevEntry?.char ?? '' }}</span>
                  </button>

                  <div class="drum-slat current">
                    <span v-if="hintShown && leftCurrEntry" class="slat-clue" aria-hidden="true">
                      <hanzi-art :hanzi-id="leftCurrEntry.id" />
                    </span>
                    <hanzi-text
                      v-if="leftCurrEntry"
                      :char="leftCurrEntry.char"
                      :pinyin="leftCurrEntry.pinyin"
                      :show-pinyin="showPinyin"
                      size="lg"
                    />
                  </div>

                  <button
                    type="button"
                    class="drum-slat peek next"
                    tabindex="-1"
                    :disabled="busy"
                    @click="onSlatTap('left', 1)"
                  >
                    <span>{{ leftNextEntry?.char ?? '' }}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                class="step-btn"
                aria-label="左边滚轮向下转"
                :disabled="busy"
                data-wheel-left-next
                @click="emitStep('left', 1)"
              >
                ▼
              </button>
            </div>

            <!-- 右滚轮：事物 -->
            <div
              class="drum-unit"
              :class="{
                shake: feedback.mood === 'wrong' && feedback.wrongSlots.includes(1),
                matched: feedback.mood === 'correct',
              }"
              data-wheel-right
            >
              <button
                type="button"
                class="step-btn"
                aria-label="右边滚轮向上转"
                :disabled="busy"
                data-wheel-right-prev
                @click="emitStep('right', -1)"
              >
                ▲
              </button>

              <div
                class="drum-barrel"
                :class="{ dragging: drumDrag.right.active }"
                @pointerdown="onDrumPointerDown('right', $event)"
                @pointermove="onDrumPointerMove('right', $event)"
                @pointerup="onDrumPointerEnd('right', $event)"
                @pointercancel="onDrumPointerEnd('right', $event)"
              >
                <div
                  class="drum-track"
                  :style="{ transform: `translateY(${drumDrag.right.visualOffset}px)` }"
                >
                  <button
                    type="button"
                    class="drum-slat peek prev"
                    tabindex="-1"
                    :disabled="busy"
                    @click="onSlatTap('right', -1)"
                  >
                    <span>{{ rightPrevEntry?.char ?? '' }}</span>
                  </button>

                  <div class="drum-slat current">
                    <span v-if="hintShown && rightCurrEntry" class="slat-clue" aria-hidden="true">
                      <hanzi-art :hanzi-id="rightCurrEntry.id" />
                    </span>
                    <hanzi-text
                      v-if="rightCurrEntry"
                      :char="rightCurrEntry.char"
                      :pinyin="rightCurrEntry.pinyin"
                      :show-pinyin="showPinyin"
                      size="lg"
                    />
                  </div>

                  <button
                    type="button"
                    class="drum-slat peek next"
                    tabindex="-1"
                    :disabled="busy"
                    @click="onSlatTap('right', 1)"
                  >
                    <span>{{ rightNextEntry?.char ?? '' }}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                class="step-btn"
                aria-label="右边滚轮向下转"
                :disabled="busy"
                data-wheel-right-next
                @click="emitStep('right', 1)"
              >
                ▼
              </button>
            </div>

            <!-- 红色圆球木质拉杆 -->
            <button
              type="button"
              class="lever-unit"
              :class="{
                dragging: leverDragging,
                engaged: leverProgress >= LEVER_TRIGGER_RATIO,
              }"
              :style="{ '--lever-progress': String(leverProgress) }"
              :disabled="busy"
              aria-label="拉动红色拉杆变出词语"
              data-wheel-pull
              @pointerdown="onLeverPointerDown"
              @pointermove="onLeverPointerMove"
              @pointerup="onLeverPointerEnd"
              @pointercancel="onLeverPointerEnd"
              @click="onLeverClick"
            >
              <span class="lever-slot" aria-hidden="true">
                <span class="lever-guide">↓</span>
                <span class="lever-rod" />
                <span class="lever-knob">
                  <span class="knob-shine" />
                </span>
              </span>
              <span class="lever-label">
                {{ leverProgress >= LEVER_TRIGGER_RATIO ? '变！' : '拉一下' }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.wheel {
  display: grid;
  gap: 10px;
}

.wheel-layout {
  display: grid;
  gap: 10px;
}

.stage-col,
.machine-col {
  display: grid;
  gap: 8px;
}

/* ===== 顶部目标心愿木牌 ===== */
.wishlist-plaque {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 2.8px solid var(--line);
  border-radius: 22px;
  background: linear-gradient(180deg, #fffdf8 0%, #f5e1bf 100%);
  box-shadow: var(--bevel-wood);
}

.wishlist-plaque.celebrating {
  box-shadow:
    0 0 0 4px rgba(62, 184, 169, 0.55),
    var(--bevel-wood);
}

.speaker-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 11px 4px 4px;
  border: 2.4px solid var(--line);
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
  width: 38px;
  height: 38px;
  display: block;
  flex-shrink: 0;
}

.speaker-label {
  font-size: 0.86rem;
  white-space: nowrap;
}

.target-pair {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 4px 8px;
  border: 2.4px solid var(--line);
  border-radius: 16px;
  background: radial-gradient(circle at 50% 40%, #fffef9 0%, #fff2da 100%);
  box-shadow: inset 0 2px 4px rgba(156, 111, 65, 0.14);
}

.target-pair:active {
  transform: scale(0.97);
}

.target-pic {
  width: 44px;
  height: 44px;
  display: block;
}

.target-plus {
  font-size: 1.05rem;
  font-weight: 900;
  color: var(--gold-dark);
}

.hint-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 52px;
  min-height: 48px;
  padding: 4px 8px;
  border: 2.4px solid var(--line);
  border-radius: 15px;
  background: linear-gradient(180deg, #fffdf9 0%, #f6e4c8 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #9f7952;
  font-size: 0.78rem;
  font-weight: 800;
  line-height: 1.1;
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

.hint-strip {
  margin: 0;
  padding: 6px 12px;
  border: 2.2px solid var(--line);
  border-radius: 14px;
  background: linear-gradient(180deg, #fff8e3 0%, #fce8bc 100%);
  text-align: center;
  font-size: 0.86rem;
  font-weight: 800;
  color: #6b461f;
  animation: fade-pop 0.22s ease;
}

/* ===== 魔法实时展示橱窗 ===== */
.showcase-frame {
  --aura-color: #f4a261;
  --showcase-scale: 1;
  position: relative;
  display: grid;
  gap: 8px;
  padding: 10px 12px 12px;
  border: 3px solid var(--line);
  border-radius: 26px;
  background: radial-gradient(circle at 50% 44%, #fffef9 0%, #f9ebd2 100%);
  box-shadow: var(--bevel-wood);
  transition:
    background 0.25s ease,
    box-shadow 0.25s ease,
    border-color 0.25s ease;
}

.showcase-frame.effect-color {
  background:
    radial-gradient(
      circle at 50% 48%,
      color-mix(in srgb, var(--aura-color) 28%, #fffdf8) 0%,
      color-mix(in srgb, var(--aura-color) 12%, #fff8ec) 62%,
      #f8ead2 100%
    );
  box-shadow:
    inset 0 0 0 4px color-mix(in srgb, var(--aura-color) 72%, transparent),
    0 0 0 3px color-mix(in srgb, var(--aura-color) 32%, transparent),
    0 5px 0 #9c6f41,
    0 10px 18px rgba(59, 42, 26, 0.14);
}

/* 白色特别用晴空背景衬托，让洁白光环清晰亮眼 */
.showcase-frame.color-bai {
  background: radial-gradient(circle at 50% 46%, #ffffff 0%, #d8ecfa 64%, #bddcf2 100%);
  box-shadow:
    inset 0 0 0 4px rgba(255, 255, 255, 0.92),
    0 0 0 3px rgba(140, 192, 228, 0.45),
    0 5px 0 #7b9bb5,
    0 10px 18px rgba(59, 42, 26, 0.12);
}

/* 黑色用柔和深绒光晕环绕，保留插画清晰度 */
.showcase-frame.color-hei {
  background: radial-gradient(circle at 50% 48%, #f5efe8 0%, #c6bdb7 56%, #6a625e 100%);
  box-shadow:
    inset 0 0 0 4px rgba(61, 56, 54, 0.78),
    0 0 0 3px rgba(61, 56, 54, 0.34),
    0 5px 0 #3d3836,
    0 10px 18px rgba(59, 42, 26, 0.2);
}

.showcase-frame.size-big {
  background: radial-gradient(circle at 50% 48%, #fffdf5 0%, #ffefc7 62%, #f8d89c 100%);
  box-shadow:
    inset 0 0 0 4px rgba(244, 162, 97, 0.65),
    0 5px 0 #9c6f41,
    0 10px 18px rgba(59, 42, 26, 0.14);
}

.showcase-frame.size-small {
  background: radial-gradient(circle at 50% 48%, #fffef9 0%, #def6f1 62%, #bfe8e0 100%);
  box-shadow:
    inset 0 0 0 4px rgba(42, 157, 143, 0.52),
    0 5px 0 #1f746a,
    0 10px 18px rgba(24, 94, 85, 0.14);
}

.showcase-frame.win {
  animation: showcase-win 0.55s cubic-bezier(0.22, 1.35, 0.36, 1);
  box-shadow:
    0 0 0 5px rgba(62, 184, 169, 0.65),
    0 6px 0 #1b6b61;
}

.showcase-frame.wobble {
  animation: showcase-wobble 0.45s ease;
}

.showcase-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.effect-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 11px 3px 7px;
  border: 2.2px solid var(--line);
  border-radius: 999px;
  font-size: 0.84rem;
  font-weight: 800;
  color: #fffdf8;
  box-shadow: 0 2px 0 rgba(59, 42, 26, 0.24);
}

.effect-badge.badge-color {
  background: var(--aura-color);
}

.effect-badge.dark-ink {
  color: var(--ink);
}

.effect-badge.badge-size-big {
  background: linear-gradient(180deg, #f8b865 0%, #e77c45 100%);
  color: #fffdf8;
}

.effect-badge.badge-size-small {
  background: linear-gradient(180deg, #4ec3b4 0%, #2a9d8f 100%);
  color: #fffdf8;
}

.splash-icon {
  width: 19px;
  height: 19px;
  display: block;
  flex-shrink: 0;
}

.size-glyph {
  font-size: 0.9rem;
  line-height: 1;
}

.magic-tag {
  font-size: 0.8rem;
  font-weight: 800;
  color: var(--muted);
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 253, 248, 0.78);
  border: 1.8px solid rgba(59, 42, 26, 0.16);
}

.showcase-stage {
  position: relative;
  display: grid;
  place-items: center;
  height: 138px;
  border-radius: 20px;
  overflow: hidden;
}

.color-aura-ring {
  position: absolute;
  width: 118px;
  height: 118px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--aura-color) 52%, transparent) 0%,
    color-mix(in srgb, var(--aura-color) 18%, transparent) 58%,
    transparent 74%
  );
  border: 3px dashed color-mix(in srgb, var(--aura-color) 70%, var(--line));
  pointer-events: none;
  animation: aura-breathe 2.6s ease-in-out infinite;
}

.paint-dot {
  position: absolute;
  border-radius: 50%;
  background: var(--aura-color);
  border: 2px solid var(--line);
  pointer-events: none;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45);
}

.paint-dot.d1 {
  width: 16px;
  height: 16px;
  top: 14px;
  left: 18%;
}

.paint-dot.d2 {
  width: 12px;
  height: 12px;
  top: 22px;
  right: 19%;
}

.paint-dot.d3 {
  width: 13px;
  height: 13px;
  bottom: 18px;
  left: 22%;
}

.paint-dot.d4 {
  width: 18px;
  height: 18px;
  bottom: 14px;
  right: 17%;
}

.size-aura-ring {
  position: absolute;
  width: 122px;
  height: 122px;
  border-radius: 50%;
  border: 2.5px dashed rgba(59, 42, 26, 0.24);
  pointer-events: none;
  transition: transform 0.3s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.size-small .size-aura-ring {
  transform: scale(0.76);
}

.size-big .size-aura-ring {
  transform: scale(1.06);
  border-color: rgba(231, 111, 81, 0.5);
}

.size-arrow {
  position: absolute;
  font-size: 1.25rem;
  font-weight: 900;
  color: var(--coral);
  text-shadow: 0 1px 0 #fffdf8;
  pointer-events: none;
  animation: arrow-pulse 1.5s ease-in-out infinite;
}

.size-small .size-arrow {
  color: var(--teal-dark);
}

.size-arrow.tl {
  top: 12px;
  left: 18%;
}

.size-arrow.tr {
  top: 12px;
  right: 18%;
}

.size-arrow.bl {
  bottom: 12px;
  left: 18%;
}

.size-arrow.br {
  bottom: 12px;
  right: 18%;
}

.showcase-art-box {
  position: relative;
  z-index: 1;
  width: 90px;
  height: 90px;
  transform: scale(var(--showcase-scale));
  transition:
    transform 0.34s cubic-bezier(0.22, 1.4, 0.36, 1),
    filter 0.25s ease;
}

.effect-color .showcase-art-box {
  filter: drop-shadow(0 0 10px color-mix(in srgb, var(--aura-color) 65%, transparent));
}

.combo-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  justify-self: center;
  min-width: 128px;
  padding: 5px 18px 6px;
  border: 2.5px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffdf9 0%, #f7e6cb 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #9f7952;
}

.combo-pill.matched {
  background: linear-gradient(180deg, #e7fbf7 0%, #b9efe5 100%);
  border-color: var(--teal-dark);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #1b6b61;
}

.combo-dot {
  font-size: 1.1rem;
  font-weight: 900;
  color: var(--gold-dark);
}

.feedback-bar {
  margin: 0;
  min-height: 2rem;
  padding: 5px 12px;
  border-radius: 999px;
  text-align: center;
  font-size: 0.9rem;
  font-weight: 800;
  color: var(--muted);
  background: rgba(255, 253, 248, 0.78);
  border: 2px solid rgba(59, 42, 26, 0.14);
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

/* ===== 木质滚轮拼词机机身 ===== */
.machine-cabinet {
  position: relative;
  padding: 12px 12px 14px;
  border: 3px solid var(--line);
  border-radius: 28px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(156, 111, 65, 0.08) 0px,
      rgba(156, 111, 65, 0.08) 12px,
      transparent 12px,
      transparent 24px
    ),
    linear-gradient(180deg, #eccd9d 0%, #d8ae74 58%, #c79558 100%);
  box-shadow:
    inset 0 3px 0 rgba(255, 253, 248, 0.72),
    inset 0 -6px 0 rgba(133, 86, 40, 0.35),
    0 6px 0 #8d5f32,
    0 12px 22px rgba(59, 42, 26, 0.16);
}

.rivet {
  position: absolute;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff0c2 0%, #c88e3d 75%);
  border: 1.8px solid var(--line);
  pointer-events: none;
}

.rivet.r-tl {
  top: 8px;
  left: 10px;
}

.rivet.r-tr {
  top: 8px;
  right: 10px;
}

.rivet.r-bl {
  bottom: 8px;
  left: 10px;
}

.rivet.r-br {
  bottom: 8px;
  right: 10px;
}

.machine-controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 76px;
  align-items: stretch;
  gap: 10px;
}

/* ===== 单个木质滚轮 ===== */
.drum-unit {
  display: grid;
  grid-template-rows: auto 1fr auto;
  gap: 6px;
  padding: 6px;
  border: 2.6px solid var(--line);
  border-radius: 20px;
  background: linear-gradient(180deg, #7c522c 0%, #5b3a1d 100%);
  box-shadow:
    inset 0 3px 6px rgba(0, 0, 0, 0.35),
    0 2px 0 rgba(255, 253, 248, 0.45);
}

.drum-unit.matched {
  background: linear-gradient(180deg, #2a9d8f 0%, #1b6b61 100%);
}

.drum-unit.shake {
  background: linear-gradient(180deg, #e76f51 0%, #b84b30 100%);
  animation: drum-shake 0.45s ease;
}

.step-btn {
  display: grid;
  place-items: center;
  min-height: 36px;
  padding: 2px 8px;
  border: 2.2px solid var(--line);
  border-radius: 12px;
  background: linear-gradient(180deg, #fffdf8 0%, #f2dab5 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #8f6336;
  font-size: 0.96rem;
  font-weight: 900;
  color: var(--ink);
}

.step-btn:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #8f6336;
}

.drum-barrel {
  position: relative;
  overflow: hidden;
  border-radius: 14px;
  border: 2.2px solid var(--line);
  background: linear-gradient(
    180deg,
    #b68955 0%,
    #f3dfb9 22%,
    #fffdf7 50%,
    #f3dfb9 78%,
    #b68955 100%
  );
  touch-action: none;
  user-select: none;
  cursor: grab;
}

.drum-barrel.dragging {
  cursor: grabbing;
}

.drum-track {
  display: grid;
  grid-template-rows: 26px 82px 26px;
  transition: transform 0.14s ease-out;
}

.drum-barrel.dragging .drum-track {
  transition: none;
}

.drum-slat {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  border: 0;
  padding: 0;
  background: transparent;
}

.drum-slat.peek {
  font-family: var(--font-hanzi);
  font-size: 1.12rem;
  font-weight: 800;
  color: rgba(59, 42, 26, 0.46);
  background: linear-gradient(180deg, rgba(91, 58, 29, 0.16) 0%, rgba(91, 58, 29, 0.04) 100%);
}

.drum-slat.peek.next {
  background: linear-gradient(0deg, rgba(91, 58, 29, 0.18) 0%, rgba(91, 58, 29, 0.04) 100%);
}

.drum-slat.current {
  border-top: 2px solid rgba(59, 42, 26, 0.24);
  border-bottom: 2px solid rgba(59, 42, 26, 0.24);
  background: linear-gradient(180deg, #fffef9 0%, #faebd0 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    inset 0 -2px 0 rgba(156, 111, 65, 0.22);
}

.slat-clue {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 24px;
  height: 24px;
  pointer-events: none;
}

/* ===== 红色圆球木质拉杆 ===== */
.lever-unit {
  --lever-progress: 0;
  --lever-travel: 64px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 6px 9px;
  border: 2.6px solid var(--line);
  border-radius: 20px;
  background: linear-gradient(180deg, #f9e6c6 0%, #e0b77e 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 253, 248, 0.78),
    0 4px 0 #8d5f32;
  touch-action: none;
  user-select: none;
}

.lever-unit.engaged {
  background: linear-gradient(180deg, #ffe2cc 0%, #f5b78c 100%);
}

.lever-slot {
  position: relative;
  width: 28px;
  flex: 1;
  min-height: 126px;
  border-radius: 999px;
  border: 2.4px solid var(--line);
  background: linear-gradient(180deg, #4b3119 0%, #6d4927 100%);
  box-shadow: inset 0 4px 8px rgba(0, 0, 0, 0.45);
}

.lever-guide {
  position: absolute;
  bottom: 10px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 0.95rem;
  font-weight: 900;
  color: rgba(255, 232, 189, 0.7);
  pointer-events: none;
}

.lever-rod {
  position: absolute;
  top: 30px;
  left: 50%;
  width: 10px;
  height: 62px;
  margin-left: -5px;
  border-radius: 999px;
  border: 2px solid var(--line);
  background: linear-gradient(90deg, #e5c38e 0%, #fff4dc 50%, #c49354 100%);
  transform-origin: center bottom;
  transform: translateY(calc(var(--lever-progress) * 20px))
    scaleY(calc(1 - var(--lever-progress) * 0.52));
  transition: transform 0.16s cubic-bezier(0.22, 1.25, 0.36, 1);
  pointer-events: none;
}

.lever-unit.dragging .lever-rod {
  transition: none;
}

.lever-knob {
  position: absolute;
  top: 4px;
  left: 50%;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 2.8px solid var(--line);
  background: radial-gradient(circle at 32% 28%, #ff9384 0%, #e54d42 56%, #a82b22 100%);
  box-shadow:
    inset 0 -4px 6px rgba(105, 19, 14, 0.42),
    0 5px 0 rgba(59, 42, 26, 0.34),
    0 8px 12px rgba(59, 42, 26, 0.22);
  transform: translate(-50%, calc(var(--lever-progress) * var(--lever-travel)))
    scale(calc(1 + var(--lever-progress) * 0.08));
  transition: transform 0.18s cubic-bezier(0.22, 1.35, 0.36, 1);
  pointer-events: none;
}

.lever-unit.dragging .lever-knob {
  transition: none;
}

.knob-shine {
  position: absolute;
  top: 7px;
  left: 9px;
  width: 13px;
  height: 9px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.68);
  transform: rotate(-28deg);
}

.lever-label {
  display: inline-grid;
  place-items: center;
  width: 100%;
  min-height: 30px;
  padding: 2px 4px;
  border: 2px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #f37d63 0%, #d9543c 100%);
  color: #fffdf8;
  font-size: 0.78rem;
  font-weight: 900;
  white-space: nowrap;
  box-shadow: 0 2px 0 #8d3121;
}

.lever-unit.engaged .lever-label {
  background: linear-gradient(180deg, #3eb8a9 0%, #248f81 100%);
  box-shadow: 0 2px 0 #185e55;
}

/* ===== 动画 ===== */
@keyframes aura-breathe {
  0%,
  100% {
    transform: scale(0.96);
    opacity: 0.85;
  }
  50% {
    transform: scale(1.04);
    opacity: 1;
  }
}

@keyframes arrow-pulse {
  0%,
  100% {
    transform: scale(0.92);
    opacity: 0.75;
  }
  50% {
    transform: scale(1.12);
    opacity: 1;
  }
}

@keyframes showcase-win {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.04) translateY(-4px);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes showcase-wobble {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-6px);
  }
  65% {
    transform: translateX(6px);
  }
}

@keyframes drum-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-5px);
  }
  65% {
    transform: translateX(5px);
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

/* ===== 紧凑竖屏适配 ===== */
@media (max-width: 340px) {
  .machine-controls {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .lever-unit {
    --lever-travel: 14px;
    grid-column: 1 / -1;
    flex-direction: row;
    justify-content: center;
    padding: 8px 14px;
  }

  .lever-slot {
    flex: 0 0 auto;
    width: 56px;
    min-height: 62px;
  }

  .lever-rod {
    height: 30px;
    top: 22px;
  }

  .lever-label {
    width: auto;
    padding: 4px 16px;
  }
}

@media (max-height: 680px) {
  .speaker-svg {
    width: 32px;
    height: 32px;
  }

  .target-pic {
    width: 38px;
    height: 38px;
  }

  .showcase-stage {
    height: 112px;
  }

  .showcase-art-box {
    width: 76px;
    height: 76px;
  }

  .drum-track {
    grid-template-rows: 22px 70px 22px;
  }

  .step-btn {
    min-height: 30px;
  }

  .lever-unit {
    --lever-travel: 44px;
  }

  .lever-slot {
    min-height: 102px;
  }
}

/* ===== 平板/横屏双栏布局 ===== */
@media (min-width: 760px) and (orientation: landscape) {
  .wheel-layout {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1.15fr);
    align-items: center;
    gap: 18px;
  }

  .showcase-stage {
    height: 162px;
  }

  .showcase-art-box {
    width: 102px;
    height: 102px;
  }

  .machine-controls {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 86px;
    gap: 12px;
  }

  .drum-track {
    grid-template-rows: 32px 96px 32px;
  }

  .lever-unit {
    --lever-travel: 86px;
  }

  .lever-slot {
    min-height: 150px;
  }
}
</style>
