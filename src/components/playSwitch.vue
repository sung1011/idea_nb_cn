<script setup lang="ts">
import { isPlayKind, PLAY_OPTIONS, type PlayKind } from '../logic/playKind'

defineProps<{
  value: PlayKind
}>()

const emit = defineEmits<{
  change: [value: PlayKind]
}>()

function onChange(event: Event) {
  const next = (event.target as HTMLSelectElement).value
  if (isPlayKind(next)) {
    emit('change', next)
  }
}
</script>

<template>
  <label class="wrap">
    <span class="sr">玩法</span>
    <select class="play" data-play-switch aria-label="玩法" :value="value" @change="onChange">
      <option v-for="item in PLAY_OPTIONS" :key="item.id" :value="item.id">
        {{ item.label }}
      </option>
    </select>
    <svg class="caret" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M5.5 7.5 L10 12.5 L14.5 7.5"
        fill="none"
        stroke="#3b2a1a"
        stroke-width="2.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </label>
</template>

<style scoped>
.wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

.play {
  appearance: none;
  -webkit-appearance: none;
  min-height: 52px;
  min-width: 9.6rem;
  padding: 6px 38px 8px 16px;
  border: 2.5px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffdf9 0%, #f6e4c8 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    inset 0 -2px 0 #e5caa3,
    0 4px 0 #9f7952,
    0 6px 12px rgba(59, 42, 26, 0.1);
  font-size: 1.08rem;
  font-weight: 800;
  color: inherit;
  cursor: pointer;
}

.play:active {
  transform: translateY(2px);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 2px 0 #9f7952;
}

.caret {
  position: absolute;
  right: 14px;
  top: 50%;
  width: 18px;
  height: 18px;
  transform: translateY(-54%);
  pointer-events: none;
}

@media (max-height: 680px) {
  .play {
    min-height: 44px;
    font-size: 1rem;
  }
}
</style>
