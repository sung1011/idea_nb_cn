<script setup lang="ts">
import { computed, ref } from 'vue'
import { LEARNABLE_GROUPS, type LearnableGroupId } from '../data/masteryCatalog'
import { recentStampWindow, stampStreak } from '../logic/dailyQuest'
import {
  STICKER_IDS,
  STICKER_META,
  STICKER_POOL_SIZE,
  stickerUrl,
  type StickerId,
} from '../logic/stickerPool'

const props = defineProps<{
  unlocked: readonly StickerId[]
  masteredIds?: readonly string[]
  stampDays?: readonly number[]
  today?: number
  showPinyin: boolean
}>()

const emit = defineEmits<{
  close: []
  speak: [id: StickerId]
}>()

const BOOK_SEALS: readonly { groupId: LearnableGroupId; seal: string; name: string }[] = [
  { groupId: 'tier1', seal: '启', name: '启蒙印' },
  { groupId: 'tier2', seal: '活', name: '生活印' },
  { groupId: 'tier3', seal: '彩', name: '彩绘印' },
  { groupId: 'tier4', seal: '家', name: '家人印' },
  { groupId: 'tier5', seal: '季', name: '四季印' },
  { groupId: 'tier6', seal: '物', name: '博物印' },
]

const unlockedSet = computed(() => new Set<StickerId>(props.unlocked))
const masteredSet = computed(() => new Set<string>(props.masteredIds ?? []))
const picked = ref<StickerId | null>(null)
const bounceKey = ref(0)

const bookProgress = computed(() =>
  BOOK_SEALS.map((meta) => {
    const group = LEARNABLE_GROUPS.find((g) => g.id === meta.groupId)
    const total = group?.items.length ?? 0
    const mastered = group ? group.items.filter((item) => masteredSet.value.has(item.id)).length : 0
    return {
      ...meta,
      total,
      mastered,
      earned: total > 0 && mastered >= total,
    }
  }),
)

const stampWindow = computed(() =>
  props.today !== undefined ? recentStampWindow(props.stampDays ?? [], props.today, 14) : [],
)
const stampTotal = computed(() => (props.stampDays ?? []).length)
const stampStreakDays = computed(() =>
  props.today !== undefined ? stampStreak(props.stampDays ?? [], props.today) : 0,
)

const earnedSealCount = computed(() => bookProgress.value.filter((b) => b.earned).length)

const pickedMeta = computed(() => (picked.value ? STICKER_META[picked.value] : null))

function onSlotClick(id: StickerId) {
  if (!unlockedSet.value.has(id)) return
  picked.value = id
  bounceKey.value += 1
  emit('speak', id)
}
</script>

