export const STICKER_IDS = [
  'star',
  'rabbit',
  'cat',
  'rocket',
  'dino',
  'strawberry',
  'dog',
  'bear',
  'pig',
  'chick',
  'penguin',
  'panda',
  'fox',
  'whale',
  'octopus',
  'butterfly',
  'ladybug',
  'sunflower',
  'rainbow',
  'moon',
  'cherries',
  'watermelon',
  'icecream',
  'car',
  'sailboat',
  // 国风绘本扩展系列（15 枚，共 40 枚）
  'lotus',
  'bamboo',
  'lantern',
  'koi',
  'crane',
  'deer',
  'plum',
  'fan',
  'kite',
  'umbrella',
  'cloud',
  'mountain',
  'peach',
  'teacup',
  'brush',
] as const

export type StickerId = (typeof STICKER_IDS)[number]

export type StickerMeta = {
  id: StickerId
  name: string
  char: string
  pinyin: string
  wordPinyin: string
}

export const STICKER_POOL_SIZE = STICKER_IDS.length

export const STICKER_META: Record<StickerId, StickerMeta> = {
  star: { id: 'star', name: '小星星', char: '星', pinyin: 'xīng', wordPinyin: 'xiǎo xīng xing' },
  rabbit: { id: 'rabbit', name: '小白兔', char: '兔', pinyin: 'tù', wordPinyin: 'xiǎo bái tù' },
  cat: { id: 'cat', name: '小猫咪', char: '猫', pinyin: 'māo', wordPinyin: 'xiǎo māo mī' },
  rocket: { id: 'rocket', name: '小火箭', char: '火', pinyin: 'huǒ', wordPinyin: 'xiǎo huǒ jiàn' },
  dino: { id: 'dino', name: '小恐龙', char: '龙', pinyin: 'lóng', wordPinyin: 'xiǎo kǒng lóng' },
  strawberry: { id: 'strawberry', name: '红草莓', char: '果', pinyin: 'guǒ', wordPinyin: 'hóng cǎo méi' },
  dog: { id: 'dog', name: '小狗狗', char: '狗', pinyin: 'gǒu', wordPinyin: 'xiǎo gǒu gou' },
  bear: { id: 'bear', name: '小棕熊', char: '熊', pinyin: 'xióng', wordPinyin: 'xiǎo zōng xióng' },
  pig: { id: 'pig', name: '小粉猪', char: '猪', pinyin: 'zhū', wordPinyin: 'xiǎo fěn zhū' },
  chick: { id: 'chick', name: '小黄鸡', char: '鸡', pinyin: 'jī', wordPinyin: 'xiǎo huáng jī' },
  penguin: { id: 'penguin', name: '小企鹅', char: '鹅', pinyin: 'é', wordPinyin: 'xiǎo qǐ é' },
  panda: { id: 'panda', name: '大熊猫', char: '大', pinyin: 'dà', wordPinyin: 'dà xióng māo' },
  fox: { id: 'fox', name: '小狐狸', char: '狐', pinyin: 'hú', wordPinyin: 'xiǎo hú li' },
  whale: { id: 'whale', name: '小蓝鲸', char: '水', pinyin: 'shuǐ', wordPinyin: 'xiǎo lán jīng' },
  octopus: { id: 'octopus', name: '小章鱼', char: '鱼', pinyin: 'yú', wordPinyin: 'xiǎo zhāng yú' },
  butterfly: { id: 'butterfly', name: '花蝴蝶', char: '蝶', pinyin: 'dié', wordPinyin: 'huā hú dié' },
  ladybug: { id: 'ladybug', name: '小瓢虫', char: '虫', pinyin: 'chóng', wordPinyin: 'xiǎo piáo chóng' },
  sunflower: { id: 'sunflower', name: '太阳花', char: '花', pinyin: 'huā', wordPinyin: 'tài yáng huā' },
  rainbow: { id: 'rainbow', name: '七彩虹', char: '虹', pinyin: 'hóng', wordPinyin: 'qī cǎi hóng' },
  moon: { id: 'moon', name: '弯月亮', char: '月', pinyin: 'yuè', wordPinyin: 'wān yuè liang' },
  cherries: { id: 'cherries', name: '红樱桃', char: '红', pinyin: 'hóng', wordPinyin: 'hóng yīng táo' },
  watermelon: { id: 'watermelon', name: '大西瓜', char: '瓜', pinyin: 'guā', wordPinyin: 'dà xī guā' },
  icecream: { id: 'icecream', name: '冰淇淋', char: '冰', pinyin: 'bīng', wordPinyin: 'bīng qí lín' },
  car: { id: 'car', name: '小汽车', char: '车', pinyin: 'chē', wordPinyin: 'xiǎo qì chē' },
  sailboat: { id: 'sailboat', name: '小帆船', char: '船', pinyin: 'chuán', wordPinyin: 'xiǎo fān chuán' },
  lotus: { id: 'lotus', name: '粉荷花', char: '荷', pinyin: 'hé', wordPinyin: 'fěn hé huā' },
  bamboo: { id: 'bamboo', name: '青竹子', char: '竹', pinyin: 'zhú', wordPinyin: 'qīng zhú zi' },
  lantern: { id: 'lantern', name: '红灯笼', char: '灯', pinyin: 'dēng', wordPinyin: 'hóng dēng long' },
  koi: { id: 'koi', name: '锦鲤鱼', char: '鲤', pinyin: 'lǐ', wordPinyin: 'jǐn lǐ yú' },
  crane: { id: 'crane', name: '丹顶鹤', char: '鹤', pinyin: 'hè', wordPinyin: 'dān dǐng hè' },
  deer: { id: 'deer', name: '梅花鹿', char: '鹿', pinyin: 'lù', wordPinyin: 'méi huā lù' },
  plum: { id: 'plum', name: '红梅花', char: '梅', pinyin: 'méi', wordPinyin: 'hóng méi huā' },
  fan: { id: 'fan', name: '小团扇', char: '扇', pinyin: 'shàn', wordPinyin: 'xiǎo tuán shàn' },
  kite: { id: 'kite', name: '小风筝', char: '风', pinyin: 'fēng', wordPinyin: 'xiǎo fēng zheng' },
  umbrella: { id: 'umbrella', name: '油纸伞', char: '伞', pinyin: 'sǎn', wordPinyin: 'yóu zhǐ sǎn' },
  cloud: { id: 'cloud', name: '祥云朵', char: '云', pinyin: 'yún', wordPinyin: 'xiáng yún duǒ' },
  mountain: { id: 'mountain', name: '青绿山', char: '山', pinyin: 'shān', wordPinyin: 'qīng lǜ shān' },
  peach: { id: 'peach', name: '大寿桃', char: '桃', pinyin: 'táo', wordPinyin: 'dà shòu táo' },
  teacup: { id: 'teacup', name: '青瓷杯', char: '杯', pinyin: 'bēi', wordPinyin: 'qīng cí bēi' },
  brush: { id: 'brush', name: '小毛笔', char: '笔', pinyin: 'bǐ', wordPinyin: 'xiǎo máo bǐ' },
}

