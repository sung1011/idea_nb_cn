<script setup lang="ts">
import { computed } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import praiseStamp from '../components/praiseStamp.vue'
import progressLabel from '../components/progressLabel.vue'
import { getHanziById, type HanziEntry } from '../data/hanziBank'
import type { MarketPhrase } from '../data/marketPhrases'
import type { MarketQuestion } from '../logic/marketProblem'
import type { TransientFeedback } from '../session/appSession'

const props = defineProps<{
  question: MarketQuestion
  phrase: MarketPhrase
  basket: readonly [string | null, string | null]
  index: number
  total: number
  hintShown: boolean
  showPinyin: boolean
  busy: boolean
  feedback: TransientFeedback
}>()

const emit = defineEmits<{
  speak: []
  toggleHint: []
  tapShelf: [hanziId: string]
  removeSlot: [slotIndex: 0 | 1]
  submit: []
}>()

const shelfEntries = computed<HanziEntry[]>(() =>
  props.question.shelfIds
    .map((id) => getHanziById(id))
    .filter((item): item is HanziEntry => item !== undefined),
)

const basketEntries = computed<[HanziEntry | null, HanziEntry | null]>(() => [
  props.basket[0] ? (getHanziById(props.basket[0]) ?? null) : null,
  props.basket[1] ? (getHanziById(props.basket[1]) ?? null) : null,
])

const basketFull = computed(() => props.basket[0] !== null && props.basket[1] !== null)
</script>

<template>
  <section class="market" data-view="market">
    <progress-label :index="index" :total="total" />

    <div class="market-layout">
      <!-- 顶部/左栏：小熊店长 + 双图心愿卡 + 购物篮 -->
      <div class="counter-col">
        <div class="bear-stall" :class="{ celebrating: feedback.mood === 'correct' }">
          <!-- 小熊头像 -->
          <button
            type="button"
            class="bear-btn"
            aria-label="点小熊听购物清单"
            data-market-speak
            @click="emit('speak')"
          >
            <svg class="bear-svg" viewBox="0 0 88 88" aria-hidden="true">
              <circle cx="24" cy="24" r="11" fill="#b87c4b" stroke="#3b2a1a" stroke-width="3" />
              <circle cx="64" cy="24" r="11" fill="#b87c4b" stroke="#3b2a1a" stroke-width="3" />
              <circle cx="24" cy="24" r="5" fill="#ebd0ac" />
              <circle cx="64" cy="24" r="5" fill="#ebd0ac" />
              <circle cx="44" cy="48" r="27" fill="#c98d56" stroke="#3b2a1a" stroke-width="3.2" />
              <ellipse cx="44" cy="56" rx="13" ry="10" fill="#f7e2c5" stroke="#3b2a1a" stroke-width="2.2" />
              <circle cx="33" cy="43" r="3" fill="#3b2a1a" />
              <circle cx="55" cy="43" r="3" fill="#3b2a1a" />
              <circle cx="27" cy="51" r="4" fill="#f38b70" opacity="0.65" />
              <circle cx="61" cy="51" r="4" fill="#f38b70" opacity="0.65" />
              <ellipse cx="44" cy="52" rx="4.5" ry="3.2" fill="#3b2a1a" />
              <path
                v-if="feedback.mood === 'correct'"
                d="M36 58 Q44 67 52 58"
                fill="none"
                stroke="#3b2a1a"
                stroke-width="2.6"
                stroke-linecap="round"
              />
              <path
                v-else
                d="M39 59 Q44 64 49 59"
                fill="none"
                stroke="#3b2a1a"
                stroke-width="2.4"
                stroke-linecap="round"
              />
            </svg>
          </button>

          <!-- 图画心愿卡（不剧透汉字，只画两幅心愿图 + 点击朗读） -->
          <button
            type="button"
            class="wishlist"
            aria-label="点心愿卡听声音"
            data-market-wishlist
            @click="emit('speak')"
          >
            <span class="wish-pic">
              <hanzi-art :hanzi-id="phrase.hanziIds[0]" />
            </span>
            <span class="wish-plus" aria-hidden="true">+</span>
            <span class="wish-pic">
              <hanzi-art :hanzi-id="phrase.hanziIds[1]" />
            </span>
          </button>

          <button
            type="button"
            class="help-btn"
            :class="{ active: hintShown }"
            :aria-pressed="hintShown"
            data-market-hint-btn
            @click="emit('toggleHint')"
          >
            <span aria-hidden="true">💡</span>
            <span>{{ hintShown ? '收起' : '问小熊' }}</span>
          </button>
        </div>

        <!-- 购物篮（两格） -->
        <div class="basket-box" :class="{ win: feedback.mood === 'correct' }">
          <praise-stamp v-if="feedback.mood === 'correct'" :seed="index" />
          <div class="basket-slots">
            <button
              v-for="slotIdx in ([0, 1] as const)"
              :key="slotIdx"
              type="button"
              class="basket-slot"
              :class="{
                filled: basketEntries[slotIdx] !== null,
                shake: feedback.mood === 'wrong' && feedback.wrongSlots.includes(slotIdx),
                matched: feedback.mood === 'correct',
              }"
              :disabled="busy || basketEntries[slotIdx] === null"
              :data-basket-slot="slotIdx"
              @click="emit('removeSlot', slotIdx)"
            >
              <hanzi-text
                v-if="basketEntries[slotIdx]"
                :char="basketEntries[slotIdx]!.char"
                :pinyin="basketEntries[slotIdx]!.pinyin"
                :show-pinyin="showPinyin"
                size="md"
              />
              <span v-else class="slot-empty">{{ slotIdx + 1 }}</span>
            </button>
          </div>
          <p
            class="basket-note"
            :class="feedback.mood"
            role="status"
            aria-live="polite"
            data-market-feedback
          >
            <template v-if="feedback.mood === 'correct'">🎉 {{ feedback.note }}</template>
            <template v-else-if="feedback.mood === 'wrong'">{{ feedback.note }}</template>
            <template v-else>从货架挑 2 块字牌放进篮子</template>
          </p>
        </div>
      </div>

      <!-- 下方/右栏：6 格木货架 + 结账大按钮 -->
      <div class="shelf-col">
        <div class="shelf-frame">
          <div class="shelf-grid">
            <button
              v-for="item in shelfEntries"
              :key="item.id"
              type="button"
              class="shelf-tile"
              :class="{ picked: basket.includes(item.id) }"
              :disabled="busy"
              :data-shelf-tile="item.id"
              @click="emit('tapShelf', item.id)"
            >
              <span v-if="hintShown" class="mini-clue" aria-hidden="true">
                <hanzi-art :hanzi-id="item.id" />
              </span>
              <hanzi-text
                :char="item.char"
                :pinyin="item.pinyin"
                :show-pinyin="showPinyin"
                size="md"
              />
            </button>
          </div>
        </div>

        <button
          type="button"
          class="checkout-btn"
          :class="{ ready: basketFull && !busy }"
          :disabled="!basketFull || busy"
          data-market-submit
          @click="emit('submit')"
        >
          <span aria-hidden="true">🧺</span>
          <span>装好啦！</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.market {
  display: grid;
  gap: 10px;
}

