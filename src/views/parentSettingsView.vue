<script setup lang="ts">
import { computed, ref } from 'vue'
import versionRow from '../components/versionRow.vue'
import { BANK_SCOPE_OPTIONS, getHanziById, type BankScope } from '../data/hanziBank'
import { getLearnableCharById } from '../data/masteryCatalog'
import type { VersionGroup } from '../logic/appVersion'
import type { InstallKind } from '../logic/installPrompt'
import { precacheScopeAudio } from '../logic/offlineAudioCache'
import { REST_BREAK_SECONDS, REST_MINUTE_OPTIONS, restMinutesLabel, type RestMinutes } from '../logic/restReminder'
import { reviewCapForRound, SRS_INTERVAL_DAYS, type SrsStats } from '../logic/spacedReview'
import { formatWeeklyReportText, type WeeklyReportSummary } from '../logic/weeklyReport'
import type { RoundSizeOption } from '../storage/appStorage'

const props = defineProps<{
  showPinyin: boolean
  soundEnabled: boolean
  voiceLabel?: string
  bankScope: BankScope
  roundSize: RoundSizeOption
  restMinutes?: RestMinutes
  playedMinutes?: number
  masteredCount: number
  focusCount: number
  totalLearnableCount: number
  suggestedCount: number
  reviewIds: readonly string[]
  reviewStats?: SrsStats
  dueReviewIds?: readonly string[]
  weeklyReport?: WeeklyReportSummary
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
  exportBackup: () => string
  importBackup: (raw: string) => { ok: boolean; message: string }
}>()

const emit = defineEmits<{
  close: []
  pinyin: [enabled: boolean]
  sound: [enabled: boolean]
  testAudio: []
  scope: [scope: BankScope]
  roundSize: [size: RoundSizeOption]
  restMinutes: [minutes: RestMinutes]
  openMastered: []
  focusTricky: [ids: readonly string[]]
  resetAsk: []
  resetCancel: []
  resetConfirm: []
  update: []
  install: []
}>()

const trickyEntries = computed(() =>
  props.reviewIds
    .slice(0, 5)
    .map((id) => getHanziById(id))
    .filter((entry): entry is NonNullable<typeof entry> => entry !== undefined),
)

const dueEntries = computed(() =>
  (props.dueReviewIds ?? [])
    .slice(0, 12)
    .map((id) => getLearnableCharById(id))
    .filter((entry): entry is NonNullable<typeof entry> => entry !== undefined),
)
const dueMore = computed(() => Math.max(0, (props.dueReviewIds?.length ?? 0) - dueEntries.value.length))
const intervalText = SRS_INTERVAL_DAYS.slice(1).join('→')
const roundReviewCap = computed(() => reviewCapForRound(props.roundSize))

const trickyNote = ref('')
const weeklyText = ref('')
const weeklyMsg = ref('')
const weeklyFocusNote = ref('')
const precacheBusy = ref(false)
const precacheStatus = ref('')

const backupCode = ref('')
const restoreInput = ref('')
const backupMsg = ref('')
const backupMsgOk = ref(true)

function onFocusTricky() {
  const ids = trickyEntries.value.map((e) => e.id)
  if (ids.length === 0) return
  emit('focusTricky', ids)
  trickyNote.value = `已把 ${trickyEntries.value.map((e) => e.char).join('、')} 加入今日重点！`
}

function onFocusWeeklyWrong() {
  const items = props.weeklyReport?.topWrong ?? []
  if (items.length === 0) return
  emit(
    'focusTricky',
    items.map((item) => item.id),
  )
  weeklyFocusNote.value = `已把 ${items.map((item) => item.char).join('、')} 设为今日重点！`
}

async function onCopyWeeklyReport() {
  if (!props.weeklyReport) return
  const text = formatWeeklyReportText(props.weeklyReport)
  weeklyText.value = text
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      weeklyMsg.value = '✅ 已复制本周文字简报，可直接粘贴到微信或备忘录。'
      return
    }
  } catch {
    // fallback below
  }
  weeklyMsg.value = '✅ 简报已生成，长按下方文本框全选复制即可分享。'
}

