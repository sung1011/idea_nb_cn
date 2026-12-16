<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import progressLabel from '../components/progressLabel.vue'
import { getHanziById, type HanziEntry } from '../data/hanziBank'
import {
  computeMouthOpenness,
  computePupilOffset,
  type DinoQuestion,
} from '../logic/dinoProblem'
import type { TransientFeedback } from '../session/appSession'

const props = defineProps<{
  question: DinoQuestion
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
  grab: []
}>()

type DragState = {
  cookieId: string
  pointerId: number
  startX: number
  startY: number
  x: number
  y: number
  lifted: boolean
  moved: boolean
  tiltDeg: number
  overDino: boolean
}

const COOKIE_THEMES = [
  { rimTop: '#fae0b2', rimBot: '#e5b271', rimEdge: '#b87d43', center: '#fffcf5', dots: '#c48a4f' },
  { rimTop: '#f9d5a7', rimBot: '#e1a562', rimEdge: '#b0723b', center: '#fff9ef', dots: '#bc7f45' },
  { rimTop: '#f9d9c0', rimBot: '#e5aa82', rimEdge: '#b4744c', center: '#fffaf6', dots: '#c2835b' },
  { rimTop: '#f3dfb0', rimBot: '#d9b56c', rimEdge: '#a9823f', center: '#fefdf4', dots: '#b48d46' },
] as const

const SCALLOP_PATH =
  'M108 60 Q117 75.3 101.6 84 Q101.7 101.7 84 101.6 Q75.3 117 60 108 Q44.7 117 36 101.6 Q18.3 101.7 18.4 84 Q3 75.3 12 60 Q3 44.7 18.4 36 Q18.3 18.3 36 18.4 Q44.7 3 60 12 Q75.3 3 84 18.4 Q101.7 18.3 101.6 36 Q117 44.7 108 60 Z'

const COOKIE_DOTS = [
  { cx: 104.4, cy: 71.9 },
  { cx: 92.5, cy: 92.5 },
  { cx: 71.9, cy: 104.4 },
  { cx: 48.1, cy: 104.4 },
  { cx: 27.5, cy: 92.5 },
  { cx: 15.6, cy: 71.9 },
  { cx: 15.6, cy: 48.1 },
  { cx: 27.5, cy: 27.5 },
  { cx: 48.1, cy: 15.6 },
  { cx: 71.9, cy: 15.6 },
  { cx: 92.5, cy: 27.5 },
  { cx: 104.4, cy: 48.1 },
] as const

const TAP_THRESHOLD_PX = 10
const LIFT_THRESHOLD_PX = 4
const MOUTH_RANGE_PX = 220

const target = computed<HanziEntry | undefined>(() => getHanziById(props.question.targetId))

const options = computed<HanziEntry[]>(() =>
  props.question.optionIds
    .map((id) => getHanziById(id))
    .filter((entry): entry is HanziEntry => entry !== undefined),
)

const dinoDropRef = ref<HTMLElement | null>(null)
const dinoSvgRef = ref<SVGSVGElement | null>(null)
const drag = ref<DragState | null>(null)
const pupilOffset = ref<{ x: number; y: number }>({ x: 0, y: 0 })
const mouthOpenness = ref(0)

let suppressClickUntil = 0
let windowListenersBound = false

const draggedCookie = computed<HanziEntry | undefined>(() =>
  drag.value ? getHanziById(drag.value.cookieId) : undefined,
)

const draggedTheme = computed(() => {
  if (!drag.value) return COOKIE_THEMES[0]
  const idx = options.value.findIndex((item) => item.id === drag.value?.cookieId)
  return COOKIE_THEMES[(idx >= 0 ? idx : 0) % COOKIE_THEMES.length]!
})

const floatingCookieStyle = computed(() => {
  const current = drag.value
  if (!current) return {}
  const scale = current.overDino ? 0.94 : 1.08
  return {
    transform: `translate3d(${current.x}px, ${current.y}px, 0) translate(-50%, -50%) scale(${scale}) rotate(${current.tiltDeg}deg)`,
  }
})

// 恐龙面部实时动态参数
const effectiveOpenness = computed(() =>
  props.feedback.mood === 'idle' ? mouthOpenness.value : 0,
)

const pupilRadius = computed(() => Number((5.2 + effectiveOpenness.value * 1.1).toFixed(2)))
const mouthRx = computed(() => Number((14 + effectiveOpenness.value * 12).toFixed(2)))
const mouthRy = computed(() => Number((4.2 + effectiveOpenness.value * 16.5).toFixed(2)))
const mouthCy = computed(() => Number((104 + effectiveOpenness.value * 5.2).toFixed(2)))
const leftPawTransform = computed(() => {
  if (props.feedback.mood === 'correct') return 'rotate(24 64 128)'
  if (effectiveOpenness.value > 0.05) {
    return `rotate(${(effectiveOpenness.value * 26).toFixed(1)} 64 128)`
  }
  return ''
})
const rightPawTransform = computed(() => {
  if (props.feedback.mood === 'correct') return 'rotate(-24 156 128)'
  if (effectiveOpenness.value > 0.05) {
    return `rotate(${(-effectiveOpenness.value * 26).toFixed(1)} 156 128)`
  }
  return ''
})
const cheekRx = computed(() => {
  if (props.feedback.mood === 'wrong') return 13.5
  if (props.feedback.mood === 'correct') return 11
  return Number((9 + effectiveOpenness.value * 1.8).toFixed(2))
})
const cheekRy = computed(() => {
  if (props.feedback.mood === 'wrong') return 10.5
  if (props.feedback.mood === 'correct') return 7.5
  return Number((6 + effectiveOpenness.value * 1.2).toFixed(2))
})
const cheekOpacity = computed(() =>
  props.feedback.mood === 'idle' ? 0.68 + effectiveOpenness.value * 0.14 : 0.86,
)

