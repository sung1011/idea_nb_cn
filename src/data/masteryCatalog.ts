import { HANZI_BANK } from './hanziBank'
import { TRACE_BANK } from './traceBank'

export type LearnableGroupId =
  | 'trace_basic'
  | 'tier1'
  | 'tier2'
  | 'tier3'
  | 'tier4'
  | 'tier5'
  | 'tier6'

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

function itemsForTier(
  tier: 1 | 2 | 3 | 4 | 5 | 6,
  group: Exclude<LearnableGroupId, 'trace_basic'>,
): readonly LearnableCharItem[] {
  return HANZI_BANK.filter((e) => e.tier === tier).map((e) => ({
    id: e.id,
    char: e.char,
    pinyin: e.pinyin,
    word: e.word,
    group,
  }))
}

const TIER1_ITEMS = itemsForTier(1, 'tier1')
const TIER2_ITEMS = itemsForTier(2, 'tier2')
const TIER3_ITEMS = itemsForTier(3, 'tier3')
const TIER4_ITEMS = itemsForTier(4, 'tier4')
const TIER5_ITEMS = itemsForTier(5, 'tier5')
const TIER6_ITEMS = itemsForTier(6, 'tier6')

export const LEARNABLE_GROUPS: readonly LearnableGroup[] = [
  {
    id: 'trace_basic',
    title: '🪄 描字数字',
    subtitle: '一至十共 10 字，仅「萤火虫」描字出现',
    items: TRACE_ONLY_ITEMS,
  },
  {
    id: 'tier1',
    title: '🌱 第 1 册 · 启蒙象形',
    subtitle: '自然与高频象形 24 字',
    items: TIER1_ITEMS,
  },
  {
    id: 'tier2',
    title: '🍎 第 2 册 · 生活常见',
    subtitle: '动物、果蔬与家人 24 字',
    items: TIER2_ITEMS,
  },
  {
    id: 'tier3',
    title: '🎨 第 3 册 · 颜色动作',
    subtitle: '颜色、方位与日常 12 字',
    items: TIER3_ITEMS,
  },
  {
    id: 'tier4',
    title: '👨‍👩‍👧 第 4 册 · 家人身体',
    subtitle: '家人称呼、五官与动作 30 字',
    items: TIER4_ITEMS,
  },
  {
    id: 'tier5',
    title: '🌿 第 5 册 · 四季自然',
    subtitle: '春夏秋冬、山水与草木 30 字',
    items: TIER5_ITEMS,
  },
  {
    id: 'tier6',
    title: '🐼 第 6 册 · 动物器物',
    subtitle: '动物园伙伴与生活学习 30 字',
    items: TIER6_ITEMS,
  },
]

export const ALL_LEARNABLE_CHARS: readonly LearnableCharItem[] = [
  ...TRACE_ONLY_ITEMS,
  ...TIER1_ITEMS,
  ...TIER2_ITEMS,
  ...TIER3_ITEMS,
  ...TIER4_ITEMS,
  ...TIER5_ITEMS,
  ...TIER6_ITEMS,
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
