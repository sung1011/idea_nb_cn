<script setup lang="ts">
defineProps<{
  version: string
  date: string
  summaries: string[]
}>()
</script>

<template>
  <article class="row">
    <p class="meta">
      <span class="ver">{{ version }}</span>
      <span class="date">{{ date }}</span>
    </p>
    <ul v-if="summaries.length > 1" class="bullets">
      <li v-for="(line, index) in summaries" :key="index">{{ line }}</li>
    </ul>
    <p v-else-if="summaries[0]" class="summary">{{ summaries[0] }}</p>
  </article>
</template>

<style scoped>
.row {
  padding: 11px 14px;
  border: 2.5px solid var(--line);
  border-radius: 18px;
  background: linear-gradient(180deg, #fffdf9 0%, #f8ebd5 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #b18b62;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0 0 5px;
}

.ver {
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(42, 157, 143, 0.16);
  color: var(--teal-dark);
  font-size: 0.92rem;
  font-weight: 800;
}

.date {
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: 700;
}

.summary,
.bullets {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  line-height: 1.4;
}

.bullets {
  padding-left: 1.15em;
}
</style>