function getDinoLandmarks() {
  const svg = dinoSvgRef.value
  if (!svg) return null
  const rect = svg.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  return {
    eyesX: rect.left + (110 / 220) * rect.width,
    eyesY: rect.top + (70 / 190) * rect.height,
    mouthX: rect.left + (110 / 220) * rect.width,
    mouthY: rect.top + (108 / 190) * rect.height,
  }
}

function updateDinoReaction(clientX: number, clientY: number, isDragging: boolean) {
  const landmarks = getDinoLandmarks()
  if (!landmarks) {
    if (!isDragging) {
      pupilOffset.value = { x: 0, y: 0 }
      mouthOpenness.value = 0
    }
    return
  }

  pupilOffset.value = computePupilOffset(
    clientX - landmarks.eyesX,
    clientY - landmarks.eyesY,
    4.3,
  )

  if (isDragging) {
    const dist = Math.hypot(clientX - landmarks.mouthX, clientY - landmarks.mouthY)
    mouthOpenness.value = computeMouthOpenness(dist, MOUTH_RANGE_PX)
  } else {
    mouthOpenness.value = 0
  }
}

function isInDinoDropZone(clientX: number, clientY: number): boolean {
  const dropRect = dinoDropRef.value?.getBoundingClientRect()
  if (dropRect && dropRect.width > 0 && dropRect.height > 0) {
    const pad = 28
    if (
      clientX >= dropRect.left - pad &&
      clientX <= dropRect.right + pad &&
      clientY >= dropRect.top - pad &&
      clientY <= dropRect.bottom + pad
    ) {
      return true
    }
  }

  const landmarks = getDinoLandmarks()
  if (landmarks) {
    return Math.hypot(clientX - landmarks.mouthX, clientY - landmarks.mouthY) <= 105
  }

  return false
}

function bindWindowDragListeners() {
  if (windowListenersBound || typeof window === 'undefined') return
  window.addEventListener('pointermove', onWindowPointerMove)
  window.addEventListener('pointerup', onWindowPointerUp)
  window.addEventListener('pointercancel', onWindowPointerCancel)
  windowListenersBound = true
}

function unbindWindowDragListeners() {
  if (!windowListenersBound || typeof window === 'undefined') return
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerUp)
  window.removeEventListener('pointercancel', onWindowPointerCancel)
  windowListenersBound = false
}

function endDrag() {
  drag.value = null
  mouthOpenness.value = 0
  unbindWindowDragListeners()
}

function onStagePointerMove(event: PointerEvent) {
  if (drag.value || props.busy || props.feedback.mood !== 'idle') return
  updateDinoReaction(event.clientX, event.clientY, false)
}

function onStagePointerLeave() {
  if (drag.value) return
  pupilOffset.value = { x: 0, y: 0 }
}

function onCookiePointerDown(item: HanziEntry, event: PointerEvent) {
  if (props.busy) return
  if (event.pointerType === 'mouse' && event.button !== 0) return

  event.preventDefault()
  emit('grab')

  const el = event.currentTarget as HTMLElement | null
  if (el && typeof el.setPointerCapture === 'function') {
    try {
      el.setPointerCapture(event.pointerId)
    } catch {
      // 合成测试事件下可能无法捕获指针，忽略即可
    }
  }

  drag.value = {
    cookieId: item.id,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    x: event.clientX,
    y: event.clientY,
    lifted: false,
    moved: false,
    tiltDeg: -5,
    overDino: isInDinoDropZone(event.clientX, event.clientY),
  }

  bindWindowDragListeners()
  updateDinoReaction(event.clientX, event.clientY, true)
}

function onWindowPointerMove(event: PointerEvent) {
  const current = drag.value
  if (!current || event.pointerId !== current.pointerId) return

  const deltaX = event.clientX - current.x
  const distFromStart = Math.hypot(
    event.clientX - current.startX,
    event.clientY - current.startY,
  )
  const targetTilt = Math.max(-14, Math.min(14, -4 + deltaX * 0.85))
  const smoothTilt = Number((current.tiltDeg * 0.65 + targetTilt * 0.35).toFixed(1))

  current.x = event.clientX
  current.y = event.clientY
  current.tiltDeg = smoothTilt
  if (distFromStart >= LIFT_THRESHOLD_PX) current.lifted = true
  if (distFromStart >= TAP_THRESHOLD_PX) current.moved = true
  current.overDino = isInDinoDropZone(event.clientX, event.clientY)

  updateDinoReaction(event.clientX, event.clientY, true)
}

function onWindowPointerUp(event: PointerEvent) {
  const current = drag.value
  if (!current || event.pointerId !== current.pointerId) return

  const distFromStart = Math.hypot(
    event.clientX - current.startX,
    event.clientY - current.startY,
  )
  const droppedOnDino = isInDinoDropZone(event.clientX, event.clientY)
  const cookieId = current.cookieId

  suppressClickUntil = Date.now() + 450
  endDrag()

  if (!props.busy && (droppedOnDino || distFromStart < TAP_THRESHOLD_PX)) {
    emit('pick', cookieId)
  }
}