export type StickerBag = {
  order: StickerId[]
  next: number
}

const STICKER_SET = new Set<string>(STICKER_IDS)

export function isStickerId(value: unknown): value is StickerId {
  return typeof value === 'string' && STICKER_SET.has(value)
}

export function stickerUrl(id: StickerId, baseUrl?: string): string {
  const base = baseUrl ?? (typeof import.meta !== 'undefined' ? import.meta.env.BASE_URL : '/')
  const root = base.endsWith('/') ? base : `${base}/`
  return `${root}stickers/sticker-${id}.svg`
}

export function emptyStickerBag(): StickerBag {
  return { order: [], next: 0 }
}

function unitRng(rng: () => number): number {
  const raw = rng()
  return raw >= 0 && raw < 1 ? raw : 0
}

function shuffleList<T>(items: readonly T[], rng: () => number): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(unitRng(rng) * (i + 1))
    const current = out[i]!
    out[i] = out[j]!
    out[j] = current
  }
  return out
}

export function shuffleStickerIds(rng: () => number): StickerId[] {
  return shuffleList(STICKER_IDS, rng)
}

export function isValidBagOrder(value: unknown): value is StickerId[] {
  if (!Array.isArray(value) || value.length !== STICKER_POOL_SIZE) return false
  const seen = new Set<string>()
  for (const item of value) {
    if (!isStickerId(item) || seen.has(item)) return false
    seen.add(item)
  }
  return seen.size === STICKER_POOL_SIZE
}

