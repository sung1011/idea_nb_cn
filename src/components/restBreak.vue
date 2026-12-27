<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { REST_BREAK_SECONDS } from '../logic/restReminder'

const PARENT_SKIP_HOLD_MS = 1000

const props = withDefaults(
  defineProps<{
    seconds?: number
    playedMinutes?: number
  }>(),
  { seconds: REST_BREAK_SECONDS, playedMinutes: 0 },
)

const emit = defineEmits<{
  done: []
  skip: []
}>()

const remaining = ref(props.seconds)
let countdownTimer = 0

const EYE_TIPS = [
  { icon: '🌳', text: '看看窗外远远的大树' },
  { icon: '😌', text: '慢慢眨眨眼睛' },
  { icon: '☁️', text: '找一找天上的白云' },
  { icon: '🌬️', text: '深深吸一口气' },
] as const

const finished = computed(() => remaining.value <= 0)
const tip = computed(() => {
  const elapsed = props.seconds - remaining.value
  return EYE_TIPS[Math.floor(elapsed / 5) % EYE_TIPS.length]
})

const RING_R = 52
const RING_C = 2 * Math.PI * RING_R
const ringOffset = computed(() => {
  const progress = props.seconds > 0 ? (props.seconds - remaining.value) / props.seconds : 1
  return RING_C * (1 - Math.min(1, Math.max(0, progress)))
})

// 家长长按 1 秒可提前跳过（孩子随手点按不会跳过）
const skipHolding = ref(false)
let skipTimer = 0

function onSkipDown(event: PointerEvent) {
  if (event.button !== undefined && event.button !== 0) return
  skipHolding.value = true
  if (skipTimer) window.clearTimeout(skipTimer)
  skipTimer = window.setTimeout(() => {
    skipTimer = 0
    skipHolding.value = false
    emit('skip')
  }, PARENT_SKIP_HOLD_MS)
}

function onSkipEnd() {
  skipHolding.value = false
  if (skipTimer) {
    window.clearTimeout(skipTimer)
    skipTimer = 0
  }
}

function onContinue() {
  if (!finished.value) return
  emit('done')
}

onMounted(() => {
  countdownTimer = window.setInterval(() => {
    if (remaining.value > 0) remaining.value -= 1
    if (remaining.value <= 0 && countdownTimer) {
      window.clearInterval(countdownTimer)
      countdownTimer = 0
    }
  }, 1000)
})

onUnmounted(() => {
  if (countdownTimer) window.clearInterval(countdownTimer)
  onSkipEnd()
})
</script>