function onWindowPointerCancel(event: PointerEvent) {
  const current = drag.value
  if (!current || event.pointerId !== current.pointerId) return
  suppressClickUntil = Date.now() + 450
  endDrag()
}

function onCookieClick(item: HanziEntry) {
  if (props.busy) return
  if (Date.now() < suppressClickUntil) return
  emit('pick', item.id)
}

function onDinoTap() {
  if (drag.value) return
  emit('speak')
}

watch(
  [() => props.question.targetId, () => props.index, () => props.busy],
  ([, , isBusy], [, , prevBusy]) => {
    if (isBusy && !prevBusy) {
      endDrag()
    } else if (!isBusy) {
      endDrag()
      pupilOffset.value = { x: 0, y: 0 }
    }
  },
)

onUnmounted(() => {
  endDrag()
})
</script>

<template>
  <section
    class="dino"
    data-view="dino"
    @pointermove="onStagePointerMove"
    @pointerleave="onStagePointerLeave"
  >
    <progress-label :index="index" :total="total" />

    <div class="board">
      <!-- 顶部 / 左侧：暖木小恐龙舞台 + 对话木牌 + 按需看图气泡 -->
      <div class="dino-stage" :class="{ excited: Boolean(drag?.overDino || effectiveOpenness > 0.55) }">
        <div class="meadow-bg" aria-hidden="true">
          <span class="meadow-sun" />
          <span class="meadow-hill h1" />
          <span class="meadow-hill h2" />
        </div>

        <div class="dino-hero-row">
          <!-- 可喂食的小恐龙投放区 -->
          <div
            ref="dinoDropRef"
            class="dino-dropzone"
            :class="{
              eager: effectiveOpenness > 0.35,
              'drop-ready': Boolean(drag?.overDino),
              happy: feedback.mood === 'correct',
              wrong: feedback.mood === 'wrong',
            }"
            data-dino-dropzone
          >
            <span v-if="drag?.overDino || effectiveOpenness > 0.5" class="drop-halo" aria-hidden="true" />

            <button
              type="button"
              class="dino-figure-btn"
              aria-label="点小恐龙再听一遍题目"
              data-dino-character
              @click="onDinoTap"
            >
              <svg
                ref="dinoSvgRef"
                class="dino-svg"
                viewBox="0 0 220 190"
                role="img"
                aria-label="木头小恐龙"
                data-dino-svg
                :data-mouth-open="effectiveOpenness.toFixed(2)"
              >
                <defs>
                  <linearGradient id="dino-wood-body" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#7bccba" />
                    <stop offset="52%" stop-color="#4ea899" />
                    <stop offset="100%" stop-color="#3b8b7d" />
                  </linearGradient>
                  <linearGradient id="dino-wood-crest" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#fbd28b" />
                    <stop offset="100%" stop-color="#e99a4d" />
                  </linearGradient>
                </defs>

                <!-- 地面阴影 -->
                <ellipse cx="112" cy="176" rx="68" ry="10" fill="rgba(59, 42, 26, 0.14)" />

                <!-- 恐龙全身组（用于开心弹跳 / 轻晃动画） -->
                <g class="dino-body-group">
                  <!-- 小尾巴与尾尖木刺 -->
                  <path
                    d="M62 146 Q24 148 16 125 Q12 112 25 113 Q38 115 47 127 Q54 133 66 130 Z"
                    fill="#469c8d"
                    stroke="#3b2a1a"
                    stroke-width="3.2"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M25 113 Q29 101 39 109 Z"
                    fill="url(#dino-wood-crest)"
                    stroke="#3b2a1a"
                    stroke-width="2.6"
                    stroke-linejoin="round"
                  />

                  <!-- 头顶暖木小背鳍（3 枚圆润木片） -->
                  <path
                    d="M72 35 C65 20 82 14 89 27 Z"
                    fill="url(#dino-wood-crest)"
                    stroke="#3b2a1a"
                    stroke-width="3"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M99 25 C99 9 121 9 121 25 Z"
                    fill="url(#dino-wood-crest)"
                    stroke="#3b2a1a"
                    stroke-width="3"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M131 27 C138 14 155 20 148 35 Z"
                    fill="url(#dino-wood-crest)"
                    stroke="#3b2a1a"
                    stroke-width="3"
                    stroke-linejoin="round"
                  />

                  <!-- 圆滚滚胖墩木雕身体与大脑袋 -->
                  <path
                    d="M58 92 C54 50 76 24 110 24 C144 24 166 50 162 92 C171 114 172 142 158 159 C145 172 75 172 62 159 C48 142 49 114 58 92 Z"
                    fill="url(#dino-wood-body)"
                    stroke="#3b2a1a"
                    stroke-width="3.2"
                    stroke-linejoin="round"
                  />

                  <!-- 柔和木质高光纹 -->
                  <path
                    d="M73 45 Q90 32 114 33"
                    fill="none"
                    stroke="rgba(255, 253, 248, 0.48)"
                    stroke-width="4"
                    stroke-linecap="round"
                  />

                  <!-- 暖奶油色肚皮与木纹腹鳞 -->
                  <ellipse
                    cx="110"
                    cy="144"
                    rx="37"
                    ry="24"
                    fill="#faebd2"
                    stroke="#3b2a1a"
                    stroke-width="2.6"
                  />
                  <path
                    d="M82 135 Q110 143 138 135"
                    fill="none"
                    stroke="#c89b68"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    opacity="0.8"
                  />
                  <path
                    d="M78 146 Q110 155 142 146"
                    fill="none"
                    stroke="#c89b68"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    opacity="0.8"
                  />
                  <path
                    d="M86 157 Q110 164 134 157"
                    fill="none"
                    stroke="#c89b68"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    opacity="0.8"
                  />

                  <!-- 胖胖小短脚 -->
                  <g>
                    <ellipse
                      cx="82"
                      cy="168"
                      rx="18"
                      ry="11"
                      fill="#429586"
                      stroke="#3b2a1a"
                      stroke-width="3"
                    />
                    <circle cx="72" cy="171" r="2.8" fill="#faebd2" stroke="#3b2a1a" stroke-width="1.6" />
                    <circle cx="80" cy="173" r="2.8" fill="#faebd2" stroke="#3b2a1a" stroke-width="1.6" />

                    <ellipse
                      cx="138"
                      cy="168"
                      rx="18"
                      ry="11"
                      fill="#429586"
                      stroke="#3b2a1a"
                      stroke-width="3"
                    />
                    <circle cx="140" cy="173" r="2.8" fill="#faebd2" stroke="#3b2a1a" stroke-width="1.6" />
                    <circle cx="148" cy="171" r="2.8" fill="#faebd2" stroke="#3b2a1a" stroke-width="1.6" />
                  </g>

                  <!-- 小短手（饼干靠近或开心时兴奋抬起） -->
                  <g class="dino-paw" :transform="leftPawTransform">
                    <path
                      d="M64 121 C47 123 44 138 56 142 C64 144 72 138 72 129"
                      fill="#5ab3a3"
                      stroke="#3b2a1a"
                      stroke-width="3"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </g>
                  <g class="dino-paw" :transform="rightPawTransform">
                    <path
                      d="M156 121 C173 123 176 138 164 142 C156 144 148 138 148 129"
                      fill="#5ab3a3"
                      stroke="#3b2a1a"
                      stroke-width="3"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </g>

                  <!-- 粉红腮红（答错时会鼓起大腮帮） -->
                  <ellipse
                    cx="71"
                    cy="94"
                    :rx="cheekRx"
                    :ry="cheekRy"
                    fill="#f38b70"
                    :opacity="cheekOpacity"
                  />
                  <ellipse
                    cx="149"
                    cy="94"
                    :rx="cheekRx"
                    :ry="cheekRy"
                    fill="#f38b70"
                    :opacity="cheekOpacity"
                  />

                  <!-- 可爱小鼻孔（答错时皱起小鼻子） -->
                  <circle cx="102" cy="87" r="2.3" fill="#285850" />
                  <circle cx="118" cy="87" r="2.3" fill="#285850" />
                  <path
                    v-if="feedback.mood === 'wrong'"
                    d="M101 81 Q110 75 119 81"
                    fill="none"
                    stroke="#3b2a1a"
                    stroke-width="2.4"
                    stroke-linecap="round"
                  />

                  <!-- 互动双眼 -->
                  <g v-if="feedback.mood === 'correct'" class="dino-eyes-happy">
                    <path
                      d="M73 71 Q84 58 95 71"
                      fill="none"
                      stroke="#3b2a1a"
                      stroke-width="3.6"
                      stroke-linecap="round"
                    />
                    <path
                      d="M125 71 Q136 58 147 71"
                      fill="none"
                      stroke="#3b2a1a"
                      stroke-width="3.6"
                      stroke-linecap="round"
                    />
                  </g>

                  <g v-else-if="feedback.mood === 'wrong'" class="dino-eyes-wrong">
                    <path
                      d="M75 63 L91 70 L75 77"
                      fill="none"
                      stroke="#3b2a1a"
                      stroke-width="3.4"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <path
                      d="M145 63 L129 70 L145 77"
                      fill="none"
                      stroke="#3b2a1a"
                      stroke-width="3.4"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </g>

                  <g v-else class="dino-eyes-track">
                    <circle
                      cx="84"
                      cy="70"
                      r="11.5"
                      fill="#fffdf8"
                      stroke="#3b2a1a"
                      stroke-width="2.8"
                    />
                    <circle
                      cx="136"
                      cy="70"
                      r="11.5"
                      fill="#fffdf8"
                      stroke="#3b2a1a"
                      stroke-width="2.8"
                    />
                    <g :transform="`translate(${pupilOffset.x}, ${pupilOffset.y})`" data-dino-pupils>
                      <circle cx="84" cy="70" :r="pupilRadius" fill="#3b2a1a" />
                      <circle cx="86.2" cy="67.5" r="2.1" fill="#fffdf8" />
                      <circle
                        v-if="effectiveOpenness > 0.35"
                        cx="81.6"
                        cy="72.4"
                        r="1.2"
                        fill="#ffd166"
                      />

                      <circle cx="136" cy="70" :r="pupilRadius" fill="#3b2a1a" />
                      <circle cx="138.2" cy="67.5" r="2.1" fill="#fffdf8" />
                      <circle
                        v-if="effectiveOpenness > 0.35"
                        cx="133.6"
                        cy="72.4"
                        r="1.2"
                        fill="#ffd166"
                      />
                    </g>
                  </g>

                  <!-- 互动嘴巴 -->
                  <g v-if="feedback.mood === 'correct'" class="dino-mouth-happy">
                    <path
                      d="M86 101 Q110 129 134 101 Q110 108 86 101 Z"
                      fill="#7c2e28"
                      stroke="#3b2a1a"
                      stroke-width="3"
                      stroke-linejoin="round"
                    />
                    <ellipse cx="110" cy="113" rx="11.5" ry="5.5" fill="#f28482" />
                  </g>

                  <g v-else-if="feedback.mood === 'wrong'" class="dino-mouth-spit">
                    <ellipse
                      cx="110"
                      cy="107"
                      rx="8.5"
                      ry="7"
                      fill="#7c2e28"
                      stroke="#3b2a1a"
                      stroke-width="2.8"
                    />
                    <path
                      d="M95 103 Q99 107 95 111 M125 103 Q121 107 125 111"
                      fill="none"
                      stroke="#3b2a1a"
                      stroke-width="2.4"
                      stroke-linecap="round"
                    />
                  </g>

                  <g v-else-if="effectiveOpenness > 0.04" class="dino-mouth-open">
                    <ellipse
                      cx="110"
                      :cy="mouthCy"
                      :rx="mouthRx"
                      :ry="mouthRy"
                      fill="#6e2a25"
                      stroke="#3b2a1a"
                      stroke-width="3"
                    />
                    <ellipse
                      cx="110"
                      :cy="mouthCy + mouthRy * 0.42"
                      :rx="mouthRx * 0.56"
                      :ry="Math.max(2.5, mouthRy * 0.38)"
                      fill="#f28482"
                    />
                    <g v-if="effectiveOpenness > 0.25">
                      <path
                        :d="`M${100} ${mouthCy - mouthRy + 1} L${104} ${mouthCy - mouthRy + 6.5} L${108} ${mouthCy - mouthRy + 1} Z`"
                        fill="#fffdf8"
                        stroke="#3b2a1a"
                        stroke-width="1.6"
                        stroke-linejoin="round"
                      />
                      <path
                        :d="`M${112} ${mouthCy - mouthRy + 1} L${116} ${mouthCy - mouthRy + 6.5} L${120} ${mouthCy - mouthRy + 1} Z`"
                        fill="#fffdf8"
                        stroke="#3b2a1a"
                        stroke-width="1.6"
                        stroke-linejoin="round"
                      />
                    </g>
                  </g>

                  <g v-else class="dino-mouth-idle">
                    <path
                      d="M92 103 Q110 116 128 103"
                      fill="none"
                      stroke="#3b2a1a"
                      stroke-width="3.2"
                      stroke-linecap="round"
                    />
                  </g>
                </g>

                <!-- 答对：咔嚓星星与爱心飞舞 -->
                <g v-if="feedback.mood === 'correct'" class="crunch-burst" aria-hidden="true">
                  <polygon
                    class="burst-item b1"
                    points="38,34 42,42 51,43 44,49 46,58 38,53 30,58 32,49 25,43 34,42"
                    fill="#ffd166"
                    stroke="#3b2a1a"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                  <polygon
                    class="burst-item b2"
                    points="182,36 185,43 193,44 187,49 189,57 182,53 175,57 177,49 171,44 179,43"
                    fill="#ffd166"
                    stroke="#3b2a1a"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                  <path
                    class="burst-item b3"
                    d="M174 86 C174 80 183 78 186 84 C189 78 198 80 198 86 C198 93 186 101 186 101 C186 101 174 93 174 86 Z"
                    fill="#f38b70"
                    stroke="#3b2a1a"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                  <path
                    class="burst-item b4"
                    d="M24 78 C24 73 31 71 34 76 C37 71 44 73 44 78 C44 84 34 90 34 90 C34 90 24 84 24 78 Z"
                    fill="#e76f51"
                    stroke="#3b2a1a"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                </g>

                <!-- 答错：俏皮轻轻“噗”吐回小饼干碎气泡 -->
                <g v-if="feedback.mood === 'wrong'" class="spit-puff" aria-hidden="true">
                  <circle cx="110" cy="120" r="6" fill="#f7d7a4" stroke="#3b2a1a" stroke-width="2" />
                  <circle cx="96" cy="128" r="3.6" fill="#fffdf8" stroke="#3b2a1a" stroke-width="1.8" />
                  <circle cx="124" cy="126" r="4" fill="#fae2ba" stroke="#3b2a1a" stroke-width="1.8" />
                </g>
              </svg>
            </button>
          </div>

          <!-- 恐龙旁边的对话框 / 暖木招牌（听声音 + 看图提示） -->
          <div class="thought-wrap">
            <span class="thought-dot d1" aria-hidden="true" />
            <span class="thought-dot d2" aria-hidden="true" />

            <div class="thought-bubble">
              <div class="bubble-actions">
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
                    <circle
                      cx="32"
                      cy="32"
                      r="28"
                      fill="#2a9d8f"
                      stroke="#3b2a1a"
                      stroke-width="3"
                    />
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
                  data-dino-hint-btn
                  @click="emit('toggleHint')"
                >
                  <span aria-hidden="true">🖼️</span>
                  <span>{{ hintShown ? '收起图画' : '看图提示' }}</span>
                </button>
              </div>

              <div v-if="hintShown && target" class="hint-bubble" data-dino-hint-card>
                <div class="hint-art">
                  <hanzi-art :hanzi-id="target.id" />
                </div>
                <p class="hint-caption">小恐龙想吃这块饼干！</p>
              </div>
            </div>
          </div>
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
          <template v-else>把字饼干拖进小恐龙嘴里，或点一点喂它吧</template>
        </p>
      </div>

      <!-- 下方 / 右侧：暖木饼干托盘（4 块厚实波浪花边木头字饼干） -->
      <div class="tray-stage">
        <div class="tray-well">
          <div class="cookie-grid">
            <button
              v-for="(item, idx) in options"
              :key="item.id"
              type="button"
              class="cookie-btn"
              :class="{
                'is-dragging': Boolean(drag && drag.lifted && drag.cookieId === item.id),
                correct: feedback.mood === 'correct' && feedback.pickedId === item.id,
                wrong: feedback.mood === 'wrong' && feedback.pickedId === item.id,
              }"
              :disabled="busy"
              :data-dino-cookie="item.id"
              @pointerdown="onCookiePointerDown(item, $event)"
              @click="onCookieClick(item)"
            >
              <svg class="cookie-scallop-svg" viewBox="0 0 120 124" aria-hidden="true">
                <defs>
                  <linearGradient
                    :id="`dino-cookie-grad-${idx}`"
                    x1="0%"
                    y1="0%"
                    x2="0%"
                    y2="100%"
                  >
                    <stop offset="0%" :stop-color="COOKIE_THEMES[idx % COOKIE_THEMES.length]!.rimTop" />
                    <stop offset="100%" :stop-color="COOKIE_THEMES[idx % COOKIE_THEMES.length]!.rimBot" />
                  </linearGradient>
                </defs>
                <g transform="translate(0, 4)">
                  <path
                    :d="SCALLOP_PATH"
                    :fill="COOKIE_THEMES[idx % COOKIE_THEMES.length]!.rimEdge"
                    stroke="#3b2a1a"
                    stroke-width="3"
                    stroke-linejoin="round"
                  />
                </g>
                <path
                  :d="SCALLOP_PATH"
                  :fill="`url(#dino-cookie-grad-${idx})`"
                  stroke="#3b2a1a"
                  stroke-width="3"
                  stroke-linejoin="round"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="41"
                  :fill="COOKIE_THEMES[idx % COOKIE_THEMES.length]!.center"
                  stroke="#c89458"
                  stroke-width="2"
                  stroke-dasharray="5 4"
                />
                <circle
                  v-for="(dot, dIdx) in COOKIE_DOTS"
                  :key="dIdx"
                  :cx="dot.cx"
                  :cy="dot.cy"
                  r="1.9"
                  :fill="COOKIE_THEMES[idx % COOKIE_THEMES.length]!.dots"
                  opacity="0.72"
                />
              </svg>

              <span class="cookie-face">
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
        </div>
      </div>
    </div>

    <!-- 拖拽中的悬浮饼干预览 -->
    <div
      v-if="drag && drag.lifted && draggedCookie"
      class="floating-cookie"
      :class="{ 'over-dino': drag.overDino }"
      :style="floatingCookieStyle"
      aria-hidden="true"
      data-dino-floating-cookie
    >
      <svg class="cookie-scallop-svg" viewBox="0 0 120 124" aria-hidden="true">
        <defs>
          <linearGradient id="dino-cookie-grad-float" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" :stop-color="draggedTheme.rimTop" />
            <stop offset="100%" :stop-color="draggedTheme.rimBot" />
          </linearGradient>
        </defs>
        <g transform="translate(0, 4)">
          <path
            :d="SCALLOP_PATH"
            :fill="draggedTheme.rimEdge"
            stroke="#3b2a1a"
            stroke-width="3"
            stroke-linejoin="round"
          />
        </g>
        <path
          :d="SCALLOP_PATH"
          fill="url(#dino-cookie-grad-float)"
          stroke="#3b2a1a"
          stroke-width="3"
          stroke-linejoin="round"
        />
        <circle
          cx="60"
          cy="60"
          r="41"
          :fill="draggedTheme.center"
          stroke="#c89458"
          stroke-width="2"
          stroke-dasharray="5 4"
        />
        <circle
          v-for="(dot, dIdx) in COOKIE_DOTS"
          :key="dIdx"
          :cx="dot.cx"
          :cy="dot.cy"
          r="1.9"
          :fill="draggedTheme.dots"
          opacity="0.72"
        />
      </svg>
      <span class="cookie-face">
        <hanzi-text
          :char="draggedCookie.char"
          :pinyin="draggedCookie.pinyin"
          :show-pinyin="showPinyin"
          size="lg"
        />
      </span>
    </div>
  </section>