.market-layout {
  display: grid;
  gap: 10px;
}

.counter-col,
.shelf-col {
  display: grid;
  gap: 10px;
}

.bear-stall {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1.8px solid var(--line-paper);
  border-radius: 22px;
  background: linear-gradient(180deg, #fffefb 0%, #eff6f2 100%);
  box-shadow: var(--bevel-wood);
}

.bear-stall.celebrating {
  border-color: var(--teal);
  box-shadow:
    0 0 0 4px rgba(72, 169, 155, 0.3),
    var(--bevel-wood);
}

.bear-btn {
  padding: 0;
  border: 0;
  background: transparent;
  width: 64px;
  height: 64px;
  flex-shrink: 0;
}

.bear-btn:active {
  transform: scale(0.94);
}

.bear-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.wishlist {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1.8px solid #d4dfda;
  border-radius: 16px;
  background: radial-gradient(circle at 50% 40%, #fffefb 0%, #f6f7f0 100%);
  box-shadow: inset 0 2px 4px rgba(55, 96, 89, 0.08);
}

.wishlist:active {
  transform: scale(0.97);
}

.wish-pic {
  width: 56px;
  height: 56px;
  display: block;
}

.wish-plus {
  font-size: 1.15rem;
  font-weight: 900;
  color: var(--vermilion);
}

.help-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 56px;
  min-height: 54px;
  padding: 6px 8px;
  border: 1.8px solid var(--line-paper);
  border-radius: 15px;
  background: linear-gradient(180deg, #fffefb 0%, #f1f6f3 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.76rem;
  font-weight: 800;
  color: var(--ink);
}

.help-btn.active {
  border-color: #d3962e;
  background: linear-gradient(180deg, #fff8e2 0%, #fbe29e 100%);
  color: var(--gold-dark);
}

.help-btn:active {
  transform: translateY(2px);
}

.basket-box {
  position: relative;
  display: grid;
  gap: 7px;
  padding: 10px 12px;
  border: 2px solid #9dc0b5;
  border-radius: 22px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(72, 138, 124, 0.08) 0px,
      rgba(72, 138, 124, 0.08) 8px,
      transparent 8px,
      transparent 16px
    ),
    linear-gradient(180deg, #e7f3ee 0%, #cfe4dc 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.8),
    0 4px 0 #a3c2b7;
}

.basket-box.win {
  animation: basket-cheer 0.55s ease;
}

.basket-slots {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  max-width: 17.5rem;
  width: 100%;
  margin: 0 auto;
}

.basket-slot {
  min-height: 78px;
  display: grid;
  place-items: center;
  padding: 6px;
  border-radius: 16px;
  border: 2px dashed rgba(47, 139, 126, 0.42);
  background: rgba(255, 254, 251, 0.65);
}

.basket-slot.filled {
  border-style: solid;
  border-color: var(--line-paper);
  background:
    var(--mizige-bg),
    linear-gradient(180deg, #fffefb 0%, #f6f6ee 100%);
  box-shadow: var(--bevel-paper);
}

.basket-slot.matched {
  background:
    var(--mizige-bg),
    linear-gradient(180deg, #eefbf8 0%, #d1f0e8 100%);
  border-color: var(--teal);
}

.basket-slot.shake {
  background: var(--vermilion-wash);
  border-color: var(--vermilion);
  animation: slot-shake 0.45s ease;
}

.slot-empty {
  font-size: 1.1rem;
  font-weight: 800;
  color: rgba(47, 139, 126, 0.48);
}

.basket-note {
  margin: 0;
  text-align: center;
  font-size: 0.88rem;
  font-weight: 800;
  color: var(--teal-dark);
}

.basket-note.correct {
  color: var(--teal-dark);
}

.basket-note.wrong {
  color: var(--vermilion-dark);
}

.shelf-frame {
  padding: 10px;
  border: 2px solid #b4cfc6;
  border-radius: 22px;
  background: linear-gradient(180deg, #edf6f2 0%, #dbece5 100%);
  box-shadow:
    inset 0 2px 6px rgba(55, 96, 89, 0.1),
    0 4px 0 #b1cac2;
}

.shelf-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}

.shelf-tile {
  position: relative;
  min-height: 84px;
  display: grid;
  place-items: center;
  padding: 8px 6px;
  border: 1.8px solid var(--line-paper);
  border-radius: 16px;
  background:
    var(--mizige-bg),
    linear-gradient(180deg, #fffefb 0%, #f7f7ef 100%);
  box-shadow: var(--bevel-paper);
}

.shelf-tile:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #bfd3cc;
}

.shelf-tile.picked {
  opacity: 0.44;
  transform: translateY(2px);
  box-shadow: inset 0 2px 4px rgba(34, 62, 58, 0.14);
}

.mini-clue {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 24px;
  height: 24px;
  pointer-events: none;
}

.checkout-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 52px;
  padding: 8px 20px 10px;
  border: 2px solid #bfd3cc;
  border-radius: 999px;
  background: linear-gradient(180deg, #ebf3ef 0%, #dce8e2 100%);
  color: rgba(34, 52, 51, 0.45);
  box-shadow: 0 3px 0 #b5cbc3;
  font-size: 1.12rem;
  font-weight: 800;
}

.checkout-btn.ready {
  border-color: #a63d30;
  background: linear-gradient(180deg, #e56d5c 0%, #cc4f3f 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-seal);
  animation: ready-pulse 1.5s ease-in-out infinite;
}

.checkout-btn.ready:active {
  transform: translateY(2px);
}

@keyframes ready-pulse {
  0%,
  100% {
    box-shadow:
      0 0 0 0 rgba(214, 91, 74, 0.42),
      var(--bevel-seal);
  }
  50% {
    box-shadow:
      0 0 0 7px rgba(214, 91, 74, 0),
      var(--bevel-seal);
  }
}

@keyframes slot-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-6px);
  }
  60% {
    transform: translateX(6px);
  }
}

@keyframes basket-cheer {
  0%,
  100% {
    transform: translateY(0);
  }
  45% {
    transform: translateY(-5px);
  }
}

@media (max-height: 680px) {
  .bear-btn {
    width: 54px;
    height: 54px;
  }

  .wish-pic {
    width: 46px;
    height: 46px;
  }

  .basket-slot {
    min-height: 66px;
  }

  .shelf-tile {
    min-height: 72px;
  }

  .checkout-btn {
    min-height: 46px;
  }
}

@media (min-width: 760px) and (orientation: landscape) {
  .market-layout {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    align-items: center;
    gap: 18px;
  }
}
</style>
