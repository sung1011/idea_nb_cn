<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  STICKER_IDS,
  STICKER_META,
  STICKER_POOL_SIZE,
  stickerUrl,
  type StickerId,
} from '../logic/stickerPool'

const props = defineProps<{
  unlocked: readonly StickerId[]
  showPinyin: boolean
}>()

const emit = defineEmits<{
  close: []
  speak: [id: StickerId]
}>()

const unlockedSet = computed(() => new Set<StickerId>(props.unlocked))
const picked = ref<StickerId | null>(null)
const bounceKey = ref(0)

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

      <p v-if="pickedMeta" class="picked-name" data-album-picked>
        <span class="picked-char">{{ pickedMeta.char }}</span>
        <span v-if="showPinyin" class="picked-py">{{ pickedMeta.pinyin }}</span>
        <span>· {{ pickedMeta.name }}</span>
      </p>
      <p v-else class="picked-name hint">
        {{ unlocked.length > 0 ? '点一张贴纸，听听它的汉字读音！' : '完成一局 10 题，收集第一枚汉字贴纸吧！' }}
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
  aspect-ratio: 1;
  min-height: 56px;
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
  width: 34px;
  height: 34px;
  display: block;
}

.slot-char {
  font-family: var(--font-hanzi);
  font-size: 0.86rem;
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