</template>

<style scoped>
.dino {
  display: grid;
  gap: 10px;
}

.board {
  display: grid;
  gap: 10px;
}

/* 顶部 / 左侧：小恐龙草地木盒舞台 */
.dino-stage {
  position: relative;
  display: grid;
  gap: 8px;
  padding: 10px 12px 10px;
  border: 3px solid var(--line);
  border-radius: 26px;
  background: linear-gradient(180deg, #fff8e7 0%, #f5ebd1 62%, #d8e9c4 100%);
  box-shadow:
    inset 0 3px 0 rgba(255, 255, 255, 0.72),
    inset 0 -6px 0 rgba(104, 152, 92, 0.22),
    0 5px 0 #8d6d48,
    0 10px 20px rgba(59, 42, 26, 0.12);
  overflow: hidden;
  transition: box-shadow 0.18s ease;
}

.dino-stage.excited {
  box-shadow:
    0 0 0 4px rgba(62, 184, 169, 0.42),
    inset 0 3px 0 rgba(255, 255, 255, 0.72),
    0 5px 0 #1f746a,
    0 10px 22px rgba(42, 157, 143, 0.22);
}

.meadow-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.meadow-sun {
  position: absolute;
  top: -18px;
  left: -14px;
  width: 78px;
  height: 78px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 219, 132, 0.55) 0%, transparent 72%);
}

