<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import praiseStamp from '../components/praiseStamp.vue'
import progressLabel from '../components/progressLabel.vue'
import { getHanziById, type HanziEntry } from '../data/hanziBank'
import { findClosestFishIndex, type FishQuestion } from '../logic/fishProblem'
import type { TransientFeedback } from '../session/appSession'

const props = defineProps<{
  question: FishQuestion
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
  hook: []
  pick: [hanziId: string]
}>()

const target = computed<HanziEntry | undefined>(() => getHanziById(props.question.targetId))

const options = computed<HanziEntry[]>(() =>
  props.question.optionIds
    .map((id) => getHanziById(id))
    .filter((entry): entry is HanziEntry => entry !== undefined),
)

const FISH_THEMES = ['coral', 'golden', 'aqua', 'berry'] as const

type LaneConfig = {
  baseY: number
  centerX: number
  ampX: number
  speed: number
  phase: number
  bobAmp: number
  bobSpeed: number
  bobPhase: number
}

const LANE_CONFIGS: readonly LaneConfig[] = [
  { baseY: 25, centerX: 50, ampX: 21, speed: 0.42, phase: 0.7, bobAmp: 1.4, bobSpeed: 1.45, bobPhase: 0.3 },
  { baseY: 45, centerX: 50, ampX: 22, speed: 0.37, phase: 3.8, bobAmp: 1.3, bobSpeed: 1.3, bobPhase: 1.9 },
  { baseY: 66, centerX: 50, ampX: 20, speed: 0.45, phase: 1.15, bobAmp: 1.4, bobSpeed: 1.55, bobPhase: 3.4 },
  { baseY: 86, centerX: 50, ampX: 21, speed: 0.39, phase: 4.35, bobAmp: 1.3, bobSpeed: 1.35, bobPhase: 4.9 },
]

type SwimState = {
  xPct: number
  yPct: number
  facing: 1 | -1
}

function computeSwimAt(cfg: LaneConfig, t: number): SwimState {
  const angle = cfg.speed * t + cfg.phase
  const xPct = cfg.centerX + cfg.ampX * Math.sin(angle)
  const yPct = cfg.baseY + cfg.bobAmp * Math.sin(cfg.bobSpeed * t + cfg.bobPhase)
  const vx = Math.cos(angle)
  return {
    xPct,
    yPct,
    facing: vx >= 0 ? 1 : -1,
  }
}

const fishSwim = reactive<SwimState[]>(LANE_CONFIGS.map((cfg) => computeSwimAt(cfg, 0)))

const pondEl = ref<HTMLDivElement | null>(null)
const pondW = ref(360)
const pondH = ref(340)

const REST_HOOK_X = 50
const REST_HOOK_Y = 12

const hookX = ref(REST_HOOK_X)
const hookY = ref(REST_HOOK_Y)
const isDragging = ref(false)
const activePointerId = ref<number | null>(null)
const hookedId = ref<string | null>(null)
const hookedStartY = ref<number | null>(null)
const reelingId = ref<string | null>(null)
const splashPos = ref<{ x: number; y: number } | null>(null)
const prefersReducedMotion = ref(false)

let lastPointerPickAt = 0
let rafId: number | null = null
let lastFrameTs: number | null = null
let elapsedSec = 0
let motionMql: MediaQueryList | null = null
let resizeObserver: ResizeObserver | null = null
let splashTimer: number | null = null

const rodTipX = computed(() => pondW.value * 0.5)
const rodTipY = 8

const hookPxX = computed(() => (hookX.value / 100) * pondW.value)
const hookPxY = computed(() => (hookY.value / 100) * pondH.value)
const bobberY = computed(() => Math.max(14, hookPxY.value - 24))

