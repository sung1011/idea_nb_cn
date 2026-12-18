import { HANZI_BANK } from './hanziBank'
import { TRACE_BANK } from './traceBank'

export type LearnableGroupId = 'trace_basic' | 'tier1' | 'tier2' | 'tier3'

export type LearnableCharItem = {
  id: string
  char: string
  pinyin: string
  word: string
  group: LearnableGroupId
}

export type LearnableGroup = {
  id: LearnableGroupId
  title: string
  subtitle: string
  items: readonly LearnableCharItem[]
}

/** 连续答对达到该次数时，在「已学会的字」里点亮小星星建议家长标记毕业 */
export const SUGGEST_MASTERED_STREAK = 3

const HANZI_ID_SET = new Set(HANZI_BANK.map((item) => item.id))

const TRACE_ONLY_ITEMS: readonly LearnableCharItem[] = TRACE_BANK.filter(
  (entry) => !HANZI_ID_SET.has(entry.id),
).map((entry) => ({
  id: entry.id,
  char: entry.char,
  pinyin: entry.pinyin,
  word: entry.word,
  group: 'trace_basic' as const,
}))

const TIER1_ITEMS: readonly LearnableCharItem[] = HANZI_BANK.filter((e) => e.tier === 1).map(
  (e) => ({
    id: e.id,
    char: e.char,
    pinyin: e.pinyin,
    word: e.word,
    group: 'tier1' as const,
  }),
)

const TIER2_ITEMS: readonly LearnableCharItem[] = HANZI_BANK.filter((e) => e.tier === 2).map(
  (e) => ({
    id: e.id,
    char: e.char,
    pinyin: e.pinyin,
    word: e.word,
    group: 'tier2' as const,
  }),
)

const TIER3_ITEMS: readonly LearnableCharItem[] = HANZI_BANK.filter((e) => e.tier === 3).map(
  (e) => ({
    id: e.id,
    char: e.char,
    pinyin: e.pinyin,
    word: e.word,
    group: 'tier3' as const,
  }),
)

export const LEARNABLE_GROUPS: readonly LearnableGroup[] = [
  {
    id: 'trace_basic',
    title: '🪄 描字基础',
    subtitle: '仅「萤火虫」描字出现',
    items: TRACE_ONLY_ITEMS,
  },
  {
    id: 'tier1',
    title: '🌱 启蒙象形',
    subtitle: '自然与高频象形 24 字',
    items: TIER1_ITEMS,
  },
  {
    id: 'tier2',
    title: '🍎 生活常见',
    subtitle: '动物、果蔬与家人 24 字',
    items: TIER2_ITEMS,
  },
  {
    id: 'tier3',
    title: '🎨 颜色与动作',
    subtitle: '颜色、方位与日常 12 字',
    items: TIER3_ITEMS,
  },
]

export const ALL_LEARNABLE_CHARS: readonly LearnableCharItem[] = [
  ...TRACE_ONLY_ITEMS,
  ...TIER1_ITEMS,
  ...TIER2_ITEMS,
  ...TIER3_ITEMS,
]

const BY_ID = new Map<string, LearnableCharItem>(
  ALL_LEARNABLE_CHARS.map((item) => [item.id, item]),
)

export function isLearnableId(value: unknown): value is string {
  return typeof value === 'string' && BY_ID.has(value)
}

export function getLearnableCharById(id: string): LearnableCharItem | undefined {
  return BY_ID.get(id)
}