async function onPrecacheAudio() {
  if (precacheBusy.value) return
  precacheBusy.value = true
  precacheStatus.value = '正在准备离线缓存本册语音...'
  try {
    const res = await precacheScopeAudio({
      scope: props.bankScope,
      onProgress: ({ done, total }) => {
        precacheStatus.value = `正在缓存本册语音 ${done} / ${total}...`
      },
    })
    if (res.ok) {
      precacheStatus.value = `✅ 已离线缓存 ${res.cached} / ${res.total} 条女声语音，断网也能听！`
    } else {
      precacheStatus.value = '当前浏览器不支持离线语音缓存，联网时会自动播放女声。'
    }
  } catch {
    precacheStatus.value = '缓存未完成，请保持联网稍后再试。'
  } finally {
    precacheBusy.value = false
  }
}

async function onExportBackup() {
  const code = props.exportBackup()
  backupCode.value = code
  backupMsgOk.value = true
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code)
      backupMsg.value = '✅ 已复制备份码，可发到微信收藏或备忘录保存。'
      return
    }
  } catch {
    // fallback below
  }
  backupMsg.value = '✅ 备份码已生成，长按下方文本框全选复制即可保存。'
}

function onImportBackup() {
  const res = props.importBackup(restoreInput.value)
  backupMsgOk.value = res.ok
  backupMsg.value = res.ok ? `✅ ${res.message}` : res.message
  if (res.ok) {
    restoreInput.value = ''
  }
}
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
            ⭐ 有 {{ suggestedCount }} 个字连对 3 次或已长期记牢，可标记毕业
          </span>
          <span v-else class="entry-sub">支持搜字、按册批量毕业或挑重点字优先练</span>
        </span>
        <span class="entry-pill" data-mastered-summary>
          {{ masteredCount }} / {{ totalLearnableCount }} ›
        </span>
      </button>

      <!-- 家长周报（近 7 天学习小结） -->
      <div v-if="weeklyReport" class="weekly-card" data-weekly-report>
        <div class="tricky-head">
          <span class="tricky-title">📊 本周学习周报</span>
          <span class="weekly-range-pill" data-weekly-range>{{ weeklyReport.rangeLabel }}</span>
        </div>

        <div class="srs-stats">
          <span class="srs-stat weekly-stat">
            <strong data-weekly-new>{{ weeklyReport.newCount }}</strong>
            新认字
          </span>
          <span class="srs-stat weekly-stat">
            <strong data-weekly-reviews>{{ weeklyReport.reviewCount }}</strong>
            复习次数
          </span>
          <span class="srs-stat weekly-stat">
            <strong data-weekly-streak>{{ weeklyReport.streakDays }} 天</strong>
            连续打卡
          </span>
        </div>

        <div class="weekly-days" aria-label="近 7 天打卡与学习记录">
          <div
            v-for="dot in weeklyReport.dailyDots"
            :key="dot.day"
            class="weekly-day"
            :class="{ stamped: dot.stamped, active: !dot.stamped && dot.active }"
          >
            <span class="weekly-mark" aria-hidden="true">
              {{ dot.stamped ? '印' : dot.active ? '✓' : '·' }}
            </span>
            <span class="weekly-day-label">{{ dot.label }}</span>
          </div>
        </div>

        <p v-if="weeklyReport.newChars.length > 0" class="weekly-new-line" data-weekly-new-chars>
          ✨ 本周新认：{{ weeklyReport.newChars.slice(0, 10).join('、')
          }}<template v-if="weeklyReport.newChars.length > 10"> 等 {{ weeklyReport.newCount }} 字</template>
        </p>

        <div class="weekly-wrong-block" data-weekly-wrong>
          <div class="tricky-head">
            <span class="weekly-sub-title">🧭 最易错字 Top5</span>
            <button
              v-if="weeklyReport.topWrong.length > 0"
              type="button"
              class="mini-btn"
              data-weekly-focus-btn
              @click="onFocusWeeklyWrong"
            >
              📌 设为重点
            </button>
          </div>
          <div v-if="weeklyReport.topWrong.length > 0" class="tricky-chips">
            <span v-for="item in weeklyReport.topWrong" :key="item.id" class="tricky-chip">
              <strong>{{ item.char }}</strong>
              <span>{{ item.word }}</span>
              <small class="wrong-count">×{{ item.count }}</small>
            </span>
          </div>
          <p v-else class="hint">近 7 天暂无易错字，表现很棒！</p>
          <p v-if="weeklyFocusNote" class="hint ok-msg">{{ weeklyFocusNote }}</p>
        </div>

        <button type="button" class="chip weekly-copy-btn" data-weekly-copy @click="onCopyWeeklyReport">
          📋 一键复制本周文字简报
        </button>
        <p v-if="weeklyMsg" class="hint ok-msg" data-weekly-msg>{{ weeklyMsg }}</p>
        <textarea
          v-if="weeklyText"
          :value="weeklyText"
          readonly
          rows="5"
          class="backup-field weekly-preview"
          aria-label="本周学习文字简报"
          data-weekly-output
        />
      </div>

      <!-- 最近易错字学习小结 -->
      <div v-if="trickyEntries.length > 0" class="tricky-card" data-tricky-card>
        <div class="tricky-head">
          <span class="tricky-title">🧭 最近容易卡壳的字</span>
          <button
            type="button"
            class="mini-btn"
            data-focus-tricky-btn
            @click="onFocusTricky"
          >
            📌 设为今日重点
          </button>
        </div>
        <div class="tricky-chips">
          <span v-for="item in trickyEntries" :key="item.id" class="tricky-chip">
            <strong>{{ item.char }}</strong>
            <span>{{ item.word }}</span>
          </span>
        </div>
        <p v-if="trickyNote" class="hint ok-msg">{{ trickyNote }}</p>
      </div>

      <!-- 遗忘曲线复习计划 -->
      <div class="srs-card" data-srs-card>
        <div class="tricky-head">
          <span class="tricky-title">🔁 遗忘曲线复习</span>
          <span class="srs-due-pill" :class="{ zero: (reviewStats?.due ?? 0) === 0 }" data-srs-due>
            今天待复习 {{ reviewStats?.due ?? 0 }} 字
          </span>
        </div>
        <div class="srs-stats">
          <span class="srs-stat"><strong data-srs-learning>{{ reviewStats?.learning ?? 0 }}</strong>记忆中</span>
          <span class="srs-stat"><strong data-srs-longterm>{{ reviewStats?.longTerm ?? 0 }}</strong>长期记牢</span>
          <span class="srs-stat"><strong>{{ reviewStats?.tomorrow ?? 0 }}</strong>明天到期</span>
        </div>
        <div v-if="dueEntries.length > 0" class="tricky-chips" data-srs-due-chips>
          <span v-for="item in dueEntries" :key="item.id" class="srs-chip">
            <strong>{{ item.char }}</strong>
            <span>{{ item.word }}</span>
          </span>
          <span v-if="dueMore > 0" class="srs-chip more">+{{ dueMore }}</span>
        </div>
        <p class="hint">
          答对的字按 {{ intervalText }} 天自动安排复习，每局最多 {{ roundReviewCap }} 道留给到期字，答错会回到当天重练；扛过 7 天间隔即「长期记牢」，会出现在毕业建议里。
        </p>
      </div>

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
        {{ BANK_SCOPE_OPTIONS.find((o) => o.id === bankScope)?.note ?? '' }}；作用于之后新开的挖沙宝、钓字鱼、逛超市与小画书。
      </p>

      <p class="label">单局题量</p>
      <div class="two-col" role="radiogroup" aria-label="单局题量" data-round-size-toggle>
        <button
          type="button"
          class="chip"
          :class="{ on: roundSize === 5 }"
          :aria-pressed="roundSize === 5"
          data-round-size="5"
          @click="emit('roundSize', 5)"
        >
          5 题短局（2 分钟）
        </button>
        <button
          type="button"
          class="chip"
          :class="{ on: roundSize === 10 }"
          :aria-pressed="roundSize === 10"
          data-round-size="10"
          @click="emit('roundSize', 10)"
        >
          10 题标准局
        </button>
      </div>
      <p class="hint">睡前或外出碎片时间推荐 5 题短局，完成后照常领贴纸。</p>

      <p class="label">护眼休息提醒</p>
      <div class="four-col" role="radiogroup" aria-label="护眼休息提醒" data-rest-toggle>
        <button
          v-for="minutes in REST_MINUTE_OPTIONS"
          :key="minutes"
          type="button"
          class="chip"
          :class="{ on: (restMinutes ?? 15) === minutes }"
          :aria-pressed="(restMinutes ?? 15) === minutes"
          :data-rest-option="minutes"
          @click="emit('restMinutes', minutes)"
        >
          {{ restMinutesLabel(minutes) }}
        </button>
      </div>
      <p class="hint" data-rest-hint>
        <template v-if="(restMinutes ?? 15) > 0">
          累计玩满 {{ restMinutes ?? 15 }} 分钟，自动弹出 {{ REST_BREAK_SECONDS }} 秒「看远方」休息（20-20-20 护眼法），离开 5 分钟以上自动重新计时。本次已玩约 {{ playedMinutes ?? 0 }} 分钟。
        </template>
        <template v-else>已关闭护眼提醒，建议学龄前孩子单次屏幕时间不超过 15–20 分钟。</template>
      </p>

      <p class="label">音效、朗读与离线语音</p>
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
      <div class="two-col">
        <button type="button" class="chip" data-test-audio @click="emit('testAudio')">
          🔊 测试声音
        </button>
        <button
          type="button"
          class="chip"
          :disabled="precacheBusy"
          data-precache-audio
          @click="onPrecacheAudio"
        >
          {{ precacheBusy ? '缓存中...' : '📥 离线存本册语音' }}
        </button>
      </div>
      <p v-if="precacheStatus" class="hint ok-msg" data-precache-status>{{ precacheStatus }}</p>
      <p v-if="voiceLabel" class="hint">当前朗读语音：{{ voiceLabel }}（手机端如无声请检查侧边静音键）</p>

      <p class="label">跨设备进度备份</p>
      <div class="backup-box" data-backup-section>
        <p class="hint">换手机/iPad 或清浏览器前，可复制备份码保存已学会字与贴纸册。</p>
        <button type="button" class="chip" data-backup-export @click="onExportBackup">
          📋 生成并复制备份码
        </button>
        <textarea
          v-if="backupCode"
          :value="backupCode"
          readonly
          rows="2"
          class="backup-field"
          aria-label="已生成的备份码"
          data-backup-output
        />
        <div class="backup-import-row">
          <input
            v-model="restoreInput"
            type="text"
            class="backup-input"
            placeholder="粘贴 YQR1:... 备份码"
            aria-label="输入备份码"
            data-backup-input
          />
          <button type="button" class="mini-btn" data-backup-import @click="onImportBackup">
            📥 恢复
          </button>
        </div>
        <p v-if="backupMsg" class="hint" :class="backupMsgOk ? 'ok-msg' : 'warn'" data-backup-msg>
          {{ backupMsg }}
        </p>
      </div>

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

