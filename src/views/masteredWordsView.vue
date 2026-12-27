<script setup lang="ts">
import { computed, ref } from 'vue'
import hanziText from '../components/hanziText.vue'
import {
  ALL_LEARNABLE_CHARS,
  getLearnableCharById,
  LEARNABLE_GROUPS,
  SUGGEST_MASTERED_STREAK,
} from '../data/masteryCatalog'
import { MAX_FOCUS_IDS } from '../storage/appStorage'

type FilterTab = 'all' | 'learning' | 'focus' | 'mastered'
type EditMode = 'mastered' | 'focus'

const props = defineProps<{
  masteredIds: readonly string[]
  focusIds: readonly string[]
  correctStreaks: Readonly<Record<string, number>>
  suggestedIds: readonly string[]
  showPinyin: boolean
  backLabel?: string
}>()

const emit = defineEmits<{
  close: []
  toggle: [id: string]
  toggleFocus: [id: string]
  clearFocus: []
  acceptSuggested: [ids: readonly string[]]
  batchMastered: [ids: readonly string[], mastered: boolean]
  clearAll: []
}>()

const filter = ref<FilterTab>('all')
const editMode = ref<EditMode>('mastered')
const searchQuery = ref('')

function stripPinyinTones(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/g, 'v')
    .toLowerCase()
}

const masteredSet = computed(() => new Set(props.masteredIds))
const focusSet = computed(() => new Set(props.focusIds))
const totalCount = ALL_LEARNABLE_CHARS.length
const masteredCount = computed(() => props.masteredIds.length)
const focusCount = computed(() => props.focusIds.length)
const learningCount = computed(() => Math.max(0, totalCount - masteredCount.value))
const progressPct = computed(() =>
  totalCount > 0 ? Math.round((masteredCount.value / totalCount) * 100) : 0,
)

const suggestedChars = computed(() =>
  props.suggestedIds
    .map((id) => getLearnableCharById(id)?.char)
    .filter((ch): ch is string => Boolean(ch)),
)

const focusChars = computed(() =>
  props.focusIds
    .map((id) => getLearnableCharById(id)?.char)
    .filter((ch): ch is string => Boolean(ch)),
)

const visibleGroups = computed(() => {
  const mSet = masteredSet.value
  const fSet = focusSet.value
  const rawQuery = searchQuery.value.trim()
  const normQuery = stripPinyinTones(rawQuery)

  return LEARNABLE_GROUPS.map((group) => {
    const groupTotal = group.items.length
    const groupMastered = group.items.filter((item) => mSet.has(item.id)).length
    const allGroupMastered = groupTotal > 0 && groupMastered === groupTotal
    const items = group.items.filter((item) => {
      const isMastered = mSet.has(item.id)
      const isFocused = fSet.has(item.id)
      if (filter.value === 'learning' && isMastered) return false
      if (filter.value === 'focus' && !isFocused) return false
      if (filter.value === 'mastered' && !isMastered) return false
      if (rawQuery) {
        const hitChar = item.char.includes(rawQuery) || item.word.includes(rawQuery)
        const hitPy = stripPinyinTones(item.pinyin).includes(normQuery)
        if (!hitChar && !hitPy) return false
      }
      return true
    })
    return {
      ...group,
      groupTotal,
      groupMastered,
      allGroupMastered,
      allIds: group.items.map((item) => item.id),
      items,
    }
  }).filter((group) => group.items.length > 0)
})

function isSuggested(id: string): boolean {
  return !masteredSet.value.has(id) && (props.correctStreaks[id] ?? 0) >= SUGGEST_MASTERED_STREAK
}

function onTileClick(id: string) {
  if (editMode.value === 'focus') {
    emit('toggleFocus', id)
  } else {
    emit('toggle', id)
  }
}

function onGroupBatchToggle(ids: readonly string[], allMastered: boolean) {
  emit('batchMastered', ids, !allMastered)
}
</script>