const fishingLinePath = computed(() => {
  const sx = rodTipX.value
  const sy = rodTipY
  const ex = hookPxX.value
  const ey = Math.max(sy + 4, bobberY.value - 9)
  const midX = (sx + ex) / 2
  const midY = (sy + ey) / 2
  const slackX = (ex - sx) * -0.14
  const slackY = isDragging.value ? 6 : 14
  const cx = midX + slackX
  const cy = Math.min(ey, midY + slackY)
  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`
})

const caughtTailCount = computed(() => {
  const base = Math.min(3, Math.floor((props.index + 1) / 3))
  return props.feedback.mood === 'correct' ? Math.min(3, Math.max(1, base + 1)) : base
})

const snapRadiusPx = computed(() => {
  const minDim = Math.min(pondW.value, pondH.value)
  return Math.max(46, Math.min(62, minDim * 0.165))
})

function measurePond(): void {
  const rect = pondEl.value?.getBoundingClientRect()
  if (rect && rect.width > 40 && rect.height > 40) {
    pondW.value = Math.round(rect.width)
    pondH.value = Math.round(rect.height)
  }
}

function updateFishSwim(t: number): void {
  for (let i = 0; i < LANE_CONFIGS.length; i += 1) {
    const opt = options.value[i]
    if (opt && (opt.id === hookedId.value || opt.id === reelingId.value)) {
      continue
    }
    const next = computeSwimAt(LANE_CONFIGS[i]!, t)
    const slot = fishSwim[i]
    if (slot) {
      slot.xPct = next.xPct
      slot.yPct = next.yPct
      slot.facing = next.facing
    }
  }
}

function shouldAnimate(): boolean {
  return !prefersReducedMotion.value && !props.busy
}

function onAnimationFrame(ts: number): void {
  rafId = null
  if (!shouldAnimate()) {
    lastFrameTs = null
    return
  }
  if (lastFrameTs !== null) {
    const dt = Math.min(0.05, Math.max(0, (ts - lastFrameTs) / 1000))
    elapsedSec += dt
    updateFishSwim(elapsedSec)
  }
  lastFrameTs = ts
  rafId = requestAnimationFrame(onAnimationFrame)
}

function syncAnimationLoop(): void {
  if (typeof requestAnimationFrame !== 'function') return
  if (shouldAnimate()) {
    if (rafId === null) {
      lastFrameTs = null
      rafId = requestAnimationFrame(onAnimationFrame)
    }
  } else if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
    lastFrameTs = null
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function getFishPositionsPx(): { x: number; y: number }[] {
  return options.value.map((_, idx) => {
    const slot = fishSwim[idx] ?? { xPct: 50, yPct: 50 }
    return {
      x: (slot.xPct / 100) * pondW.value,
      y: (slot.yPct / 100) * pondH.value,
    }
  })
}

function pointerToPondPx(e: PointerEvent): { rawX: number; rawY: number; clampedX: number; clampedY: number } {
  const rect = pondEl.value?.getBoundingClientRect()
  const w = rect && rect.width > 40 ? rect.width : pondW.value
  const h = rect && rect.height > 40 ? rect.height : pondH.value
  if (rect && rect.width > 40 && rect.height > 40) {
    pondW.value = Math.round(rect.width)
    pondH.value = Math.round(rect.height)
  }
  const rawX = rect && rect.width > 40 ? e.clientX - rect.left : e.clientX
  const rawY = rect && rect.height > 40 ? e.clientY - rect.top : e.clientY
  const clampedX = clamp(rawX, 22, w - 22)
  const clampedY = clamp(rawY, 18, h - 20)
  return { rawX, rawY, clampedX, clampedY }
}

function setHookFromPx(pxX: number, pxY: number): void {
  hookX.value = clamp((pxX / pondW.value) * 100, 7, 93)
  hookY.value = clamp((pxY / pondH.value) * 100, 8, 92)
}

function clearSplashTimer(): void {
  if (splashTimer !== null) {
    window.clearTimeout(splashTimer)
    splashTimer = null
  }
}

function resetFishingState(): void {
  isDragging.value = false
  activePointerId.value = null
  hookedId.value = null
  hookedStartY.value = null
  reelingId.value = null
  splashPos.value = null
  clearSplashTimer()
  hookX.value = REST_HOOK_X
  hookY.value = REST_HOOK_Y
}

function reelAndPick(id: string, pxX: number, pxY: number): void {
  reelingId.value = id
  hookedId.value = id
  isDragging.value = false
  activePointerId.value = null
  hookedStartY.value = null

  splashPos.value = { x: clamp(pxX, 34, pondW.value - 34), y: clamp(pxY, 34, pondH.value - 34) }
  clearSplashTimer()
  splashTimer = window.setTimeout(() => {
    splashPos.value = null
    splashTimer = null
  }, 650)

  // 将鱼钩和钓上的小鱼轻快拉回水面附近
  hookX.value = clamp((pxX / pondW.value) * 100 * 0.4 + REST_HOOK_X * 0.6, 28, 72)
  hookY.value = 15

  emit('pick', id)
}

function snapToFish(id: string, anchorY: number): void {
  const idx = options.value.findIndex((item) => item.id === id)
  if (idx >= 0) {
    const slot = fishSwim[idx]
    if (slot) {
      hookX.value = clamp(slot.xPct, 10, 90)
      hookY.value = clamp(slot.yPct - 4, 10, 90)
    }
  }
  hookedId.value = id
  hookedStartY.value = anchorY
  emit('hook')
}

function releaseCaptureSafe(pointerId: number): void {
  try {
    if (pondEl.value?.hasPointerCapture?.(pointerId)) {
      pondEl.value.releasePointerCapture(pointerId)
    }
  } catch {
    // 忽略测试环境或已释放的指针捕获异常
  }
}

function onPondPointerDown(e: PointerEvent): void {
  if (props.busy) return
  if (e.pointerType === 'mouse' && e.button !== 0) return

  measurePond()
  const { clampedX, clampedY } = pointerToPondPx(e)

  isDragging.value = true
  activePointerId.value = e.pointerId
  try {
    pondEl.value?.setPointerCapture?.(e.pointerId)
  } catch {
    // 忽略部分环境中不支持 pointerCapture 的情况
  }

  const targetEl = e.target as Element | null
  const directFishEl = targetEl?.closest?.('[data-fish-option]')
  const directFishId = directFishEl?.getAttribute('data-fish-option') ?? null

  if (directFishId && options.value.some((item) => item.id === directFishId)) {
    snapToFish(directFishId, clampedY)
    return
  }

  setHookFromPx(clampedX, clampedY)
  const closestIdx = findClosestFishIndex(clampedX, clampedY, getFishPositionsPx(), snapRadiusPx.value)
  if (closestIdx >= 0 && options.value[closestIdx]) {
    snapToFish(options.value[closestIdx]!.id, clampedY)
  }
}

function onPondPointerMove(e: PointerEvent): void {
  if (!isDragging.value || activePointerId.value !== e.pointerId) return
  if (props.busy) {
    releaseCaptureSafe(e.pointerId)
    isDragging.value = false
    activePointerId.value = null
    return
  }

  const { rawY, clampedX, clampedY } = pointerToPondPx(e)
  setHookFromPx(clampedX, clampedY)

  if (hookedId.value === null) {
    const closestIdx = findClosestFishIndex(clampedX, clampedY, getFishPositionsPx(), snapRadiusPx.value)
    if (closestIdx >= 0 && options.value[closestIdx]) {
      const id = options.value[closestIdx]!.id
      hookedId.value = id
      hookedStartY.value = clampedY
      emit('hook')
    }
    return
  }

  // 已吸住小鱼：向上提拉足够距离或拉到水面顶部即收杆钓起
  const liftThreshold = Math.max(36, pondH.value * 0.14)
  const liftedUp = hookedStartY.value !== null && hookedStartY.value - rawY >= liftThreshold
  const reachedTop = rawY <= pondH.value * 0.16
  if (liftedUp || reachedTop) {
    const caughtId = hookedId.value
    lastPointerPickAt = Date.now()
    releaseCaptureSafe(e.pointerId)
    reelAndPick(caughtId, clampedX, clampedY)
  }
}

function onPondPointerUp(e: PointerEvent): void {
  if (!isDragging.value || activePointerId.value !== e.pointerId) return

  const { clampedX, clampedY } = pointerToPondPx(e)
  releaseCaptureSafe(e.pointerId)
  isDragging.value = false
  activePointerId.value = null

  if (hookedId.value !== null) {
    const caughtId = hookedId.value
    lastPointerPickAt = Date.now()
    reelAndPick(caughtId, clampedX, clampedY)
    return
  }

  // 空钩松手，浮漂轻柔浮回水面休息位
  hookX.value = REST_HOOK_X
  hookY.value = REST_HOOK_Y
}

function onPondPointerCancel(e: PointerEvent): void {
  if (activePointerId.value !== e.pointerId) return
  releaseCaptureSafe(e.pointerId)
  resetFishingState()
}

function onFishClick(id: string): void {
  if (props.busy) return
  if (Date.now() - lastPointerPickAt < 400) return

  const idx = options.value.findIndex((item) => item.id === id)
  const slot = idx >= 0 ? fishSwim[idx] : undefined
  const pxX = ((slot?.xPct ?? 50) / 100) * pondW.value
  const pxY = ((slot?.yPct ?? 50) / 100) * pondH.value

  hookX.value = slot?.xPct ?? 50
  hookY.value = clamp((slot?.yPct ?? 50) - 4, 10, 90)
  hookedId.value = id
  emit('hook')
  reelAndPick(id, pxX, pxY)
}

function fishStyle(item: HanziEntry, idx: number): Record<string, string> {
  const isCaught =
    (hookedId.value === item.id || reelingId.value === item.id) && props.feedback.mood !== 'wrong'
  if (isCaught) {
    const yOffset = reelingId.value === item.id ? 10 : 6
    return {
      left: `${hookX.value.toFixed(2)}%`,
      top: `${clamp(hookY.value + yOffset, 16, 92).toFixed(2)}%`,
    }
  }
  const slot = fishSwim[idx] ?? { xPct: 50, yPct: 50 }
  return {
    left: `${slot.xPct.toFixed(2)}%`,
    top: `${slot.yPct.toFixed(2)}%`,
  }
}

function onMotionPreferenceChange(event: MediaQueryListEvent): void {
  prefersReducedMotion.value = event.matches
  syncAnimationLoop()
}

watch(
  () => [props.question.targetId, props.index],
  () => {
    resetFishingState()
  },
)

watch(
  () => props.feedback.mood,
  (mood) => {
    if (mood === 'wrong') {
      // 钓错了温和松钩，小鱼在原地轻轻摇一摇
      hookedId.value = null
      reelingId.value = null
      hookX.value = REST_HOOK_X
      hookY.value = REST_HOOK_Y
    } else if (mood === 'idle') {
      if (!isDragging.value) {
        hookedId.value = null
        reelingId.value = null
        hookX.value = REST_HOOK_X
        hookY.value = REST_HOOK_Y
      }
    }
  },
)

watch(
  () => [props.busy, prefersReducedMotion.value],
  () => {
    syncAnimationLoop()
  },
)

onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    motionMql = window.matchMedia('(prefers-reduced-motion: reduce)')
    prefersReducedMotion.value = motionMql.matches
    motionMql.addEventListener?.('change', onMotionPreferenceChange)
  }

  measurePond()
  if (typeof ResizeObserver !== 'undefined' && pondEl.value) {
    resizeObserver = new ResizeObserver(() => {
      measurePond()
    })
    resizeObserver.observe(pondEl.value)
  }

  syncAnimationLoop()
})

onUnmounted(() => {
  if (rafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  clearSplashTimer()
  motionMql?.removeEventListener?.('change', onMotionPreferenceChange)
  motionMql = null
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>

<template>
  <section class="fish-view" data-view="fish">
    <progress-label :index="index" :total="total" />

    <div class="board">
      <!-- 顶部 / 左侧：木头小猫岸边木牌 + 听声音 + 看图提示 + 反馈栏 -->
      <div class="cue-panel">
        <div class="shoreline-bar" :class="{ celebrating: feedback.mood === 'correct' }">
          <!-- 可爱木头小猫 + 竹钓竿 + 小木鱼桶 -->
          <button
            type="button"
            class="kitten-scene-btn"
            aria-label="点小猫再听一遍题目"
            @click="emit('speak')"
          >
            <svg class="kitten-svg" viewBox="0 0 132 82" aria-hidden="true">
              <!-- 竹钓竿（从小猫小手伸向右上方） -->
              <path
                d="M52 54 Q80 30 120 12"
                fill="none"
                stroke="#3b2a1a"
                stroke-width="6.6"
                stroke-linecap="round"
              />
              <path
                d="M52 54 Q80 30 120 12"
                fill="none"
                stroke="#9cc163"
                stroke-width="3.6"
                stroke-linecap="round"
              />
              <circle cx="76" cy="36" r="1.7" fill="#5e7c33" />
              <circle cx="99" cy="22" r="1.6" fill="#5e7c33" />
              <path
                d="M120 12 Q123 24 121 36"
                fill="none"
                stroke="#5b4330"
                stroke-width="1.6"
                stroke-dasharray="2 2"
              />

              <!-- 木头小猫身体 -->
              <path
                d="M23 76 C21 56 30 48 42 48 C54 48 63 56 61 76 Z"
                fill="#f2b26e"
                stroke="#3b2a1a"
                stroke-width="2.8"
                stroke-linejoin="round"
              />
              <ellipse cx="42" cy="64" rx="10" ry="9" fill="#fff5e4" />
              <!-- 翘起的小猫尾巴 -->
              <path
                d="M23 68 Q10 62 12 48 Q14 40 20 44"
                fill="none"
                stroke="#3b2a1a"
                stroke-width="7.2"
                stroke-linecap="round"
              />
              <path
                d="M23 68 Q10 62 12 48 Q14 40 20 44"
                fill="none"
                stroke="#e89a4d"
                stroke-width="3.8"
                stroke-linecap="round"
              />

              <!-- 小猫双耳 -->
              <path
                d="M22 30 L19 10 L35 20 Z"
                fill="#e89a4d"
                stroke="#3b2a1a"
                stroke-width="2.8"
                stroke-linejoin="round"
              />
              <path d="M23.5 25 L22 15.5 L31 21 Z" fill="#f7b7aa" />
              <path
                d="M62 30 L65 10 L49 20 Z"
                fill="#e89a4d"
                stroke="#3b2a1a"
                stroke-width="2.8"
                stroke-linejoin="round"
              />
              <path d="M60.5 25 L62 15.5 L53 21 Z" fill="#f7b7aa" />

              <!-- 小猫圆木脑袋 -->
              <ellipse
                cx="42"
                cy="34"
                rx="22"
                ry="18.5"
                fill="#f6be7b"
                stroke="#3b2a1a"
                stroke-width="2.8"
              />
              <!-- 额头小虎斑 -->
              <path d="M36 17 L37 22 M42 16 L42 23 M48 17 L47 22" stroke="#c57432" stroke-width="2.2" stroke-linecap="round" />

              <!-- 眼睛（答对弯弯笑眼 / 吸住鱼亮晶晶 / 平常圆眼睛） -->
              <template v-if="feedback.mood === 'correct'">
                <path d="M30 33 Q34 28 38 33" fill="none" stroke="#3b2a1a" stroke-width="2.6" stroke-linecap="round" />
                <path d="M46 33 Q50 28 54 33" fill="none" stroke="#3b2a1a" stroke-width="2.6" stroke-linecap="round" />
              </template>
              <template v-else>
                <circle cx="34" cy="33" r="3" fill="#3b2a1a" />
                <circle cx="50" cy="33" r="3" fill="#3b2a1a" />
                <circle cx="35" cy="31.8" r="1.1" fill="#fffdf8" />
                <circle cx="51" cy="31.8" r="1.1" fill="#fffdf8" />
              </template>

              <!-- 腮红、粉鼻与小嘴 -->
              <circle cx="27" cy="38" r="3.4" fill="#f38b70" opacity="0.65" />
              <circle cx="57" cy="38" r="3.4" fill="#f38b70" opacity="0.65" />
              <polygon points="39.5,36 44.5,36 42,39" fill="#e76f51" />
              <path
                d="M36.5 41 Q39.5 44.5 42 41 Q44.5 44.5 47.5 41"
                fill="none"
                stroke="#3b2a1a"
                stroke-width="2"
                stroke-linecap="round"
              />
              <!-- 小胡须 -->
              <path d="M16 34 L24 35 M15 39 L23 39" stroke="#3b2a1a" stroke-width="1.6" stroke-linecap="round" />
              <path d="M60 35 L68 34 M61 39 L69 39" stroke="#3b2a1a" stroke-width="1.6" stroke-linecap="round" />

              <!-- 握着竹竿的小爪子 -->
              <circle cx="53" cy="54" r="5" fill="#fff5e4" stroke="#3b2a1a" stroke-width="2.4" />
              <circle cx="44" cy="57" r="4.6" fill="#fff5e4" stroke="#3b2a1a" stroke-width="2.4" />

              <!-- 木头小鱼桶 -->
              <g transform="translate(82, 34)">
                <!-- 桶里探出的彩色小鱼尾 -->
                <path
                  v-if="caughtTailCount >= 1"
                  d="M11 12 L4 2 L14 6 L20 1 L17 12 Z"
                  fill="#ee7a5e"
                  stroke="#3b2a1a"
                  stroke-width="2"
                  stroke-linejoin="round"
                />
                <path
                  v-if="caughtTailCount >= 2"
                  d="M23 12 L20 2 L28 6 L34 2 L30 12 Z"
                  fill="#3fb4a7"
                  stroke="#3b2a1a"
                  stroke-width="2"
                  stroke-linejoin="round"
                />
                <path
                  v-if="caughtTailCount >= 3"
                  d="M17 11 L14 0 L22 5 L27 0 L24 11 Z"
                  fill="#f2b646"
                  stroke="#3b2a1a"
                  stroke-width="2"
                  stroke-linejoin="round"
                />
                <!-- 桶提手 -->
                <path
                  d="M5 14 Q20 2 35 14"
                  fill="none"
                  stroke="#6f7f8a"
                  stroke-width="2.4"
                  stroke-linecap="round"
                />
                <!-- 木桶桶身 -->
                <path
                  d="M4 13 H36 L32 41 H8 Z"
                  fill="#d8a369"
                  stroke="#3b2a1a"
                  stroke-width="2.6"
                  stroke-linejoin="round"
                />
                <line x1="14" y1="14" x2="15.5" y2="40" stroke="#9e6d3e" stroke-width="1.6" />
                <line x1="26" y1="14" x2="24.5" y2="40" stroke="#9e6d3e" stroke-width="1.6" />
                <!-- 金属桶箍 -->
                <path d="M5.5 21 H34.5" stroke="#8597a3" stroke-width="3.2" stroke-linecap="round" />
                <path d="M7 33 H33" stroke="#8597a3" stroke-width="3" stroke-linecap="round" />
                <!-- 桶口椭圆 -->
                <ellipse cx="20" cy="13" rx="16" ry="3.8" fill="#88c7d8" stroke="#3b2a1a" stroke-width="2.2" />
              </g>
            </svg>
          </button>

          <div class="shoreline-controls">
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
              data-fish-hint-btn
              @click="emit('toggleHint')"
            >
              <span aria-hidden="true">🖼️</span>
              <span>{{ hintShown ? '收起图画' : '看图提示' }}</span>
            </button>
          </div>
        </div>

        <div v-if="hintShown && target" class="hint-card" data-fish-hint-card>
          <div class="hint-art">
            <hanzi-art :hanzi-id="target.id" />
          </div>
          <p class="hint-caption">听一听，钓起这条字鱼吧！</p>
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
          <template v-else-if="hookedId">🧲 吸住啦！往上提或松手就钓起小鱼</template>
          <template v-else>拖磁铁鱼钩钓小鱼，或直接点小鱼吧</template>
        </p>
      </div>

      <!-- 主阳光木框鱼塘舞台 -->
      <div class="pond-frame">
        <praise-stamp v-if="feedback.mood === 'correct'" :seed="index" />
        <span class="wood-peg tl" aria-hidden="true" />
        <span class="wood-peg tr" aria-hidden="true" />
        <span class="wood-peg bl" aria-hidden="true" />
        <span class="wood-peg br" aria-hidden="true" />

        <div
          ref="pondEl"
          class="pond-stage"
          :class="{ dragging: isDragging }"
          data-fish-pond
          @pointerdown="onPondPointerDown"
          @pointermove="onPondPointerMove"
          @pointerup="onPondPointerUp"
          @pointercancel="onPondPointerCancel"
        >
          <!-- 鱼塘阳光水面、涟漪弧线与装饰荷叶 -->
          <svg
            class="pond-bg-svg"
            :viewBox="`0 0 ${pondW} ${pondH}`"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <!-- 水面反光带 -->
            <ellipse
              :cx="pondW * 0.5"
              :cy="pondH * 0.08"
              :rx="pondW * 0.44"
              :ry="pondH * 0.09"
              fill="rgba(255, 253, 248, 0.34)"
            />

            <!-- 柔和涟漪弧线 -->
            <path
              :d="`M ${pondW * 0.12} ${pondH * 0.19} Q ${pondW * 0.22} ${pondH * 0.16} ${pondW * 0.32} ${pondH * 0.19}`"
              fill="none"
              stroke="rgba(255, 253, 248, 0.48)"
              stroke-width="2.4"
              stroke-linecap="round"
            />
            <path
              :d="`M ${pondW * 0.68} ${pondH * 0.34} Q ${pondW * 0.79} ${pondH * 0.31} ${pondW * 0.89} ${pondH * 0.34}`"
              fill="none"
              stroke="rgba(255, 253, 248, 0.4)"
              stroke-width="2.4"
              stroke-linecap="round"
            />
            <path
              :d="`M ${pondW * 0.14} ${pondH * 0.56} Q ${pondW * 0.26} ${pondH * 0.53} ${pondW * 0.37} ${pondH * 0.56}`"
              fill="none"
              stroke="rgba(255, 253, 248, 0.34)"
              stroke-width="2.4"
              stroke-linecap="round"
            />
            <path
              :d="`M ${pondW * 0.62} ${pondH * 0.77} Q ${pondW * 0.74} ${pondH * 0.74} ${pondW * 0.86} ${pondH * 0.77}`"
              fill="none"
              stroke="rgba(255, 253, 248, 0.3)"
              stroke-width="2.4"
              stroke-linecap="round"
            />

            <!-- 角落点缀小荷叶 -->
            <g transform="translate(26, 22)" opacity="0.88">
              <path
                d="M 0 0 L 18 -4 A 18 14 0 1 1 14 -10 Z"
                fill="#76c278"
                stroke="#2f6c39"
                stroke-width="2"
                stroke-linejoin="round"
              />
            </g>
            <g :transform="`translate(${pondW - 26}, 24) scale(-0.9, 0.9)`" opacity="0.86">
              <path
                d="M 0 0 L 18 -4 A 18 14 0 1 1 14 -10 Z"
                fill="#76c278"
                stroke="#2f6c39"
                stroke-width="2"
                stroke-linejoin="round"
              />
            </g>

            <!-- 池底暖色鹅卵石点缀 -->
            <ellipse :cx="pondW * 0.16" :cy="pondH - 8" rx="18" ry="6" fill="rgba(236, 207, 166, 0.36)" />
            <ellipse :cx="pondW * 0.52" :cy="pondH - 6" rx="24" ry="7" fill="rgba(236, 207, 166, 0.3)" />
            <ellipse :cx="pondW * 0.84" :cy="pondH - 8" rx="16" ry="5.5" fill="rgba(236, 207, 166, 0.34)" />
          </svg>

          <!-- 4 条彩色木头字鱼 -->
          <button
            v-for="(item, idx) in options"
            :key="item.id"
            type="button"
            class="fish-btn"
            :class="[
              `fish-${FISH_THEMES[idx % FISH_THEMES.length]}`,
              {
                hooked: hookedId === item.id && feedback.mood !== 'wrong',
                reeling: reelingId === item.id && feedback.mood !== 'wrong',
                correct: feedback.mood === 'correct' && feedback.pickedId === item.id,
                wrong: feedback.mood === 'wrong' && feedback.pickedId === item.id,
              },
            ]"
            :style="fishStyle(item, idx)"
            :disabled="busy"
            :data-fish-option="item.id"
            :aria-label="`钓字鱼：${item.char}`"
            @click="onFishClick(item.id)"
          >
            <!-- 木头小鱼剪影（翻转时仅翻转鱼身，不翻转中间汉字） -->
            <svg
              class="fish-body-svg"
              :class="{ 'facing-left': (fishSwim[idx]?.facing ?? 1) < 0 }"
              viewBox="0 0 144 82"
              aria-hidden="true"
            >
              <!-- 尾鳍 -->
              <path
                class="fish-fin"
                d="M32 41 C18 24 8 18 6 24 C4 30 12 37 16 41 C12 45 4 52 6 58 C8 64 18 58 32 41 Z"
                stroke="#3b2a1a"
                stroke-width="3"
                stroke-linejoin="round"
              />
              <!-- 背鳍与腹鳍 -->
              <path
                class="fish-fin"
                d="M56 12 C64 2 84 2 92 12 Z"
                stroke="#3b2a1a"
                stroke-width="3"
                stroke-linejoin="round"
              />
              <path
                class="fish-fin"
                d="M64 70 C70 79 86 79 93 69 Z"
                stroke="#3b2a1a"
                stroke-width="3"
                stroke-linejoin="round"
              />
              <!-- 饱满木头鱼身 -->
              <path
                class="fish-torso"
                d="M28 41 C28 14 55 8 86 9 C114 10 135 24 136 41 C135 58 114 72 86 73 C55 74 28 68 28 41 Z"
                stroke="#3b2a1a"
                stroke-width="3.2"
                stroke-linejoin="round"
              />
              <!-- 木质顶部高光 -->
              <path
                d="M44 18 Q82 11 116 22"
                fill="none"
                stroke="rgba(255, 253, 248, 0.45)"
                stroke-width="4"
                stroke-linecap="round"
              />
              <!-- 小鱼眼睛与微笑 -->
              <circle cx="117" cy="33" r="4.8" fill="#fffdf8" stroke="#3b2a1a" stroke-width="2.2" />
              <circle cx="118.4" cy="33" r="2.3" fill="#3b2a1a" />
              <circle cx="119.3" cy="31.7" r="0.9" fill="#ffffff" />
              <circle cx="113" cy="43" r="3.2" fill="#f38b70" opacity="0.55" />
              <path
                d="M121 47 Q126 50 130 45"
                fill="none"
                stroke="#3b2a1a"
                stroke-width="2.2"
                stroke-linecap="round"
              />
              <!-- 鱼嘴上的银色小磁铁圆扣 -->
              <circle cx="133" cy="41" r="5" fill="#dce6ee" stroke="#3b2a1a" stroke-width="2.3" />
              <circle cx="131.6" cy="39.5" r="1.5" fill="#ffffff" />
            </svg>

            <!-- 奶白木纹汉字圆牌 -->
            <span class="fish-medallion">
              <hanzi-text
                :char="item.char"
                :pinyin="item.pinyin"
                :show-pinyin="showPinyin"
                size="md"
              />
            </span>

            <!-- 答对小绿勾 -->
            <span
              v-if="feedback.mood === 'correct' && feedback.pickedId === item.id"
              class="badge ok"
              aria-hidden="true"
            >
              ✓
            </span>
          </button>

          <!-- 交互式钓鱼线、红白木浮漂、U形磁铁鱼钩与水花星光 -->
          <svg
            class="hook-overlay-svg"
            :viewBox="`0 0 ${pondW} ${pondH}`"
            aria-hidden="true"
          >
            <!-- 顶部探出的竹竿尖端 -->
            <path
              :d="`M ${rodTipX - 38} -2 Q ${rodTipX - 16} 4 ${rodTipX} ${rodTipY}`"
              fill="none"
              stroke="#3b2a1a"
              stroke-width="6.5"
              stroke-linecap="round"
            />
            <path
              :d="`M ${rodTipX - 38} -2 Q ${rodTipX - 16} 4 ${rodTipX} ${rodTipY}`"
              fill="none"
              stroke="#9cc163"
              stroke-width="3.6"
              stroke-linecap="round"
            />
            <circle :cx="rodTipX" :cy="rodTipY" r="3.2" fill="#ffd166" stroke="#3b2a1a" stroke-width="1.8" />

            <!-- 弯曲钓线 -->
            <path
              :d="fishingLinePath"
              fill="none"
              stroke="#4d3724"
              stroke-width="2.4"
              stroke-linecap="round"
            />

            <!-- 浮漂到磁铁短线 -->
            <line
              :x1="hookPxX"
              :y1="bobberY + 8"
              :x2="hookPxX"
              :y2="hookPxY - 12"
              stroke="#4d3724"
              stroke-width="2.2"
              stroke-linecap="round"
            />

            <!-- 红白木浮漂 -->
            <g :transform="`translate(${hookPxX}, ${bobberY})`">
              <line x1="0" y1="-12" x2="0" y2="-8" stroke="#3b2a1a" stroke-width="2.4" stroke-linecap="round" />
              <path
                d="M -9 0 A 9 9 0 0 1 9 0 Z"
                fill="#e76f51"
                stroke="#3b2a1a"
                stroke-width="2.2"
              />
              <path
                d="M -9 0 A 9 9 0 0 0 9 0 Z"
                fill="#fffdf8"
                stroke="#3b2a1a"
                stroke-width="2.2"
              />
              <circle cx="-3.2" cy="-3.5" r="1.8" fill="rgba(255, 255, 255, 0.72)" />
            </g>

            <!-- 磁铁吸住时的磁场光环 -->
            <g v-if="hookedId" class="magnet-aura" :transform="`translate(${hookPxX}, ${hookPxY + 4})`">
              <circle class="aura-pulse" cx="0" cy="0" r="24" fill="rgba(255, 209, 102, 0.24)" stroke="#ffd166" stroke-width="3" />
              <circle
                class="aura-dash"
                cx="0"
                cy="0"
                r="31"
                fill="none"
                stroke="#68e0cf"
                stroke-width="2.4"
                stroke-dasharray="6 5"
              />
            </g>

            <!-- U 形红银磁铁鱼钩 -->
            <g :transform="`translate(${hookPxX}, ${hookPxY})`">
              <circle cx="0" cy="-14" r="3.4" fill="#ffd166" stroke="#3b2a1a" stroke-width="2" />
              <path
                d="M -12 4 L -12 -1 A 12 12 0 0 1 12 -1 L 12 4 L 5.5 4 L 5.5 -1 A 5.5 5.5 0 0 0 -5.5 -1 L -5.5 4 Z"
                fill="#e5534b"
                stroke="#3b2a1a"
                stroke-width="2.3"
                stroke-linejoin="round"
              />
              <rect x="-12" y="4" width="6.5" height="6.8" rx="1.4" fill="#e1eaf0" stroke="#3b2a1a" stroke-width="2.2" />
              <rect x="5.5" y="4" width="6.5" height="6.8" rx="1.4" fill="#e1eaf0" stroke="#3b2a1a" stroke-width="2.2" />
              <circle cx="-6" cy="-7" r="1.4" fill="rgba(255, 255, 255, 0.65)" />
            </g>

            <!-- 钓起水花与星光 -->
            <g v-if="splashPos" class="splash-burst" :transform="`translate(${splashPos.x}, ${splashPos.y})`">
              <circle cx="-26" cy="-16" r="5" fill="#e8fbff" stroke="#2a9d8f" stroke-width="2" />
              <circle cx="28" cy="-18" r="5.5" fill="#e8fbff" stroke="#2a9d8f" stroke-width="2" />
              <circle cx="-34" cy="4" r="3.8" fill="#fffdf8" stroke="#2a9d8f" stroke-width="1.8" />
              <circle cx="34" cy="6" r="4" fill="#fffdf8" stroke="#2a9d8f" stroke-width="1.8" />
              <path
                d="M -14 -28 L -11 -20 L -3 -17 L -11 -14 L -14 -6 L -17 -14 L -25 -17 L -17 -20 Z"
                fill="#ffd166"
                stroke="#3b2a1a"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
              <path
                d="M 18 -26 L 20 -20 L 26 -18 L 20 -16 L 18 -10 L 16 -16 L 10 -18 L 16 -20 Z"
                fill="#ffd166"
                stroke="#3b2a1a"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
              <path
                d="M -22 14 Q 0 26 22 14"
                fill="none"
                stroke="#fffdf8"
                stroke-width="3"
                stroke-linecap="round"
              />
            </g>
          </svg>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.fish-view {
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

.shoreline-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  border: 1.8px solid var(--line-paper);
  border-radius: 22px;
  background: linear-gradient(180deg, #fffefb 0%, #eff6f2 100%);
  box-shadow: var(--bevel-wood);
}

.shoreline-bar.celebrating {
  border-color: var(--teal);
  background: linear-gradient(180deg, #fffefb 0%, #ddf4ee 100%);
}

.kitten-scene-btn {
  display: grid;
  place-items: center;
  padding: 2px 4px;
  border: 1.6px solid var(--line-paper);
  border-radius: 14px;
  background: linear-gradient(180deg, #fffefb 0%, #edf6f2 100%);
  flex-shrink: 0;
}

.kitten-scene-btn:active {
  transform: scale(0.96);
}

.kitten-svg {
  width: 78px;
  height: 52px;
  display: block;
}

.shoreline-controls {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.speaker-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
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
  width: 40px;
  height: 40px;
  display: block;
  flex-shrink: 0;
}

.speaker-label {
  font-size: 0.94rem;
  white-space: nowrap;
}

.hint-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 46px;
  padding: 6px 12px 7px;
  border: 1.8px solid var(--line-paper);
  border-radius: 15px;
  background: linear-gradient(180deg, #fffefb 0%, #f1f7f4 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.9rem;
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

/* 青瓷荷塘画框 */
.pond-frame {
  position: relative;
  padding: 10px;
  border: 2px solid #96b9ae;
  border-radius: 28px;
  background: linear-gradient(180deg, #e1f0ea 0%, #c6e0d6 52%, #aed0c4 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.8),
    inset 0 -3px 0 rgba(78, 122, 111, 0.2),
    0 5px 0 #89aea2,
    0 12px 24px rgba(34, 62, 58, 0.12);
}

.wood-peg {
  position: absolute;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fffdf8 0%, #7ba69a 100%);
  border: 1.2px solid rgba(47, 94, 86, 0.45);
  pointer-events: none;
}

.wood-peg.tl {
  top: 7px;
  left: 12px;
}

.wood-peg.tr {
  top: 7px;
  right: 12px;
}

.wood-peg.bl {
  bottom: 7px;
  left: 12px;
}

.wood-peg.br {
  bottom: 7px;
  right: 12px;
}

.pond-stage {
  position: relative;
  width: 100%;
  height: 356px;
  border: 2px solid #7fb3b0;
  border-radius: 20px;
  background: linear-gradient(180deg, #e6f7f6 0%, #b5e3e2 28%, #77c4c8 68%, #4da3b0 100%);
  box-shadow:
    inset 0 6px 14px rgba(255, 255, 255, 0.55),
    inset 0 -10px 18px rgba(29, 98, 112, 0.24);
  overflow: hidden;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  cursor: grab;
}

.pond-stage.dragging {
  cursor: grabbing;
}

.pond-bg-svg,
.hook-overlay-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.pond-bg-svg {
  z-index: 0;
}

.hook-overlay-svg {
  z-index: 4;
}

/* 4 条彩色水彩绘本字鱼按钮 */
.fish-btn {
  position: absolute;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 146px;
  height: 84px;
  padding: 0;
  border: 0;
  background: transparent;
  transform: translate(-50%, -50%);
  touch-action: none;
  transition:
    filter 0.16s ease,
    transform 0.18s ease;
}

.fish-btn:focus-visible {
  outline: 3px solid var(--gold);
  outline-offset: 2px;
  border-radius: 40px;
}

.fish-btn.hooked {
  z-index: 3;
  transform: translate(-50%, -50%) scale(1.06);
  filter: drop-shadow(0 0 8px rgba(247, 200, 92, 0.85));
}

.fish-btn.reeling {
  z-index: 3;
  transition:
    left 0.28s cubic-bezier(0.22, 1.28, 0.36, 1),
    top 0.32s cubic-bezier(0.22, 1.28, 0.36, 1),
    transform 0.22s ease;
}

.fish-btn.correct {
  z-index: 3;
  animation: fish-win 0.55s cubic-bezier(0.22, 1.35, 0.36, 1);
  filter: drop-shadow(0 0 10px rgba(104, 224, 207, 0.9));
}

.fish-btn.wrong {
  animation: fish-wiggle 0.45s ease;
}

.fish-body-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  filter: drop-shadow(0 4px 4px rgba(24, 72, 76, 0.22));
  transition: transform 0.22s ease;
}

.fish-body-svg.facing-left {
  transform: scaleX(-1);
}

/* 4 种东方水彩锦鲤鱼身配色 */
.fish-coral .fish-torso {
  fill: #e36a58;
}

.fish-coral .fish-fin {
  fill: #f7ab9c;
}

.fish-golden .fish-torso {
  fill: #eab248;
}

.fish-golden .fish-fin {
  fill: #fae094;
}

.fish-aqua .fish-torso {
  fill: #3ea79b;
}

.fish-aqua .fish-fin {
  fill: #8cdad0;
}

.fish-berry .fish-torso {
  fill: #df7796;
}

.fish-berry .fish-fin {
  fill: #f6b3c8;
}

.fish-medallion {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 68px;
  height: 68px;
  padding-bottom: 3px;
  border-radius: 50%;
  border: 2px solid #577874;
  background: radial-gradient(circle at 50% 34%, #fffefb 0%, #f3f6ef 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 2px 6px rgba(24, 72, 76, 0.16);
}

.badge.ok {
  position: absolute;
  top: -2px;
  right: 12px;
  z-index: 2;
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

.aura-pulse {
  animation: aura-beat 0.9s ease-in-out infinite;
}

.aura-dash {
  transform-origin: 0 0;
  animation: aura-spin 3.6s linear infinite;
}

.splash-burst {
  animation: splash-pop 0.55s ease-out forwards;
}

@keyframes aura-beat {
  0%,
  100% {
    opacity: 0.95;
  }
  50% {
    opacity: 0.45;
  }
}

@keyframes aura-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes splash-pop {
  0% {
    opacity: 0;
  }
  25% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes fish-win {
  0% {
    transform: translate(-50%, -50%) scale(1);
  }
  45% {
    transform: translate(-50%, -56%) scale(1.12);
  }
  100% {
    transform: translate(-50%, -50%) scale(1.05);
  }
}

@keyframes fish-wiggle {
  0%,
  100% {
    transform: translate(-50%, -50%) rotate(0deg);
  }
  22% {
    transform: translate(calc(-50% - 7px), -50%) rotate(-4deg);
  }
  48% {
    transform: translate(calc(-50% + 7px), -50%) rotate(4deg);
  }
  72% {
    transform: translate(calc(-50% - 4px), -50%) rotate(-2deg);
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

/* 紧凑竖屏适配 */
@media (max-width: 420px) {
  .shoreline-bar {
    padding: 7px 9px;
    gap: 8px;
  }

  .kitten-svg {
    width: 82px;
    height: 54px;
  }

  .speaker-svg {
    width: 34px;
    height: 34px;
  }

  .speaker-label {
    font-size: 0.86rem;
  }

  .hint-btn {
    min-height: 42px;
    padding: 5px 10px;
    font-size: 0.84rem;
  }

  .fish-btn {
    width: 132px;
    height: 76px;
  }

  .fish-medallion {
    width: 63px;
    height: 63px;
  }

  .fish-medallion :deep(.char) {
    font-size: 1.85rem;
  }

  .fish-medallion :deep(.pinyin) {
    font-size: 0.78rem;
  }
}

@media (max-height: 680px) {
  .pond-stage {
    height: 312px;
  }

  .fish-btn {
    width: 128px;
    height: 72px;
  }

  .fish-medallion {
    width: 60px;
    height: 60px;
  }

  .fish-medallion :deep(.char) {
    font-size: 1.78rem;
  }

  .fish-medallion :deep(.pinyin) {
    font-size: 0.74rem;
  }

  .hint-art {
    width: 60px;
    height: 60px;
  }
}

/* 舒展横屏双栏布局 */
@media (min-width: 760px) and (orientation: landscape) {
  .board {
    grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.35fr);
    align-items: center;
    gap: 18px;
  }

  .shoreline-bar {
    flex-direction: column;
    align-items: stretch;
    padding: 12px 14px;
    gap: 10px;
  }

  .kitten-scene-btn {
    padding: 6px 10px;
  }

  .kitten-svg {
    width: 132px;
    height: 82px;
  }

  .shoreline-controls {
    flex-direction: column;
    align-items: stretch;
  }

  .speaker-btn,
  .hint-btn {
    justify-content: center;
  }

  .pond-stage {
    height: 372px;
  }
}
</style>