.four-col {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.four-col .chip {
  font-size: 0.84rem;
  padding: 8px 4px 9px;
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

.tricky-card,
.backup-box {
  display: grid;
  gap: 8px;
  padding: 11px 12px;
  border: 1.8px solid var(--line-paper);
  border-radius: 18px;
  background: rgba(255, 254, 251, 0.88);
}

.tricky-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tricky-title {
  font-size: 0.9rem;
  font-weight: 800;
  color: var(--ink);
}

.tricky-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tricky-chip {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 4px 9px;
  border: 1.4px solid rgba(214, 91, 74, 0.35);
  border-radius: 999px;
  background: var(--vermilion-wash);
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--vermilion-dark);
}

.srs-card {
  display: grid;
  gap: 8px;
  margin-top: 8px;
  padding: 11px 12px;
  border: 1.8px solid var(--line-paper);
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(255, 254, 251, 0.92) 0%, rgba(225, 243, 239, 0.7) 100%);
}

.srs-due-pill {
  flex-shrink: 0;
  padding: 4px 11px;
  border-radius: 999px;
  background: var(--teal);
  font-size: 0.8rem;
  font-weight: 800;
  color: #fffdf8;
}

.srs-due-pill.zero {
  background: var(--celadon-soft);
  color: var(--teal-dark);
}

