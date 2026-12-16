export type RadicalPart = {
  id: string
  glyph: string
  meaning: string
  color: string
}

export type CompoundEntry = {
  id: string
  char: string
  pinyin: string
  word: string
  spokenCue: string
  story: string
  layout: 'lr' | 'tb'
  parts: [RadicalPart, RadicalPart]
  artHanziId?: string
}

/**
 * 16 个最适合 5 岁孩子的经典合体字（左右结构 / 上下结构），
 * 每个字由两块可咔哒拼合的彩色木积木偏旁组成。
 * 对于由相同部件组成的字（林 = 木+木、从 = 人+人），两块积木拥有各自独立的 id，
 * 以便积木盘清晰呈现 2 块独立可拖拽的木积木。
 */
export const COMPOUND_BANK: readonly CompoundEntry[] = [
  {
    id: 'lin',
    char: '林',
    pinyin: 'lín',
    word: '树林',
    spokenCue: '两棵小树站在一起，变成树林的，林！找两块木头拼一拼吧',
    story: '左边一棵小树，右边一棵小树，手拉手变成绿绿大树林！',
    layout: 'lr',
    parts: [
      { id: 'lin_mu_1', glyph: '木', meaning: '树', color: '#78c47d' },
      { id: 'lin_mu_2', glyph: '木', meaning: '树', color: '#58ad66' },
    ],
    artHanziId: 'lin',
  },
  {
    id: 'ming',
    char: '明',
    pinyin: 'míng',
    word: '明亮',
    spokenCue: '圆圆太阳和弯弯月亮一起发光，变成明亮的，明！',
    story: '左边暖暖太阳，右边弯弯月亮，一起照得亮堂堂！',
    layout: 'lr',
    parts: [
      { id: 'ming_ri', glyph: '日', meaning: '太阳', color: '#f7b267' },
      { id: 'ming_yue', glyph: '月', meaning: '月亮', color: '#ffd166' },
    ],
    artHanziId: 'ri',
  },
  {
    id: 'xiu',
    char: '休',
    pinyin: 'xiū',
    word: '休息',
    spokenCue: '走累了靠在大树旁歇一歇，这就是休息的，休！',
    story: '一个人靠在凉快的大树旁边歇歇脚，多舒服呀！',
    layout: 'lr',
    parts: [
      { id: 'xiu_ren', glyph: '亻', meaning: '人', color: '#6cb7dc' },
      { id: 'xiu_mu', glyph: '木', meaning: '树', color: '#78c47d' },
    ],
    artHanziId: 'mu_wood',
  },
  {
    id: 'hao',
    char: '好',
    pinyin: 'hǎo',
    word: '很好',
    spokenCue: '妈妈温柔地抱着小宝宝，多幸福呀，这就是很好的，好！',
    story: '妈妈和小宝宝亲亲热热挨在一起，真开心呀！',
    layout: 'lr',
    parts: [
      { id: 'hao_nv', glyph: '女', meaning: '妈妈', color: '#f497aa' },
      { id: 'hao_zi', glyph: '子', meaning: '宝宝', color: '#5ec4b5' },
    ],
    artHanziId: 'nv',
  },
  {
    id: 'cong',
    char: '从',
    pinyin: 'cóng',
    word: '跟从',
    spokenCue: '一个小朋友跟在另一个小朋友后面排排走，这就是跟从的，从！',
    story: '一个人紧跟着另一个人排排走，像开小火车一样！',
    layout: 'lr',
    parts: [
      { id: 'cong_ren_1', glyph: '人', meaning: '人', color: '#6cb7dc' },
      { id: 'cong_ren_2', glyph: '人', meaning: '人', color: '#5ec4b5' },
    ],
    artHanziId: 'ren',
  },
  {
    id: 'jian',
    char: '尖',
    pinyin: 'jiān',
    word: '尖尖',
    spokenCue: '上面小小、下面大大，像削好的铅笔头，这就是尖尖的，尖！',
    story: '上面小小，下面大大，像一座尖尖的小山顶！',
    layout: 'tb',
    parts: [
      { id: 'jian_xiao', glyph: '小', meaning: '小小', color: '#5ec4b5' },
      { id: 'jian_da', glyph: '大', meaning: '大大', color: '#f28b6b' },
    ],
    artHanziId: 'xiao',
  },
  {
    id: 'chen',
    char: '尘',
    pinyin: 'chén',
    word: '灰尘',
    spokenCue: '细细小小的泥土随风飘起来，这就是灰尘的，尘！',
    story: '上面小小，下面泥土，细细小小的泥土飞起来啦！',
    layout: 'tb',
    parts: [
      { id: 'chen_xiao', glyph: '小', meaning: '小小', color: '#5ec4b5' },
      { id: 'chen_tu', glyph: '土', meaning: '泥土', color: '#d49a62' },
    ],
    artHanziId: 'tu_earth',
  },
  {
    id: 'nan',
    char: '男',
    pinyin: 'nán',
    word: '男孩',
    spokenCue: '上面一片田地，下面有力气干活儿，这就是男孩的，男！',
    story: '上面方方稻田，下面大大的力气，种出香喷喷稻谷！',
    layout: 'tb',
    parts: [
      { id: 'nan_tian', glyph: '田', meaning: '田地', color: '#78c47d' },
      { id: 'nan_li', glyph: '力', meaning: '力气', color: '#f28b6b' },
    ],
    artHanziId: 'tian_field',
  },
  {
    id: 'kan',
    char: '看',
    pinyin: 'kàn',
    word: '看见',
    spokenCue: '把小手举在眼睛上面搭凉棚望远方，这就是看见的，看！',
    story: '小手举在眼睛上面搭个凉棚，望向远远的风景！',
    layout: 'tb',
    parts: [
      { id: 'kan_shou', glyph: '手', meaning: '小手', color: '#f7b267' },
      { id: 'kan_mu', glyph: '目', meaning: '眼睛', color: '#6cb7dc' },
    ],
    artHanziId: 'kan',
  },
  {
    id: 'hua',
    char: '花',
    pinyin: 'huā',
    word: '花朵',
    spokenCue: '头顶戴着小草帽，下面变化出漂亮花瓣，这就是花朵的，花！',
    story: '上面长出小草帽，下面变出香喷喷的小花瓣！',
    layout: 'tb',
    parts: [
      { id: 'hua_cao', glyph: '艹', meaning: '小草', color: '#78c47d' },
      { id: 'hua_hua', glyph: '化', meaning: '变化', color: '#f497aa' },
    ],
    artHanziId: 'hua',
  },
  {
    id: 'cao',
    char: '草',
    pinyin: 'cǎo',
    word: '小草',
    spokenCue: '头顶嫩绿小草帽，下面早上晒太阳发芽，这就是小草的，草！',
    story: '头顶嫩嫩小草帽，早上晒到太阳公公就钻出泥土！',
    layout: 'tb',
    parts: [
      { id: 'cao_cao', glyph: '艹', meaning: '小草', color: '#78c47d' },
      { id: 'cao_zao', glyph: '早', meaning: '早上', color: '#ffd166' },
    ],
    artHanziId: 'cao',
  },
  {
    id: 'he',
    char: '河',
    pinyin: 'hé',
    word: '小河',
    spokenCue: '左边哗啦啦三点水，右边是可，拼成流淌的小河的，河！',
    story: '左边哗啦啦小水滴，右边来帮忙，流成弯弯的小河！',
    layout: 'lr',
    parts: [
      { id: 'he_shui', glyph: '氵', meaning: '水', color: '#6cb7dc' },
      { id: 'he_ke', glyph: '可', meaning: '可以', color: '#f7b267' },
    ],
    artHanziId: 'shui',
  },
  {
    id: 'ma',
    char: '妈',
    pinyin: 'mā',
    word: '妈妈',
    spokenCue: '左边是温柔的女，右边是小马的马，拼成亲爱的妈妈的，妈！',
    story: '左边温柔女生旁，右边小马帮忙来发音，叫声妈妈！',
    layout: 'lr',
    parts: [
      { id: 'ma_nv', glyph: '女', meaning: '女生', color: '#f497aa' },
      { id: 'ma_ma', glyph: '马', meaning: '小马', color: '#d49a62' },
    ],
    artHanziId: 'ma_mom',
  },
  {
    id: 'chi',
    char: '吃',
    pinyin: 'chī',
    word: '吃饭',
    spokenCue: '吃饭要用小嘴巴，左边张开嘴巴口，右边是乞，拼成吃饭的，吃！',
    story: '左边张开小嘴巴，右边来帮忙，啊呜啊呜香香吃饭！',
    layout: 'lr',
    parts: [
      { id: 'chi_kou', glyph: '口', meaning: '嘴巴', color: '#f28b6b' },
      { id: 'chi_qi', glyph: '乞', meaning: '求取', color: '#5ec4b5' },
    ],
    artHanziId: 'chi',
  },
  {
    id: 'ye',
    char: '叶',
    pinyin: 'yè',
    word: '树叶',
    spokenCue: '左边一个小口，右边一个十字，拼成绿绿树叶的，叶！',
    story: '左边一个小口，右边一个十字，拼出摇呀摇的小树叶！',
    layout: 'lr',
    parts: [
      { id: 'ye_kou', glyph: '口', meaning: '嘴巴', color: '#f28b6b' },
      { id: 'ye_shi', glyph: '十', meaning: '十', color: '#78c47d' },
    ],
    artHanziId: 'ye',
  },
  {
    id: 'xing',
    char: '星',
    pinyin: 'xīng',
    word: '星星',
    spokenCue: '上面发光的太阳日，下面长出生字，拼成夜空星星的，星！',
    story: '上面亮晶晶发光，下面生出小星光，一闪一闪眨眼睛！',
    layout: 'tb',
    parts: [
      { id: 'xing_ri', glyph: '日', meaning: '太阳', color: '#ffd166' },
      { id: 'xing_sheng', glyph: '生', meaning: '生长', color: '#5ec4b5' },
    ],
    artHanziId: 'xing',
  },
]

