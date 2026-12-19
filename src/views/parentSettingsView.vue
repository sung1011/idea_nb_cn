<script setup lang="ts">
import versionRow from '../components/versionRow.vue'
import { BANK_SCOPE_OPTIONS, type BankScope } from '../data/hanziBank'
import type { VersionGroup } from '../logic/appVersion'
import type { InstallKind } from '../logic/installPrompt'

defineProps<{
  showPinyin: boolean
  soundEnabled: boolean
  voiceLabel?: string
  bankScope: BankScope
  masteredCount: number
  focusCount: number
  totalLearnableCount: number
  suggestedCount: number
  storageMessage: string
  resetConfirming: boolean
  buildVersion: string
  pending: VersionGroup[]
  history: VersionGroup[]
  updating: boolean
  showInstall: boolean
  installKind: InstallKind
  installGuide: string
  installBusy: boolean
}>()

const emit = defineEmits<{
  close: []
  pinyin: [enabled: boolean]
  sound: [enabled: boolean]
  testAudio: []
  scope: [scope: BankScope]
  openMastered: []
  resetAsk: []
  resetCancel: []
  resetConfirm: []
  update: []
  install: []
}>()
</script>

<template>
  <section class="settings" data-settings-view>
    <header class="head">
      <p class="head-note">拼音、字库、声音与本机数据</p>
      <button type="button" class="back" data-settings-back @click="emit('close')">返回</button>
    </header>

    <div class="body">
      <p class="label">字库管理与今日重点</p>
      <button
        type="button"
        class="mastered-entry"
        data-open-mastered
        @click="emit('openMastered')"
      >
        <span class="entry-left">
          <span class="entry-title">🎓 已学会的字 · 📌 今日重点</span>
          <span v-if="focusCount > 0" class="entry-sub focus">
            📌 已定 {{ focusCount }} 个今日重点字，游戏优先出题
          </span>
          <span v-else-if="suggestedCount > 0" class="entry-sub suggest">
            ⭐ 有 {{ suggestedCount }} 个字连续答对 3 次，可标记毕业
          </span>
          <span v-else class="entry-sub">勾掉已学会的字，或挑重点字优先练</span>
        </span>
        <span class="entry-pill" data-mastered-summary>
          {{ masteredCount }} / {{ totalLearnableCount }} ›
        </span>
      </button>

      <p class="label">拼音显示</p>
      <div class="two-col" role="radiogroup" aria-label="拼音显示开关" data-pinyin-toggle>
        <button
          type="button"
          class="chip"
          :class="{ on: showPinyin }"
          :aria-pressed="showPinyin"
          data-pinyin-on
          @click="emit('pinyin', true)"
        >
          显示拼音
        </button>
        <button
          type="button"
          class="chip"
          :class="{ on: !showPinyin }"
          :aria-pressed="!showPinyin"
          data-pinyin-off
          @click="emit('pinyin', false)"
        >
          隐藏拼音
        </button>
      </div>
      <p class="hint">即时生效于所有字牌、贴纸册与完成页。</p>

      <p class="label">识字范围（分册进阶）</p>
      <div class="three-col" role="radiogroup" aria-label="识字范围" data-scope-toggle>
        <button
          v-for="item in BANK_SCOPE_OPTIONS"
          :key="item.id"
          type="button"
          class="chip"
          :class="{ on: bankScope === item.id }"
          :aria-pressed="bankScope === item.id"
          :data-scope-option="item.id"
          @click="emit('scope', item.id)"
        >
          {{ item.label }}
        </button>
      </div>
      <p class="hint">
        {{ BANK_SCOPE_OPTIONS.find((o) => o.id === bankScope)?.note ?? '' }}；作用于之后新开的挖沙宝、钓字鱼局。
      </p>

      <p class="label">音效与朗读</p>
      <div class="two-col" role="radiogroup" aria-label="音效开关" data-sound-toggle>
        <button
          type="button"
          class="chip"
          :class="{ on: soundEnabled }"
          :aria-pressed="soundEnabled"
          @click="emit('sound', true)"
        >
          开启声音
        </button>
        <button
          type="button"
          class="chip"
          :class="{ on: !soundEnabled }"
          :aria-pressed="!soundEnabled"
          @click="emit('sound', false)"
        >
          静音
        </button>
      </div>
      <button type="button" class="chip" data-test-audio @click="emit('testAudio')">
        🔊 测试声音与朗读
      </button>
      <p v-if="voiceLabel" class="hint">当前朗读语音：{{ voiceLabel }}（手机端如无声请检查侧边静音键）</p>

      <p class="label">当前版本 {{ buildVersion }}</p>
      <p v-if="pending.length === 0" class="locked">已是最新</p>
      <div v-else class="update-box">
        <button type="button" class="install" :disabled="updating" @click="emit('update')">
          {{ updating ? '正在清空缓存并更新...' : '清空缓存并更新' }}
        </button>
        <version-row
          v-for="group in pending"
          :key="`pending-${group.version}`"
          :version="group.version"
          :date="group.date"
          :summaries="group.summaries"
        />
      </div>

      <template v-if="showInstall">
        <p class="label">安装到桌面</p>
        <button type="button" class="install" :disabled="installBusy" @click="emit('install')">
          安装到桌面
        </button>
        <p class="hint" :data-install-kind="installKind">{{ installGuide }}</p>
      </template>

      <p class="label">更新说明</p>
      <div class="history-list">
        <version-row
          v-for="group in history"
          :key="group.version"
          :version="group.version"
          :date="group.date"
          :summaries="group.version === buildVersion ? ['当前版本', ...group.summaries] : group.summaries"
        />
        <p v-if="history.length === 0" class="locked">暂时还没有更新说明。</p>
      </div>

      <p v-if="storageMessage" class="warn">{{ storageMessage }}</p>

      <template v-if="!resetConfirming">
        <button type="button" class="danger" data-reset-ask @click="emit('resetAsk')">
          重置本应用数据
        </button>
      </template>
      <div v-else class="confirm">
        <p>只清除本应用在这台设备上的未完成进度、贴纸与设置，不能恢复。</p>
        <div class="row">
          <button type="button" class="ghost" @click="emit('resetCancel')">取消</button>
          <button type="button" class="danger" data-reset-confirm @click="emit('resetConfirm')">
            确认重置
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.settings {
  display: grid;
  gap: 10px;
  padding-bottom: 12px;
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
  font-size: 0.92rem;
  font-weight: 750;
  color: var(--muted);
}

