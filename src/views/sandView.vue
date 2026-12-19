<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch, type ComponentPublicInstance } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import praiseStamp from '../components/praiseStamp.vue'
import progressLabel from '../components/progressLabel.vue'
import { getHanziById, type HanziEntry } from '../data/hanziBank'
import {
  advanceBrushProgress,
  isFullyUncovered,
  type SandQuestion,
} from '../logic/sandProblem'
import type { TransientFeedback } from '../session/appSession'

const props = defineProps<{
  question: SandQuestion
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
  brush: []
  uncover: [hanziId: string]
  pick: [hanziId: string]
}>()

type SandSpeck = {
  id: number
  moundId: string
  xPct: number
  yPct: number
  dx: number
  dy: number
  size: number
  color: string
}

const TAP_BRUSH_DELTA = 35
const BRUSH_SOUND_THROTTLE_MS = 160
const MOVE_MIN_DIST_PX = 1.5
const DRAG_THRESHOLD_PX = 14
const PX_TO_PROGRESS = 0.42
const MAX_MOVE_DELTA = 18
const MAX_SPECKS = 24
const SPECK_COLORS = ['#f8d27a', '#e8af4f', '#fff1c7', '#d8963c'] as const

const target = computed<HanziEntry | undefined>(() => getHanziById(props.question.targetId))

const options = computed<HanziEntry[]>(() =>
  props.question.optionIds
    .map((id) => getHanziById(id))
    .filter((entry): entry is HanziEntry => entry !== undefined),
)

const brushProgress = reactive<Record<string, number>>({})
const activeMoundId = ref<string | null>(null)
const specks = ref<SandSpeck[]>([])

const uncoveredEmitted = new Set<string>()
const moundElements = new Map<string, HTMLElement>()
const pendingTimers = new Set<number>()

let speckCounter = 0
let activePointerId: number | null = null
let lastX = 0
let lastY = 0
let totalMoved = 0
let downMoundId: string | null = null
let downWasUncovered = false
let brushedThisStroke = false
let strokeAddedToDownMound = 0
let lastProcessedMoveEvent: PointerEvent | null = null
let lastBrushSoundAt = 0
let suppressClickUntil = 0
let suppressClickMoundId: string | null = null

function clearPendingTimers() {
  if (typeof window !== 'undefined') {
    for (const timerId of pendingTimers) {
      window.clearTimeout(timerId)
    }
  }
  pendingTimers.clear()
}

function detachWindowListeners() {
  if (typeof window === 'undefined') return
  window.removeEventListener('pointermove', onPitPointerMove)
  window.removeEventListener('pointerup', onWindowPointerEnd)
  window.removeEventListener('pointercancel', onWindowPointerCancel)
}

function resetSandboxState() {
  clearPendingTimers()
  detachWindowListeners()
  activePointerId = null
  activeMoundId.value = null
  downMoundId = null
  downWasUncovered = false
  brushedThisStroke = false
  strokeAddedToDownMound = 0
  lastProcessedMoveEvent = null
  lastBrushSoundAt = 0
  suppressClickUntil = 0
  suppressClickMoundId = null
  uncoveredEmitted.clear()
  specks.value = []

  for (const key of Object.keys(brushProgress)) {
    delete brushProgress[key]
  }
  for (const id of props.question.optionIds) {
    brushProgress[id] = 0
  }
}

watch(
  () => [props.question.targetId, props.index, props.question.optionIds.join(',')] as const,
  () => {
    resetSandboxState()
  },
  { immediate: true },
)

onUnmounted(() => {
  clearPendingTimers()
  detachWindowListeners()
  moundElements.clear()
})

function setMoundRef(id: string, el: Element | ComponentPublicInstance | null) {
  if (el instanceof HTMLElement) {
    moundElements.set(id, el)
  } else {
    moundElements.delete(id)
  }
}

function getProgress(id: string): number {
  return brushProgress[id] ?? 0
}

function isUncovered(id: string): boolean {
  return isFullyUncovered(getProgress(id))
}

function sandCoverStyle(id: string) {
  const ratio = getProgress(id) / 100
  const opacity = Math.max(0, 1 - ratio * 1.04)
  const scale = 1 - ratio * 0.36
  const shiftY = ratio * 16
  return {
    opacity: opacity.toFixed(3),
    transform: `translateY(${shiftY.toFixed(1)}px) scale(${scale.toFixed(3)})`,
  }
}

function sandCrustStyle(id: string) {
  const ratio = getProgress(id) / 100
  return {
    opacity: Math.max(0, 1 - ratio * 1.28).toFixed(3),
  }
}

function tileRevealStyle(id: string) {
  const ratio = getProgress(id) / 100
  if (ratio >= 1) return undefined
  const scale = 0.92 + ratio * 0.06
  return {
    transform: `scale(${scale.toFixed(3)})`,
  }
}

function specksForMound(id: string): SandSpeck[] {
  return specks.value.filter((s) => s.moundId === id)
}