<template>
  <div
    class="backdrop"
    role="dialog"
    aria-modal="true"
    aria-label="我的汉字贴纸册"
    data-sticker-album
    @click.self="emit('close')"
  >
    <div class="board">
      <header class="album-head">
        <div class="title-group">
          <h2 class="title">汉字贴纸册</h2>
          <span class="count" data-album-count>{{ unlocked.length }} / {{ STICKER_POOL_SIZE }}</span>
        </div>
        <button type="button" class="close-btn" data-album-close @click="emit('close')">关闭</button>
      </header>

      <!-- 六册毕业大印（每册全部标为已学会自动点亮朱砂金印） -->
      <div class="seals-strip" data-book-seals>
        <div class="seals-head">
          <span class="seals-title">🏮 六册毕业大印</span>
          <span class="seals-count">{{ earnedSealCount }} / 6</span>
        </div>
        <div class="seals-row">
          <div
            v-for="book in bookProgress"
            :key="book.groupId"
            class="seal-badge"
            :class="{ earned: book.earned }"
            :data-book-seal="book.groupId"
            :title="`${book.name}：已学会 ${book.mastered} / ${book.total} 字`"
          >
            <span class="seal-chop">{{ book.seal }}</span>
            <span class="seal-name">{{ book.name }}</span>
            <span class="seal-frac">{{ book.mastered }}/{{ book.total }}</span>
          </div>
        </div>
      </div>

      <!-- 每日小印章：完成今日小任务的打卡记录（最近 14 天） -->
      <div v-if="stampWindow.length > 0" class="seals-strip" data-daily-stamps>
        <div class="seals-head">
          <span class="seals-title">📅 每日小印章</span>
          <span class="seals-count">连续 {{ stampStreakDays }} 天 · 共 {{ stampTotal }} 枚</span>
        </div>
        <div class="stamp-grid">
          <span
            v-for="item in stampWindow"
            :key="item.day"
            class="stamp-cell"
            :class="{ on: item.stamped, today: item.day === today }"
            :data-stamp-day="item.stamped ? 'on' : 'off'"
          >
            {{ item.stamped ? '印' : '' }}
          </span>
        </div>
      </div>

      <p v-if="pickedMeta" class="picked-name" data-album-picked>
        <span class="picked-char">{{ pickedMeta.char }}</span>
        <span v-if="showPinyin" class="picked-py">{{ pickedMeta.pinyin }}</span>
        <span>· {{ pickedMeta.name }}</span>
      </p>
      <p v-else class="picked-name hint">
        {{ unlocked.length > 0 ? '点一张贴纸，听听它的汉字读音！' : '完成一局即可收集第一枚汉字贴纸！' }}
      </p>

      <div class="grid">
        <button
          v-for="id in STICKER_IDS"
          :key="id"
          type="button"
          class="slot"
          :class="{
            open: unlockedSet.has(id),
            locked: !unlockedSet.has(id),
            bounce: picked === id && bounceKey > 0,
          }"
          :disabled="!unlockedSet.has(id)"
          :aria-label="unlockedSet.has(id) ? `${STICKER_META[id].char} ${STICKER_META[id].name}` : '未解锁贴纸'"
          :data-album-slot="id"
          @click="onSlotClick(id)"
        >
          <template v-if="unlockedSet.has(id)">
            <img class="thumb" :src="stickerUrl(id)" alt="" width="40" height="40" />
            <span class="slot-char">{{ STICKER_META[id].char }}</span>
          </template>
          <span v-else class="mystery" aria-hidden="true">?</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(25, 48, 45, 0.44);
  backdrop-filter: blur(4px);
}

