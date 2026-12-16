export type WheelModifierEffect = 'color' | 'size'

export type WheelModifier = {
  id: string
  effectKind: WheelModifierEffect
  tint?: string
  scale?: number
  badgeLabel: string
}

export type WheelTarget = {
  id: string
  leftId: string
  rightId: string
  phrase: string
  spokenTask: string
  spokenWin: string
}

/**
 * 左滚轮修饰字（全部来自 HANZI_BANK）：6 个颜色字 + 2 个大小字。
 */
export const WHEEL_MODIFIERS: readonly WheelModifier[] = [
  { id: 'hong', effectKind: 'color', tint: '#e54d42', badgeLabel: '红红的' },
  { id: 'huang', effectKind: 'color', tint: '#f0b429', badgeLabel: '黄黄的' },
  { id: 'lan', effectKind: 'color', tint: '#3f94d6', badgeLabel: '蓝蓝的' },
  { id: 'lv', effectKind: 'color', tint: '#4ca858', badgeLabel: '绿绿的' },
  { id: 'bai', effectKind: 'color', tint: '#f6f9fc', badgeLabel: '白白的' },
  { id: 'hei', effectKind: 'color', tint: '#3d3836', badgeLabel: '黑黑的' },
  { id: 'da', effectKind: 'size', scale: 1.28, badgeLabel: '大大的' },
  { id: 'xiao', effectKind: 'size', scale: 0.68, badgeLabel: '小小的' },
]

/**
 * 右滚轮事物字（全部来自 HANZI_BANK）：16 个孩子熟悉且有专属绘本插画的事物字。
 */
export const WHEEL_OBJECT_IDS: readonly string[] = [
  'hua',
  'yu_fish',
  'mao',
  'gua',
  'niao',
  'yun',
  'guo',
  'yang',
  'tu_rabbit',
  'ye',
  'cao',
  'xiong',
  'chuan',
  'che',
  'shan',
  'gou',
]

/**
 * 20 组自然双字目标词，覆盖全部 8 个左修饰字与全部 16 个右事物字。
 * 每个 leftId / rightId 均严格来自 HANZI_BANK，且拼接后与 phrase 一致。
 */
