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
  border: 2.5px solid var(--line);
  border-radius: 20px;
  background: linear-gradient(180deg, #fffdf9 0%, #f8ead3 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 5px 0 #9f7952,
    0 14px 28px rgba(59, 42, 26, 0.22);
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
  padding: 6px 12px 8px;
  border: 2.5px solid var(--line);
  border-radius: 14px;
  font-weight: 800;
  background: linear-gradient(180deg, #3bb8a8 0%, #269284 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.action:disabled {
  opacity: 0.65;
}
</style>
