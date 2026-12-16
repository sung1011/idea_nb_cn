<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, watch } from 'vue'
import hanziArt from '../components/hanziArt.vue'
import hanziText from '../components/hanziText.vue'
import progressLabel from '../components/progressLabel.vue'
import type { CompoundEntry, RadicalPart } from '../data/compoundBank'
import type { BlocksQuestion } from '../logic/blocksProblem'

const props = defineProps<{
  question: BlocksQuestion
  compound: CompoundEntry
  slots: readonly [string | null, string | null]
  index: number
  total: number
  hintShown: boolean
  showPinyin: boolean
  busy: boolean
  speaking?: boolean
  promptHeard?: boolean
  feedback: {
    mood: 'idle' | 'correct' | 'wrong'
    pickedId: string | null
    note: string
    wrongSlots: number[]
  }
}>()

const emit = defineEmits<{
  speak: []
  toggleHint: []
  placePart: [slotIndex: 0 | 1, partId: string]
  tapTrayPart: [partId: string]
  removeSlot: [slotIndex: 0 | 1]
  submit: []
}>()

const partById = computed(() => {
  const map = new Map<string, RadicalPart>()
  for (const part of props.question.trayParts) {
    map.set(part.id, part)
  }
  return map
})

const slotParts = computed<[RadicalPart | null, RadicalPart | null]>(() => [
  props.slots[0] ? (partById.value.get(props.slots[0]) ?? null) : null,
  props.slots[1] ? (partById.value.get(props.slots[1]) ?? null) : null,
])

const bothFilled = computed(() => slotParts.value[0] !== null && slotParts.value[1] !== null)

const isSolved = computed(() => props.feedback.mood === 'correct')

const slotPlaceholders = computed<[string, string]>(() =>
  props.compound.layout === 'lr' ? ['左', '右'] : ['上', '下'],
)

const layoutBadge = computed(() => (props.compound.layout === 'lr' ? '左右拼' : '上下拼'))

function isPartPlaced(partId: string): boolean {
  return props.slots[0] === partId || props.slots[1] === partId
}

// ===== Pointer Events Drag-and-Drop + Forgiving Tap =====
const DRAG_THRESHOLD_PX = 8
const SLOT_HIT_PADDING_PX = 18

const slotEls: [HTMLElement | null, HTMLElement | null] = [null, null]

function setSlotRef(slotIdx: 0 | 1, el: unknown) {
  slotEls[slotIdx] = el instanceof HTMLElement ? el : null
}

const drag = reactive<{
  pointerId: number | null
  partId: string | null
  startX: number
  startY: number
  x: number
  y: number
  active: boolean
  hoveredSlot: 0 | 1 | null
}>({
  pointerId: null,
  partId: null,
  startX: 0,
  startY: 0,
  x: 0,
  y: 0,
  active: false,
  hoveredSlot: null,
})

const draggedPart = computed<RadicalPart | null>(() =>
  drag.partId ? (partById.value.get(drag.partId) ?? null) : null,
)

let suppressClickPartId: string | null = null
let suppressClickTimer: ReturnType<typeof setTimeout> | null = null

function armClickSuppression(partId: string) {
  suppressClickPartId = partId
  if (suppressClickTimer !== null) {
    clearTimeout(suppressClickTimer)
  }
  suppressClickTimer = setTimeout(() => {
    suppressClickPartId = null
    suppressClickTimer = null
  }, 320)
}

function hitTestSlot(clientX: number, clientY: number): 0 | 1 | null {
  let bestSlot: 0 | 1 | null = null
  let bestDistSq = Number.POSITIVE_INFINITY

  for (const idx of [0, 1] as const) {
    const el = slotEls[idx]
    if (!el) continue
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 && rect.height <= 0) continue

    const inside =
      clientX >= rect.left - SLOT_HIT_PADDING_PX &&
      clientX <= rect.right + SLOT_HIT_PADDING_PX &&
      clientY >= rect.top - SLOT_HIT_PADDING_PX &&
      clientY <= rect.bottom + SLOT_HIT_PADDING_PX

    if (!inside) continue

    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const distSq = (clientX - cx) ** 2 + (clientY - cy) ** 2
    if (distSq < bestDistSq) {
      bestDistSq = distSq
      bestSlot = idx
    }
  }

  return bestSlot
}