<template>
  <div
    class="rest-overlay"
    role="dialog"
    aria-modal="true"
    aria-labelledby="rest-title"
    data-rest-break
    @click.stop
    @keydown.stop
  >
    <div class="rest-card">
      <svg class="rest-scene" viewBox="0 0 320 150" aria-hidden="true">
        <defs>
          <linearGradient id="rest-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#dff0ea" />
            <stop offset="100%" stop-color="#fcfbf6" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="320" height="150" rx="18" fill="url(#rest-sky)" />
        <circle cx="258" cy="38" r="17" fill="#f9d878" opacity="0.9" />
        <ellipse class="cloud c1" cx="82" cy="34" rx="30" ry="8" fill="#ffffff" opacity="0.9" />
        <ellipse class="cloud c2" cx="190" cy="26" rx="22" ry="6" fill="#ffffff" opacity="0.8" />
        <path d="M0 112 Q60 62 130 96 T250 82 T320 100 L320 150 L0 150 Z" fill="#a7cfc4" opacity="0.55" />
        <path d="M0 128 Q90 92 170 118 T320 116 L320 150 L0 150 Z" fill="#7eb3a6" opacity="0.5" />
        <!-- 远处的大树 -->
        <rect x="231" y="96" width="5" height="22" rx="2" fill="#6b5640" />
        <circle cx="233.5" cy="90" r="14" fill="#4a9667" opacity="0.9" />
        <circle cx="225" cy="96" r="9" fill="#5aa676" opacity="0.85" />
        <circle cx="242" cy="96" r="9" fill="#3f8a5c" opacity="0.85" />
        <!-- 闭眼休息的小月亮脸 -->
        <g class="sleepy">
          <circle cx="70" cy="104" r="24" fill="#fffdf8" stroke="#c4d7d0" stroke-width="2" />
          <path d="M58 102 Q62 106 66 102" stroke="#223433" stroke-width="2.2" fill="none" stroke-linecap="round" />
          <path d="M74 102 Q78 106 82 102" stroke="#223433" stroke-width="2.2" fill="none" stroke-linecap="round" />
          <ellipse cx="57" cy="111" rx="4" ry="2.4" fill="#f2b7ba" />
          <ellipse cx="83" cy="111" rx="4" ry="2.4" fill="#f2b7ba" />
          <path d="M66 115 Q70 118 74 115" stroke="#a13a2d" stroke-width="2" fill="none" stroke-linecap="round" />
        </g>
      </svg>

      <h2 id="rest-title" class="rest-title">小眼睛累啦</h2>
      <p class="rest-sub">
        已经认真玩了 {{ Math.max(1, playedMinutes) }} 分钟，我们一起休息一下吧
      </p>

      <div class="ring-wrap" :class="{ done: finished }">
        <svg class="ring" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" :r="RING_R" class="ring-track" />
          <circle
            cx="60"
            cy="60"
            :r="RING_R"
            class="ring-bar"
            :stroke-dasharray="RING_C"
            :stroke-dashoffset="ringOffset"
          />
        </svg>
        <div class="ring-center" aria-live="polite">
          <template v-if="!finished">
            <span class="ring-num" data-rest-remaining>{{ remaining }}</span>
            <span class="ring-unit">秒</span>
          </template>
          <span v-else class="ring-ok">✓</span>
        </div>
        <span v-if="!finished" class="breath" aria-hidden="true" />
      </div>

      <p v-if="!finished" class="rest-tip" data-rest-tip>
        <span class="tip-icon" aria-hidden="true">{{ tip.icon }}</span>
        {{ tip.text }}
      </p>
      <p v-else class="rest-tip ok">小眼睛亮晶晶，休息好啦！</p>

      <button
        type="button"
        class="continue"
        :disabled="!finished"
        data-rest-continue
        @click="onContinue"
      >
        {{ finished ? '继续玩 ›' : '休息中…' }}
      </button>

      <button
        v-if="!finished"
        type="button"
        class="skip"
        :class="{ holding: skipHolding }"
        data-rest-skip
        aria-label="家长长按 1 秒跳过休息"
        @pointerdown="onSkipDown"
        @pointerup="onSkipEnd"
        @pointerleave="onSkipEnd"
        @pointercancel="onSkipEnd"
        @contextmenu.prevent
      >
        <span class="skip-fill" aria-hidden="true" />
        <span class="skip-text">{{ skipHolding ? '按住…' : '家长长按跳过' }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.rest-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  place-items: center;
  padding: max(16px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
  background: rgba(226, 238, 231, 0.88);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  animation: overlay-in 0.35s ease;
}

.rest-card {
  width: min(24rem, 100%);
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 16px 16px 18px;
  border: 1.8px solid var(--line-paper);
  border-radius: 26px;
  background: linear-gradient(180deg, var(--paper) 0%, var(--paper-tint) 100%);
  box-shadow: 0 18px 40px rgba(34, 62, 58, 0.18);
}

.rest-scene {
  width: 100%;
  height: auto;
  border-radius: 18px;
}

.cloud {
  animation: drift 9s ease-in-out infinite alternate;
}

.c2 {
  animation-duration: 12s;
}

.sleepy {
  transform-origin: 70px 104px;
  animation: sway 4s ease-in-out infinite;
}

.rest-title {
  margin: 2px 0 0;
  font-family: var(--font-hanzi);
  font-size: 1.7rem;
  font-weight: 800;
  color: var(--ink);
  letter-spacing: 0.08em;
}

.rest-sub {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--muted);
  text-align: center;
}