.meadow-hill {
  position: absolute;
  bottom: -24px;
  border-radius: 50%;
  background: rgba(138, 194, 121, 0.34);
}

.meadow-hill.h1 {
  width: 170px;
  height: 68px;
  left: -26px;
}

.meadow-hill.h2 {
  width: 190px;
  height: 72px;
  right: -30px;
}

.dino-hero-row {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(120px, 0.92fr) minmax(0, 1.08fr);
  align-items: center;
  gap: 8px;
}

.dino-dropzone {
  position: relative;
  display: grid;
  place-items: center;
  padding: 2px;
  border-radius: 24px;
  transition: transform 0.18s ease;
}

.dino-dropzone.eager {
  transform: scale(1.03);
}

.dino-dropzone.drop-ready {
  transform: scale(1.06);
}

.drop-halo {
  position: absolute;
  inset: 6px;
  border-radius: 50%;
  border: 3px dashed rgba(42, 157, 143, 0.65);
  background: radial-gradient(circle, rgba(255, 238, 178, 0.52) 0%, transparent 72%);
  pointer-events: none;
  animation: drop-ring-pulse 1.1s ease-in-out infinite;
}

.dino-figure-btn {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 158px;
  padding: 0;
  border: 0;
  background: transparent;
  display: grid;
  place-items: center;
}

