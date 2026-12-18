<script setup lang="ts">
defineProps<{
  char: string
  pinyin: string
  showPinyin: boolean
  size?: 'sm' | 'md' | 'lg' | 'xl'
}>()
</script>

<template>
  <span class="hanzi-text" :class="[`size-${size ?? 'lg'}`, { 'with-pinyin': showPinyin }]">
    <span v-if="showPinyin" class="pinyin" data-pinyin>{{ pinyin }}</span>
    <span class="char" data-hanzi-char>{{ char }}</span>
  </span>
</template>

<style scoped>
.hanzi-text {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1;
  user-select: none;
}

.pinyin {
  font-family: var(--font-pinyin);
  font-weight: 800;
  color: var(--teal-dark);
  letter-spacing: 0.02em;
  line-height: 1.15;
}

.char {
  font-family: var(--font-hanzi);
  font-weight: 800;
  color: var(--ink);
  line-height: 1.04;
}

.size-sm .pinyin {
  font-size: 0.72rem;
  margin-bottom: 1px;
}

.size-sm .char {
  font-size: 1.45rem;
}

.size-md .pinyin {
  font-size: 0.86rem;
  margin-bottom: 2px;
}

.size-md .char {
  font-size: 2.15rem;
}

.size-lg .pinyin {
  font-size: 0.98rem;
  margin-bottom: 3px;
}

.size-lg .char {
  font-size: 2.85rem;
}

.size-xl .pinyin {
  font-size: 1.12rem;
  margin-bottom: 4px;
}

.size-xl .char {
  font-size: 3.5rem;
}
</style>