function detachDragListeners() {
  if (typeof window === 'undefined') return
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerUp)
  window.removeEventListener('pointercancel', onWindowPointerCancel)
}

function resetDrag() {
  detachDragListeners()
  drag.pointerId = null
  drag.partId = null
  drag.active = false
  drag.hoveredSlot = null
}

function onTrayPointerDown(part: RadicalPart, event: PointerEvent) {
  if (props.busy) return
  if (event.button !== 0 && event.pointerType === 'mouse') return

  suppressClickPartId = null
  resetDrag()

  drag.pointerId = event.pointerId
  drag.partId = part.id
  drag.startX = event.clientX
  drag.startY = event.clientY
  drag.x = event.clientX
  drag.y = event.clientY
  drag.active = false
  drag.hoveredSlot = null

  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', onWindowPointerMove)
    window.addEventListener('pointerup', onWindowPointerUp)
    window.addEventListener('pointercancel', onWindowPointerCancel)
  }
}

function onWindowPointerMove(event: PointerEvent) {
  if (drag.pointerId === null || event.pointerId !== drag.pointerId) return
  if (props.busy) {
    resetDrag()
    return
  }

  drag.x = event.clientX
  drag.y = event.clientY

  if (!drag.active) {
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      drag.active = true
    }
  }

  if (drag.active) {
    drag.hoveredSlot = hitTestSlot(event.clientX, event.clientY)
  }
}

function onWindowPointerUp(event: PointerEvent) {
  if (drag.pointerId === null || event.pointerId !== drag.pointerId) return
  const partId = drag.partId
  const wasDragging = drag.active
  const dropSlot = wasDragging ? hitTestSlot(event.clientX, event.clientY) : null

  resetDrag()

  if (!partId || props.busy) return
  armClickSuppression(partId)

  if (wasDragging) {
    if (dropSlot !== null) {
      emit('placePart', dropSlot, partId)
    }
  } else {
    emit('tapTrayPart', partId)
  }
}

function onWindowPointerCancel(event: PointerEvent) {
  if (drag.pointerId === null || event.pointerId !== drag.pointerId) return
  resetDrag()
}

function onTrayClick(part: RadicalPart) {
  if (props.busy) return
  if (suppressClickPartId === part.id) {
    suppressClickPartId = null
    return
  }
  emit('tapTrayPart', part.id)
}

watch(
  () => [props.question.compoundId, props.index, props.busy] as const,
  () => {
    resetDrag()
  },
)

onBeforeUnmount(() => {
  resetDrag()
  if (suppressClickTimer !== null) {
    clearTimeout(suppressClickTimer)
    suppressClickTimer = null
  }
})
</script>