.dino-figure-btn:active {
  transform: scale(0.97);
}

.dino-svg {
  width: 100%;
  height: auto;
  display: block;
  overflow: visible;
}

.dino-body-group {
  transform-origin: 110px 140px;
  animation: dino-idle-bob 3.2s ease-in-out infinite;
}

.dino-dropzone.happy .dino-body-group {
  animation: dino-happy-bounce 0.55s cubic-bezier(0.22, 1.35, 0.36, 1) infinite alternate;
}

.dino-dropzone.wrong .dino-body-group {
  animation: dino-spit-wiggle 0.48s ease;
}

.dino-paw {
  transition: transform 0.14s ease-out;
}

.burst-item {
  transform-origin: center;
  animation: burst-pop 0.55s cubic-bezier(0.2, 1.3, 0.35, 1) forwards;
}

.burst-item.b2 {
  animation-delay: 0.05s;
}

.burst-item.b3 {
  animation-delay: 0.09s;
}

.burst-item.b4 {
  animation-delay: 0.12s;
}

.spit-puff {
  animation: spit-puff-out 0.48s ease-out forwards;
}

/* 对话气泡木牌 */
.thought-wrap {
  position: relative;
  display: grid;
  min-width: 0;
}

.thought-dot {
  position: absolute;
  border: 2.2px solid var(--line);
  border-radius: 50%;
  background: #fffdf8;
  pointer-events: none;
}

