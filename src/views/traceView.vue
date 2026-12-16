<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import progressLabel from '../components/progressLabel.vue'
import type { TraceEntry, TracePoint, TraceStroke } from '../data/traceBank'
import {
  evaluateStrokeTrace,
  polylineLength,
  samplePolylinePoint,
  strokeToSvgPath,
  type TraceQuestion,
} from '../logic/traceProblem'

const props = defineProps<{
  question: TraceQuestion
  entry: TraceEntry
  completedStrokes: number
  index: number
  total: number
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
  strokeDone: [strokeIndex: number]
  strokeRetry: []
}>()

const SAND_SPECKS: readonly { x: number; y: number; r: number; o: number }[] = [
  { x: 14, y: 15, r: 0.7, o: 0.28 },
  { x: 86, y: 17, r: 0.85, o: 0.24 },
  { x: 22, y: 86, r: 0.75, o: 0.26 },
  { x: 81, y: 88, r: 0.8, o: 0.25 },
  { x: 11, y: 54, r: 0.65, o: 0.22 },
  { x: 90, y: 46, r: 0.7, o: 0.24 },
  { x: 37, y: 12, r: 0.65, o: 0.22 },
  { x: 65, y: 89, r: 0.7, o: 0.24 },
  { x: 74, y: 31, r: 0.6, o: 0.18 },
  { x: 29, y: 66, r: 0.6, o: 0.18 },
]

const SPARKLE_RAYS: readonly { dx: number; dy: number; r: number }[] = [
  { dx: 0, dy: -11, r: 2.3 },
  { dx: 9.5, dy: -5.5, r: 1.8 },
  { dx: 9.5, dy: 5.5, r: 2.1 },
  { dx: 0, dy: 11, r: 1.7 },
  { dx: -9.5, dy: 5.5, r: 2.2 },
  { dx: -9.5, dy: -5.5, r: 1.9 },
]

const padRef = ref<SVGSVGElement | null>(null)
const drawing = ref(false)
const activePointerId = ref<number | null>(null)
const drawnPoints = ref<TracePoint[]>([])
const fadingPath = ref('')
const retryHint = ref('')
const guidePulse = ref(false)
const sparkleOrigin = ref<TracePoint | null>(null)
const sparkleKey = ref(0)
const reducedMotion = ref(false)
const fireflyProgress = ref(0)

let rafId = 0
let cycleStartMs = 0
let pulseTimer = 0
let fadeTimer = 0
let retryTimer = 0
let sparkleTimer = 0
let motionQuery: MediaQueryList | null = null

const totalStrokes = computed(() => props.entry.strokes.length)

const safeCompleted = computed(() =>
  Math.max(0, Math.min(props.completedStrokes, totalStrokes.value)),
)

const allCompleted = computed(
  () => safeCompleted.value >= totalStrokes.value || props.feedback.mood === 'correct',
)

const activeStroke = computed<TraceStroke | null>(() =>
  allCompleted.value ? null : (props.entry.strokes[safeCompleted.value] ?? null),
)

const ghostPaths = computed(() => props.entry.strokes.map((stroke) => strokeToSvgPath(stroke.points)))

const completedPaths = computed(() => {
  const count = props.feedback.mood === 'correct' ? totalStrokes.value : safeCompleted.value
  return props.entry.strokes.slice(0, count).map((stroke) => strokeToSvgPath(stroke.points))
})

const activePath = computed(() =>
  activeStroke.value ? strokeToSvgPath(activeStroke.value.points) : '',
)

const activeStart = computed<TracePoint | null>(() => activeStroke.value?.points[0] ?? null)

const activeEnd = computed<TracePoint | null>(() => {
  const pts = activeStroke.value?.points
  return pts && pts.length > 0 ? pts[pts.length - 1]! : null
})

const activeIsDot = computed(() =>
  activeStroke.value ? polylineLength(activeStroke.value.points) < 16 : false,
)

const initialSample = computed(() =>
  activeStroke.value ? samplePolylinePoint(activeStroke.value.points, 0) : null,
)

const fireflySample = computed(() => {
  if (!activeStroke.value) return null
  const progress = reducedMotion.value ? 0 : fireflyProgress.value
  return samplePolylinePoint(activeStroke.value.points, progress)
})

const fireflyTrail = computed(() => {
  if (!activeStroke.value || reducedMotion.value || fireflyProgress.value <= 0.04) return []
  return [0.07, 0.14, 0.22].map((offset, idx) => {
    const sample = samplePolylinePoint(
      activeStroke.value!.points,
      Math.max(0, fireflyProgress.value - offset),
    )
    return {
      point: sample.point,
      r: 2.2 - idx * 0.45,
      opacity: 0.72 - idx * 0.2,
    }
  })
})

const drawnPath = computed(() => strokeToSvgPath(drawnPoints.value))

