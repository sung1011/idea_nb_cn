import { STORY_SENTENCES_EXTRA } from './storySentencesExtra'

export type StoryToken = {
  char: string
  pinyin: string
  /** 若该字在 HANZI_BANK 中则关联其 ID，可供点读与出题挖空 */
  hanziId?: string
}

export type StorySentence = {
  id: string
  theme: 'animal' | 'nature' | 'family' | 'season'
  /** 绘本场景双插图（均来自 HANZI_BANK ID） */
  artIds: readonly [string, string]
  tokens: readonly StoryToken[]
  /** 默认挖空的字索引（对应带 hanziId 的字） */
  defaultBlankIndex: number
  /** 整句朗读文本 */
  spokenFull: string
}

const STORY_SENTENCES_BASE: readonly StorySentence[] = [
  // ===== 动物小故事 =====
  {
    id: 'cat_fish',
    theme: 'animal',
    artIds: ['mao', 'yu_fish'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '猫', pinyin: 'māo', hanziId: 'mao' },
      { char: '爱', pinyin: 'ài', hanziId: 'ai' },
      { char: '吃', pinyin: 'chī', hanziId: 'chi' },
      { char: '鱼', pinyin: 'yú', hanziId: 'yu_fish' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小猫爱吃鱼',
  },
  {
    id: 'dog_door',
    theme: 'animal',
    artIds: ['gou', 'men'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '狗', pinyin: 'gǒu', hanziId: 'gou' },
      { char: '看', pinyin: 'kān', hanziId: 'kan' },
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '门', pinyin: 'mén', hanziId: 'men' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小狗看大门',
  },
  {
    id: 'rabbit_melon',
    theme: 'animal',
    artIds: ['tu_rabbit', 'gua'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '兔', pinyin: 'tù', hanziId: 'tu_rabbit' },
      { char: '吃', pinyin: 'chī', hanziId: 'chi' },
      { char: '西', pinyin: 'xī' },
      { char: '瓜', pinyin: 'guā', hanziId: 'gua' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小兔吃西瓜',
  },
  {
    id: 'cow_grass',
    theme: 'animal',
    artIds: ['niu', 'cao'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '牛', pinyin: 'niú', hanziId: 'niu' },
      { char: '吃', pinyin: 'chī', hanziId: 'chi' },
      { char: '青', pinyin: 'qīng' },
      { char: '草', pinyin: 'cǎo', hanziId: 'cao' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小牛吃青草',
  },
  {
    id: 'sheep_hill',
    theme: 'animal',
    artIds: ['yang', 'shan'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '羊', pinyin: 'yáng', hanziId: 'yang' },
      { char: '上', pinyin: 'shàng', hanziId: 'shang' },
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '山', pinyin: 'shān', hanziId: 'shan' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小羊上大山',
  },
  {
    id: 'bear_fruit',
    theme: 'animal',
    artIds: ['xiong', 'guo'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '熊', pinyin: 'xióng', hanziId: 'xiong' },
      { char: '爱', pinyin: 'ài', hanziId: 'ai' },
      { char: '水', pinyin: 'shuǐ', hanziId: 'shui' },
      { char: '果', pinyin: 'guǒ', hanziId: 'guo' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小熊爱水果',
  },
  {
    id: 'horse_run',
    theme: 'animal',
    artIds: ['ma_horse', 'pao'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '马', pinyin: 'mǎ', hanziId: 'ma_horse' },
      { char: '快', pinyin: 'kuài' },
      { char: '快', pinyin: 'kuài' },
      { char: '跑', pinyin: 'pǎo', hanziId: 'pao' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小马快快跑',
  },
  {
    id: 'bird_tree',
    theme: 'animal',
    artIds: ['niao', 'shu_tree'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '鸟', pinyin: 'niǎo', hanziId: 'niao' },
      { char: '上', pinyin: 'shàng', hanziId: 'shang' },
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '树', pinyin: 'shù', hanziId: 'shu_tree' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小鸟上大树',
  },
  {
    id: 'frog_water',
    theme: 'animal',
    artIds: ['wa', 'shui'],
    tokens: [
      { char: '青', pinyin: 'qīng' },
      { char: '蛙', pinyin: 'wā', hanziId: 'wa' },
      { char: '跳', pinyin: 'tiào', hanziId: 'tiao' },
      { char: '下', pinyin: 'xià', hanziId: 'xia' },
      { char: '水', pinyin: 'shuǐ', hanziId: 'shui' },
    ],
    defaultBlankIndex: 1,
    spokenFull: '青蛙跳下水',
  },
  {
    id: 'duck_river',
    theme: 'animal',
    artIds: ['ya_duck', 'he_river'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '鸭', pinyin: 'yā', hanziId: 'ya_duck' },
      { char: '下', pinyin: 'xià', hanziId: 'xia' },
      { char: '河', pinyin: 'hé', hanziId: 'he_river' },
      { char: '水', pinyin: 'shuǐ', hanziId: 'shui' },
    ],
    defaultBlankIndex: 1,
    spokenFull: '小鸭下河水',
  },
  {
    id: 'monkey_peach',
    theme: 'animal',
    artIds: ['hou', 'tao'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '猴', pinyin: 'hóu', hanziId: 'hou' },
      { char: '吃', pinyin: 'chī', hanziId: 'chi' },
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '桃', pinyin: 'táo', hanziId: 'tao' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小猴吃大桃',
  },
  {
    id: 'tiger_forest',
    theme: 'animal',
    artIds: ['hu_tiger', 'lin'],
    tokens: [
      { char: '老', pinyin: 'lǎo' },
      { char: '虎', pinyin: 'hǔ', hanziId: 'hu_tiger' },
      { char: '在', pinyin: 'zài' },
      { char: '树', pinyin: 'shù', hanziId: 'shu_tree' },
      { char: '林', pinyin: 'lín', hanziId: 'lin' },
    ],
    defaultBlankIndex: 1,
    spokenFull: '老虎在树林',
  },
  {
    id: 'elephant_nose',
    theme: 'animal',
    artIds: ['xiang', 'bi_nose'],
    tokens: [
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '象', pinyin: 'xiàng', hanziId: 'xiang' },
      { char: '长', pinyin: 'cháng' },
      { char: '鼻', pinyin: 'bí', hanziId: 'bi_nose' },
      { char: '子', pinyin: 'zi' },
    ],
    defaultBlankIndex: 1,
    spokenFull: '大象长鼻子',
  },
  {
    id: 'butterfly_flower',
    theme: 'animal',
    artIds: ['die', 'hua'],
    tokens: [
      { char: '蝴', pinyin: 'hú' },
      { char: '蝶', pinyin: 'dié', hanziId: 'die' },
      { char: '飞', pinyin: 'fēi' },
      { char: '花', pinyin: 'huā', hanziId: 'hua' },
      { char: '上', pinyin: 'shàng', hanziId: 'shang' },
    ],
    defaultBlankIndex: 3,
    spokenFull: '蝴蝶飞花上',
  },
  {
    id: 'whale_sea',
    theme: 'animal',
    artIds: ['jing', 'hai'],
    tokens: [
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '鲸', pinyin: 'jīng', hanziId: 'jing' },
      { char: '游', pinyin: 'yóu' },
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '海', pinyin: 'hǎi', hanziId: 'hai' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '大鲸游大海',
  },

  // ===== 自然与出行 =====
  {
    id: 'sky_cloud',
    theme: 'nature',
    artIds: ['tian_sky', 'yun'],
    tokens: [
      { char: '蓝', pinyin: 'lán', hanziId: 'lan' },
      { char: '天', pinyin: 'tiān', hanziId: 'tian_sky' },
      { char: '飘', pinyin: 'piāo' },
      { char: '白', pinyin: 'bái', hanziId: 'bai' },
      { char: '云', pinyin: 'yún', hanziId: 'yun' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '蓝天飘白云',
  },
  {
    id: 'moon_star',
    theme: 'nature',
    artIds: ['yue', 'xing'],
    tokens: [
      { char: '月', pinyin: 'yuè', hanziId: 'yue' },
      { char: '亮', pinyin: 'liàng' },
      { char: '和', pinyin: 'hé' },
      { char: '星', pinyin: 'xīng', hanziId: 'xing' },
      { char: '星', pinyin: 'xīng', hanziId: 'xing' },
    ],
    defaultBlankIndex: 0,
    spokenFull: '月亮和星星',
  },
  {
    id: 'sun_warm',
    theme: 'nature',
    artIds: ['ri', 'nuan'],
    tokens: [
      { char: '红', pinyin: 'hóng', hanziId: 'hong' },
      { char: '日', pinyin: 'rì', hanziId: 'ri' },
      { char: '真', pinyin: 'zhēn' },
      { char: '暖', pinyin: 'nuǎn', hanziId: 'nuan' },
      { char: '和', pinyin: 'huo' },
    ],
    defaultBlankIndex: 1,
    spokenFull: '红日真暖和',
  },
  {
    id: 'rain_umbrella',
    theme: 'nature',
    artIds: ['yu_rain', 'san_umbrella'],
    tokens: [
      { char: '下', pinyin: 'xià', hanziId: 'xia' },
      { char: '雨', pinyin: 'yǔ', hanziId: 'yu_rain' },
      { char: '打', pinyin: 'dǎ' },
      { char: '雨', pinyin: 'yǔ', hanziId: 'yu_rain' },
      { char: '伞', pinyin: 'sǎn', hanziId: 'san_umbrella' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '下雨打雨伞',
  },
  {
    id: 'wind_leaf',
    theme: 'nature',
    artIds: ['feng', 'ye'],
    tokens: [
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '风', pinyin: 'fēng', hanziId: 'feng' },
      { char: '吹', pinyin: 'chuī' },
      { char: '树', pinyin: 'shù', hanziId: 'shu_tree' },
      { char: '叶', pinyin: 'yè', hanziId: 'ye' },
    ],
    defaultBlankIndex: 1,
    spokenFull: '大风吹树叶',
  },
  {
    id: 'snow_hill',
    theme: 'nature',
    artIds: ['xue', 'shan'],
    tokens: [
      { char: '白', pinyin: 'bái', hanziId: 'bai' },
      { char: '雪', pinyin: 'xuě', hanziId: 'xue' },
      { char: '满', pinyin: 'mǎn' },
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '山', pinyin: 'shān', hanziId: 'shan' },
    ],
    defaultBlankIndex: 1,
    spokenFull: '白雪满大山',
  },
  {
    id: 'boat_river',
    theme: 'nature',
    artIds: ['chuan', 'he_river'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '船', pinyin: 'chuán', hanziId: 'chuan' },
      { char: '游', pinyin: 'yóu' },
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '河', pinyin: 'hé', hanziId: 'he_river' },
    ],
    defaultBlankIndex: 1,
    spokenFull: '小船游小河',
  },
  {
    id: 'car_home',
    theme: 'nature',
    artIds: ['che', 'jia'],
    tokens: [
      { char: '小', pinyin: 'xiǎo', hanziId: 'xiao' },
      { char: '车', pinyin: 'chē', hanziId: 'che' },
      { char: '快', pinyin: 'kuài' },
      { char: '回', pinyin: 'huí' },
      { char: '家', pinyin: 'jiā', hanziId: 'jia' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '小车快回家',
  },
  {
    id: 'rain_rainbow',
    theme: 'nature',
    artIds: ['yu_rain', 'hong_rainbow'],
    tokens: [
      { char: '雨', pinyin: 'yǔ', hanziId: 'yu_rain' },
      { char: '后', pinyin: 'hòu' },
      { char: '看', pinyin: 'kàn', hanziId: 'kan' },
      { char: '彩', pinyin: 'cǎi' },
      { char: '虹', pinyin: 'hóng', hanziId: 'hong_rainbow' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '雨后看彩虹',
  },

  // ===== 四季绘本 =====
  {
    id: 'spring_flower',
    theme: 'season',
    artIds: ['chun', 'hua'],
    tokens: [
      { char: '春', pinyin: 'chūn', hanziId: 'chun' },
      { char: '天', pinyin: 'tiān', hanziId: 'tian_sky' },
      { char: '开', pinyin: 'kāi' },
      { char: '红', pinyin: 'hóng', hanziId: 'hong' },
      { char: '花', pinyin: 'huā', hanziId: 'hua' },
    ],
    defaultBlankIndex: 0,
    spokenFull: '春天开红花',
  },
  {
    id: 'summer_lotus',
    theme: 'season',
    artIds: ['xia_summer', 'he_lotus'],
    tokens: [
      { char: '夏', pinyin: 'xià', hanziId: 'xia_summer' },
      { char: '天', pinyin: 'tiān', hanziId: 'tian_sky' },
      { char: '看', pinyin: 'kàn', hanziId: 'kan' },
      { char: '荷', pinyin: 'hé', hanziId: 'he_lotus' },
      { char: '花', pinyin: 'huā', hanziId: 'hua' },
    ],
    defaultBlankIndex: 3,
    spokenFull: '夏天看荷花',
  },
  {
    id: 'autumn_leaf',
    theme: 'season',
    artIds: ['qiu', 'ye'],
    tokens: [
      { char: '秋', pinyin: 'qiū', hanziId: 'qiu' },
      { char: '天', pinyin: 'tiān', hanziId: 'tian_sky' },
      { char: '落', pinyin: 'luò' },
      { char: '黄', pinyin: 'huáng', hanziId: 'huang' },
      { char: '叶', pinyin: 'yè', hanziId: 'ye' },
    ],
    defaultBlankIndex: 0,
    spokenFull: '秋天落黄叶',
  },
  {
    id: 'winter_plum',
    theme: 'season',
    artIds: ['dong', 'mei_plum'],
    tokens: [
      { char: '冬', pinyin: 'dōng', hanziId: 'dong' },
      { char: '天', pinyin: 'tiān', hanziId: 'tian_sky' },
      { char: '开', pinyin: 'kāi' },
      { char: '梅', pinyin: 'méi', hanziId: 'mei_plum' },
      { char: '花', pinyin: 'huā', hanziId: 'hua' },
    ],
    defaultBlankIndex: 0,
    spokenFull: '冬天开梅花',
  },

  // ===== 温暖家人与生活 =====
  {
    id: 'mom_hug',
    theme: 'family',
    artIds: ['ma_mom', 'bao'],
    tokens: [
      { char: '妈', pinyin: 'mā', hanziId: 'ma_mom' },
      { char: '妈', pinyin: 'ma', hanziId: 'ma_mom' },
      { char: '抱', pinyin: 'bào', hanziId: 'bao' },
      { char: '抱', pinyin: 'bào', hanziId: 'bao' },
      { char: '我', pinyin: 'wǒ', hanziId: 'wo' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '妈妈抱抱我',
  },
  {
    id: 'dad_book',
    theme: 'family',
    artIds: ['ba', 'shu'],
    tokens: [
      { char: '爸', pinyin: 'bà', hanziId: 'ba' },
      { char: '爸', pinyin: 'ba', hanziId: 'ba' },
      { char: '爱', pinyin: 'ài', hanziId: 'ai' },
      { char: '看', pinyin: 'kàn', hanziId: 'kan' },
      { char: '书', pinyin: 'shū', hanziId: 'shu' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '爸爸爱看书',
  },
  {
    id: 'grandpa_walk',
    theme: 'family',
    artIds: ['ye_grandpa', 'zou'],
    tokens: [
      { char: '爷', pinyin: 'yé', hanziId: 'ye_grandpa' },
      { char: '爷', pinyin: 'ye', hanziId: 'ye_grandpa' },
      { char: '去', pinyin: 'qù' },
      { char: '走', pinyin: 'zǒu', hanziId: 'zou' },
      { char: '路', pinyin: 'lù' },
    ],
    defaultBlankIndex: 3,
    spokenFull: '爷爷去走路',
  },
  {
    id: 'grandma_smile',
    theme: 'family',
    artIds: ['nai', 'xiao_smile'],
    tokens: [
      { char: '奶', pinyin: 'nǎi', hanziId: 'nai' },
      { char: '奶', pinyin: 'nai', hanziId: 'nai' },
      { char: '爱', pinyin: 'ài', hanziId: 'ai' },
      { char: '大', pinyin: 'dà', hanziId: 'da' },
      { char: '笑', pinyin: 'xiào', hanziId: 'xiao_smile' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '奶奶爱大笑',
  },
  {
    id: 'sister_draw',
    theme: 'family',
    artIds: ['jie', 'hua_draw'],
    tokens: [
      { char: '姐', pinyin: 'jiě', hanziId: 'jie' },
      { char: '姐', pinyin: 'jie', hanziId: 'jie' },
      { char: '爱', pinyin: 'ài', hanziId: 'ai' },
      { char: '画', pinyin: 'huà', hanziId: 'hua_draw' },
      { char: '画', pinyin: 'huà', hanziId: 'hua_draw' },
    ],
    defaultBlankIndex: 3,
    spokenFull: '姐姐爱画画',
  },
  {
    id: 'brother_ball',
    theme: 'family',
    artIds: ['ge', 'qiu_ball'],
    tokens: [
      { char: '哥', pinyin: 'gē', hanziId: 'ge' },
      { char: '哥', pinyin: 'ge', hanziId: 'ge' },
      { char: '拍', pinyin: 'pāi' },
      { char: '皮', pinyin: 'pí' },
      { char: '球', pinyin: 'qiú', hanziId: 'qiu_ball' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '哥哥拍皮球',
  },
  {
    id: 'girl_dance',
    theme: 'family',
    artIds: ['nv', 'wu_dance'],
    tokens: [
      { char: '女', pinyin: 'nǚ', hanziId: 'nv' },
      { char: '孩', pinyin: 'hái' },
      { char: '爱', pinyin: 'ài', hanziId: 'ai' },
      { char: '跳', pinyin: 'tiào', hanziId: 'tiao' },
      { char: '舞', pinyin: 'wǔ', hanziId: 'wu_dance' },
    ],
    defaultBlankIndex: 4,
    spokenFull: '女孩爱跳舞',
  },
  {
    id: 'me_read_book',
    theme: 'family',
    artIds: ['wo', 'du_read'],
    tokens: [
      { char: '我', pinyin: 'wǒ', hanziId: 'wo' },
      { char: '爱', pinyin: 'ài', hanziId: 'ai' },
      { char: '读', pinyin: 'dú', hanziId: 'du_read' },
      { char: '画', pinyin: 'huà', hanziId: 'hua_draw' },
      { char: '书', pinyin: 'shū', hanziId: 'shu' },
    ],
    defaultBlankIndex: 2,
    spokenFull: '我爱读画书',
  },
]

export const STORY_SENTENCES: readonly StorySentence[] = [
  ...STORY_SENTENCES_BASE,
  ...STORY_SENTENCES_EXTRA,
]

const BY_ID = new Map<string, StorySentence>(STORY_SENTENCES.map((s) => [s.id, s]))

export function getStorySentenceById(id: string): StorySentence | undefined {
  return BY_ID.get(id)
}