.thought-dot.d1 {
  width: 9px;
  height: 9px;
  left: -13px;
  top: 48%;
}

.thought-dot.d2 {
  width: 13px;
  height: 13px;
  left: -6px;
  top: 38%;
}

.thought-bubble {
  display: grid;
  gap: 7px;
  min-width: 0;
  padding: 9px 10px;
  border: 2.6px solid var(--line);
  border-radius: 20px;
  background: linear-gradient(180deg, #fffef9 0%, #f7e6c9 100%);
  box-shadow: var(--bevel-wood);
}

.bubble-actions {
  display: grid;
  gap: 7px;
}

.speaker-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 3px 10px 3px 3px;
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

.speaker-svg {
  width: 36px;
  height: 36px;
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
  justify-content: center;
  gap: 5px;
  min-height: 40px;
  padding: 5px 11px 6px;
  border: 2.4px solid var(--line);
  border-radius: 14px;
  background: linear-gradient(180deg, #fffdf8 0%, #f6e4c8 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #9f7952;
  font-size: 0.88rem;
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

.hint-bubble {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px 8px;
  border: 2.2px solid var(--line);
  border-radius: 16px;
  background: radial-gradient(circle at 50% 40%, #fffef9 0%, #fcebd0 100%);
  box-shadow: inset 0 2px 0 #ffffff;
  animation: fade-pop 0.22s ease;
}

.hint-art {
  width: 56px;
  height: 56px;
  flex-shrink: 0;
}

.hint-caption {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1.25;
  color: var(--muted);
}

.feedback-bar {
  position: relative;
  z-index: 1;
  margin: 0;
  min-height: 1.9rem;
  padding: 4px 12px;
  border-radius: 999px;
  text-align: center;
  font-size: 0.9rem;
  font-weight: 800;
  color: var(--muted);
  background: rgba(255, 253, 248, 0.84);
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

/* 下方 / 右侧：暖木烘焙饼干托盘 */
.tray-stage {
  padding: 10px;
  border: 3px solid var(--line);
  border-radius: 28px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(157, 113, 68, 0.08) 0px,
      rgba(157, 113, 68, 0.08) 2px,
      transparent 2px,
      transparent 16px
    ),
    linear-gradient(180deg, #f3d7ac 0%, #dfba86 100%);
  box-shadow: var(--bevel-wood);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.tray-well {
  padding: 10px 8px;
  border: 2.2px solid rgba(59, 42, 26, 0.24);
  border-radius: 20px;
  background: radial-gradient(circle at 50% 45%, #fff8eb 0%, #f5e2c1 100%);
  box-shadow: inset 0 4px 10px rgba(122, 82, 42, 0.18);
}

.cookie-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  justify-items: center;
  gap: 10px 12px;
  max-width: 21rem;
  margin: 0 auto;
}

.cookie-btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  max-width: 132px;
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  transition:
    transform 0.14s ease,
    opacity 0.14s ease,
    filter 0.14s ease;
}

.cookie-btn:active:not(:disabled) {
  transform: scale(0.95);
}

.cookie-btn.is-dragging {
  opacity: 0.3;
  transform: scale(0.9);
  filter: grayscale(0.2);
}

.cookie-btn.correct {
  animation: cookie-win 0.55s cubic-bezier(0.22, 1.35, 0.36, 1);
  filter: drop-shadow(0 0 10px rgba(42, 157, 143, 0.58));
}

.cookie-btn.wrong {
  animation: cookie-spit-back 0.48s ease;
}

.cookie-scallop-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
  filter: drop-shadow(0 4px 4px rgba(59, 42, 26, 0.16));
}

.cookie-face {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  pointer-events: none;
  transform: translateY(-2px);
}

.badge.ok {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 2;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2.4px solid var(--line);
  background: #2a9d8f;
  color: #fffdf8;
  font-size: 1.1rem;
  font-weight: 900;
}

/* 拖拽悬浮饼干 */
.floating-cookie {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 60;
  width: 124px;
  height: 128px;
  display: grid;
  place-items: center;
  pointer-events: none;
  will-change: transform;
  filter: drop-shadow(0 14px 16px rgba(59, 42, 26, 0.28));
}

.floating-cookie.over-dino {
  filter: drop-shadow(0 0 14px rgba(42, 157, 143, 0.52));
}

/* 动画关键帧 */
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

@keyframes dino-idle-bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-2.5px);
  }
}

@keyframes dino-happy-bounce {
  0% {
    transform: translateY(0) scale(1);
  }
  100% {
    transform: translateY(-8px) scale(1.05);
  }
}

@keyframes dino-spit-wiggle {
  0%,
  100% {
    transform: translateX(0) rotate(0deg);
  }
  20% {
    transform: translateX(-6px) rotate(-4deg);
  }
  45% {
    transform: translateX(6px) rotate(4deg);
  }
  70% {
    transform: translateX(-4px) rotate(-2deg);
  }
}

@keyframes burst-pop {
  0% {
    opacity: 0;
    transform: scale(0.35) translateY(8px);
  }
  60% {
    opacity: 1;
    transform: scale(1.12) translateY(-4px);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(-8px);
  }
}

@keyframes spit-puff-out {
  0% {
    opacity: 0;
    transform: translateY(-6px) scale(0.5);
  }
  45% {
    opacity: 1;
    transform: translateY(4px) scale(1.08);
  }
  100% {
    opacity: 0.9;
    transform: translateY(10px) scale(0.95);
  }
}

@keyframes drop-ring-pulse {
  0%,
  100% {
    transform: scale(0.96);
    opacity: 0.75;
  }
  50% {
    transform: scale(1.03);
    opacity: 1;
  }
}

@keyframes cookie-win {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.12) translateY(-6px);
  }
  100% {
    transform: scale(1.03);
  }
}

