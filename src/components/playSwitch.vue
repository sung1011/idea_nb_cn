<script setup lang="ts">
import { PLAY_OPTIONS, type PlayKind } from '../logic/playKind'

defineProps<{
  value: PlayKind
}>()

const emit = defineEmits<{
  change: [value: PlayKind]
}>()

function onSelect(id: PlayKind) {
  emit('change', id)
}
</script>

<template>
  <nav class="dock" role="tablist" aria-label="选择玩法" data-play-switch>
    <button
      v-for="item in PLAY_OPTIONS"
      :key="item.id"
      type="button"
      role="tab"
      class="dock-tab"
      :class="{ active: value === item.id }"
      :aria-selected="value === item.id"
      :aria-label="item.label"
      :data-play-tab="item.id"
      @click="onSelect(item.id)"
    >
      <span v-if="value === item.id" class="seal-dot" aria-hidden="true" />
      <span class="tab-icon" aria-hidden="true">{{ item.icon }}</span>
      <span class="tab-name">{{ item.shortName }}</span>
    </button>
  </nav>
</template>

<style scoped>
.dock {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  padding: 5px;
  border: 1.8px solid var(--line-paper);
  border-radius: 22px;
  background: rgba(252, 251, 246, 0.82);
  backdrop-filter: blur(8px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.92),
    0 6px 16px rgba(34, 62, 58, 0.07);
}

.dock-tab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 54px;
  padding: 5px 2px 6px;
  border: 1.6px solid transparent;
  border-radius: 16px;
  background: transparent;
  color: var(--muted);
}

.dock-tab:hover:not(.active) {
  background: rgba(223, 240, 234, 0.55);
  color: var(--ink);
}

.dock-tab:active {
  transform: scale(0.96);
}

.dock-tab.active {
  border-color: #1f6f64;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
  transform: translateY(-1px);
}

.seal-dot {
  position: absolute;
  top: 5px;
  right: 6px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f9d878;
  box-shadow: 0 0 0 1.5px rgba(214, 91, 74, 0.72);
}

.tab-icon {
  font-size: 1.24rem;
  line-height: 1.05;
  filter: drop-shadow(0 1px 2px rgba(34, 62, 58, 0.14));
}

.tab-name {
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  line-height: 1.1;
  white-space: nowrap;
}

@media (max-width: 370px) {
  .dock {
    gap: 4px;
    padding: 4px;
  }

  .dock-tab {
    min-height: 48px;
    padding: 4px 1px 5px;
  }

  .tab-icon {
    font-size: 1.12rem;
  }

  .tab-name {
    font-size: 0.68rem;
  }
}

@media (max-height: 680px) {
  .dock-tab {
    min-height: 46px;
    padding: 4px 2px;
  }

  .tab-icon {
    font-size: 1.1rem;
  }
}
</style>