.srs-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.srs-stat {
  display: grid;
  justify-items: center;
  gap: 1px;
  padding: 6px 4px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.75);
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--muted);
}

.srs-stat strong {
  font-size: 1.15rem;
  font-weight: 900;
  color: var(--teal-dark);
  font-variant-numeric: tabular-nums;
}

.srs-chip {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 4px 9px;
  border: 1.4px solid rgba(47, 139, 126, 0.35);
  border-radius: 999px;
  background: var(--teal-wash);
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--teal-dark);
}

.srs-chip strong {
  font-family: var(--font-hanzi);
  font-size: 0.98rem;
}

.srs-chip.more {
  color: var(--muted);
}

.tricky-chip strong {
  font-family: var(--font-hanzi);
  font-size: 0.98rem;
}

.mini-btn {
  flex-shrink: 0;
  min-height: 36px;
  padding: 5px 12px;
  border: 1.6px solid #1f6f64;
  border-radius: 999px;
  background: linear-gradient(180deg, #43a496 0%, #2b8679 100%);
  color: #fffdf8;
  font-size: 0.82rem;
  font-weight: 800;
  white-space: nowrap;
}

.mini-btn:active {
  transform: scale(0.96);
}

.backup-field {
  width: 100%;
  padding: 8px 10px;
  border: 1.5px solid #93c8be;
  border-radius: 12px;
  background: #f6fbf9;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.74rem;
  color: var(--teal-dark);
  resize: none;
  word-break: break-all;
}

.backup-import-row {
  display: flex;
  align-items: center;
  gap: 7px;
}

.backup-input {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  padding: 6px 11px;
  border: 1.6px solid var(--line-paper);
  border-radius: 14px;
  background: #fffefb;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--ink);
}

.backup-input:focus {
  outline: none;
  border-color: var(--teal);
}

.ok-msg {
  color: var(--teal-dark);
  font-weight: 750;
}

.weekly-card {
  display: grid;
  gap: 9px;
  padding: 12px;
  border: 1.8px solid rgba(196, 154, 72, 0.42);
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(255, 253, 246, 0.96) 0%, rgba(251, 243, 224, 0.72) 100%);
}

