<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  index: number
  total: number
}>()

const steps = computed(() => Array.from({ length: Math.max(0, props.total) }, (_, i) => i))
</script>

<template>
  <div class="progress-rail">
    <p class="progress" data-progress>第 {{ index + 1 }} / {{ total }} 题</p>
    <div v-if="steps.length > 0 && steps.length <= 12" class="beads" aria-hidden="true">
      <span class="cord" />
      <span
        v-for="step in steps"
        :key="step"
        class="bead"
        :class="{
          done: step < index,
          current: step === index,
        }"
      />
    </div>
  </div>
</template>

<style scoped>
.progress-rail {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px 12px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1.5px solid rgba(159, 199, 188, 0.55);
  background: rgba(252, 251, 246, 0.78);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.92),
    0 3px 10px rgba(34, 62, 58, 0.05);
}

.progress {
  margin: 0;
  padding: 1px 9px;
  border-radius: 999px;
  background: var(--vermilion-wash);
  border: 1.2px solid rgba(214, 91, 74, 0.28);
  font-size: 0.82rem;
  font-weight: 800;
  color: var(--vermilion-dark);
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}

.beads {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.cord {
  position: absolute;
  left: 6px;
  right: 6px;
  top: 50%;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(72, 169, 155, 0.45), rgba(196, 215, 208, 0.7));
  transform: translateY(-50%);
  pointer-events: none;
}

.bead {
  position: relative;
  z-index: 1;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 1.8px solid #96b8ae;
  background: radial-gradient(circle at 35% 30%, #ffffff 0%, #eaf3ef 82%);
  box-shadow: 0 1px 2px rgba(34, 62, 58, 0.08);
  transition: transform 0.2s ease, background 0.2s ease;
}

.bead.done {
  border-color: #1f6f64;
  background: radial-gradient(circle at 34% 28%, #9be7dc 0%, #379d8f 62%, #1f6f64 100%);
}

.bead.current {
  transform: scale(1.25);
  border-color: #b44334;
  background: radial-gradient(circle at 35% 30%, #ffe69a 0%, #ea7b6b 58%, #d65b4a 100%);
  box-shadow:
    0 0 0 3px rgba(234, 123, 107, 0.28),
    0 2px 5px rgba(214, 91, 74, 0.28);
}
</style>