<template>
  <section class="mastered-page" data-mastered-view>
    <header class="head">
      <p class="head-note">
        {{
          editMode === 'focus'
            ? `点字定为今日重点（最多 ${MAX_FOCUS_IDS} 字）`
            : '点选学会的字，游戏中不再出现'
        }}
      </p>
      <button type="button" class="back" data-mastered-back @click="emit('close')">
        {{ backLabel ?? '返回' }}
      </button>
    </header>

    <!-- 毕业总进度条 -->
    <div class="summary-card">
      <div class="summary-row">
        <span class="summary-title">🎓 已学会 {{ masteredCount }} / {{ totalCount }} 字</span>
        <span class="summary-sub">在学 {{ learningCount }} 字</span>
      </div>
      <div class="meter" aria-hidden="true">
        <span class="meter-fill" :style="{ width: `${progressPct}%` }" />
      </div>
    </div>

    <!-- 双模式切换：标记已学会 vs 挑今日重点 -->
    <div class="mode-switch" role="group" aria-label="点选字牌动作">
      <button
        type="button"
        class="mode-btn"
        :class="{ on: editMode === 'mastered' }"
        :aria-pressed="editMode === 'mastered'"
        data-wall-mode="mastered"
        @click="editMode = 'mastered'"
      >
        🎓 标记已学会
      </button>
      <button
        type="button"
        class="mode-btn focus-mode"
        :class="{ on: editMode === 'focus' }"
        :aria-pressed="editMode === 'focus'"
        data-wall-mode="focus"
        @click="editMode = 'focus'"
      >
        📌 挑今日重点 ({{ focusCount }}/{{ MAX_FOCUS_IDS }})
      </button>
    </div>

    <!-- 快捷搜字 / 拼音定位 -->
    <div class="search-row">
      <input
        v-model="searchQuery"
        type="search"
        class="search-input"
        placeholder="🔎 搜汉字、词组或拼音（如 猫 / mao / 春）"
        aria-label="搜索汉字或拼音"
        data-master-search
      />
      <button
        v-if="searchQuery"
        type="button"
        class="search-clear"
        aria-label="清空搜索"
        @click="searchQuery = ''"
      >
        清空
      </button>
    </div>

    <!-- 今日重点字条 -->
    <div v-if="focusCount > 0" class="focus-box" data-focus-banner>
      <p class="focus-text">
        <span aria-hidden="true">📌</span>
        <span>
          今日重点练（{{ focusCount }} 字）：<strong>{{ focusChars.join('、') }}</strong>
        </span>
      </p>
      <button
        type="button"
        class="focus-clear"
        data-clear-focus
        @click="emit('clearFocus')"
      >
        清空重点
      </button>
    </div>

    <!-- 连续答对 >= 3 次的小星星建议条（由家长手动决定） -->
    <div v-if="suggestedIds.length > 0" class="suggest-box" data-master-suggest-box>
      <p class="suggest-text">
        <span aria-hidden="true">⭐</span>
        <span>
          连续答对 {{ SUGGEST_MASTERED_STREAK }} 次以上或遗忘曲线长期记牢，建议毕业：
          <strong>{{ suggestedChars.join('、') }}</strong>
        </span>
      </p>
      <button
        type="button"
        class="suggest-btn"
        data-master-accept-suggested
        @click="emit('acceptSuggested', suggestedIds)"
      >
        一键标为已学会
      </button>
    </div>

    <!-- 筛选条 -->
    <div class="filter-tabs" role="tablist" aria-label="筛选字库">
      <button
        type="button"
        role="tab"
        class="tab"
        :class="{ on: filter === 'all' }"
        :aria-selected="filter === 'all'"
        data-master-filter="all"
        @click="filter = 'all'"
      >
        全部 {{ totalCount }}
      </button>
      <button
        type="button"
        role="tab"
        class="tab"
        :class="{ on: filter === 'learning' }"
        :aria-selected="filter === 'learning'"
        data-master-filter="learning"
        @click="filter = 'learning'"
      >
        在学 {{ learningCount }}
      </button>
      <button
        type="button"
        role="tab"
        class="tab"
        :class="{ on: filter === 'focus' }"
        :aria-selected="filter === 'focus'"
        data-master-filter="focus"
        @click="filter = 'focus'"
      >
        重点 {{ focusCount }}
      </button>
      <button
        type="button"
        role="tab"
        class="tab"
        :class="{ on: filter === 'mastered' }"
        :aria-selected="filter === 'mastered'"
        data-master-filter="mastered"
        @click="filter = 'mastered'"
      >
        已学 {{ masteredCount }}
      </button>
    </div>

    <p v-if="visibleGroups.length === 0" class="empty-note" data-master-empty>
      <template v-if="searchQuery.trim()">
        没有找到匹配「{{ searchQuery.trim() }}」的汉字，换个词或拼音试试。
      </template>
      <template v-else-if="filter === 'mastered'">
        还没有标记已学会的字，切到「全部」点选即可。
      </template>
      <template v-else-if="filter === 'focus'">
        还没有挑选今日重点字，点上方「📌 挑今日重点」勾选 5–8 个新字吧。
      </template>
      <template v-else>
        太厉害啦！所有字都已经标为已学会。
      </template>
    </p>

    <!-- 分组宣纸米字格字墙 -->
    <div v-for="group in visibleGroups" :key="group.id" class="group-block">
      <div class="group-head">
        <div class="group-meta">
          <h3 class="group-title">{{ group.title }}</h3>
          <p class="group-sub">{{ group.subtitle }}</p>
        </div>
        <div class="group-actions">
          <span class="group-count">{{ group.groupMastered }} / {{ group.groupTotal }}</span>
          <button
            v-if="editMode === 'mastered'"
            type="button"
            class="group-batch-btn"
            :class="{ done: group.allGroupMastered }"
            :data-group-toggle="group.id"
            @click="onGroupBatchToggle(group.allIds, group.allGroupMastered)"
          >
            {{ group.allGroupMastered ? '取消本册' : '本册全学' }}
          </button>
        </div>
      </div>

      <div class="tile-grid">
        <button
          v-for="item in group.items"
          :key="item.id"
          type="button"
          class="tile"
          :class="{
            mastered: masteredSet.has(item.id),
            focused: focusSet.has(item.id),
            suggested: isSuggested(item.id),
          }"
          :aria-pressed="editMode === 'focus' ? focusSet.has(item.id) : masteredSet.has(item.id)"
          :aria-label="`${item.char}（${item.word}）${masteredSet.has(item.id) ? '已学会' : focusSet.has(item.id) ? '今日重点' : '在学'}`"
          :data-master-tile="item.id"
          @click="onTileClick(item.id)"
        >
          <span
            v-if="focusSet.has(item.id)"
            class="badge pin"
            data-focus-pin
            aria-hidden="true"
            >📌</span
          >
          <span v-if="masteredSet.has(item.id)" class="badge check" aria-hidden="true">✓</span>
          <span
            v-else-if="isSuggested(item.id)"
            class="badge star"
            data-master-star
            aria-hidden="true"
            >⭐</span
          >
          <hanzi-text
            :char="item.char"
            :pinyin="item.pinyin"
            :show-pinyin="showPinyin"
            size="sm"
          />
          <span class="word">{{ item.word }}</span>
        </button>
      </div>
    </div>

    <button
      v-if="masteredCount > 0"
      type="button"
      class="clear-btn"
      data-master-clear-all
      @click="emit('clearAll')"
    >
      全部放回在学（保留贴纸册）
    </button>
  </section>
