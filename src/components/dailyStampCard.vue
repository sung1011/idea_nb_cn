<script setup lang="ts">
import { computed } from 'vue'
import { formatDayLabel, recentStampWindow } from '../logic/dailyQuest'

const props = defineProps<{
  day: number
  streak: number
  stampDays: readonly number[]
}>()

const emit = defineEmits<{
  close: []
}>()

const week = computed(() => recentStampWindow(props.stampDays, props.day, 7))
const WEEK_CHARS = ['日', '一', '二', '三', '四', '五', '六']

function weekdayChar(day: number): string {
  return WEEK_CHARS[new Date(day * 86_400_000).getUTCDay()]!
}
</script>

<template>
  <div class="stamp-overlay" role="dialog" aria-modal="true" aria-labelledby="daily-stamp-title" data-daily-stamp @click.stop>
    <div class="stamp-card">
      <div class="big-seal" aria-hidden="true">
        <span class="big-seal-top">今日</span>
        <span class="big-seal-date">{{ formatDayLabel(day) }}</span>
      </div>
      <h2 id="daily-stamp-title" class="stamp-title">今日小任务完成！</h2>
      <p class="stamp-sub">
        <template v-if="streak > 1">已经连续 <strong>{{ streak }}</strong> 天盖章，真了不起！</template>
        <template v-else>盖上今天的小印章，明天再来哦！</template>
      </p>
      <div class="week" aria-label="最近 7 天打卡">
        <span v-for="item in week" :key="item.day" class="week-cell" :class="{ on: item.stamped, today: item.day === day }">
          <span class="week-dot">{{ item.stamped ? '印' : '' }}</span>
          <span class="week-name">{{ weekdayChar(item.day) }}</span>
        </span>
      </div>
      <button type="button" class="ok" data-daily-stamp-ok @click="emit('close')">好耶 ›</button>
    </div>
  </div>
</template>

<style scoped>
.stamp-overlay {
  position: fixed;
  inset: 0;
  z-index: 75;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(253, 238, 233, 0.82);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  animation: fade-in 0.3s ease;
}

.stamp-card {
  width: min(22rem, 100%);
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 22px 18px 18px;
  border: 1.8px solid rgba(214, 91, 74, 0.35);
  border-radius: 26px;
  background: linear-gradient(180deg, var(--paper) 0%, #fff6f1 100%);
  box-shadow: 0 18px 40px rgba(161, 58, 45, 0.18);
}

.big-seal {
  width: 104px;
  height: 104px;
  display: grid;
  place-content: center;
  gap: 2px;
  border-radius: 22px;
  background: linear-gradient(155deg, #e56a58 0%, #c84b3b 100%);
  border: 3px solid #9c3428;
  box-shadow:
    inset 0 0 0 4px rgba(255, 240, 232, 0.35),
    0 6px 14px rgba(200, 75, 59, 0.3);
  color: #fffdf8;
  font-family: var(--font-hanzi);
  text-align: center;
  animation: stamp-in 0.55s cubic-bezier(0.2, 1.4, 0.4, 1) both;
}

.big-seal-top {
  font-size: 1.7rem;
  font-weight: 900;
  letter-spacing: 0.1em;
  line-height: 1;
}

.big-seal-date {
  font-size: 0.95rem;
  font-weight: 800;
  opacity: 0.92;
}

.stamp-title {
  margin: 4px 0 0;
  font-family: var(--font-hanzi);
  font-size: 1.45rem;
  font-weight: 800;
  color: var(--ink);
}

.stamp-sub {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--muted);
  text-align: center;
}

.stamp-sub strong {
  color: var(--vermilion-dark);
  font-size: 1.1rem;
}

.week {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  width: 100%;
}

.week-cell {
  display: grid;
  justify-items: center;
  gap: 3px;
}

.week-dot {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  border: 1.6px dashed var(--line-paper);
  background: rgba(255, 255, 255, 0.8);
  font-family: var(--font-hanzi);
  font-size: 0.86rem;
  font-weight: 800;
  color: #fffdf8;
}

.week-cell.on .week-dot {
  border: 1.6px solid #9c3428;
  background: linear-gradient(155deg, #e56a58 0%, #c84b3b 100%);
  transform: rotate(-6deg);
}

.week-cell.today .week-name {
  color: var(--vermilion-dark);
}

.week-name {
  font-size: 0.72rem;
  font-weight: 800;
  color: var(--muted);
}

.ok {
  width: 100%;
  min-height: 52px;
  margin-top: 4px;
  border: none;
  border-radius: 18px;
  background: linear-gradient(180deg, var(--vermilion-light) 0%, var(--vermilion) 100%);
  box-shadow: 0 4px 0 var(--vermilion-dark);
  font-size: 1.12rem;
  font-weight: 900;
  color: #fffdf8;
  letter-spacing: 0.06em;
}

.ok:active {
  transform: translateY(2px);
  box-shadow: 0 2px 0 var(--vermilion-dark);
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes stamp-in {
  0% {
    opacity: 0;
    transform: scale(1.8) rotate(-18deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(-6deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .big-seal {
    animation: none;
    transform: rotate(-6deg);
  }
}
</style>
