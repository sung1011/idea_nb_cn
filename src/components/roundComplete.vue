<script setup lang="ts">
import { STICKER_POOL_SIZE, type StickerId } from '../logic/stickerPool'
import stickerCard from './stickerCard.vue'

defineProps<{
  stickerId: string
  unlockedCount: number
  showPinyin: boolean
}>()

const emit = defineEmits<{
  again: []
  album: []
  speakSticker: [id: StickerId]
}>()
</script>

<template>
  <section class="complete">
    <p class="cheer">这一轮全过关！点贴纸听一听</p>
    <sticker-card
      :sticker-id="stickerId"
      :show-pinyin="showPinyin"
      @speak="emit('speakSticker', $event)"
    />
    <button type="button" class="again" aria-label="再玩一局" data-again @click="emit('again')">
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="45" r="35" fill="#1b5c54" />
        <circle cx="42" cy="41" r="35" fill="#3a9d8f" stroke="#1d645b" stroke-width="2.4" />
        <path d="M20 22 A28 28 0 0 1 64 22" fill="none" stroke="#9be5d9" stroke-width="3" stroke-linecap="round" opacity="0.65" />
        <path
          d="M55 42 A14 14 0 1 1 46 28"
          fill="none"
          stroke="#fffdf8"
          stroke-width="6.5"
          stroke-linecap="round"
        />
        <polygon points="43,19 57,24 46,34" fill="#fffdf8" stroke="#1d645b" stroke-width="1.6" stroke-linejoin="round" />
      </svg>
    </button>
    <button type="button" class="album-btn" data-open-album @click="emit('album')">
      <span>汉字贴纸册 {{ unlockedCount }} / {{ STICKER_POOL_SIZE }}</span>
    </button>
  </section>
</template>

<style scoped>
.complete {
  display: grid;
  justify-items: center;
  padding-top: 8px;
  gap: 8px;
}

.cheer {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: var(--teal-dark);
}

.again {
  width: 82px;
  height: 82px;
  min-width: 82px;
  min-height: 82px;
  padding: 0;
  border: 0;
  background: transparent;
  filter: drop-shadow(0 6px 12px rgba(29, 100, 91, 0.22));
}

.again:active {
  transform: translateY(3px);
}

.again svg {
  width: 82px;
  height: 82px;
  display: block;
}

.album-btn {
  min-height: 44px;
  margin-top: 2px;
  padding: 6px 18px 8px;
  border: 1.8px solid var(--line-paper);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffefb 0%, #eff6f2 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.album-btn:active {
  transform: translateY(2px);
}
</style>
