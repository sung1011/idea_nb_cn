<script setup lang="ts">
import type { VersionGroup } from '../logic/appVersion'
import versionRow from './versionRow.vue'

defineProps<{
  pending: VersionGroup[]
  updating: boolean
}>()

const emit = defineEmits<{
  update: []
}>()
</script>

<template>
  <aside class="popover" aria-label="可用更新">
    <div class="sticky">
      <button
        type="button"
        class="action"
        data-update-action
        :disabled="updating"
        @click="emit('update')"
      >
        {{ updating ? '正在清空缓存并更新...' : '清空缓存并更新' }}
      </button>
    </div>
    <version-row
      v-for="group in pending"
      :key="group.version"
      :version="group.version"
      :date="group.date"
      :summaries="group.summaries"
    />
  </aside>
</template>

<style scoped>
.popover {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 40;
  display: grid;
  gap: 8px;
  width: min(18.5rem, calc(100vw - 32px));
  max-height: min(184px, calc(100dvh - 22rem));
  overflow: auto;
  overscroll-behavior: contain;
  padding: 10px;
  border: 1.8px solid #96b9ae;
  border-radius: 20px;
  background: linear-gradient(180deg, #fffefb 0%, #edf6f2 100%);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 5px 0 #8fb3a7,
    0 14px 28px rgba(34, 62, 58, 0.18);
}

.sticky {
  position: sticky;
  top: 0;
  z-index: 1;
  padding-bottom: 4px;
  background: transparent;
}

.action {
  min-height: 44px;
  width: 100%;
  padding: 6px 12px 7px;
  border: 1.8px solid #1f6f64;
  border-radius: 14px;
  font-weight: 800;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.action:disabled {
  opacity: 0.65;
}
</style>