</template>

<style scoped>
.mastered-page {
  display: grid;
  gap: 11px;
  padding-bottom: 18px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1.5px dashed rgba(73, 102, 98, 0.24);
}

.head-note {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 750;
  color: var(--muted);
}

.back {
  flex-shrink: 0;
  min-height: 42px;
  padding: 6px 15px 7px;
  border: 1.8px solid var(--line-paper);
  border-radius: 15px;
  background: linear-gradient(180deg, #fffefb 0%, #f1f7f4 100%);
  box-shadow: var(--bevel-paper);
  font-weight: 800;
  color: var(--ink);
}

.back:active {
  transform: translateY(2px);
}

.summary-card {
  display: grid;
  gap: 8px;
  padding: 11px 14px;
  border: 1.8px solid var(--line-paper);
  border-radius: 20px;
  background: linear-gradient(180deg, #fffefb 0%, #eff6f2 100%);
  box-shadow: var(--bevel-wood);
}

.summary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.summary-title {
  font-size: 1rem;
  font-weight: 800;
  color: var(--ink);
}

.summary-sub {
  font-size: 0.85rem;
  font-weight: 750;
  color: var(--muted);
}

.meter {
  height: 11px;
  border-radius: 999px;
  border: 1.5px solid #9cc0b5;
  background: rgba(212, 232, 224, 0.6);
  overflow: hidden;
}

.meter-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #47a99b 0%, #2b8679 100%);
  transition: width 0.25s ease;
}

.mode-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.mode-btn {
  min-height: 44px;
  padding: 6px 8px 7px;
  border: 1.8px solid var(--line-paper);
  border-radius: 15px;
  background: linear-gradient(180deg, #fffefb 0%, #f1f7f4 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.86rem;
  font-weight: 800;
  color: var(--ink);
}

.mode-btn.on {
  border-color: #1f6f64;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.mode-btn.focus-mode.on {
  border-color: #b7771a;
  background: linear-gradient(180deg, #f2b749 0%, #d68e23 100%);
  color: #fffdf8;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.35),
    0 3px 0 #9f6714,
    0 6px 14px rgba(156, 106, 18, 0.22);
}

.mode-btn:active {
  transform: translateY(2px);
}

.focus-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border: 1.8px solid #e2bc71;
  border-radius: 16px;
  background: linear-gradient(180deg, #fffef6 0%, #fdf2d4 100%);
  box-shadow: inset 0 1px 0 #ffffff, 0 2px 8px rgba(156, 106, 18, 0.1);
}

.focus-text {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 0.86rem;
  font-weight: 750;
  color: #6b4b12;
  line-height: 1.35;
}

.focus-clear {
  flex-shrink: 0;
  min-height: 34px;
  padding: 4px 10px;
  border: 1.5px solid #d4aa5a;
  border-radius: 999px;
  background: #fffefb;
  color: var(--gold-dark);
  font-size: 0.78rem;
  font-weight: 800;
}

.suggest-box {
  display: grid;
  gap: 8px;
  padding: 11px 13px;
  border: 1.8px solid #dfbc74;
  border-radius: 18px;
  background: linear-gradient(180deg, #fffdf4 0%, #fdf1d0 100%);
  box-shadow: inset 0 1px 0 #ffffff, 0 3px 10px rgba(156, 106, 18, 0.12);
}

.suggest-text {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 0.88rem;
  font-weight: 750;
  color: #6b4b12;
  line-height: 1.4;
}

.suggest-btn {
  min-height: 42px;
  padding: 6px 14px 7px;
  border: 1.8px solid #1f6f64;
  border-radius: 14px;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
  font-size: 0.92rem;
  font-weight: 800;
}

.suggest-btn:active {
  transform: translateY(2px);
}

.filter-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.tab {
  min-height: 40px;
  padding: 5px 4px 6px;
  border: 1.6px solid var(--line-paper);
  border-radius: 14px;
  background: linear-gradient(180deg, #fffefb 0%, #f1f7f4 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.8rem;
  font-weight: 800;
  color: var(--ink);
  white-space: nowrap;
}

.tab.on {
  border-color: #1f6f64;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.tab:active {
  transform: translateY(2px);
}

.empty-note {
  margin: 4px 0;
  padding: 18px 14px;
  border: 1.8px dashed rgba(73, 102, 98, 0.35);
  border-radius: 18px;
  text-align: center;
  font-size: 0.92rem;
  font-weight: 750;
  color: var(--muted);
  background: rgba(252, 251, 246, 0.78);
}

.group-block {
  display: grid;
  gap: 9px;
  padding: 12px;
  border: 1.8px solid var(--line-paper);
  border-radius: 22px;
  background: rgba(252, 251, 246, 0.82);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 4px 14px rgba(34, 62, 58, 0.06);
}

.group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.group-title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: var(--ink);
}

.group-sub {
  margin: 1px 0 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--muted);
}

.group-count {
  padding: 2px 10px;
  border: 1.4px solid rgba(214, 91, 74, 0.32);
  border-radius: 999px;
  background: var(--vermilion-wash);
  color: var(--vermilion-dark);
  font-size: 0.8rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.tile-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px 8px;
  padding-top: 2px;
}

.tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 76px;
  padding: 8px 4px 7px;
  border: 1.8px solid var(--line-paper);
  border-radius: 15px;
  background:
    var(--mizige-bg),
    linear-gradient(180deg, #fffefb 0%, #f6f6ee 100%);
  box-shadow: var(--bevel-paper);
}

.tile:active {
  transform: translateY(2px);
}

.tile.suggested {
  border-color: #d9a13b;
  background:
    var(--mizige-bg),
    linear-gradient(180deg, #fffef6 0%, #fcf1d2 100%);
  box-shadow: inset 0 1px 0 #ffffff, 0 3px 0 #d4b06b;
}

.tile.focused {
  border-color: #d68e23;
  background:
    var(--mizige-bg),
    linear-gradient(180deg, #fffdf4 0%, #fdecc2 100%);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 0 0 2px rgba(230, 168, 58, 0.35),
    0 3px 0 #c98f32;
}

.tile.mastered {
  border-color: var(--teal);
  background: linear-gradient(180deg, #e2f5f0 0%, #c1e7de 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 3px 0 #79b3a7;
}

.word {
  font-size: 0.72rem;
  font-weight: 750;
  color: var(--muted);
  line-height: 1;
}

.tile.mastered .word {
  color: var(--teal-dark);
}

.badge {
  position: absolute;
  top: -6px;
  right: -5px;
  z-index: 1;
  line-height: 1;
  pointer-events: none;
}

.badge.pin {
  right: auto;
  left: -5px;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1.5px solid #c98722;
  background: #fff8df;
  font-size: 0.65rem;
}

.badge.check {
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1.6px solid #9c3428;
  background: var(--vermilion);
  color: #fffdf8;
  box-shadow: 0 2px 0 rgba(156, 52, 40, 0.3);
  font-size: 0.74rem;
  font-weight: 900;
}

.badge.star {
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1.5px solid #d3962e;
  background: #fff6dc;
  font-size: 0.68rem;
}

.clear-btn {
  min-height: 46px;
  padding: 8px 16px 9px;
  border: 1.8px solid var(--line-paper);
  border-radius: 16px;
  background: linear-gradient(180deg, #fffefb 0%, #eff5f1 100%);
  box-shadow: var(--bevel-paper);
  font-size: 0.92rem;
  font-weight: 800;
  color: var(--muted);
}

.clear-btn:active {
  transform: translateY(2px);
}

.search-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-input {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  padding: 8px 13px;
  border: 1.8px solid var(--line-paper);
  border-radius: 16px;
  background: rgba(255, 254, 251, 0.94);
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--ink);
  box-shadow: inset 0 1px 3px rgba(34, 62, 58, 0.06);
}

.search-input:focus {
  outline: none;
  border-color: var(--teal);
  box-shadow: 0 0 0 3px rgba(72, 169, 155, 0.22);
}

.search-clear {
  flex-shrink: 0;
  min-height: 44px;
  padding: 6px 12px;
  border: 1.6px solid var(--line-paper);
  border-radius: 14px;
  background: linear-gradient(180deg, #fffefb 0%, #eff5f1 100%);
  font-size: 0.84rem;
  font-weight: 800;
  color: var(--muted);
}

.group-meta {
  min-width: 0;
}

.group-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.group-batch-btn {
  min-height: 32px;
  padding: 4px 10px;
  border: 1.5px solid #93c8be;
  border-radius: 999px;
  background: var(--teal-wash);
  color: var(--teal-dark);
  font-size: 0.78rem;
  font-weight: 800;
  white-space: nowrap;
}

.group-batch-btn.done {
  border-color: rgba(214, 91, 74, 0.45);
  background: var(--vermilion-wash);
  color: var(--vermilion-dark);
}

.group-batch-btn:active {
  transform: scale(0.96);
}

@media (min-width: 760px) and (orientation: landscape) {
  .tile-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}
</style>