.ring-wrap {
  position: relative;
  width: 132px;
  height: 132px;
  display: grid;
  place-items: center;
}

.ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.ring-track {
  fill: none;
  stroke: var(--celadon-soft);
  stroke-width: 9;
}

.ring-bar {
  fill: none;
  stroke: var(--teal);
  stroke-width: 9;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.95s linear;
}

.ring-wrap.done .ring-bar {
  stroke: var(--leaf);
}

.breath {
  position: absolute;
  inset: 22px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(72, 169, 155, 0.22) 0%, rgba(72, 169, 155, 0) 70%);
  animation: breathe 5s ease-in-out infinite;
  pointer-events: none;
}

.ring-center {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: baseline;
  gap: 2px;
  color: var(--teal-dark);
}

.ring-num {
  font-size: 2.6rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.ring-unit {
  font-size: 0.95rem;
  font-weight: 800;
}

.ring-ok {
  font-size: 2.6rem;
  font-weight: 900;
  color: var(--leaf-dark);
}

.rest-tip {
  margin: 0;
  min-height: 1.6em;
  font-family: var(--font-hanzi);
  font-size: 1.15rem;
  font-weight: 800;
  color: var(--ink);
  text-align: center;
}

.rest-tip.ok {
  color: var(--leaf-dark);
}

.tip-icon {
  margin-right: 4px;
}

.continue {
  width: 100%;
  min-height: 54px;
  border: none;
  border-radius: 18px;
  background: linear-gradient(180deg, var(--teal-light) 0%, var(--teal) 100%);
  box-shadow: var(--bevel-teal);
  font-size: 1.15rem;
  font-weight: 900;
  color: #fffdf8;
  letter-spacing: 0.06em;
}

.continue:disabled {
  background: linear-gradient(180deg, #e6efeb 0%, #d6e5df 100%);
  box-shadow: none;
  color: var(--muted);
}

.continue:not(:disabled):active {
  transform: translateY(2px);
}

.skip {
  position: relative;
  overflow: hidden;
  min-height: 34px;
  padding: 4px 14px;
  border: 1.5px dashed var(--line-paper);
  border-radius: 999px;
  background: transparent;
  font-size: 0.76rem;
  font-weight: 800;
  color: var(--muted);
  user-select: none;
  -webkit-user-select: none;
}

.skip.holding {
  border-color: var(--teal);
  color: var(--teal-dark);
}

.skip-fill {
  position: absolute;
  inset: 0;
  background: rgba(72, 169, 155, 0.3);
  transform-origin: left center;
  transform: scaleX(0);
}

.skip.holding .skip-fill {
  animation: skip-fill 1s linear forwards;
}

.skip-text {
  position: relative;
  z-index: 1;
}

@keyframes overlay-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes drift {
  from {
    transform: translateX(-6px);
  }
  to {
    transform: translateX(8px);
  }
}

@keyframes sway {
  0%,
  100% {
    transform: rotate(-3deg);
  }
  50% {
    transform: rotate(3deg);
  }
}

@keyframes breathe {
  0%,
  100% {
    transform: scale(0.82);
    opacity: 0.6;
  }
  50% {
    transform: scale(1.08);
    opacity: 1;
  }
}

@keyframes skip-fill {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .cloud,
  .sleepy,
  .breath {
    animation: none;
  }
}

@media (max-height: 640px) {
  .rest-scene {
    max-height: 110px;
  }

  .ring-wrap {
    width: 108px;
    height: 108px;
  }

  .ring-num {
    font-size: 2.1rem;
  }
}
</style>
