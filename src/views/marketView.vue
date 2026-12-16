<script setup lang="ts">
import { computed } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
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
  border: 2.8px solid var(--line);
  border-radius: 24px;
  background: linear-gradient(180deg, #fffdf8 0%, #f5e1bf 100%);
  box-shadow: var(--bevel-wood);
}

.bear-stall.celebrating {
  box-shadow:
    0 0 0 4px rgba(62, 184, 169, 0.55),
    var(--bevel-wood);
}

.bear-btn {
  padding: 0;
  border: 0;
  background: transparent;
  width: 66px;
  height: 66px;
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
  border: 2.4px solid var(--line);
  border-radius: 18px;
  background: radial-gradient(circle at 50% 40%, #fffef9 0%, #fff2da 100%);
  box-shadow: inset 0 2px 4px rgba(156, 111, 65, 0.14);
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
  font-size: 1.2rem;
  font-weight: 900;
  color: var(--gold-dark);
}

.help-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 58px;
  min-height: 56px;
  padding: 6px 8px;
  border: 2.4px solid var(--line);
  border-radius: 16px;
  background: linear-gradient(180deg, #fffdf9 0%, #f6e4c8 100%);
  box-shadow: inset 0 2px 0 #ffffff, 0 3px 0 #9f7952;
  font-size: 0.78rem;
  font-weight: 800;
}

.help-btn.active {
  background: linear-gradient(180deg, #ffe7b3 0%, #f5be6b 100%);
}

.help-btn:active {
  transform: translateY(2px);
}

.basket-box {
  display: grid;
  gap: 7px;
  padding: 10px 12px;
  border: 2.8px solid var(--line);
  border-radius: 22px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(176, 127, 74, 0.12) 0px,
      rgba(176, 127, 74, 0.12) 8px,
      transparent 8px,
      transparent 16px
    ),
    linear-gradient(180deg, #f3d5a5 0%, #dfb478 100%);
  box-shadow:
    inset 0 3px 0 rgba(255, 253, 248, 0.65),
    0 4px 0 #946638;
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
  border-radius: 18px;
  border: 2.5px dashed rgba(59, 42, 26, 0.42);
  background: rgba(255, 252, 244, 0.55);
}

.basket-slot.filled {
  border-style: solid;
  border-color: var(--line);
  background: linear-gradient(180deg, #fffdf9 0%, #f9ebd3 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #9f7952;
}

.basket-slot.matched {
  background: linear-gradient(180deg, #e7fbf7 0%, #b9efe5 100%);
  border-color: var(--teal-dark);
}

.basket-slot.shake {
  background: #ffece4;
  border-color: var(--coral);
  animation: slot-shake 0.45s ease;
}

.slot-empty {
  font-size: 1.15rem;
  font-weight: 800;
  color: rgba(91, 63, 38, 0.45);
}

.basket-note {
  margin: 0;
  text-align: center;
  font-size: 0.88rem;
  font-weight: 800;
  color: #553920;
}

.basket-note.correct {
  color: var(--teal-dark);
}

.basket-note.wrong {
  color: var(--coral-dark);
}

.shelf-frame {
  padding: 10px;
  border: 2.8px solid var(--line);
  border-radius: 24px;
  background: linear-gradient(180deg, #ebd0a8 0%, #d9b482 100%);
  box-shadow:
    inset 0 3px 6px rgba(59, 42, 26, 0.14),
    0 4px 0 #9c6f41;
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
  border: 2.6px solid var(--line);
  border-radius: 18px;
  background: linear-gradient(180deg, #fffdf8 0%, #f7e6cb 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 4px 0 #9c6f41;
}

.shelf-tile:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: 0 2px 0 #9c6f41;
}

.shelf-tile.picked {
  opacity: 0.46;
  transform: translateY(2px);
  box-shadow: inset 0 2px 4px rgba(59, 42, 26, 0.16);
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
  min-height: 54px;
  padding: 8px 20px 10px;
  border: 3px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #e7d4b8 0%, #d4bc98 100%);
  color: rgba(59, 42, 26, 0.55);
  box-shadow: 0 4px 0 #9c7a52;
  font-size: 1.15rem;
  font-weight: 800;
}

.checkout-btn.ready {
  background: linear-gradient(180deg, #3eb8a9 0%, #248f81 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
  animation: ready-pulse 1.5s ease-in-out infinite;
}

.checkout-btn.ready:active {
  transform: translateY(2px);
}

@keyframes ready-pulse {
  0%,
  100% {
    box-shadow:
      0 0 0 0 rgba(62, 184, 169, 0.55),
      var(--bevel-teal);
  }
  50% {
    box-shadow:
      0 0 0 7px rgba(62, 184, 169, 0),
      var(--bevel-teal);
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