@keyframes cookie-spit-back {
  0%,
  100% {
    transform: translateX(0) rotate(0deg);
  }
  22% {
    transform: translateX(-7px) rotate(-5deg);
  }
  50% {
    transform: translateX(7px) rotate(5deg);
  }
  76% {
    transform: translateX(-4px) rotate(-3deg);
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

/* 矮屏手机零滚动适配 */
@media (max-height: 680px) {
  .dino {
    gap: 6px;
  }

  .board {
    gap: 8px;
  }

  .dino-stage {
    padding: 7px 10px;
    gap: 6px;
  }

  .dino-figure-btn {
    max-width: 126px;
  }

  .speaker-svg {
    width: 30px;
    height: 30px;
  }

  .speaker-label {
    font-size: 0.86rem;
  }

  .hint-btn {
    min-height: 34px;
    padding: 4px 10px;
    font-size: 0.82rem;
  }

  .hint-art {
    width: 46px;
    height: 46px;
  }

  .tray-stage {
    padding: 8px;
  }

  .tray-well {
    padding: 7px 6px;
  }

  .cookie-grid {
    gap: 8px 10px;
  }

  .cookie-btn {
    max-width: 114px;
  }
}

/* 横屏 / 平板双栏舒展布局 */
@media (min-width: 760px) and (orientation: landscape) {
  .board {
    grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
    align-items: stretch;
    gap: 18px;
  }

  .dino-stage {
    padding: 14px 16px 12px;
    align-content: space-between;
  }

  .dino-hero-row {
    grid-template-columns: 1fr;
    justify-items: center;
    gap: 10px;
  }

  .thought-wrap {
    order: -1;
    width: 100%;
  }

  .thought-dot.d1 {
    left: 46%;
    top: auto;
    bottom: -15px;
  }

  .thought-dot.d2 {
    left: 49%;
    top: auto;
    bottom: -7px;
  }

  .bubble-actions {
    grid-template-columns: 1fr auto;
    align-items: center;
  }

  .dino-figure-btn {
    max-width: 212px;
  }

  .tray-stage {
    display: grid;
    align-items: center;
    padding: 14px;
  }

  .tray-well {
    padding: 14px 12px;
  }

  .cookie-grid {
    gap: 14px 16px;
    max-width: 24rem;
  }

  .cookie-btn {
    max-width: 144px;
  }
}
</style>