function spawnSpecks(moundId: string, clientX?: number, clientY?: number, count = 3) {
  let xPct = 50
  let yPct = 50
  const el = moundElements.get(moundId)
  if (el && clientX !== undefined && clientY !== undefined) {
    const rect = el.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      xPct = Math.min(86, Math.max(14, ((clientX - rect.left) / rect.width) * 100))
      yPct = Math.min(84, Math.max(16, ((clientY - rect.top) / rect.height) * 100))
    }
  }

  const created: SandSpeck[] = []
  for (let i = 0; i < count; i += 1) {
    speckCounter += 1
    const angle = ((speckCounter * 137.5 + i * 71) % 360) * (Math.PI / 180)
    const dist = 20 + ((speckCounter * 17 + i * 11) % 24)
    created.push({
      id: speckCounter,
      moundId,
      xPct,
      yPct,
      dx: Math.round(Math.cos(angle) * dist),
      dy: Math.round(Math.sin(angle) * dist - 8),
      size: 5 + ((speckCounter + i) % 5),
      color: SPECK_COLORS[(speckCounter + i) % SPECK_COLORS.length]!,
    })
  }

  specks.value = [...specks.value, ...created].slice(-MAX_SPECKS)

  if (typeof window !== 'undefined') {
    const ids = new Set(created.map((s) => s.id))
    const timerId = window.setTimeout(() => {
      pendingTimers.delete(timerId)
      specks.value = specks.value.filter((s) => !ids.has(s.id))
    }, 420)
    pendingTimers.add(timerId)
  }
}