export const WHEEL_TARGETS: readonly WheelTarget[] = [
  {
    id: 'hong_hua',
    leftId: 'hong',
    rightId: 'hua',
    phrase: '红花',
    spokenTask: '转转拼词机，变出一朵红红的花，红花！',
    spokenWin: '变出来啦！红花，红红的小花！',
  },
  {
    id: 'huang_hua',
    leftId: 'huang',
    rightId: 'hua',
    phrase: '黄花',
    spokenTask: '转转拼词机，变出一朵黄黄的花，黄花！',
    spokenWin: '真漂亮！黄花，金黄的小花！',
  },
  {
    id: 'lan_hua',
    leftId: 'lan',
    rightId: 'hua',
    phrase: '蓝花',
    spokenTask: '转转拼词机，变出一朵蓝蓝的花，蓝花！',
    spokenWin: '哇塞！蓝花，亮晶晶的蓝花！',
  },
  {
    id: 'bai_yun',
    leftId: 'bai',
    rightId: 'yun',
    phrase: '白云',
    spokenTask: '转转拼词机，变出一朵白白的云，白云！',
    spokenWin: '软乎乎的！白云，飘在天上的白云！',
  },
  {
    id: 'lv_ye',
    leftId: 'lv',
    rightId: 'ye',
    phrase: '绿叶',
    spokenTask: '转转拼词机，变出一片绿绿的叶，绿叶！',
    spokenWin: '太棒啦！绿叶，新鲜的小绿叶！',
  },
  {
    id: 'lv_cao',
    leftId: 'lv',
    rightId: 'cao',
    phrase: '绿草',
    spokenTask: '转转拼词机，变出一丛绿绿的草，绿草！',
    spokenWin: '好清新！绿草，青青的小绿草！',
  },
  {
    id: 'hong_guo',
    leftId: 'hong',
    rightId: 'guo',
    phrase: '红果',
    spokenTask: '转转拼词机，变出一颗红红的果，红果！',
    spokenWin: '香甜极啦！红果，红彤彤的大苹果！',
  },
  {
    id: 'da_gua',
    leftId: 'da',
    rightId: 'gua',
    phrase: '大瓜',
    spokenTask: '转转拼词机，变出一个大大的瓜，大瓜！',
    spokenWin: '哇好大！大瓜，又圆又甜的大西瓜！',
  },
  {
    id: 'da_yu',
    leftId: 'da',
    rightId: 'yu_fish',
    phrase: '大鱼',
    spokenTask: '转转拼词机，变出一条大大的鱼，大鱼！',
    spokenWin: '哗啦啦！大鱼，摇头摆尾的大鱼！',
  },
  {
    id: 'xiao_niao',
    leftId: 'xiao',
    rightId: 'niao',
    phrase: '小鸟',
    spokenTask: '转转拼词机，变出一只小小的鸟，小鸟！',
    spokenWin: '叽叽喳喳！小鸟，会唱歌的小鸟！',
  },
  {
    id: 'xiao_mao',
    leftId: 'xiao',
    rightId: 'mao',
    phrase: '小猫',
    spokenTask: '转转拼词机，变出一只小小的猫，小猫！',
    spokenWin: '喵喵叫！小猫，毛茸茸的可爱小猫！',
  },
  {
    id: 'hei_mao',
    leftId: 'hei',
    rightId: 'mao',
    phrase: '黑猫',
    spokenTask: '转转拼词机，变出一只黑黑的猫，黑猫！',
    spokenWin: '真神气！黑猫，酷酷的小黑猫！',
  },
  {
    id: 'xiao_gou',
    leftId: 'xiao',
    rightId: 'gou',
    phrase: '小狗',
    spokenTask: '转转拼词机，变出一只小小的狗，小狗！',
    spokenWin: '汪汪汪！小狗，爱摇尾巴的小狗！',
  },
  {
    id: 'bai_tu',
    leftId: 'bai',
    rightId: 'tu_rabbit',
    phrase: '白兔',
    spokenTask: '转转拼词机，变出一只白白的兔，白兔！',
    spokenWin: '蹦蹦跳跳！白兔，长耳朵小白兔！',
  },
  {
    id: 'bai_yang',
    leftId: 'bai',
    rightId: 'yang',
    phrase: '白羊',
    spokenTask: '转转拼词机，变出一只白白的羊，白羊！',
    spokenWin: '咩咩叫！白羊，像棉花糖一样的白羊！',
  },
  {
    id: 'xiao_xiong',
    leftId: 'xiao',
    rightId: 'xiong',
    phrase: '小熊',
    spokenTask: '转转拼词机，变出一只小小的熊，小熊！',
    spokenWin: '抱一抱！小熊，胖乎乎的好朋友小熊！',
  },
  {
    id: 'xiao_chuan',
    leftId: 'xiao',
    rightId: 'chuan',
    phrase: '小船',
    spokenTask: '转转拼词机，变出一艘小小的船，小船！',
    spokenWin: '起航咯！小船，在水面上轻轻摇！',
  },
  {
    id: 'da_chuan',
    leftId: 'da',
    rightId: 'chuan',
    phrase: '大船',
    spokenTask: '转转拼词机，变出一艘大大的船，大船！',
    spokenWin: '呜呜起航！大船，稳稳当当的大船！',
  },
  {
    id: 'xiao_che',
    leftId: 'xiao',
    rightId: 'che',
    phrase: '小车',
    spokenTask: '转转拼词机，变出一辆小小的车，小车！',
    spokenWin: '嘀嘀嗒！小车，开着玩具小车出发！',
  },
  {
    id: 'da_shan',
    leftId: 'da',
    rightId: 'shan',
    phrase: '大山',
    spokenTask: '转转拼词机，变出一座大大的山，大山！',
    spokenWin: '好壮观！大山，高高大大真雄伟！',
  },
]

const TARGET_BY_ID = new Map<string, WheelTarget>(WHEEL_TARGETS.map((item) => [item.id, item]))
const MODIFIER_BY_ID = new Map<string, WheelModifier>(
  WHEEL_MODIFIERS.map((item) => [item.id, item]),
)

export function getWheelTargetById(id: string): WheelTarget | undefined {
  return TARGET_BY_ID.get(id)
}

export function getWheelModifier(id: string): WheelModifier | undefined {
  return MODIFIER_BY_ID.get(id)
}