<template>
  <section class="blocks" data-view="blocks">
    <progress-label :index="index" :total="total" />

    <div class="blocks-layout">
      <!-- 顶部/左栏：故事招牌 + 榫卯木工拼台 -->
      <div class="stage-col">
        <div class="story-header" :class="{ celebrating: isSolved }">
          <div class="header-actions">
            <button
              type="button"
              class="speaker-btn"
              :class="{
                speaking: speaking,
                invite: !promptHeard && !speaking,
              }"
              aria-label="点我听故事"
              data-blocks-speak
              @click="emit('speak')"
            >
              <svg class="speaker-svg" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="28" fill="#2a9d8f" stroke="#3b2a1a" stroke-width="3" />
                <path
                  d="M19 26 H27 L37 18 V46 L27 38 H19 Z"
                  fill="#fffdf8"
                  stroke="#3b2a1a"
                  stroke-width="2.6"
                  stroke-linejoin="round"
                />
                <path
                  d="M42 25 Q48 32 42 39"
                  fill="none"
                  stroke="#fffdf8"
                  stroke-width="3.2"
                  stroke-linecap="round"
                />
                <path
                  d="M47 20 Q56 32 47 44"
                  fill="none"
                  stroke="#ffd166"
                  stroke-width="3"
                  stroke-linecap="round"
                />
              </svg>
              <span class="speaker-label">{{ speaking ? '正在讲故事...' : '点我听故事' }}</span>
            </button>

            <button
              type="button"
              class="hint-btn"
              :class="{ active: hintShown }"
              :aria-pressed="hintShown"
              data-blocks-hint-btn
              @click="emit('toggleHint')"
            >
              <span aria-hidden="true">💡</span>
              <span>{{ hintShown ? '收起意思' : '看意思' }}</span>
            </button>
          </div>

          <button
            type="button"
            class="clue-card"
            aria-label="听字块小故事"
            data-blocks-clue
            @click="emit('speak')"
          >
            <span v-if="compound.artHanziId" class="clue-art">
              <hanzi-art :hanzi-id="compound.artHanziId" />
            </span>
            <span class="clue-copy">
              <span class="clue-meta">
                <span class="layout-tag">{{ layoutBadge }}</span>
                <span class="word-pill">{{ compound.word }}</span>
              </span>
              <span class="clue-story">{{ compound.story }}</span>
            </span>
          </button>
        </div>

        <!-- 中央木质榫卯工作台 -->
        <div
          class="workbench"
          :class="{
            solved: isSolved,
            'drag-active': drag.active,
          }"
          data-blocks-workbench
        >
          <div class="workbench-surface">
            <div
              class="puzzle-pair"
              :class="[
                `layout-${compound.layout}`,
                {
                  merged: isSolved,
                },
              ]"
            >
              <button
                v-for="slotIdx in ([0, 1] as const)"
                :key="slotIdx"
                :ref="(el) => setSlotRef(slotIdx, el)"
                type="button"
                class="puzzle-slot"
                :class="[
                  `slot-${slotIdx}`,
                  {
                    filled: slotParts[slotIdx] !== null,
                    hovering: drag.active && drag.hoveredSlot === slotIdx,
                    shake: feedback.mood === 'wrong' && feedback.wrongSlots.includes(slotIdx),
                    merged: isSolved,
                  },
                ]"
                :style="
                  slotParts[slotIdx]
                    ? { '--block-color': slotParts[slotIdx]!.color }
                    : undefined
                "
                :disabled="busy || slotParts[slotIdx] === null"
                :data-block-slot="slotIdx"
                :aria-label="
                  slotParts[slotIdx]
                    ? `移除第${slotIdx + 1}块积木 ${slotParts[slotIdx]!.glyph}`
                    : `积木凹槽 ${slotPlaceholders[slotIdx]}`
                "
                @click="emit('removeSlot', slotIdx)"
              >
                <!-- 榫头（Slot 0 向 Slot 1 伸出的圆润木榫） -->
                <span
                  v-if="slotIdx === 0"
                  class="tenon-nub"
                  :class="`nub-${compound.layout}`"
                  aria-hidden="true"
                />
                <!-- 卯口（Slot 1 迎向 Slot 0 的卡扣凹槽装饰） -->
                <span
                  v-else
                  class="mortise-notch"
                  :class="`notch-${compound.layout}`"
                  aria-hidden="true"
                />

                <template v-if="slotParts[slotIdx]">
                  <span class="slot-block-face">
                    <span class="slot-glyph">{{ slotParts[slotIdx]!.glyph }}</span>
                    <span v-if="hintShown" class="meaning-tag" data-part-meaning>
                      {{ slotParts[slotIdx]!.meaning }}
                    </span>
                  </span>
                  <span v-if="!busy" class="slot-pop-x" aria-hidden="true">×</span>
                </template>
                <span v-else class="slot-placeholder">
                  <span class="placeholder-char">{{ slotPlaceholders[slotIdx] }}</span>
                </span>
              </button>

              <!-- 咔哒拼合后的闪亮完整汉字 + 金星绽放 -->
              <div v-if="isSolved" class="merged-reveal" data-assembled-char>
                <svg class="star-burst" viewBox="0 0 180 180" aria-hidden="true">
                  <g fill="#ffd166" stroke="#3b2a1a" stroke-width="2.2" stroke-linejoin="round">
                    <polygon points="28,28 32,37 42,38 34,44 36,54 28,48 20,54 22,44 14,38 24,37" />
                    <polygon points="154,30 157,38 166,39 159,45 161,53 154,48 147,53 149,45 142,39 151,38" />
                    <polygon points="24,136 27,143 35,144 29,149 31,156 24,152 17,156 19,149 13,144 21,143" />
                    <polygon points="154,132 158,141 168,142 160,148 162,158 154,152 146,158 148,148 140,142 150,141" />
                  </g>
                  <g fill="#3eb8a9" opacity="0.8">
                    <circle cx="90" cy="12" r="4.5" />
                    <circle cx="168" cy="90" r="4" />
                    <circle cx="12" cy="90" r="4" />
                  </g>
                </svg>

                <div class="assembled-plaque">
                  <hanzi-text
                    :char="compound.char"
                    :pinyin="compound.pinyin"
                    :show-pinyin="showPinyin"
                    size="xl"
                  />
                  <span class="assembled-word">{{ compound.word }}</span>
                </div>
              </div>
            </div>
          </div>

          <p
            class="workbench-note"
            :class="feedback.mood"
            role="status"
            aria-live="polite"
            data-blocks-feedback
          >
            <template v-if="feedback.mood === 'correct'">
              🌟 {{ feedback.note || `咔哒！「${compound.char}」（${compound.word}）拼好啦！` }} 🌟
            </template>
            <template v-else-if="feedback.mood === 'wrong'">{{ feedback.note }}</template>
            <template v-else-if="bothFilled">两块积木都放好啦，点下面咔哒拼起来！</template>
            <template v-else-if="compound.layout === 'lr'">把积木拖进或点进左右两个凹槽里</template>
            <template v-else>把积木拖进或点进上下两个凹槽里</template>
          </p>
        </div>
      </div>

      <!-- 下方/右栏：4 块彩色木积木托盘 + 咔哒拼好按钮 -->
      <div class="tray-col">
        <div class="tray-frame">
          <div class="tray-grid">
            <button
              v-for="part in question.trayParts"
              :key="part.id"
              type="button"
              class="tray-block"
              :class="{
                placed: isPartPlaced(part.id),
                'dragging-source': drag.active && drag.partId === part.id,
              }"
              :style="{ '--block-color': part.color }"
              :disabled="busy"
              :data-tray-part="part.id"
              :aria-label="`积木 ${part.glyph}${hintShown ? `，${part.meaning}` : ''}`"
              @pointerdown="onTrayPointerDown(part, $event)"
              @click="onTrayClick(part)"
              @dragstart.prevent
            >
              <span class="block-plaque">
                <span class="block-glyph">{{ part.glyph }}</span>
                <span v-if="hintShown" class="meaning-tag" data-part-meaning>
                  {{ part.meaning }}
                </span>
              </span>
              <span v-if="isPartPlaced(part.id)" class="placed-dot" aria-hidden="true">✓</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          class="snap-btn"
          :class="{ ready: bothFilled && !busy }"
          :disabled="!bothFilled || busy"
          data-blocks-submit
          @click="emit('submit')"
        >
          <span aria-hidden="true">🧩</span>
          <span>咔哒拼好！</span>
        </button>
      </div>
    </div>

    <!-- 拖拽中的悬浮木积木预览 -->
    <div
      v-if="drag.active && draggedPart"
      class="drag-ghost"
      :class="{ snapping: drag.hoveredSlot !== null }"
      :style="{
        left: `${drag.x}px`,
        top: `${drag.y}px`,
        '--block-color': draggedPart.color,
      }"
      aria-hidden="true"
    >
      <span class="block-plaque">
        <span class="block-glyph">{{ draggedPart.glyph }}</span>
        <span v-if="hintShown" class="meaning-tag">{{ draggedPart.meaning }}</span>
      </span>
    </div>
  </section>