function resolveMoundIdAt(
  clientX: number,
  clientY: number,
  fallbackTarget: EventTarget | null,
): string | null {
  for (const [id, el] of moundElements.entries()) {
    const rect = el.getBoundingClientRect()
    if (
      rect.width > 0 &&
      rect.height > 0 &&
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    ) {
      return id
    }
  }

  if (typeof document !== 'undefined' && typeof document.elementFromPoint === 'function') {
    const hit = document.elementFromPoint(clientX, clientY)
    const moundEl = hit?.closest?.('[data-sand-mound]')
    if (moundEl instanceof HTMLElement && moundEl.dataset.sandMound) {
      return moundEl.dataset.sandMound
    }
  }

  if (fallbackTarget instanceof Element) {
    const moundEl = fallbackTarget.closest('[data-sand-mound]')
    if (moundEl instanceof HTMLElement && moundEl.dataset.sandMound) {
      return moundEl.dataset.sandMound
    }
  }

  return null
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

function brushMound(
  id: string,
  delta: number,
  clientX?: number,
  clientY?: number,
  forceSound = false,
): number {
  if (props.busy) return 0
  const prev = getProgress(id)
  if (isFullyUncovered(prev)) return 0

  const next = advanceBrushProgress(prev, delta)
  const applied = next - prev
  if (applied <= 0) return 0
  brushProgress[id] = next

  spawnSpecks(id, clientX, clientY, forceSound ? 5 : 2)

  const now = nowMs()
  if (forceSound || now - lastBrushSoundAt >= BRUSH_SOUND_THROTTLE_MS) {
    lastBrushSoundAt = now
    emit('brush')
  }

  if (isFullyUncovered(next) && !uncoveredEmitted.has(id)) {
    uncoveredEmitted.add(id)
    activeMoundId.value = null
    spawnSpecks(id, clientX, clientY, 8)
    emit('uncover', id)
  }
  return applied
}

function onPitPointerDown(event: PointerEvent) {
  if (props.busy) return
  if (event.pointerType === 'mouse' && event.button !== 0) return
  if (activePointerId !== null) return

  // 新的触摸/点击开始时立即清除上一手势的尾部 click 抑制
  suppressClickUntil = 0
  suppressClickMoundId = null

  const hitId = resolveMoundIdAt(event.clientX, event.clientY, event.target)
  activePointerId = event.pointerId
  lastX = event.clientX
  lastY = event.clientY
  totalMoved = 0
  downMoundId = hitId
  downWasUncovered = hitId !== null && isUncovered(hitId)
  brushedThisStroke = false
  strokeAddedToDownMound = 0

  if (hitId && !downWasUncovered) {
    activeMoundId.value = hitId
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', onPitPointerMove)
    window.addEventListener('pointerup', onWindowPointerEnd)
    window.addEventListener('pointercancel', onWindowPointerCancel)
  }
}

function onPitPointerMove(event: PointerEvent) {
  if (event === lastProcessedMoveEvent) return
  lastProcessedMoveEvent = event
  if (props.busy || activePointerId !== event.pointerId) return
  const dx = event.clientX - lastX
  const dy = event.clientY - lastY
  const dist = Math.hypot(dx, dy)
  if (dist < MOVE_MIN_DIST_PX) return

  lastX = event.clientX
  lastY = event.clientY
  totalMoved += dist

  const hitId = resolveMoundIdAt(event.clientX, event.clientY, event.target)
  if (hitId && !isUncovered(hitId)) {
    activeMoundId.value = hitId
    brushedThisStroke = true
    const delta = Math.min(MAX_MOVE_DELTA, dist * PX_TO_PROGRESS)
    const applied = brushMound(hitId, delta, event.clientX, event.clientY, false)
    if (hitId === downMoundId) {
      strokeAddedToDownMound += applied
    }
  } else {
    activeMoundId.value = null
  }
}

function finishPointerStroke() {
  activePointerId = null
  activeMoundId.value = null
  downMoundId = null
  downWasUncovered = false
  brushedThisStroke = false
  strokeAddedToDownMound = 0
  lastProcessedMoveEvent = null
  detachWindowListeners()
}

function onWindowPointerEnd(event: PointerEvent) {
  if (activePointerId !== event.pointerId) return

  const isTap = totalMoved < DRAG_THRESHOLD_PX
  if (!props.busy && isTap) {
    const tapId = resolveMoundIdAt(event.clientX, event.clientY, event.target) ?? downMoundId
    if (tapId && !isUncovered(tapId)) {
      const remainingTapDelta =
        tapId === downMoundId
          ? Math.max(0, TAP_BRUSH_DELTA - strokeAddedToDownMound)
          : TAP_BRUSH_DELTA
      if (remainingTapDelta > 0) {
        brushMound(tapId, remainingTapDelta, event.clientX, event.clientY, true)
      }
      suppressClickMoundId = tapId
      suppressClickUntil = nowMs() + 360
    } else if (downMoundId !== null && !downWasUncovered) {
      // 刚在轻触抖动中挖满 100% 时，防止紧随的 click 立刻误选
      suppressClickMoundId = downMoundId
      suppressClickUntil = nowMs() + 360
    }
  } else if (brushedThisStroke || (downMoundId !== null && !downWasUncovered)) {
    suppressClickMoundId = null
    suppressClickUntil = nowMs() + 360
  }

  finishPointerStroke()
}

function onWindowPointerCancel(event: PointerEvent) {
  if (activePointerId !== event.pointerId) return
  finishPointerStroke()
}

function isClickSuppressed(id: string): boolean {
  return (
    nowMs() < suppressClickUntil && (suppressClickMoundId === null || suppressClickMoundId === id)
  )
}

function onMoundFallbackClick(id: string) {
  if (props.busy || isUncovered(id) || isClickSuppressed(id)) return
  brushMound(id, TAP_BRUSH_DELTA, undefined, undefined, true)
}

function onMoundKeydown(id: string) {
  if (props.busy || isUncovered(id)) return
  brushMound(id, TAP_BRUSH_DELTA, undefined, undefined, true)
}

function onTileClick(id: string) {
  if (props.busy || !isUncovered(id) || isClickSuppressed(id)) return
  emit('pick', id)
}
</script>

<template>
  <section class="sand" data-view="sand">
    <progress-label :index="index" :total="total" />

    <div class="board">
      <!-- 顶部 / 左侧：木质宝箱听音木牌 + 看图提示 + 状态栏 -->
      <div class="cue-panel">
        <div class="signboard" :class="{ celebrating: feedback.mood === 'correct' }">
          <button
            type="button"
            class="chest-btn"
            :class="{ open: feedback.mood === 'correct' }"
            aria-label="点宝箱再听一遍声音"
            @click="emit('speak')"
          >
            <svg class="chest-svg" viewBox="0 0 88 76" aria-hidden="true">
              <!-- 答对时的暖金光芒 -->
              <g class="chest-glow">
                <ellipse cx="44" cy="34" rx="34" ry="20" fill="#ffe28a" opacity="0.72" />
                <path
                  d="M44 4 L46.5 11 L53.5 11.5 L48 15.8 L49.8 22.5 L44 18.6 L38.2 22.5 L40 15.8 L34.5 11.5 L41.5 11 Z"
                  fill="#ffd166"
                  stroke="#3b2a1a"
                  stroke-width="1.8"
                  stroke-linejoin="round"
                />
                <circle cx="20" cy="18" r="3.4" fill="#fff5b8" stroke="#3b2a1a" stroke-width="1.6" />
                <circle cx="69" cy="17" r="3" fill="#68e0cf" stroke="#3b2a1a" stroke-width="1.6" />
              </g>

              <!-- 宝箱底座 -->
              <rect
                x="12"
                y="37"
                width="64"
                height="31"
                rx="7"
                fill="#c2834b"
                stroke="#3b2a1a"
                stroke-width="3"
              />
              <line x1="14" y1="53" x2="74" y2="53" stroke="#9e6433" stroke-width="2.2" />
              <!-- 金色包边带 -->
              <rect
                x="22"
                y="37"
                width="8"
                height="31"
                fill="#f2b84b"
                stroke="#3b2a1a"
                stroke-width="2.4"
              />
              <rect
                x="58"
                y="37"
                width="8"
                height="31"
                fill="#f2b84b"
                stroke="#3b2a1a"
                stroke-width="2.4"
              />
              <!-- 内部暖金宝光（盖子弹开后露出） -->
              <ellipse class="chest-inner" cx="44" cy="37" rx="28" ry="6" fill="#ffd966" />

              <!-- 宝箱盖子 -->
              <g class="chest-lid">
                <path
                  d="M10 38 C10 21 21 15 44 15 C67 15 78 21 78 38 Z"
                  fill="#d89a5e"
                  stroke="#3b2a1a"
                  stroke-width="3"
                  stroke-linejoin="round"
                />
                <path
                  d="M22 17.5 V38 H30 V16.2 Z"
                  fill="#f6c75c"
                  stroke="#3b2a1a"
                  stroke-width="2.2"
                  stroke-linejoin="round"
                />
                <path
                  d="M58 16.2 V38 H66 V17.5 Z"
                  fill="#f6c75c"
                  stroke="#3b2a1a"
                  stroke-width="2.2"
                  stroke-linejoin="round"
                />
                <path
                  d="M19 25 Q44 20 69 25"
                  fill="none"
                  stroke="#f8e3ba"
                  stroke-width="2.4"
                  stroke-linecap="round"
                  opacity="0.7"
                />
              </g>

              <!-- 宝箱锁扣 -->
              <rect
                x="38"
                y="33"
                width="12"
                height="13"
                rx="4"
                fill="#ffd166"
                stroke="#3b2a1a"
                stroke-width="2.4"
              />
              <circle cx="44" cy="39" r="2.2" fill="#3b2a1a" />
              <line x1="44" y1="40" x2="44" y2="43.5" stroke="#3b2a1a" stroke-width="2" stroke-linecap="round" />
            </svg>
          </button>

          <div class="sign-actions">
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
              data-sand-hint-btn
              @click="emit('toggleHint')"
            >
              <span aria-hidden="true">🖼️</span>
              <span>{{ hintShown ? '收起图画' : '看图提示' }}</span>
            </button>
          </div>
        </div>

        <div v-if="hintShown && target" class="hint-card" data-sand-hint-card>
          <div class="hint-art">
            <hanzi-art :hanzi-id="target.id" />
          </div>
          <p class="hint-caption">听一听，挖出这个字牌吧！</p>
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
          <template v-else>用小手搓开沙堆，找出藏起来的字牌！</template>
        </p>
      </div>

      <!-- 主沙盘舞台：木框暖金沙盒 + 4 座可搓开的小沙堆 -->
      <div class="sandbox-frame">
        <span class="wood-peg tl" aria-hidden="true" />
        <span class="wood-peg tr" aria-hidden="true" />
        <span class="wood-peg bl" aria-hidden="true" />
        <span class="wood-peg br" aria-hidden="true" />
        <praise-stamp v-if="feedback.mood === 'correct'" :seed="index" />

        <div
          class="sand-pit"
          @pointerdown="onPitPointerDown"
          @pointermove="onPitPointerMove"
        >
          <!-- 角落小海星与贝壳装饰 -->
          <svg class="pit-decor decor-star" viewBox="0 0 32 32" aria-hidden="true">
            <path
              d="M16 3 L19.6 11.4 L28.6 12.2 L21.8 18.2 L23.8 27 L16 22.4 L8.2 27 L10.2 18.2 L3.4 12.2 L12.4 11.4 Z"
              fill="#f38b70"
              stroke="#9d7144"
              stroke-width="2"
              stroke-linejoin="round"
            />
          </svg>
          <svg class="pit-decor decor-shell" viewBox="0 0 36 28" aria-hidden="true">
            <path
              d="M6 22 C4 12 10 5 18 5 C26 5 32 12 30 22 Q18 26 6 22 Z"
              fill="#fff1da"
              stroke="#9d7144"
              stroke-width="2"
            />
            <path d="M18 5 V23 M12 7 L15 23 M24 7 L21 23" stroke="#d8b07b" stroke-width="1.6" />
          </svg>

          <div class="mound-grid">
            <div
              v-for="(item, idx) in options"
              :key="item.id"
              :ref="(el) => setMoundRef(item.id, el)"
              class="mound-cell"
              :class="{
                uncovered: isUncovered(item.id),
                brushing: activeMoundId === item.id && !isUncovered(item.id),
              }"
              :data-sand-mound="item.id"
              :data-progress="Math.round(getProgress(item.id))"
            >
              <!-- 埋在沙堆下面的木质字牌（挖出后亮起并可点选） -->
              <button
                type="button"
                class="wood-tile"
                :class="{
                  uncovered: isUncovered(item.id),
                  correct: feedback.mood === 'correct' && feedback.pickedId === item.id,
                  wrong: feedback.mood === 'wrong' && feedback.pickedId === item.id,
                }"
                :style="tileRevealStyle(item.id)"
                :disabled="busy || !isUncovered(item.id)"
                :tabindex="isUncovered(item.id) ? 0 : -1"
                :aria-hidden="!isUncovered(item.id)"
                :aria-label="`选择字牌 ${item.char}`"
                :data-sand-tile="isUncovered(item.id) ? item.id : undefined"
                @click="onTileClick(item.id)"
              >
                <span v-if="isUncovered(item.id)" class="sparkle s1" aria-hidden="true">✦</span>
                <span v-if="isUncovered(item.id)" class="sparkle s2" aria-hidden="true">✦</span>

                <hanzi-text
                  :char="item.char"
                  :pinyin="item.pinyin"
                  :show-pinyin="showPinyin"
                  size="lg"
                />

                <span
                  v-if="
                    isUncovered(item.id) &&
                    !(feedback.mood === 'correct' && feedback.pickedId === item.id)
                  "
                  class="pick-chip"
                >
                  选它！
                </span>

                <span
                  v-if="feedback.mood === 'correct' && feedback.pickedId === item.id"
                  class="badge ok"
                  aria-hidden="true"
                >
                  ✓
                </span>
              </button>

              <!-- 覆盖在字牌上的金色沙堆层 -->
              <div
                class="sand-cover"
                :class="{
                  cleared: isUncovered(item.id),
                  brushing: activeMoundId === item.id,
                }"
                :style="sandCoverStyle(item.id)"
                :role="isUncovered(item.id) ? undefined : 'button'"
                :tabindex="isUncovered(item.id) ? -1 : 0"
                :aria-hidden="isUncovered(item.id)"
                :aria-label="isUncovered(item.id) ? undefined : `搓开第 ${idx + 1} 座沙堆`"
                @click="onMoundFallbackClick(item.id)"
                @keydown.enter.prevent="onMoundKeydown(item.id)"
                @keydown.space.prevent="onMoundKeydown(item.id)"
              >
                <svg class="mound-svg" viewBox="0 0 140 120" aria-hidden="true">
                  <defs>
                    <linearGradient :id="`sand-hill-${idx}`" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#ffe7a6" />
                      <stop offset="56%" stop-color="#f2c166" />
                      <stop offset="100%" stop-color="#dca046" />
                    </linearGradient>
                  </defs>
                  <!-- 沙堆底座阴影 -->
                  <ellipse cx="70" cy="103" rx="60" ry="11" fill="rgba(138, 92, 41, 0.24)" />
                  <!-- 圆润沙丘主体 -->
                  <path
                    d="M10 99 C12 52 35 16 70 16 C105 16 128 52 130 99 C130 107 110 111 70 111 C30 111 10 107 10 99 Z"
                    :fill="`url(#sand-hill-${idx})`"
                    stroke="#8c5e30"
                    stroke-width="3.2"
                    stroke-linejoin="round"
                  />
                  <!-- 顶部暖光高光 -->
                  <path
                    d="M32 45 C42 28 56 23 73 24 C60 29 48 39 39 54 Z"
                    fill="#fff5d4"
                    opacity="0.72"
                  />
                  <!-- 沙丘表层波纹与颗粒（随进度更快消散） -->
                  <g :style="sandCrustStyle(item.id)">
                    <path
                      d="M34 66 Q70 55 106 66"
                      fill="none"
                      stroke="#c88d3d"
                      stroke-width="2.4"
                      stroke-linecap="round"
                      opacity="0.7"
                    />
                    <path
                      d="M26 84 Q70 75 114 84"
                      fill="none"
                      stroke="#c88d3d"
                      stroke-width="2.4"
                      stroke-linecap="round"
                      opacity="0.65"
                    />
                    <circle cx="46" cy="46" r="2.2" fill="#b87d35" opacity="0.65" />
                    <circle cx="94" cy="50" r="2.5" fill="#b87d35" opacity="0.6" />
                    <circle cx="62" cy="74" r="2.2" fill="#fff4d2" opacity="0.85" />
                    <circle cx="84" cy="92" r="2.4" fill="#b87d35" opacity="0.55" />
                    <circle cx="42" cy="91" r="2" fill="#fff4d2" opacity="0.8" />

                    <!-- 每座沙堆独有的海边小装饰 -->
                    <g v-if="idx % 4 === 0" transform="translate(86 30)">
                      <path
                        d="M0 10 C0 3 6 0 11 0 C16 0 22 3 22 10 Q11 14 0 10 Z"
                        fill="#ffded5"
                        stroke="#7a4f26"
                        stroke-width="1.8"
                      />
                      <line x1="11" y1="1" x2="11" y2="11" stroke="#d88f7e" stroke-width="1.4" />
                    </g>
                    <g v-else-if="idx % 4 === 1" transform="translate(30 30)">
                      <path
                        d="M10 0 L12.8 6.5 L19.8 7.2 L14.6 11.8 L16.1 18.6 L10 15.1 L3.9 18.6 L5.4 11.8 L0.2 7.2 L7.2 6.5 Z"
                        fill="#f38b70"
                        stroke="#7a4f26"
                        stroke-width="1.7"
                        stroke-linejoin="round"
                      />
                    </g>
                    <g v-else-if="idx % 4 === 2" transform="translate(88 32)">
                      <ellipse
                        cx="10"
                        cy="8"
                        rx="9"
                        ry="6.2"
                        fill="#d8e9e4"
                        stroke="#7a4f26"
                        stroke-width="1.8"
                      />
                      <ellipse cx="7.5" cy="6" rx="2.6" ry="1.4" fill="#ffffff" opacity="0.7" />
                    </g>
                    <g v-else transform="translate(34 32)">
                      <path
                        d="M9 0 L11.4 6.6 L18 9 L11.4 11.4 L9 18 L6.6 11.4 L0 9 L6.6 6.6 Z"
                        fill="#fff5b8"
                        stroke="#8c5e30"
                        stroke-width="1.6"
                        stroke-linejoin="round"
                      />
                    </g>
                  </g>
                </svg>

                <span v-if="getProgress(item.id) === 0" class="rub-hint">搓一搓</span>
                <span v-else-if="!isUncovered(item.id)" class="progress-pill" aria-hidden="true">
                  <span
                    class="progress-fill"
                    :style="{ width: `${Math.round(getProgress(item.id))}%` }"
                  />
                </span>
              </div>

              <!-- 搓沙飞溅的金色细沙颗粒 -->
              <div class="specks-layer" aria-hidden="true">
                <span
                  v-for="speck in specksForMound(item.id)"
                  :key="speck.id"
                  class="sand-speck"
                  :style="{
                    left: `${speck.xPct}%`,
                    top: `${speck.yPct}%`,
                    width: `${speck.size}px`,
                    height: `${speck.size}px`,
                    background: speck.color,
                    '--dx': `${speck.dx}px`,
                    '--dy': `${speck.dy}px`,
                  }"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sand {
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
  gap: 8px;
  padding: 8px 10px;
  border: 1.8px solid var(--line-paper);
  border-radius: 22px;
  background: linear-gradient(180deg, #fffefb 0%, #eff6f2 100%);
  box-shadow: var(--bevel-wood);
  transition: box-shadow 0.25s ease;
}

