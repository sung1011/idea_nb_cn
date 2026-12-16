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
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(232, 207, 169, 0.48);
  box-shadow:
    inset 0 2px 3px rgba(59, 42, 26, 0.1),
    0 1px 0 rgba(255, 255, 255, 0.75);
}

.progress {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 800;
  color: var(--ink);
  letter-spacing: 0.01em;
}

.beads {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.bead {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid var(--line);
  background: radial-gradient(circle at 35% 30%, #fffdf8 0%, #ead5b5 80%);
  box-shadow: inset 0 -1.5px 0 rgba(59, 42, 26, 0.14), 0 1px 0 rgba(255, 255, 255, 0.65);
}

.bead.done {
  background: radial-gradient(circle at 32% 28%, #7be6d8 0%, #2a9d8f 62%, #1b6b61 100%);
}

.bead.current {
  transform: scale(1.14);
  background: radial-gradient(circle at 32% 28%, #ffe7b3 0%, #f4a261 65%, #cf7330 100%);
  box-shadow:
    0 0 0 2px rgba(244, 162, 97, 0.35),
    0 1px 2px rgba(59, 42, 26, 0.2);
}
</style>