const stardustDots = computed<TracePoint[]>(() => {
  const pts = drawnPoints.value
  if (pts.length === 0) return []
  if (pts.length <= 12) return pts
  const step = Math.ceil(pts.length / 12)
  const out: TracePoint[] = []
  for (let i = 0; i < pts.length; i += step) {
    out.push(pts[i]!)
  }
  const last = pts[pts.length - 1]!
  if (out[out.length - 1] !== last) out.push(last)
  return out
})

const strokeSteps = computed(() =>
  Array.from({ length: totalStrokes.value }, (_, i) => i),
)

const noteMood = computed<'idle' | 'correct' | 'encourage'>(() => {
  if (props.feedback.mood === 'correct') return 'correct'
  if (props.feedback.mood === 'wrong' || retryHint.value) return 'encourage'
  return 'idle'
})

const noteText = computed(() => {
  if (props.feedback.mood === 'correct') {
    return props.feedback.note || `${props.entry.char} · ${props.entry.word} 写得真漂亮！`
  }
  if (props.feedback.mood === 'wrong') {
    return props.feedback.note || '顺着小萤火虫再画一次哦'
  }
  if (retryHint.value) {
    return retryHint.value
  }
  if (activeStroke.value) {
    return activeIsDot.value
      ? `点一点发光的小圆点，画出「${activeStroke.value.name}」`
      : `跟着小萤火虫，从发光圆点画出「${activeStroke.value.name}」`
  }
  return `一笔一笔写出「${props.entry.char}」`
})

function clearTimer(id: number): number {
  if (id && typeof window !== 'undefined') window.clearTimeout(id)
  return 0
}

function stopFireflyLoop() {
  if (rafId && typeof window !== 'undefined') {
    window.cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2
}

function startFireflyLoop() {
  stopFireflyLoop()
  fireflyProgress.value = 0
  cycleStartMs = 0
  if (
    typeof window === 'undefined' ||
    typeof window.requestAnimationFrame !== 'function' ||
    reducedMotion.value ||
    !activeStroke.value
  ) {
    return
  }

  const strokeLen = polylineLength(activeStroke.value.points)
  const leadPauseMs = 340
  const glideMs = Math.max(1150, Math.min(2100, 950 + strokeLen * 12))
  const tailPauseMs = 460
  const cycleMs = leadPauseMs + glideMs + tailPauseMs

  const step = (now: number) => {
    if (!activeStroke.value || reducedMotion.value) {
      rafId = 0
      return
    }
    if (cycleStartMs === 0) cycleStartMs = now
    const elapsed = (now - cycleStartMs) % cycleMs
    if (elapsed <= leadPauseMs) {
      fireflyProgress.value = 0
    } else if (elapsed <= leadPauseMs + glideMs) {
      const raw = (elapsed - leadPauseMs) / glideMs
      fireflyProgress.value = easeInOutQuad(raw)
    } else {
      fireflyProgress.value = 1
    }
    rafId = window.requestAnimationFrame(step)
  }

  rafId = window.requestAnimationFrame(step)
}

function replayGuide(flash = true) {
  cycleStartMs = 0
  fireflyProgress.value = 0
  if (flash && typeof window !== 'undefined') {
    pulseTimer = clearTimer(pulseTimer)
    guidePulse.value = true
    pulseTimer = window.setTimeout(() => {
      guidePulse.value = false
      pulseTimer = 0
    }, 950)
  }
  if (!reducedMotion.value && activeStroke.value) {
    startFireflyLoop()
  }
}

function triggerSparkle(origin: TracePoint) {
  sparkleOrigin.value = origin
  sparkleKey.value += 1
  if (typeof window !== 'undefined') {
    sparkleTimer = clearTimer(sparkleTimer)
    sparkleTimer = window.setTimeout(() => {
      sparkleOrigin.value = null
      sparkleTimer = 0
    }, 700)
  }
}

function showGentleRetry(attempt: readonly TracePoint[]) {
  if (attempt.length === 1) {
    const [x, y] = attempt[0]!
    fadingPath.value = `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 0.1).toFixed(1)} ${(y + 0.1).toFixed(1)}`
  } else {
    fadingPath.value = strokeToSvgPath(attempt)
  }
  retryHint.value = '顺着小萤火虫再画一次哦'
  replayGuide(true)

  if (typeof window !== 'undefined') {
    fadeTimer = clearTimer(fadeTimer)
    fadeTimer = window.setTimeout(() => {
      fadingPath.value = ''
      fadeTimer = 0
    }, 540)

    retryTimer = clearTimer(retryTimer)
    retryTimer = window.setTimeout(() => {
      retryHint.value = ''
      retryTimer = 0
    }, 2600)
  }
}

function toSvgPoint(event: PointerEvent): TracePoint | null {
  const svg = padRef.value
  if (!svg) return null
  const rect = svg.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100))
  const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100))
  return [x, y]
}

