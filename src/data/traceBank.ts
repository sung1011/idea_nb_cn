import { TRACE_BANK_EXTRA } from './traceBankExtra'

export type TracePoint = readonly [number, number]

export type TraceStroke = {
  /** 标准笔画名称，如 横、竖、撇、捺、横折、竖钩、点 */
  name: string
  /** 归一化 0..100 SVG 坐标折线点列 */
  points: readonly TracePoint[]
}

export type TraceEntry = {
  id: string
  char: string
  pinyin: string
  word: string
  spokenCue: string
  artHanziId?: string
  strokes: readonly TraceStroke[]
}

const BASE_TRACE_BANK: readonly TraceEntry[] = [
  {
    id: 'yi',
    char: '一',
    pinyin: 'yī',
    word: '一个',
    spokenCue: '一个的，一',
    strokes: [{ name: '横', points: [[16, 51], [84, 49]] }],
  },
  {
    id: 'er',
    char: '二',
    pinyin: 'èr',
    word: '二月',
    spokenCue: '二月的，二',
    strokes: [
      { name: '横', points: [[28, 34], [72, 33]] },
      { name: '横', points: [[16, 68], [84, 67]] },
    ],
  },
  {
    id: 'san',
    char: '三',
    pinyin: 'sān',
    word: '三个',
    spokenCue: '三个的，三',
    strokes: [
      { name: '横', points: [[26, 26], [74, 25]] },
      { name: '横', points: [[31, 50], [69, 49]] },
      { name: '横', points: [[16, 75], [84, 74]] },
    ],
  },
  {
    id: 'shi_ten',
    char: '十',
    pinyin: 'shí',
    word: '十个',
    spokenCue: '十个的，十',
    strokes: [
      { name: '横', points: [[16, 46], [84, 45]] },
      { name: '竖', points: [[50, 16], [50, 86]] },
    ],
  },
  {
    id: 'ren',
    char: '人',
    pinyin: 'rén',
    word: '大人',
    spokenCue: '大人的，人',
    artHanziId: 'ren',
    strokes: [
      { name: '撇', points: [[52, 16], [47, 42], [35, 65], [18, 84]] },
      { name: '捺', points: [[46, 45], [58, 63], [70, 76], [84, 84]] },
    ],
  },
  {
    id: 'da',
    char: '大',
    pinyin: 'dà',
    word: '大小',
    spokenCue: '大小的，大',
    artHanziId: 'da',
    strokes: [
      { name: '横', points: [[20, 42], [80, 41]] },
      { name: '撇', points: [[50, 16], [48, 44], [37, 68], [18, 84]] },
      { name: '捺', points: [[49, 44], [61, 64], [73, 77], [85, 84]] },
    ],
  },
  {
    id: 'mu_wood',
    char: '木',
    pinyin: 'mù',
    word: '木头',
    spokenCue: '木头的，木',
    artHanziId: 'mu_wood',
    strokes: [
      { name: '横', points: [[20, 38], [80, 37]] },
      { name: '竖', points: [[50, 15], [50, 86]] },
      { name: '撇', points: [[49, 39], [39, 57], [28, 70], [17, 78]] },
      { name: '捺', points: [[51, 39], [61, 57], [72, 70], [84, 78]] },
    ],
  },
  {
    id: 'kou',
    char: '口',
    pinyin: 'kǒu',
    word: '嘴巴',
    spokenCue: '嘴巴的，口',
    artHanziId: 'kou',
    strokes: [
      { name: '竖', points: [[24, 28], [28, 74]] },
      { name: '横折', points: [[24, 28], [76, 28], [72, 74]] },
      { name: '横', points: [[28, 72], [72, 72]] },
    ],
  },
  {
    id: 'ri',
    char: '日',
    pinyin: 'rì',
    word: '太阳',
    spokenCue: '太阳的，日',
    artHanziId: 'ri',
    strokes: [
      { name: '竖', points: [[29, 18], [29, 82]] },
      { name: '横折', points: [[29, 18], [71, 18], [71, 82]] },
      { name: '横', points: [[30, 49], [70, 49]] },
      { name: '横', points: [[29, 80], [71, 80]] },
    ],
  },
  {
    id: 'yue',
    char: '月',
    pinyin: 'yuè',
    word: '月亮',
    spokenCue: '月亮的，月',
    artHanziId: 'yue',
    strokes: [
      { name: '竖撇', points: [[32, 18], [32, 54], [28, 72], [20, 85]] },
      { name: '横折钩', points: [[32, 19], [72, 19], [72, 82], [62, 76]] },
      { name: '横', points: [[33, 41], [71, 40]] },
      { name: '横', points: [[32, 59], [71, 58]] },
    ],
  },
  {
    id: 'shan',
    char: '山',
    pinyin: 'shān',
    word: '大山',
    spokenCue: '大山的，山',
    artHanziId: 'shan',
    strokes: [
      { name: '竖', points: [[50, 16], [50, 78]] },
      { name: '竖折', points: [[22, 42], [22, 79], [78, 78]] },
      { name: '竖', points: [[78, 40], [78, 83]] },
    ],
  },
  {
    id: 'shui',
    char: '水',
    pinyin: 'shuǐ',
    word: '流水',
    spokenCue: '流水的，水',
    artHanziId: 'shui',
    strokes: [
      { name: '竖钩', points: [[50, 14], [50, 83], [40, 75]] },
      { name: '横撇', points: [[18, 43], [38, 42], [30, 62], [17, 77]] },
      { name: '撇', points: [[80, 30], [67, 41], [54, 49]] },
      { name: '捺', points: [[52, 46], [62, 62], [74, 74], [86, 82]] },
    ],
  },
  {
    id: 'huo',
    char: '火',
    pinyin: 'huǒ',
    word: '火苗',
    spokenCue: '火苗的，火',
    artHanziId: 'huo',
    strokes: [
      { name: '点', points: [[22, 36], [28, 48]] },
      { name: '撇', points: [[80, 32], [69, 43], [58, 52]] },
      { name: '撇', points: [[50, 16], [49, 44], [38, 67], [18, 84]] },
      { name: '捺', points: [[49, 47], [60, 65], [73, 77], [86, 84]] },
    ],
  },
  {
    id: 'tu_earth',
    char: '土',
    pinyin: 'tǔ',
    word: '泥土',
    spokenCue: '泥土的，土',
    artHanziId: 'tu_earth',
    strokes: [
      { name: '横', points: [[28, 45], [72, 44]] },
      { name: '竖', points: [[50, 16], [50, 80]] },
      { name: '横', points: [[16, 80], [84, 79]] },
    ],
  },
  {
    id: 'shang',
    char: '上',
    pinyin: 'shàng',
    word: '上面',
    spokenCue: '上面的，上',
    artHanziId: 'shang',
    strokes: [
      { name: '竖', points: [[48, 16], [48, 79]] },
      { name: '横', points: [[48, 46], [78, 45]] },
      { name: '横', points: [[16, 79], [84, 78]] },
    ],
  },
  {
    id: 'xia',
    char: '下',
    pinyin: 'xià',
    word: '下面',
    spokenCue: '下面的，下',
    artHanziId: 'xia',
    strokes: [
      { name: '横', points: [[16, 22], [84, 21]] },
      { name: '竖', points: [[48, 22], [48, 85]] },
      { name: '点', points: [[53, 42], [65, 50]] },
    ],
  },
]

export const TRACE_BANK: readonly TraceEntry[] = [...BASE_TRACE_BANK, ...TRACE_BANK_EXTRA]

const BY_ID = new Map<string, TraceEntry>(TRACE_BANK.map((entry) => [entry.id, entry]))

export function getTraceById(id: string): TraceEntry | undefined {
  return BY_ID.get(id)
}