</template>

<style scoped>
.blocks {
  display: grid;
  gap: 10px;
}

.blocks-layout {
  display: grid;
  gap: 10px;
}

.stage-col,
.tray-col {
  display: grid;
  gap: 10px;
}

/* ===== 顶部故事招牌 ===== */
.story-header {
  display: grid;
  gap: 8px;
  padding: 10px 12px;
  border: 2.8px solid var(--line);
  border-radius: 24px;
  background: linear-gradient(180deg, #fffdf8 0%, #f5e2c2 100%);
  box-shadow: var(--bevel-wood);
}

.story-header.celebrating {
  box-shadow:
    0 0 0 4px rgba(62, 184, 169, 0.55),
    var(--bevel-wood);
}

.header-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.speaker-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 14px 4px 4px;
  border: 2.5px solid var(--line);
  border-radius: 999px;
  background: linear-gradient(180deg, #fffdf9 0%, #e4f7f4 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #1f746a;
  font-weight: 800;
  color: var(--teal-dark);
}

.speaker-btn:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #1f746a;
}

.speaker-btn.invite {
  animation: speaker-invite 1.8s ease-in-out infinite;
}

.speaker-btn.speaking {
  background: linear-gradient(180deg, #dcf8f3 0%, #b5ece3 100%);
  box-shadow:
    0 0 0 4px rgba(42, 157, 143, 0.35),
    0 3px 0 #1f746a;
}

.speaker-svg {
  width: 40px;
  height: 40px;
  display: block;
  flex-shrink: 0;
}

.speaker-label {
  font-size: 0.96rem;
  white-space: nowrap;
}

.hint-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
  padding: 6px 12px 7px;
  border: 2.5px solid var(--line);
  border-radius: 16px;
  background: linear-gradient(180deg, #fffdf8 0%, #f6e4c8 100%);
  box-shadow:
    inset 0 2px 0 #ffffff,
    0 3px 0 #9f7952;
  font-size: 0.9rem;
  font-weight: 800;
  white-space: nowrap;
}

.hint-btn.active {
  background: linear-gradient(180deg, #ffe7b3 0%, #f5be6b 100%);
  box-shadow:
    inset 0 2px 0 #fffdf8,
    0 3px 0 #b87c35;
}

.hint-btn:active {
  transform: translateY(2px);
}

.clue-card {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  text-align: left;
  border: 2.2px solid rgba(59, 42, 26, 0.25);
  border-radius: 18px;
  background: radial-gradient(circle at 20% 35%, #fffef9 0%, #fff2da 100%);
  box-shadow: inset 0 2px 4px rgba(156, 111, 65, 0.12);
}

.clue-card:active {
  transform: scale(0.99);
}

.clue-art {
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  padding: 4px;
  border-radius: 16px;
  border: 2px solid var(--line);
  background: #fffdf8;
  box-shadow: 0 2px 0 rgba(156, 111, 65, 0.35);
}

.clue-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.clue-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.layout-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  border: 1.8px solid var(--line);
  background: #ffe9be;
  font-size: 0.72rem;
  font-weight: 900;
  color: var(--ink);
}

.word-pill {
  font-size: 0.88rem;
  font-weight: 900;
  color: var(--teal-dark);
}

.clue-story {
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1.35;
  color: #5b4128;
}

/* ===== 中央木质榫卯工作台 ===== */
.workbench {
  display: grid;
  gap: 8px;
  padding: 12px 12px 10px;
  border: 3px solid var(--line);
  border-radius: 26px;
  background:
    repeating-linear-gradient(
      0deg,
      rgba(156, 111, 65, 0.08) 0px,
      rgba(156, 111, 65, 0.08) 2px,
      transparent 2px,
      transparent 16px
    ),
    linear-gradient(180deg, #f3d5a5 0%, #dfb478 100%);
  box-shadow:
    inset 0 3px 0 rgba(255, 253, 248, 0.65),
    inset 0 -5px 0 rgba(148, 102, 56, 0.25),
    0 5px 0 #946638,
    0 10px 20px rgba(59, 42, 26, 0.14);
  transition: box-shadow 0.2s ease;
}

.workbench.drag-active {
  box-shadow:
    0 0 0 3px rgba(62, 184, 169, 0.45),
    inset 0 3px 0 rgba(255, 253, 248, 0.75),
    0 5px 0 #946638;
}

.workbench.solved {
  box-shadow:
    0 0 0 4px rgba(255, 209, 102, 0.8),
    0 5px 0 #946638;
}

.workbench-surface {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 152px;
  padding: 10px 8px;
  border-radius: 20px;
  background: radial-gradient(circle at 50% 45%, rgba(255, 250, 240, 0.65) 0%, rgba(226, 185, 130, 0.45) 100%);
  box-shadow: inset 0 3px 8px rgba(102, 67, 32, 0.16);
}

.puzzle-pair {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  transition: gap 0.38s cubic-bezier(0.22, 1.25, 0.36, 1);
}

.puzzle-pair.layout-lr {
  flex-direction: row;
}

.puzzle-pair.layout-tb {
  flex-direction: column;
  gap: 12px;
}

.puzzle-pair.merged {
  gap: 0;
}

.puzzle-slot {
  position: relative;
  display: grid;
  place-items: center;
  padding: 8px;
  border-radius: 20px;
  border: 2.8px dashed rgba(59, 42, 26, 0.44);
  background: rgba(255, 252, 244, 0.62);
  box-shadow: inset 0 3px 6px rgba(122, 83, 42, 0.14);
  transition:
    transform 0.26s cubic-bezier(0.22, 1.25, 0.36, 1),
    box-shadow 0.18s ease,
    border-color 0.18s ease,
    background 0.18s ease,
    opacity 0.28s ease;
}

.layout-lr .puzzle-slot {
  width: 112px;
  height: 116px;
}

.layout-tb .puzzle-slot {
  width: 136px;
  height: 78px;
}

.puzzle-slot.filled {
  border-style: solid;
  border-color: var(--line);
  background:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--block-color, #f4a261) 36%, #fffdf8) 0%,
      var(--block-color, #f4a261) 100%
    );
  box-shadow:
    inset 0 3px 0 rgba(255, 255, 255, 0.52),
    inset 0 -4px 0 rgba(59, 42, 26, 0.18),
    0 4px 0 #8d6136;
}

.puzzle-slot.filled:active:not(:disabled) {
  transform: translateY(2px);
}

.puzzle-slot.hovering {
  border-style: solid;
  border-color: var(--teal-dark);
  background: linear-gradient(180deg, #e8fbf8 0%, #c0f2ea 100%);
  transform: scale(1.06);
  box-shadow:
    0 0 0 5px rgba(62, 184, 169, 0.58),
    inset 0 0 16px rgba(42, 157, 143, 0.22);
  z-index: 4;
}

.puzzle-slot.shake {
  border-style: solid;
  border-color: var(--coral-dark);
  background: linear-gradient(180deg, #fff2ec 0%, #f9c8b9 100%);
  animation: slot-shake 0.45s ease;
}

.puzzle-slot.merged {
  opacity: 0.14;
  transform: scale(0.92);
  box-shadow: none;
}

.layout-lr .puzzle-slot.slot-0.merged {
  transform: translateX(18px) scale(0.92);
}

.layout-lr .puzzle-slot.slot-1.merged {
  transform: translateX(-18px) scale(0.92);
}

.layout-tb .puzzle-slot.slot-0.merged {
  transform: translateY(14px) scale(0.92);
}

.layout-tb .puzzle-slot.slot-1.merged {
  transform: translateY(-14px) scale(0.92);
}

/* 榫头与卯口细节 */
.tenon-nub {
  position: absolute;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2.5px dashed rgba(59, 42, 26, 0.42);
  background: #f8e8cc;
  pointer-events: none;
  z-index: 3;
  transition: background 0.18s ease, border-color 0.18s ease;
}

.puzzle-slot.filled .tenon-nub {
  border-style: solid;
  border-color: var(--line);
  background: var(--block-color, #f4a261);
}

.puzzle-slot.hovering .tenon-nub {
  border-style: solid;
  border-color: var(--teal-dark);
  background: #8ee5d8;
}

.tenon-nub.nub-lr {
  right: -13px;
  top: 50%;
  transform: translateY(-50%);
}

.tenon-nub.nub-tb {
  bottom: -13px;
  left: 50%;
  transform: translateX(-50%);
}

.mortise-notch {
  position: absolute;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2.2px dashed rgba(59, 42, 26, 0.36);
  background: #e6c695;
  box-shadow: inset 0 2px 3px rgba(59, 42, 26, 0.16);
  pointer-events: none;
  z-index: 2;
}

.puzzle-slot.hovering .mortise-notch {
  border-color: var(--teal-dark);
  background: #a5ece2;
}

.mortise-notch.notch-lr {
  left: -10px;
  top: 50%;
  transform: translateY(-50%);
}

.mortise-notch.notch-tb {
  top: -10px;
  left: 50%;
  transform: translateX(-50%);
}

.slot-placeholder {
  display: grid;
  place-items: center;
}

.placeholder-char {
  font-family: var(--font-hanzi);
  font-size: 1.55rem;
  font-weight: 800;
  color: rgba(102, 68, 36, 0.38);
}

.slot-block-face {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  height: 100%;
  border-radius: 13px;
  border: 2px solid rgba(59, 42, 26, 0.18);
  background: radial-gradient(circle at 50% 30%, #fffef9 0%, #fcf0d8 100%);
  box-shadow: inset 0 2px 0 #ffffff;
}

.slot-glyph {
  font-family: var(--font-hanzi);
  font-size: 2.35rem;
  font-weight: 800;
  line-height: 1.05;
  color: var(--ink);
}

.layout-tb .slot-glyph {
  font-size: 1.95rem;
}

.slot-pop-x {
  position: absolute;
  top: -7px;
  right: -7px;
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2px solid var(--line);
  background: #fffdf8;
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 900;
  line-height: 1;
  box-shadow: 0 2px 0 rgba(59, 42, 26, 0.25);
  z-index: 4;
}

/* 咔哒拼合完整汉字绽放 */
.merged-reveal {
  position: absolute;
  inset: -14px;
  display: grid;
  place-items: center;
  pointer-events: none;
  z-index: 6;
  animation: merge-pop 0.48s cubic-bezier(0.22, 1.38, 0.36, 1);
}

.star-burst {
  position: absolute;
  width: 184px;
  height: 184px;
  animation: star-twinkle 1.1s ease-in-out infinite alternate;
}

.assembled-plaque {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 130px;
  min-height: 130px;
  padding: 10px 18px 8px;
  border: 3.2px solid var(--line);
  border-radius: 26px;
  background: radial-gradient(circle at 50% 30%, #fffef8 0%, #fff1c2 70%, #ffd97d 100%);
  box-shadow:
    0 0 0 4px rgba(62, 184, 169, 0.55),
    inset 0 3px 0 #ffffff,
    0 6px 0 #b87c35,
    0 12px 24px rgba(59, 42, 26, 0.2);
}

.assembled-word {
  padding: 1px 10px;
  border-radius: 999px;
  background: rgba(42, 157, 143, 0.16);
  font-size: 0.84rem;
  font-weight: 900;
  color: var(--teal-dark);
}

.workbench-note {
  margin: 0;
  min-height: 1.7rem;
  padding: 4px 12px;
  border-radius: 999px;
  text-align: center;
  font-size: 0.88rem;
  font-weight: 800;
  color: #553920;
  background: rgba(255, 253, 248, 0.72);
  border: 1.8px solid rgba(59, 42, 26, 0.12);
}

.workbench-note.correct {
  color: var(--teal-dark);
  background: #e1f8f4;
  border-color: var(--teal);
}

.workbench-note.wrong {
  color: var(--coral-dark);
  background: #ffefe8;
  border-color: var(--coral);
}

/* ===== 4 块彩色木积木托盘 ===== */
.tray-frame {
  padding: 10px;
  border: 2.8px solid var(--line);
  border-radius: 24px;
  background: linear-gradient(180deg, #ebd0a8 0%, #d9b482 100%);
  box-shadow:
    inset 0 3px 6px rgba(59, 42, 26, 0.15),
    0 4px 0 #9c6f41;
}

.tray-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.tray-block {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 88px;
  padding: 7px;
  border: 2.8px solid var(--line);
  border-radius: 18px;
  background:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--block-color, #f4a261) 42%, #fffdf8) 0%,
      var(--block-color, #f4a261) 100%
    );
  box-shadow:
    inset 0 3px 0 rgba(255, 255, 255, 0.52),
    inset 0 -4px 0 rgba(59, 42, 26, 0.18),
    0 5px 0 #8d6136;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.tray-block:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.45),
    0 2px 0 #8d6136;
}

.tray-block.placed {
  opacity: 0.45;
  transform: translateY(2px);
  box-shadow: inset 0 2px 5px rgba(59, 42, 26, 0.2);
}

.tray-block.dragging-source {
  opacity: 0.25;
  transform: scale(0.94);
}

.block-plaque {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  height: 100%;
  padding: 4px 2px;
  border-radius: 12px;
  border: 2px solid rgba(59, 42, 26, 0.18);
  background: radial-gradient(circle at 50% 30%, #fffef9 0%, #fcf0d8 100%);
  box-shadow: inset 0 2px 0 #ffffff;
}

.block-glyph {
  font-family: var(--font-hanzi);
  font-size: 2.1rem;
  font-weight: 800;
  line-height: 1.05;
  color: var(--ink);
}

.meaning-tag {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(244, 162, 97, 0.24);
  border: 1.5px solid rgba(59, 42, 26, 0.22);
  font-size: 0.68rem;
  font-weight: 900;
  line-height: 1.2;
  color: #5c3c1d;
  white-space: nowrap;
}

.placed-dot {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 2px solid var(--line);
  background: var(--teal);
  color: #fffdf8;
  font-size: 0.72rem;
  font-weight: 900;
}

/* ===== 拖拽悬浮积木 ===== */
.drag-ghost {
  position: fixed;
  z-index: 60;
  width: 92px;
  height: 92px;
  padding: 7px;
  transform: translate(-50%, -56%) rotate(-4deg) scale(1.08);
  border: 3px solid var(--line);
  border-radius: 20px;
  background:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--block-color, #f4a261) 42%, #fffdf8) 0%,
      var(--block-color, #f4a261) 100%
    );
  box-shadow:
    inset 0 3px 0 rgba(255, 255, 255, 0.55),
    0 12px 24px rgba(59, 42, 26, 0.28);
  pointer-events: none;
  transition: transform 0.1s ease, box-shadow 0.1s ease;
}

.drag-ghost.snapping {
  transform: translate(-50%, -56%) rotate(0deg) scale(1.14);
  box-shadow:
    0 0 0 4px rgba(62, 184, 169, 0.65),
    0 14px 26px rgba(27, 107, 97, 0.3);
}

/* ===== 底部咔哒拼好按钮 ===== */
.snap-btn {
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

.snap-btn.ready {
  background: linear-gradient(180deg, #3eb8a9 0%, #248f81 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
  animation: blocks-ready-pulse 1.5s ease-in-out infinite;
}

.snap-btn.ready:active {
  transform: translateY(2px);
}

/* ===== 动画 ===== */
@keyframes speaker-invite {
  0%,
  100% {
    box-shadow:
      0 0 0 0 rgba(42, 157, 143, 0.45),
      inset 0 2px 0 #ffffff,
      0 3px 0 #1f746a;
  }
  50% {
    box-shadow:
      0 0 0 7px rgba(42, 157, 143, 0),
      inset 0 2px 0 #ffffff,
      0 3px 0 #1f746a;
  }
}

@keyframes blocks-ready-pulse {
  0%,
  100% {
    box-shadow:
      0 0 0 0 rgba(62, 184, 169, 0.58),
      var(--bevel-teal);
  }
  50% {
    box-shadow:
      0 0 0 8px rgba(62, 184, 169, 0),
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

@keyframes merge-pop {
  0% {
    opacity: 0;
    transform: scale(0.55);
  }
  65% {
    opacity: 1;
    transform: scale(1.08);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes star-twinkle {
  0% {
    transform: scale(0.95) rotate(-3deg);
  }
  100% {
    transform: scale(1.05) rotate(3deg);
  }
}

/* ===== 紧凑竖屏适配 ===== */
@media (max-width: 350px) {
  .tray-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-height: 700px) {
  .clue-art {
    width: 48px;
    height: 48px;
  }

  .workbench-surface {
    min-height: 132px;
    padding: 6px;
  }

  .layout-lr .puzzle-slot {
    width: 98px;
    height: 100px;
  }

  .layout-tb .puzzle-slot {
    width: 124px;
    height: 66px;
  }

  .tray-block {
    min-height: 76px;
  }

  .snap-btn {
    min-height: 46px;
  }
}

/* ===== 横屏两栏布局 ===== */
@media (min-width: 760px) and (orientation: landscape) {
  .blocks-layout {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    align-items: center;
    gap: 18px;
  }

  .tray-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .tray-block {
    min-height: 112px;
  }

  .block-glyph {
    font-size: 2.45rem;
  }
}
</style>