export function parseStickerBag(order: unknown, next: unknown): StickerBag {
  if (order == null && next == null) return emptyStickerBag()
  if (!Array.isArray(order) || order.length === 0 || order.length > STICKER_POOL_SIZE) {
    return emptyStickerBag()
  }
  const seen = new Set<StickerId>()
  const parsedOrder: StickerId[] = []
  for (const item of order) {
    if (!isStickerId(item) || seen.has(item)) return emptyStickerBag()
    seen.add(item)
    parsedOrder.push(item)
  }
  if (typeof next !== 'number' || !Number.isInteger(next) || next < 0 || next > parsedOrder.length) {
    return emptyStickerBag()
  }
  // 兼容旧版 25 枚贴纸袋：保留已抽取进度，把新增贴纸顺延到袋尾不重复抽
  if (parsedOrder.length < STICKER_POOL_SIZE) {
    for (const id of STICKER_IDS) {
      if (!seen.has(id)) parsedOrder.push(id)
    }
  }
  return { order: parsedOrder, next }
}

export function parseUnlockedStickers(raw: unknown): StickerId[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<StickerId>()
  const out: StickerId[] = []
  for (const item of raw) {
    if (isStickerId(item) && !seen.has(item)) {
      seen.add(item)
      out.push(item)
    }
  }
  return out
}

export function resolveUnlockedStickers(options: {
  saved?: readonly StickerId[]
  bag?: StickerBag
  activeIds?: readonly (string | undefined)[]
}): StickerId[] {
  const seen = new Set<StickerId>(options.saved ?? [])
  if (options.bag && isValidBagOrder(options.bag.order)) {
    const count = Math.min(STICKER_POOL_SIZE, Math.max(0, options.bag.next))
    for (let i = 0; i < count; i += 1) {
      const id = options.bag.order[i]
      if (id) seen.add(id)
    }
  }
  for (const candidate of options.activeIds ?? []) {
    if (isStickerId(candidate)) seen.add(candidate)
  }
  return STICKER_IDS.filter((id) => seen.has(id))
}

export function dealSticker(
  bag: StickerBag,
  rng: () => number,
  unlocked?: readonly StickerId[],
): { id: StickerId; bag: StickerBag } {
  const live = isValidBagOrder(bag.order) && bag.next >= 0 && bag.next <= STICKER_POOL_SIZE
  if (!live || bag.next >= STICKER_POOL_SIZE) {
    const unlockedSet = new Set(unlocked ?? [])
    const unowned = STICKER_IDS.filter((id) => !unlockedSet.has(id))
    const owned = STICKER_IDS.filter((id) => unlockedSet.has(id))
    const order =
      unowned.length > 0 && owned.length > 0
        ? [...shuffleList(unowned, rng), ...shuffleList(owned, rng)]
        : shuffleStickerIds(rng)
    return { id: order[0]!, bag: { order, next: 1 } }
  }
  return { id: bag.order[bag.next]!, bag: { order: bag.order.slice(), next: bag.next + 1 } }
}