function releaseCapture(pointerId: number) {
  try {
    if (padRef.value?.hasPointerCapture?.(pointerId)) {
      padRef.value.releasePointerCapture(pointerId)
    }
  } catch {
    // 忽略测试环境或不支持指针捕获的浏览器异常
  }
}

function onPointerDown(event: PointerEvent) {
  if (props.busy || allCompleted.value || !activeStroke.value) return
  if (event.pointerType === 'mouse' && event.button !== 0) return
  if (activePointerId.value !== null) return

  const pt = toSvgPoint(event)
  if (!pt) return

  try {
    padRef.value?.setPointerCapture?.(event.pointerId)
  } catch {
    // ignore
  }

  activePointerId.value = event.pointerId
  drawing.value = true
  drawnPoints.value = [pt]
  fadingPath.value = ''
  retryHint.value = ''
}

function onPointerMove(event: PointerEvent) {
  if (!drawing.value || event.pointerId !== activePointerId.value) return
  const pt = toSvgPoint(event)
  if (!pt) return
  const prev = drawnPoints.value[drawnPoints.value.length - 1]
  if (!prev || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) >= 1.2) {
    drawnPoints.value = [...drawnPoints.value, pt]
  }
}

function onPointerUp(event: PointerEvent) {
  if (!drawing.value || event.pointerId !== activePointerId.value) return
  releaseCapture(event.pointerId)

  const pt = toSvgPoint(event)
  const attempt = drawnPoints.value.slice()
  if (pt) {
    const prev = attempt[attempt.length - 1]
    if (!prev || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) >= 0.5) {
      attempt.push(pt)
    }
  }

  drawing.value = false
  activePointerId.value = null
  drawnPoints.value = []

  const stroke = activeStroke.value
  if (!stroke || props.busy) return

  const result = evaluateStrokeTrace(stroke, attempt)
  if (result.ok) {
    retryHint.value = ''
    fadingPath.value = ''
    triggerSparkle(activeEnd.value ?? attempt[attempt.length - 1] ?? [50, 50])
    emit('strokeDone', safeCompleted.value)
    return
  }

  showGentleRetry(attempt)
  emit('strokeRetry')
}

function onPointerCancel(event: PointerEvent) {
  if (event.pointerId !== activePointerId.value) return
  releaseCapture(event.pointerId)
  drawing.value = false
  activePointerId.value = null
  drawnPoints.value = []
}

function onReducedMotionChange(event: MediaQueryListEvent) {
  reducedMotion.value = event.matches
}

watch(
  () => [props.question.traceId, props.index] as const,
  () => {
    drawing.value = false
    activePointerId.value = null
    drawnPoints.value = []
    fadingPath.value = ''
    retryHint.value = ''
    sparkleOrigin.value = null
    guidePulse.value = false
    startFireflyLoop()
  },
)

watch(
  () => props.completedStrokes,
  () => {
    drawing.value = false
    activePointerId.value = null
    drawnPoints.value = []
    fadingPath.value = ''
    retryHint.value = ''
    startFireflyLoop()
  },
)

watch(
  () => [activeStroke.value, reducedMotion.value] as const,
  () => {
    startFireflyLoop()
  },
)

onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion.value = motionQuery.matches
    motionQuery.addEventListener?.('change', onReducedMotionChange)
  }
  startFireflyLoop()
})

onUnmounted(() => {
  stopFireflyLoop()
  pulseTimer = clearTimer(pulseTimer)
  fadeTimer = clearTimer(fadeTimer)
  retryTimer = clearTimer(retryTimer)
  sparkleTimer = clearTimer(sparkleTimer)
  motionQuery?.removeEventListener?.('change', onReducedMotionChange)
})
</script>

