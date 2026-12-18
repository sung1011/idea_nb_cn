<script setup lang="ts">
import { computed } from 'vue'
import { isStickerId, STICKER_META, stickerUrl, type StickerId } from '../logic/stickerPool'

const props = defineProps<{
  stickerId?: string
  showPinyin?: boolean
}>()

const emit = defineEmits<{
  speak: [id: StickerId]
}>()

const validId = computed<StickerId | null>(() => (isStickerId(props.stickerId) ? props.stickerId : null))
const src = computed(() => (validId.value ? stickerUrl(validId.value) : ''))
const meta = computed(() => (validId.value ? STICKER_META[validId.value] : null))

function onTap() {
  if (validId.value) emit('speak', validId.value)
}
</script>

<template>
  <div class="showcase">
    <svg class="confetti" viewBox="0 0 280 220" aria-hidden="true">
      <path d="M24 30 L28 39 L38 40 L30 47 L32 56 L24 51 L16 56 L18 47 L10 40 L20 39 Z" fill="#f6c453" stroke="#c98a24" stroke-width="1.4" stroke-linejoin="round" />
      <path d="M256 36 L259 43 L267 44 L261 49 L263 56 L256 52 L249 56 L251 49 L245 44 L253 43 Z" fill="#f6c453" stroke="#c98a24" stroke-width="1.4" stroke-linejoin="round" />
      <rect x="12" y="110" width="13" height="7" rx="2.5" transform="rotate(-24 12 110)" fill="#f2957b" opacity="0.85" />
      <rect x="254" y="118" width="13" height="7" rx="2.5" transform="rotate(28 254 118)" fill="#6bc9bd" opacity="0.85" />
      <circle cx="26" cy="176" r="5" fill="#f4a261" opacity="0.8" />
      <circle cx="252" cy="178" r="5.5" fill="#f6c453" opacity="0.85" />
    </svg>
    <button
      type="button"
      class="sticker"
      aria-label="点击听贴纸读音"
      :data-sticker="validId ?? ''"
      @click="onTap"
    >
      <div class="mat">
        <img v-if="src" class="art" :src="src" alt="" width="108" height="108" />
      </div>
      <div v-if="meta" class="caption">
        <span v-if="showPinyin" class="cap-py">{{ meta.pinyin }}</span>
        <span class="cap-row">
          <strong class="cap-char">{{ meta.char }}</strong>
          <span class="cap-name">{{ meta.name }}</span>
        </span>
      </div>
    </button>
  </div>
</template>

<style scoped>
.showcase {
  position: relative;
  display: grid;
  place-items: center;
  width: 280px;
  min-height: 236px;
  margin: 2px auto 6px;
}

.confetti {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.sticker {
  position: relative;
  z-index: 1;
  display: grid;
  justify-items: center;
  gap: 8px;
  width: 196px;
  padding: 13px 13px 12px;
  border-radius: 32px;
  border: 2px solid #96b9ae;
  background: linear-gradient(180deg, #fffefb 0%, #e7f3ee 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    inset 0 -3px 0 #c1dcd2,
    0 5px 0 #89aea2,
    0 14px 28px rgba(34, 62, 58, 0.16);
  animation: pop 0.45s cubic-bezier(0.22, 1.25, 0.36, 1);
}

.sticker:active {
  transform: translateY(2px);
}

.mat {
  width: 146px;
  height: 146px;
  display: grid;
  place-items: center;
  border-radius: 24px;
  border: 1.8px solid rgba(214, 91, 74, 0.32);
  background:
    var(--mizige-bg),
    radial-gradient(circle at 50% 38%, #fffefb 0%, #f6f7f0 100%);
  box-shadow: inset 0 2px 6px rgba(55, 96, 89, 0.1);
}

.art {
  display: block;
  width: 106px;
  height: 106px;
  filter: drop-shadow(0 4px 6px rgba(34, 62, 58, 0.14));
}

.caption {
  display: grid;
  justify-items: center;
  gap: 1px;
}

.cap-py {
  font-family: var(--font-pinyin);
  font-size: 0.85rem;
  font-weight: 800;
  color: var(--teal-dark);
}

.cap-row {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}

.cap-char {
  font-family: var(--font-hanzi);
  font-size: 1.48rem;
  color: var(--vermilion-dark);
}

.cap-name {
  font-size: 0.98rem;
  font-weight: 800;
  color: var(--ink);
}

@keyframes pop {
  from {
    transform: scale(0.72);
    opacity: 0.3;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}
</style>