.signboard.celebrating {
  border-color: var(--teal);
  box-shadow:
    0 0 0 4px rgba(72, 169, 155, 0.34),
    var(--bevel-wood);
}

.chest-btn {
  display: grid;
  place-items: center;
  width: 56px;
  height: 52px;
  padding: 0;
  border: 0;
  border-radius: 14px;
  background: transparent;
  flex-shrink: 0;
}

.chest-btn:active {
  transform: scale(0.95);
}

.chest-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
  display: block;
}

.chest-glow {
  opacity: 0;
  transform: scale(0.65);
  transform-origin: 44px 34px;
  transition:
    opacity 0.28s ease,
    transform 0.35s cubic-bezier(0.22, 1.4, 0.36, 1);
}

.chest-inner {
  opacity: 0;
  transition: opacity 0.22s ease;
}

.chest-lid {
  transform-origin: 18px 36px;
  transition: transform 0.38s cubic-bezier(0.22, 1.4, 0.36, 1);
}

.chest-btn.open .chest-lid {
  transform: translate(-3px, -7px) rotate(-32deg);
}

.chest-btn.open .chest-inner {
  opacity: 1;
}

.chest-btn.open .chest-glow {
  opacity: 1;
  transform: scale(1.06);
}

.sign-actions {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.speaker-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 12px 4px 4px;
  border: 1.8px solid #93c8be;
  border-radius: 999px;
  background: linear-gradient(180deg, #fffefb 0%, #e1f3ef 100%);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 3px 0 #82b9ae;
  font-weight: 800;
  color: var(--teal-dark);
}

.speaker-btn:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #82b9ae;
}