.weekly-range-pill {
  flex-shrink: 0;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1.2px solid rgba(182, 134, 46, 0.35);
  background: rgba(255, 252, 242, 0.9);
  font-size: 0.76rem;
  font-weight: 800;
  color: var(--gold-dark);
  font-variant-numeric: tabular-nums;
}

.weekly-stat strong {
  color: var(--ink);
}

.weekly-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
}

.weekly-day {
  display: grid;
  justify-items: center;
  gap: 3px;
  padding: 5px 2px;
  border-radius: 11px;
  border: 1.2px dashed rgba(114, 136, 131, 0.28);
  background: rgba(255, 255, 255, 0.58);
}

.weekly-day.active {
  border-style: solid;
  border-color: rgba(47, 139, 126, 0.38);
  background: rgba(226, 244, 240, 0.75);
}

.weekly-day.stamped {
  border-style: solid;
  border-color: rgba(214, 91, 74, 0.45);
  background: var(--vermilion-wash);
}

.weekly-mark {
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 800;
  color: var(--muted);
}

.weekly-day.active .weekly-mark {
  color: var(--teal-dark);
}

.weekly-day.stamped .weekly-mark {
  background: linear-gradient(155deg, #e56a58 0%, #c84b3b 100%);
  color: #fffdf8;
  font-family: var(--font-hanzi);
  font-size: 0.76rem;
}

.weekly-day-label {
  font-size: 0.62rem;
  font-weight: 750;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.weekly-new-line {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 750;
  color: var(--ink);
  line-height: 1.4;
}

.weekly-wrong-block {
  display: grid;
  gap: 6px;
  padding-top: 6px;
  border-top: 1.2px dashed rgba(182, 134, 46, 0.28);
}

.weekly-sub-title {
  font-size: 0.84rem;
  font-weight: 800;
  color: var(--ink);
}

.wrong-count {
  font-size: 0.72rem;
  font-weight: 900;
  color: var(--vermilion-dark);
  font-variant-numeric: tabular-nums;
}

.weekly-copy-btn {
  width: 100%;
  border-color: rgba(47, 139, 126, 0.55);
  background: linear-gradient(180deg, #fffefb 0%, #e7f4f1 100%);
  color: var(--teal-dark);
}

.weekly-preview {
  font-family: inherit;
  font-size: 0.78rem;
  line-height: 1.48;
  word-break: break-word;
  white-space: pre-wrap;
}
</style>