.board {
  width: min(26rem, 100%);
  max-height: 90dvh;
  overflow: auto;
  display: grid;
  gap: 10px;
  padding: 16px;
  border: 2px solid #96b9ae;
  border-radius: 26px;
  background:
    radial-gradient(ellipse 80% 40% at 50% 0%, rgba(255, 255, 255, 0.85) 0%, transparent 70%),
    linear-gradient(180deg, #fffefb 0%, #ebf5f0 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 6px 0 #89aea2,
    0 20px 40px rgba(20, 44, 41, 0.3);
}

.album-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.title-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.title {
  margin: 0;
  font-family: var(--font-hanzi);
  font-size: 1.32rem;
  font-weight: 800;
  color: var(--ink);
}

.count {
  padding: 2px 10px;
  border: 1.5px solid rgba(214, 91, 74, 0.34);
  border-radius: 999px;
  background: var(--vermilion-wash);
  color: var(--vermilion-dark);
  font-size: 0.86rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.close-btn {
  min-height: 40px;
  padding: 4px 14px 5px;
  border: 1.8px solid var(--line-paper);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffefb 0%, #f1f7f4 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.92rem;
  font-weight: 800;
  color: var(--ink);
}

.close-btn:active {
  transform: translateY(2px);
}

.picked-name {
  margin: 0;
  min-height: 1.8em;
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 6px;
  font-size: 1rem;
  font-weight: 800;
  color: var(--teal-dark);
}

.picked-char {
  font-family: var(--font-hanzi);
  font-size: 1.45rem;
  color: var(--vermilion-dark);
}

.picked-py {
  font-family: var(--font-pinyin);
  font-size: 0.95rem;
  color: var(--teal-dark);
}

.picked-name.hint {
  color: var(--muted);
  font-size: 0.88rem;
}

.grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
  padding: 8px;
  border: 1.8px solid #b6cfc7;
  border-radius: 20px;
  background: rgba(216, 234, 227, 0.45);
  box-shadow: inset 0 2px 6px rgba(34, 62, 58, 0.1);
}

.slot {
  width: 100%;
  min-width: 0;
  aspect-ratio: 1;
  padding: 3px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  border-radius: 14px;
}

.slot.open {
  border: 1.8px solid #8eb8ac;
  background:
    var(--mizige-bg),
    radial-gradient(circle at 50% 35%, #fffefb 0%, #f4f7ef 100%);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 3px 0 #9ec2b7;
}

.slot.open:active {
  transform: translateY(2px);
}

.slot.locked {
  border: 1.6px dashed rgba(73, 102, 98, 0.32);
  background: rgba(252, 251, 246, 0.52);
  color: rgba(73, 102, 98, 0.38);
}

.thumb {
  width: min(34px, 66%);
  height: min(34px, 66%);
  object-fit: contain;
  display: block;
}

.slot-char {
  font-family: var(--font-hanzi);
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1;
  color: var(--ink);
}

.mystery {
  font-size: 1.25rem;
  font-weight: 800;
}

.slot.bounce .thumb {
  animation: pop-bounce 0.42s cubic-bezier(0.22, 1.35, 0.36, 1);
}

.seals-strip {
  display: grid;
  gap: 6px;
  padding: 9px 10px;
  border: 1.6px solid #c5dbd3;
  border-radius: 18px;
  background: rgba(255, 254, 251, 0.85);
}

.seals-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.82rem;
  font-weight: 800;
  color: var(--teal-dark);
}

.seals-count {
  font-variant-numeric: tabular-nums;
  color: var(--vermilion-dark);
}

.stamp-grid {
  display: grid;
  grid-template-columns: repeat(14, minmax(0, 1fr));
  gap: 3px;
}

.stamp-cell {
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border-radius: 6px;
  border: 1.3px dashed #c5dbd3;
  background: rgba(255, 255, 255, 0.7);
  font-family: var(--font-hanzi);
  font-size: 0.64rem;
  font-weight: 800;
  color: #fffdf8;
}

.stamp-cell.on {
  border: 1.3px solid #9c3428;
  background: linear-gradient(155deg, #e56a58 0%, #c84b3b 100%);
}

.stamp-cell.today {
  box-shadow: 0 0 0 2px rgba(214, 91, 74, 0.35);
}

.seals-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 5px;
}

.seal-badge {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 5px 2px;
  border: 1.4px dashed rgba(73, 102, 98, 0.28);
  border-radius: 12px;
  background: rgba(244, 248, 245, 0.72);
  color: var(--muted);
}

.seal-badge.earned {
  border-style: solid;
  border-color: #d65b4a;
  background: linear-gradient(180deg, #fff9f5 0%, #fde7e1 100%);
  box-shadow: 0 2px 6px rgba(214, 91, 74, 0.18);
  color: var(--vermilion-dark);
}

.seal-chop {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border: 1.6px solid rgba(73, 102, 98, 0.35);
  border-radius: 7px;
  font-family: var(--font-hanzi);
  font-size: 0.96rem;
  font-weight: 900;
  line-height: 1;
}

.seal-badge.earned .seal-chop {
  border-color: #b8382a;
  background: linear-gradient(155deg, #e56a58 0%, #c84234 100%);
  color: #fffdf8;
  box-shadow: inset 0 0 0 1px rgba(255, 232, 224, 0.45);
}

.seal-name {
  font-size: 0.64rem;
  font-weight: 800;
  line-height: 1.05;
  white-space: nowrap;
}

.seal-frac {
  font-size: 0.6rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  opacity: 0.8;
}

@keyframes pop-bounce {
  0% {
    transform: scale(0.8);
  }
  55% {
    transform: scale(1.18) rotate(-5deg);
  }
  100% {
    transform: scale(1) rotate(0deg);
  }
}
</style>