<template>
  <section class="trace" data-view="trace">
    <progress-label :index="index" :total="total" />

    <div class="trace-layout">
      <!-- 顶部 / 左栏：目标字卡 + 听声音 / 萤火虫示范 + 笔画进度 -->
      <div class="cue-col">
        <div class="target-card" :class="{ solved: feedback.mood === 'correct' }">
          <div class="target-head">
            <div class="target-hanzi">
              <hanzi-text
                :char="entry.char"
                :pinyin="entry.pinyin"
                :show-pinyin="showPinyin"
                size="md"
              />
            </div>

            <div class="target-meta">
              <span class="target-word">{{ entry.word }}</span>
              <span class="stroke-pill" data-trace-stroke-pill>
                <template v-if="activeStroke">
                  第 {{ safeCompleted + 1 }} / {{ totalStrokes }} 笔 · {{ activeStroke.name }}
                </template>
                <template v-else>✨ 共 {{ totalStrokes }} 笔 · 写好啦</template>
              </span>
              <div class="stroke-dots" aria-hidden="true">
                <span
                  v-for="step in strokeSteps"
                  :key="step"
                  class="stroke-dot"
                  :class="{
                    done: step < safeCompleted || feedback.mood === 'correct',
                    active: !allCompleted && step === safeCompleted,
                  }"
                />
              </div>
            </div>

            <div v-if="entry.artHanziId" class="target-art">
              <hanzi-art :hanzi-id="entry.artHanziId" />
            </div>
            <div v-else class="target-firefly-emblem" aria-hidden="true">
              <svg viewBox="0 0 64 64" class="emblem-svg">
                <circle cx="32" cy="32" r="24" fill="#fff4c4" opacity="0.85" />
                <ellipse
                  cx="23"
                  cy="24"
                  rx="10"
                  ry="6"
                  transform="rotate(-26 23 24)"
                  fill="#fffdf8"
                  stroke="#3b2a1a"
                  stroke-width="2.4"
                />
                <ellipse
                  cx="41"
                  cy="24"
                  rx="10"
                  ry="6"
                  transform="rotate(26 41 24)"
                  fill="#fffdf8"
                  stroke="#3b2a1a"
                  stroke-width="2.4"
                />
                <circle cx="32" cy="24" r="6" fill="#3b2a1a" />
                <ellipse
                  cx="32"
                  cy="38"
                  rx="8.5"
                  ry="11"
                  fill="#ffd166"
                  stroke="#3b2a1a"
                  stroke-width="2.5"
                />
                <circle cx="32" cy="40" r="4.5" fill="#fff9d2" />
              </svg>
            </div>
          </div>

          <div class="target-actions">
            <button
              type="button"
              class="action-pill speak-pill"
              :class="{
                speaking: speaking,
                invite: !promptHeard && !speaking,
              }"
              aria-label="听声音"
              data-trace-speak
              @click="emit('speak')"
            >
              <span aria-hidden="true">🔊</span>
              <span>{{ speaking ? '正在读...' : '听声音' }}</span>
            </button>

            <button
              type="button"
              class="action-pill demo-pill"
              :class="{ pulsing: guidePulse }"
              :disabled="allCompleted"
              data-trace-demo
              @click="replayGuide(true)"
            >
              <span aria-hidden="true">✨</span>
              <span>萤火虫示范</span>
            </button>
          </div>
        </div>

        <p
          class="trace-note"
          :class="noteMood"
          role="status"
          aria-live="polite"
          data-trace-note
        >
          <template v-if="noteMood === 'correct'">🌟 {{ noteText }} 🌟</template>
          <template v-else-if="noteMood === 'encourage'">🪄 {{ noteText }}</template>
          <template v-else>{{ noteText }}</template>
        </p>
      </div>

      <!-- 主舞台：木质萤火虫描红沙盘 -->
      <div class="tray-col">
        <div
          class="sand-frame"
          :class="{
            solved: feedback.mood === 'correct',
            guiding: guidePulse,
          }"
        >
          <span class="wood-peg tl" aria-hidden="true" />
          <span class="wood-peg tr" aria-hidden="true" />
          <span class="wood-peg bl" aria-hidden="true" />
          <span class="wood-peg br" aria-hidden="true" />

          <div class="sand-bed">
            <svg
              ref="padRef"
              class="sand-svg"
              viewBox="0 0 100 100"
              role="application"
              :aria-label="`在沙盘里跟着萤火虫描红「${entry.char}」`"
              data-trace-pad
              @pointerdown="onPointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="onPointerCancel"
            >
              <defs>
                <radialGradient id="trace-sand-bg" cx="50%" cy="42%" r="68%">
                  <stop offset="0%" stop-color="#fffbf2" />
                  <stop offset="68%" stop-color="#f9ecd3" />
                  <stop offset="100%" stop-color="#f0dab4" />
                </radialGradient>

                <radialGradient id="trace-firefly-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#fff8b8" stop-opacity="0.96" />
                  <stop offset="48%" stop-color="#ffd166" stop-opacity="0.62" />
                  <stop offset="100%" stop-color="#f4a261" stop-opacity="0" />
                </radialGradient>

                <radialGradient id="trace-win-aura" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#fff4b8" stop-opacity="0.65" />
                  <stop offset="70%" stop-color="#7be6d8" stop-opacity="0.18" />
                  <stop offset="100%" stop-color="#7be6d8" stop-opacity="0" />
                </radialGradient>
              </defs>

              <!-- 暖阳细沙底板 -->
              <rect x="0" y="0" width="100" height="100" rx="10" fill="url(#trace-sand-bg)" />

              <!-- 细沙微粒 -->
              <g pointer-events="none" aria-hidden="true">
                <circle
                  v-for="(speck, idx) in SAND_SPECKS"
                  :key="idx"
                  :cx="speck.x"
                  :cy="speck.y"
                  :r="speck.r"
                  fill="#b58754"
                  :opacity="speck.o"
                />
              </g>

              <!-- 完成时的温暖金光底晕 -->
              <circle
                v-if="feedback.mood === 'correct'"
                cx="50"
                cy="50"
                r="44"
                fill="url(#trace-win-aura)"
                class="win-aura"
                pointer-events="none"
              />

              <!-- 柔和虚线米字格 -->
              <g
                class="mizige"
                stroke="#b08758"
                stroke-opacity="0.34"
                stroke-width="0.7"
                stroke-dasharray="2.4 2.4"
                fill="none"
                pointer-events="none"
              >
                <rect x="8" y="8" width="84" height="84" rx="5" stroke-dasharray="none" stroke-opacity="0.28" />
                <line x1="50" y1="8" x2="50" y2="92" />
                <line x1="8" y1="50" x2="92" y2="50" />
                <line x1="8" y1="8" x2="92" y2="92" stroke-opacity="0.22" />
                <line x1="92" y1="8" x2="8" y2="92" stroke-opacity="0.22" />
              </g>

              <!-- 1. 全字沙槽轮廓（浅暖沙棕色） -->
              <g class="ghost-layer" fill="none" pointer-events="none">
                <path
                  v-for="(d, idx) in ghostPaths"
                  :key="`ghost-${idx}`"
                  :d="d"
                  stroke="#d5b890"
                  stroke-opacity="0.54"
                  stroke-width="10"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <path
                  v-for="(d, idx) in ghostPaths"
                  :key="`ghost-inner-${idx}`"
                  :d="d"
                  stroke="#e7cfa9"
                  stroke-opacity="0.45"
                  stroke-width="6.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </g>

              <!-- 2. 已写好的笔画（温润深咖墨色） -->
              <g
                class="completed-layer"
                :class="{ celebrating: feedback.mood === 'correct' }"
                fill="none"
                pointer-events="none"
              >
                <path
                  v-for="(d, idx) in completedPaths"
                  :key="`done-glow-${idx}`"
                  :d="d"
                  :stroke="feedback.mood === 'correct' ? '#ffd166' : '#f4d39e'"
                  :stroke-opacity="feedback.mood === 'correct' ? 0.72 : 0.4"
                  stroke-width="11.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <path
                  v-for="(d, idx) in completedPaths"
                  :key="`done-${idx}`"
                  :d="d"
                  stroke="#3b2a1a"
                  stroke-width="8.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <path
                  v-for="(d, idx) in completedPaths"
                  :key="`done-sheen-${idx}`"
                  :d="d"
                  stroke="#634830"
                  stroke-opacity="0.38"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </g>

              <!-- 3. 当前引导笔画（发光金虚线 + 起点灯塔 + 飞行萤火虫） -->
              <g v-if="activeStroke && activePath" class="active-guide" pointer-events="none">
                <!-- 柔和金光槽 -->
                <path
                  :d="activePath"
                  fill="none"
                  stroke="#ffe28a"
                  :stroke-opacity="guidePulse ? 0.85 : 0.56"
                  stroke-width="10.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <!-- 金色流动虚线 -->
                <path
                  :d="activePath"
                  class="guide-dashes"
                  fill="none"
                  stroke="#d98218"
                  stroke-width="2.5"
                  stroke-dasharray="3.2 4.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />

                <!-- 终点小金环（长笔画展示） -->
                <circle
                  v-if="activeEnd && !activeIsDot"
                  :cx="activeEnd[0]"
                  :cy="activeEnd[1]"
                  r="3.2"
                  fill="#fff9d6"
                  stroke="#d98218"
                  stroke-width="1.3"
                  opacity="0.88"
                />

                <!-- 起点发光圆点 -->
                <g v-if="activeStart">
                  <circle
                    :cx="activeStart[0]"
                    :cy="activeStart[1]"
                    r="6.6"
                    class="start-pulse"
                    fill="#ffd166"
                    opacity="0.38"
                  />
                  <circle
                    :cx="activeStart[0]"
                    :cy="activeStart[1]"
                    r="3.4"
                    fill="#ffbe3b"
                    stroke="#3b2a1a"
                    stroke-width="1.15"
                  />
                </g>

                <!-- 减弱动效模式：在起点旁展示清晰金色方向箭头 -->
                <g
                  v-if="reducedMotion && initialSample && !activeIsDot"
                  :transform="`translate(${initialSample.point[0]} ${initialSample.point[1]}) rotate(${initialSample.angleDeg})`"
                  data-reduced-motion-arrow
                >
                  <path
                    d="M 7.5 0 L 14.5 0 M 11.4 -3.1 L 14.8 0 L 11.4 3.1"
                    fill="none"
                    stroke="#d98218"
                    stroke-width="2.1"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </g>

                <!-- 飞行萤火虫尾迹金粉 -->
                <circle
                  v-for="(mote, idx) in fireflyTrail"
                  :key="`trail-${idx}`"
                  :cx="mote.point[0]"
                  :cy="mote.point[1]"
                  :r="mote.r"
                  fill="#ffe580"
                  :opacity="drawing ? mote.opacity * 0.35 : mote.opacity"
                />

                <!-- 发光小萤火虫精灵 -->
                <g
                  v-if="fireflySample"
                  class="firefly"
                  :class="{ dimmed: drawing }"
                  :transform="`translate(${fireflySample.point[0]} ${fireflySample.point[1]}) rotate(${fireflySample.angleDeg})`"
                  data-trace-firefly
                >
                  <circle cx="0" cy="0" r="8.8" fill="url(#trace-firefly-glow)" />
                  <ellipse
                    cx="-0.5"
                    cy="-3.6"
                    rx="3.3"
                    ry="1.8"
                    transform="rotate(-24 -0.5 -3.6)"
                    fill="#fffef5"
                    fill-opacity="0.92"
                    stroke="#3b2a1a"
                    stroke-width="0.7"
                  />
                  <ellipse
                    cx="-0.5"
                    cy="3.6"
                    rx="3.3"
                    ry="1.8"
                    transform="rotate(24 -0.5 3.6)"
                    fill="#fffef5"
                    fill-opacity="0.92"
                    stroke="#3b2a1a"
                    stroke-width="0.7"
                  />
                  <ellipse
                    cx="-1.4"
                    cy="0"
                    rx="3.8"
                    ry="2.5"
                    fill="#ffd166"
                    stroke="#3b2a1a"
                    stroke-width="0.85"
                  />
                  <circle cx="-2.4" cy="0" r="1.6" fill="#fffbe0" />
                  <circle cx="2.5" cy="0" r="1.8" fill="#3b2a1a" />
                </g>
              </g>

              <!-- 4. 重试时柔和淡出的上一笔（温暖金色，无刺眼红叉） -->
              <path
                v-if="fadingPath"
                :d="fadingPath"
                class="fading-trail"
                fill="none"
                stroke="#e8a750"
                stroke-width="6.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                pointer-events="none"
              />

              <!-- 5. 孩子手指划出的实时金色星尘轨迹 -->
              <g v-if="drawnPoints.length > 0" class="live-trail" pointer-events="none">
                <template v-if="drawnPoints.length === 1">
                  <circle
                    :cx="drawnPoints[0]![0]"
                    :cy="drawnPoints[0]![1]"
                    r="6.2"
                    fill="#ffd166"
                    opacity="0.58"
                  />
                  <circle
                    :cx="drawnPoints[0]![0]"
                    :cy="drawnPoints[0]![1]"
                    r="3.6"
                    fill="#f59e0b"
                  />
                </template>
                <template v-else>
                  <path
                    :d="drawnPath"
                    fill="none"
                    stroke="#ffd166"
                    stroke-opacity="0.58"
                    stroke-width="11"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <path
                    :d="drawnPath"
                    fill="none"
                    stroke="#e88a1a"
                    stroke-width="6.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <path
                    :d="drawnPath"
                    fill="none"
                    stroke="#fff7cf"
                    stroke-opacity="0.75"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </template>

                <circle
                  v-for="(dot, idx) in stardustDots"
                  :key="`dust-${idx}`"
                  :cx="dot[0] + (idx % 2 === 0 ? 1.4 : -1.4)"
                  :cy="dot[1] + (idx % 3 === 0 ? -1.4 : 1.2)"
                  :r="idx % 2 === 0 ? 1.4 : 1.05"
                  fill="#fffbe2"
                  opacity="0.92"
                />
              </g>

              <!-- 6. 写好一笔时的庆祝金色星花 -->
              <g
                v-if="sparkleOrigin"
                :key="`sparkle-${sparkleKey}`"
                class="sparkle-burst"
                :transform="`translate(${sparkleOrigin[0]} ${sparkleOrigin[1]})`"
                pointer-events="none"
              >
                <circle cx="0" cy="0" r="8" fill="none" stroke="#ffd166" stroke-width="2" class="burst-ring" />
                <circle
                  v-for="(ray, idx) in SPARKLE_RAYS"
                  :key="idx"
                  :cx="ray.dx"
                  :cy="ray.dy"
                  :r="ray.r"
                  :fill="idx % 2 === 0 ? '#ffd166' : '#3eb8a9'"
                  stroke="#3b2a1a"
                  stroke-width="0.65"
                />
              </g>
            </svg>

            <!-- 全字完成后的徽章庆祝（不遮挡孩子刚写好的字） -->
            <div
              v-if="feedback.mood === 'correct'"
              class="celebration-badge"
              data-trace-celebration
              aria-hidden="true"
            >
              <div v-if="entry.artHanziId" class="badge-art">
                <hanzi-art :hanzi-id="entry.artHanziId" />
              </div>
              <span v-else class="badge-star">✨</span>
              <span class="badge-check">✓</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.trace {
  display: grid;
  gap: 10px;
}