/** 干扰木积木池：每题从中挑选 2 块与答案字形不冲突的偏旁，凑足 4 块积木 */
export const DISTRACTOR_PARTS: readonly RadicalPart[] = [
  { id: 'dist_huo', glyph: '火', meaning: '火苗', color: '#f28b6b' },
  { id: 'dist_shui', glyph: '水', meaning: '流水', color: '#6cb7dc' },
  { id: 'dist_shan', glyph: '山', meaning: '大山', color: '#78c47d' },
  { id: 'dist_chong', glyph: '虫', meaning: '小虫', color: '#e59a5d' },
  { id: 'dist_yu', glyph: '鱼', meaning: '小鱼', color: '#5ec4b5' },
  { id: 'dist_yue', glyph: '月', meaning: '月亮', color: '#ffd166' },
  { id: 'dist_kou', glyph: '口', meaning: '嘴巴', color: '#f497aa' },
  { id: 'dist_men', glyph: '门', meaning: '大门', color: '#d49a62' },
  { id: 'dist_ri', glyph: '日', meaning: '太阳', color: '#f7b267' },
  { id: 'dist_mu', glyph: '木', meaning: '树', color: '#6cb874' },
  { id: 'dist_tu', glyph: '土', meaning: '泥土', color: '#c9935b' },
  { id: 'dist_shou', glyph: '手', meaning: '小手', color: '#f0a675' },
]

const COMPOUND_BY_ID = new Map<string, CompoundEntry>(
  COMPOUND_BANK.map((entry) => [entry.id, entry]),
)

export function getCompoundById(id: string): CompoundEntry | undefined {
  return COMPOUND_BY_ID.get(id)
}
