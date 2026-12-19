<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  /** 用题号或序号轮换印文，每次盖章都有小惊喜 */
  seed?: number
  /** 自定义印文（如「棒」「好」「赞」） */
  text?: string
}>()

const STAMPS = ['棒', '好', '赞', '妙'] as const

const label = computed(() => {
  if (props.text) return props.text
  const idx = Math.abs(props.seed ?? 0) % STAMPS.length
  return STAMPS[idx]!
})
</script>

<template>
  <span class="praise-stamp" data-praise-stamp aria-hidden="true">
    <span class="stamp-inner">{{ label }}</span>
  </span>
</template>

<style scoped>
.praise-stamp {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 9;
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  border: 3px solid #cf4234;
  border-radius: 12px;
  background: radial-gradient(circle at 38% 34%, rgba(255, 249, 246, 0.94) 0%, rgba(253, 237, 232, 0.92) 100%);
  box-shadow:
    inset 0 0 0 2px rgba(207, 66, 52, 0.24),
    0 4px 12px rgba(178, 52, 40, 0.26);
  color: #cf4234;
  transform: rotate(-11deg);
  pointer-events: none;
  user-select: none;
  animation: stamp-press 0.36s cubic-bezier(0.22, 1.35, 0.36, 1) both;
}

.stamp-inner {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 1.5px solid rgba(207, 66, 52, 0.65);
  border-radius: 7px;
  font-family: var(--font-hanzi);
  font-size: 1.72rem;
  font-weight: 900;
  line-height: 1;
  color: #c83b2e;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
}

@keyframes stamp-press {
  0% {
    opacity: 0;
    transform: scale(1.95) rotate(-20deg);
  }
  58% {
    opacity: 1;
    transform: scale(0.92) rotate(-9deg);
  }
  100% {
    opacity: 0.96;
    transform: scale(1) rotate(-11deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .praise-stamp {
    animation: none;
  }
}
</style>