.body,
.history-list,
.update-box {
  display: grid;
  gap: 10px;
}

.label,
.locked,
.warn,
.confirm p,
.hint {
  margin: 0;
}

.label {
  margin-top: 6px;
  font-size: 0.96rem;
  font-weight: 800;
  color: var(--teal-dark);
  letter-spacing: 0.02em;
}

.mastered-entry {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 12px 14px;
  border: 1.8px solid var(--line-paper);
  border-radius: 18px;
  background: linear-gradient(180deg, #fffefb 0%, #eff6f2 100%);
  box-shadow: var(--bevel-paper);
  text-align: left;
}

.mastered-entry:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #bfd3cc;
}

.entry-left {
  display: grid;
  gap: 2px;
}

.entry-title {
  font-size: 1rem;
  font-weight: 800;
  color: var(--ink);
}

.entry-sub {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--muted);
}

.entry-sub.suggest {
  color: var(--vermilion-dark);
}

.entry-sub.focus {
  color: var(--gold-dark);
}

.entry-pill {
  flex-shrink: 0;
  padding: 4px 12px;
  border: 1.5px solid #93c8be;
  border-radius: 999px;
  background: var(--teal-wash);
  color: var(--teal-dark);
  font-size: 0.88rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.back,
.chip,
.danger,
.ghost,
.install {
  min-height: 46px;
  padding: 8px 14px 9px;
  border: 1.8px solid var(--line-paper);
  border-radius: 16px;
  background: linear-gradient(180deg, #fffefb 0%, #f1f7f4 100%);
  box-shadow: var(--bevel-paper);
  font-weight: 800;
  color: var(--ink);
}

.back:active,
.chip:active,
.danger:active,
.ghost:active,
.install:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #bfd3cc;
}

.chip.on {
  border-color: #1f6f64;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.three-col {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.three-col .chip {
  font-size: 0.88rem;
  padding: 8px 6px 9px;
}

.locked {
  padding: 12px 14px;
  border: 1.8px solid var(--line-paper);
  border-radius: 16px;
  background: rgba(252, 251, 246, 0.86);
  box-shadow: 0 2px 8px rgba(34, 62, 58, 0.05);
  font-weight: 700;
  color: var(--muted);
}

.warn,
.confirm p {
  color: var(--vermilion-dark);
  font-weight: 700;
}

.confirm {
  margin-top: 4px;
  padding: 12px 14px;
  border: 1.8px solid rgba(214, 91, 74, 0.45);
  border-radius: 18px;
  background: var(--vermilion-wash);
  box-shadow: 0 3px 10px rgba(214, 91, 74, 0.12);
}

.hint {
  color: var(--muted);
  font-size: 0.86rem;
  font-weight: 650;
  line-height: 1.4;
}

.danger {
  margin-top: 6px;
  width: 100%;
  border-color: #9c3428;
  background: linear-gradient(180deg, #e56d5c 0%, #cc4f3f 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-seal);
}

.confirm .danger {
  margin-top: 0;
}

.install {
  width: 100%;
  border-color: #1f6f64;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  box-shadow: var(--bevel-teal);
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 10px;
}

.update-box {
  padding: 10px;
  border: 1.8px solid var(--line-paper);
  border-radius: 18px;
  background: rgba(252, 251, 246, 0.78);
}
</style>