.speaker-btn.invite {
  animation: speaker-invite 1.8s ease-in-out infinite;
}

.speaker-btn.speaking {
  background: linear-gradient(180deg, #dcf4ef 0%, #b9e6dd 100%);
  box-shadow:
    0 0 0 4px rgba(47, 139, 126, 0.28),
    0 3px 0 #82b9ae;
}

@keyframes speaker-invite {
  0%,
  100% {
    box-shadow:
      0 0 0 0 rgba(47, 139, 126, 0.38),
      inset 0 1px 0 #ffffff,
      0 3px 0 #82b9ae;
  }
  50% {
    box-shadow:
      0 0 0 7px rgba(47, 139, 126, 0),
      inset 0 1px 0 #ffffff,
      0 3px 0 #82b9ae;
  }
}

.speaker-svg {
  width: 38px;
  height: 38px;
  display: block;
  flex-shrink: 0;
}

.speaker-label {
  font-size: 0.92rem;
  white-space: nowrap;
}

.hint-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 46px;
  padding: 5px 11px 7px;
  border: 1.8px solid var(--line-paper);
  border-radius: 15px;
  background: linear-gradient(180deg, #fffefb 0%, #f1f7f4 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.88rem;
  font-weight: 800;
  white-space: nowrap;
}

.hint-btn.active {
  border-color: #d3962e;
  background: linear-gradient(180deg, #fff8e2 0%, #fbe29e 100%);
  color: var(--gold-dark);
  box-shadow:
    inset 0 1px 0 #fffdf8,
    0 3px 0 #d4b06b;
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
  border: 1.8px solid var(--line-paper);
  border-radius: 18px;
  background: radial-gradient(circle at 50% 40%, #fffefb 0%, #f1f7f4 100%);
  box-shadow: var(--bevel-paper);
  animation: fade-pop 0.25s ease;
}

.hint-art {
  width: 74px;
  height: 74px;
  flex-shrink: 0;
}

.hint-caption {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 800;
  color: var(--muted);
}

.feedback-bar {
  margin: 0;
  min-height: 2rem;
  padding: 5px 14px;
  border-radius: 999px;
  text-align: center;
  font-size: 0.92rem;
  font-weight: 800;
  color: var(--muted);
  background: rgba(252, 251, 246, 0.86);
  border: 1.5px solid var(--line-soft);
}

.feedback-bar.correct {
  color: var(--teal-dark);
  background: var(--teal-wash);
  border-color: var(--teal);
}

.feedback-bar.wrong {
  color: var(--vermilion-dark);
  background: var(--vermilion-wash);
  border-color: var(--vermilion);
}

/* ===== 青瓷园林暖金沙盒 ===== */
.sandbox-frame {
  position: relative;
  padding: 13px;
  border: 2px solid #96b9ae;
  border-radius: 28px;
  background:
    radial-gradient(ellipse 80% 45% at 50% 0%, rgba(255, 255, 255, 0.65) 0%, transparent 72%),
    linear-gradient(180deg, #e0efe9 0%, #c3dfd5 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.78),
    inset 0 -4px 0 rgba(78, 122, 111, 0.18),
    0 5px 0 #89aea2,
    0 12px 24px rgba(34, 62, 58, 0.12);
}

.wood-peg {
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 1.4px solid rgba(47, 94, 86, 0.45);
  background: radial-gradient(circle at 35% 30%, #fffdf8 0%, #7ba69a 100%);
  pointer-events: none;
}

.wood-peg.tl {
  top: 7px;
  left: 9px;
}

.wood-peg.tr {
  top: 7px;
  right: 9px;
}

.wood-peg.bl {
  bottom: 7px;
  left: 9px;
}

.wood-peg.br {
  bottom: 7px;
  right: 9px;
}

.sand-pit {
  position: relative;
  padding: 14px 12px;
  border: 2px solid #c69f64;
  border-radius: 20px;
  background:
    radial-gradient(rgba(164, 110, 44, 0.14) 1.2px, transparent 1.2px) 0 0 / 16px 16px,
    radial-gradient(rgba(255, 252, 235, 0.52) 1.1px, transparent 1.1px) 8px 8px / 18px 18px,
    linear-gradient(180deg, #fceac0 0%, #f5d896 58%, #ecc678 100%);
  box-shadow:
    inset 0 5px 12px rgba(133, 88, 37, 0.2),
    inset 0 -3px 6px rgba(255, 246, 214, 0.55);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  overflow: hidden;
}

.pit-decor {
  position: absolute;
  pointer-events: none;
  opacity: 0.55;
}

.decor-star {
  width: 24px;
  height: 24px;
  top: 6px;
  left: 8px;
  transform: rotate(-14deg);
}

.decor-shell {
  width: 28px;
  height: 22px;
  bottom: 6px;
  right: 10px;
  transform: rotate(10deg);
}

.mound-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 12px;
  max-width: 23rem;
  margin: 0 auto;
}

.mound-cell {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 132px;
  border-radius: 24px;
  touch-action: none;
}

/* ===== 埋藏的米字格宣纸字牌 ===== */
.wood-tile {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 2px;
  width: 100%;
  max-width: 152px;
  min-height: 122px;
  padding: 10px 8px 12px;
  border: 2px solid var(--line-paper);
  border-radius: 20px;
  background:
    var(--mizige-bg),
    linear-gradient(180deg, #fffefb 0%, #f6f6ee 100%);
  box-shadow: var(--bevel-paper);
  pointer-events: none;
  transition:
    transform 0.22s cubic-bezier(0.22, 1.35, 0.36, 1),
    box-shadow 0.22s ease,
    border-color 0.22s ease;
}

.wood-tile.uncovered {
  z-index: 3;
  pointer-events: auto;
  border-color: var(--teal);
  background:
    var(--mizige-bg),
    linear-gradient(180deg, #fffefb 0%, #f4faf7 100%);
  box-shadow:
    0 0 0 3px rgba(247, 200, 92, 0.72),
    inset 0 1px 0 #ffffff,
    0 5px 0 #82b4a8,
    0 10px 18px rgba(34, 62, 58, 0.14);
  animation: tile-pop 0.42s cubic-bezier(0.22, 1.45, 0.36, 1);
}

.wood-tile.uncovered:active:not(:disabled) {
  transform: translateY(3px) scale(0.97);
}

.wood-tile.correct {
  border-color: var(--teal-dark);
  background:
    var(--mizige-bg),
    linear-gradient(180deg, #eefbf8 0%, #cdeee6 100%);
  box-shadow:
    0 0 0 4px #72dccd,
    0 0 18px rgba(247, 200, 92, 0.65),
    0 5px 0 #1f6f64;
  animation: tile-win 0.52s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.wood-tile.wrong {
  border-color: var(--vermilion);
  box-shadow:
    0 0 0 3px rgba(214, 91, 74, 0.32),
    var(--bevel-paper);
  animation: tile-wiggle 0.44s ease;
}

.sparkle {
  position: absolute;
  font-size: 0.92rem;
  line-height: 1;
  color: var(--gold);
  text-shadow: 0 1px 0 #fffdf8;
  pointer-events: none;
  animation: sparkle-twinkle 1.6s ease-in-out infinite;
}

.sparkle.s1 {
  top: 6px;
  left: 9px;
}

.sparkle.s2 {
  top: 7px;
  right: 9px;
  animation-delay: 0.45s;
}

.pick-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1.6px solid #1f6f64;
  background: linear-gradient(180deg, #47a99b 0%, #2d8a7d 100%);
  color: #fffdf8;
  font-size: 0.76rem;
  font-weight: 800;
  line-height: 1.25;
  box-shadow: 0 2px 0 #1d645b;
}

.badge.ok {
  position: absolute;
  top: 6px;
  right: 7px;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2px solid #9c3428;
  background: var(--vermilion);
  color: #fffdf8;
  font-size: 1rem;
  font-weight: 900;
}

/* ===== 可搓开的金色沙堆层 ===== */
.sand-cover {
  position: absolute;
  inset: -4px -2px;
  z-index: 2;
  display: grid;
  place-items: center;
  cursor: grab;
  touch-action: none;
  transform-origin: 50% 78%;
  transition:
    opacity 0.14s ease-out,
    transform 0.14s ease-out;
}

.sand-cover.brushing {
  cursor: grabbing;
  filter: brightness(1.04);
}

.sand-cover.cleared {
  pointer-events: none;
  opacity: 0 !important;
}

.mound-svg {
  width: 100%;
  height: 100%;
  max-width: 162px;
  max-height: 138px;
  display: block;
  pointer-events: none;
  filter: drop-shadow(0 3px 4px rgba(122, 79, 38, 0.16));
}

.rub-hint {
  position: absolute;
  bottom: 13px;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(255, 251, 240, 0.88);
  border: 1.8px solid rgba(122, 79, 38, 0.42);
  font-size: 0.78rem;
  font-weight: 800;
  color: #7d5329;
  pointer-events: none;
}

.progress-pill {
  position: absolute;
  bottom: 13px;
  width: 68px;
  height: 9px;
  padding: 1px;
  border-radius: 999px;
  border: 1.8px solid #7d5329;
  background: rgba(255, 250, 236, 0.9);
  overflow: hidden;
  pointer-events: none;
}

.progress-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f4a261 0%, #2a9d8f 100%);
  transition: width 0.08s linear;
}

/* ===== 飞溅的沙粒 ===== */
.specks-layer {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
  overflow: visible;
}

.sand-speck {
  position: absolute;
  border-radius: 50%;
  border: 1px solid rgba(122, 79, 38, 0.35);
  animation: speck-fly 0.42s ease-out forwards;
}

@keyframes speck-fly {
  0% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.35);
  }
}

@keyframes tile-pop {
  0% {
    transform: scale(0.9);
  }
  55% {
    transform: scale(1.07) translateY(-4px);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes tile-win {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.09) translateY(-5px);
  }
  100% {
    transform: scale(1.03);
  }
}

@keyframes tile-wiggle {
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

@keyframes sparkle-twinkle {
  0%,
  100% {
    opacity: 0.65;
    transform: scale(0.92);
  }
  50% {
    opacity: 1;
    transform: scale(1.18);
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
  .chest-btn {
    width: 48px;
    height: 44px;
  }

  .speaker-svg {
    width: 34px;
    height: 34px;
  }

  .hint-btn {
    min-height: 40px;
    padding: 4px 10px 6px;
  }

  .hint-art {
    width: 58px;
    height: 58px;
  }

  .sandbox-frame {
    padding: 10px;
  }

  .sand-pit {
    padding: 10px;
  }

  .mound-cell {
    min-height: 112px;
  }

  .wood-tile {
    min-height: 106px;
    padding: 8px 6px 10px;
  }

  .pick-chip {
    font-size: 0.72rem;
    padding: 1px 8px;
  }
}

@media (max-width: 380px) {
  .signboard {
    gap: 6px;
    padding: 7px 8px;
  }

  .chest-btn {
    width: 46px;
    height: 42px;
  }

  .speaker-svg {
    width: 34px;
    height: 34px;
  }

  .speaker-label {
    font-size: 0.84rem;
  }

  .hint-btn {
    padding: 4px 8px 6px;
    font-size: 0.82rem;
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
    gap: 10px;
    padding: 12px 14px;
  }

  .chest-btn {
    width: 82px;
    height: 70px;
    margin: 0 auto;
  }

  .sign-actions {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .speaker-btn,
  .hint-btn {
    justify-content: center;
  }

  .speaker-svg {
    width: 42px;
    height: 42px;
  }

  .speaker-label {
    font-size: 1rem;
  }

  .hint-btn {
    font-size: 0.94rem;
  }

  .mound-grid {
    gap: 18px 16px;
    max-width: 25rem;
  }

  .mound-cell {
    min-height: 142px;
  }

  .wood-tile {
    min-height: 132px;
  }
}
</style>
