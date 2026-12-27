<script setup lang="ts">
import { computed } from 'vue'
import { DAILY_TASK_META, type DailyQuest, type DailyTaskKind } from '../logic/dailyQuest'

const props = defineProps<{
  quest: DailyQuest
  streak: number
}>()

const emit = defineEmits<{
  tap: [kind: DailyTaskKind]
}>()

const doneCount = computed(() => props.quest.tasks.filter((t) => t.done >= t.need).length)
</script>

<template>
  <section
    class="quest"
    :class="{ stamped: quest.stamped }"
    aria-label="今日小任务"
    data-daily-quest
  >
    <div class="quest-head">
      <span class="quest-seal" aria-hidden="true">
        {{ quest.stamped ? '印' : '今' }}
        <b v-if="streak > 1" class="quest-seal-badge">{{ streak }}</b>
      </span>
      <span class="quest-title">
        {{ quest.stamped ? '今日已盖章' : '今日小任务' }}
        <small v-if="streak > 1" class="quest-streak" data-daily-streak>连续 {{ streak }} 天</small>
        <small v-else class="quest-streak">{{ doneCount }}/{{ quest.tasks.length }}</small>
      </span>
    </div>
    <div class="quest-tasks">
      <button
        v-for="task in quest.tasks"
        :key="task.kind"
        type="button"
        class="task"
        :class="{ done: task.done >= task.need }"
        :aria-label="`${DAILY_TASK_META[task.kind].label(task.need)}，已完成 ${task.done}`"
        :data-daily-task="task.kind"
        @click="emit('tap', task.kind)"
      >
        <span class="task-icon" aria-hidden="true">{{ task.done >= task.need ? '✓' : DAILY_TASK_META[task.kind].icon }}</span>
        <span class="task-name">{{ DAILY_TASK_META[task.kind].short }}</span>
        <span class="task-frac">{{ Math.min(task.done, task.need) }}/{{ task.need }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.quest {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  padding: 6px 8px 6px 7px;
  border: 1.6px solid var(--line-paper);
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(255, 254, 251, 0.95) 0%, rgba(246, 243, 232, 0.9) 100%);
  box-shadow: 0 2px 0 rgba(191, 211, 204, 0.6);
}

.quest.stamped {
  border-color: rgba(214, 91, 74, 0.45);
  background: linear-gradient(180deg, #fffaf6 0%, var(--vermilion-wash) 100%);
}

.quest-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.quest-seal {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border-radius: 7px;
  background: var(--celadon-soft);
  border: 1.4px solid var(--celadon-edge);
  font-family: var(--font-hanzi);
  font-size: 0.86rem;
  font-weight: 800;
  color: var(--teal-dark);
  transform: rotate(-5deg);
}

.stamped .quest-seal {
  background: linear-gradient(155deg, #e56a58 0%, #c84b3b 100%);
  border-color: #9c3428;
  color: #fffdf8;
}

.quest-title {
  display: grid;
  font-size: 0.78rem;
  font-weight: 800;
  color: var(--ink);
  line-height: 1.15;
}

.quest-streak {
  font-size: 0.68rem;
  font-weight: 800;
  color: var(--vermilion-dark);
}

.quest-tasks {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 4px;
}

.task {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 3px 3px;
  border: 1.4px solid var(--line-paper);
  border-radius: 12px;
  background: #fffefb;
  font-size: 0.74rem;
  font-weight: 800;
  color: var(--ink);
  white-space: nowrap;
}

.task:active {
  transform: translateY(1px);
}

.task.done {
  border-color: rgba(214, 91, 74, 0.5);
  background: var(--vermilion-wash);
  color: var(--vermilion-dark);
}

.task-icon {
  font-size: 0.86rem;
}

.task-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-frac {
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}

.task.done .task-frac {
  color: var(--vermilion-dark);
}

@media (max-height: 680px) {
  .quest {
    margin-bottom: 6px;
    padding: 4px 6px;
  }

  .task {
    min-height: 32px;
  }
}

.quest-seal {
  position: relative;
}

.quest-seal-badge {
  display: none;
  position: absolute;
  right: -7px;
  top: -7px;
  min-width: 15px;
  height: 15px;
  padding: 0 3px;
  border-radius: 999px;
  background: var(--vermilion-dark);
  color: #fffdf8;
  font-family: inherit;
  font-size: 0.6rem;
  line-height: 15px;
  text-align: center;
  transform: rotate(5deg);
}

@media (max-width: 420px) {
  .quest {
    gap: 9px;
  }

  .quest-title {
    display: none;
  }

  .quest-seal-badge {
    display: block;
  }
}
</style>