.trace-layout {
  display: grid;
  gap: 12px;
}

.cue-col,
.tray-col {
  display: grid;
  gap: 8px;
}

.target-card {
  display: grid;
  gap: 10px;
  padding: 10px 12px;
  border: 2.8px solid var(--line);
  border-radius: 24px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(176, 127, 74, 0.08) 0px,
      rgba(176, 127, 74, 0.08) 2px,
      transparent 2px,
      transparent 16px
    ),
    linear-gradient(180deg, #fffdf8 0%, #f5e2c2 100%);
  box-shadow: var(--bevel-wood);
}

.target-card.solved {
  box-shadow:
    0 0 0 4px rgba(62, 184, 169, 0.45),
    var(--bevel-wood);
}

.target-head {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 10px;
}

.target-hanzi {
  display: grid;
  place-items: center;
  min-width: 66px;
  min-height: 66px;
  padding: 4px 10px;
  border: 2.5px solid var(--line);
  border-radius: 18px;
  background: radial-gradient(circle at 50% 35%, #fffef9 0%, #faebd2 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #b18a61;
}

.target-meta {
  display: grid;
  gap: 4px;
  justify-items: start;
  min-width: 0;
}

.target-word {
  font-size: 1.05rem;
  font-weight: 900;
  color: var(--ink);
  line-height: 1.15;
}

.stroke-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  border: 2px solid rgba(59, 42, 26, 0.22);
  background: #fff9ec;
  font-size: 0.84rem;
  font-weight: 800;
  color: var(--muted);
  white-space: nowrap;
}

.stroke-dots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.stroke-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 2px solid var(--line);
  background: #f6e7cf;
}

.stroke-dot.done {
  background: var(--teal);
}

.stroke-dot.active {
  background: #ffd166;
  transform: scale(1.18);
  box-shadow: 0 0 0 2px rgba(244, 162, 97, 0.45);
}

.target-art,
.target-firefly-emblem {
  width: 62px;
  height: 62px;
  display: grid;
  place-items: center;
  padding: 4px;
  border-radius: 18px;
  border: 2.2px solid rgba(59, 42, 26, 0.22);
  background: radial-gradient(circle at 50% 38%, #fffef9 0%, #fcebd0 100%);
  flex-shrink: 0;
}

.emblem-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.target-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.action-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 6px 12px 8px;
  border: 2.5px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffdf9 0%, #f7e6cb 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #9f7952;
  font-size: 0.92rem;
  font-weight: 800;
  white-space: nowrap;
}

.action-pill:active:not(:disabled) {
  transform: translateY(2px);
}

.action-pill:disabled {
  opacity: 0.52;
}

.speak-pill {
  background: linear-gradient(180deg, #fffdf9 0%, #e4f7f4 100%);
  color: var(--teal-dark);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #1f746a;
}

.speak-pill.invite {
  animation: speak-invite 1.8s ease-in-out infinite;
}

.speak-pill.speaking {
  background: linear-gradient(180deg, #dcf8f3 0%, #b5ece3 100%);
  box-shadow:
    0 0 0 3px rgba(42, 157, 143, 0.35),
    0 3px 0 #1f746a;
}

.demo-pill {
  background: linear-gradient(180deg, #fffdf4 0%, #ffe7b3 100%);
  color: #6b4312;
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #b87c35;
}

.demo-pill.pulsing {
  box-shadow:
    0 0 0 4px rgba(255, 209, 102, 0.65),
    inset 0 2px 0 #ffffff,
    0 3px 0 #b87c35;
}

.trace-note {
  margin: 0;
  min-height: 2rem;
  padding: 6px 14px;
  border-radius: 16px;
  text-align: center;
  font-size: 0.92rem;
  font-weight: 800;
  color: var(--muted);
  background: rgba(255, 253, 248, 0.8);
  border: 2px solid rgba(59, 42, 26, 0.14);
}

.trace-note.correct {
  color: var(--teal-dark);
  background: #e1f8f4;
  border-color: var(--teal);
}

.trace-note.encourage {
  color: #7c4a12;
  background: #fff5df;
  border-color: var(--gold);
}

/* ===== 木质萤火虫描红沙盘 ===== */
.sand-frame {
  position: relative;
  width: min(100%, 348px);
  margin: 0 auto;
  padding: 14px;
  border: 3px solid var(--line);
  border-radius: 30px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(157, 113, 68, 0.1) 0px,
      rgba(157, 113, 68, 0.1) 3px,
      transparent 3px,
      transparent 18px
    ),
    linear-gradient(180deg, #e7c28e 0%, #cf9d63 55%, #b98249 100%);
  box-shadow:
    inset 0 3px 0 rgba(255, 250, 236, 0.68),
    inset 0 -5px 0 rgba(97, 61, 29, 0.3),
    0 6px 0 #8a5d32,
    0 12px 24px rgba(59, 42, 26, 0.16);
}

.sand-frame.solved {
  box-shadow:
    0 0 0 4px rgba(62, 184, 169, 0.55),
    0 0 24px rgba(255, 209, 102, 0.65),
    inset 0 3px 0 rgba(255, 250, 236, 0.68),
    0 6px 0 #1b6b61;
}

.sand-frame.guiding {
  box-shadow:
    0 0 0 4px rgba(255, 209, 102, 0.62),
    inset 0 3px 0 rgba(255, 250, 236, 0.68),
    0 6px 0 #8a5d32;
}

.wood-peg {
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #9f6d3d;
  border: 1.5px solid rgba(59, 42, 26, 0.55);
  box-shadow: inset 0 1px 0 rgba(255, 240, 214, 0.5);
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

.sand-bed {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  border: 2.8px solid var(--line);
  border-radius: 20px;
  overflow: hidden;
  background: #f9ecd3;
  box-shadow:
    inset 0 5px 12px rgba(133, 91, 47, 0.26),
    0 2px 0 rgba(255, 250, 236, 0.55);
}

.sand-svg {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  cursor: crosshair;
}

.guide-dashes {
  animation: dash-flow 1.2s linear infinite;
}

.start-pulse {
  transform-box: fill-box;
  transform-origin: center;
  animation: start-beacon 1.5s ease-in-out infinite;
}

.firefly {
  transition: opacity 0.16s ease;
}

.firefly.dimmed {
  opacity: 0.42;
}

.fading-trail {
  animation: fade-soft 0.52s ease forwards;
}

.sparkle-burst {
  animation: sparkle-pop 0.65s ease-out forwards;
}

.win-aura {
  animation: win-glow 1.4s ease-in-out infinite;
}

.celebration-badge {
  position: absolute;
  right: 10px;
  bottom: 10px;
  width: 72px;
  height: 72px;
  display: grid;
  place-items: center;
  padding: 6px;
  border-radius: 50%;
  border: 2.8px solid var(--line);
  background: radial-gradient(circle at 38% 32%, #fffef8 0%, #ffeab8 100%);
  box-shadow:
    0 0 0 3px rgba(62, 184, 169, 0.45),
    0 4px 10px rgba(59, 42, 26, 0.22);
  pointer-events: none;
  animation: badge-hop 0.5s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.badge-art {
  width: 52px;
  height: 52px;
}

.badge-star {
  font-size: 1.9rem;
  line-height: 1;
}

.badge-check {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2.2px solid var(--line);
  background: var(--teal);
  color: #fffdf8;
  font-size: 0.95rem;
  font-weight: 900;
}

@keyframes dash-flow {
  from {
    stroke-dashoffset: 14.8;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes start-beacon {
  0%,
  100% {
    transform: scale(0.88);
    opacity: 0.32;
  }
  50% {
    transform: scale(1.22);
    opacity: 0.64;
  }
}

@keyframes fade-soft {
  from {
    opacity: 0.82;
  }
  to {
    opacity: 0;
  }
}

@keyframes sparkle-pop {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes win-glow {
  0%,
  100% {
    opacity: 0.72;
  }
  50% {
    opacity: 1;
  }
}

@keyframes badge-hop {
  0% {
    opacity: 0;
    transform: scale(0.55) translateY(10px);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

@keyframes speak-invite {
  0%,
  100% {
    box-shadow:
      0 0 0 0 rgba(42, 157, 143, 0.45),
      inset 0 2px 0 #ffffff,
      0 3px 0 #1f746a;
  }
  50% {
    box-shadow:
      0 0 0 6px rgba(42, 157, 143, 0),
      inset 0 2px 0 #ffffff,
      0 3px 0 #1f746a;
  }
}

@media (max-height: 680px) {
  .target-card {
    padding: 8px 10px;
    gap: 8px;
  }

  .target-hanzi {
    min-width: 56px;
    min-height: 56px;
  }

  .target-art,
  .target-firefly-emblem {
    width: 52px;
    height: 52px;
  }

  .action-pill {
    min-height: 38px;
    font-size: 0.86rem;
  }

  .sand-frame {
    width: min(100%, 272px);
    padding: 10px;
  }

  .celebration-badge {
    width: 58px;
    height: 58px;
  }

  .badge-art {
    width: 42px;
    height: 42px;
  }
}

@media (min-width: 760px) and (orientation: landscape) {
  .trace-layout {
    grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.12fr);
    align-items: center;
    gap: 18px;
  }

  .target-actions {
    grid-template-columns: 1fr;
  }

  .sand-frame {
    width: min(100%, 380px);
  }
}
</style>
