import { MARKET_PHRASES_EXTRA } from './marketPhrasesExtra'

export type MarketPhrase = {
  id: string
  /** 两个字的 ID，按顺序对应购物篮两格 */
  hanziIds: [string, string]
  /** 展示与朗读词组，例如「红花」 */
  phrase: string
  /** 小熊口播的任务句子，亲切自然 */
  spokenTask: string
  /** 答对后的小熊夸奖句 */
  spokenWin: string
  /** 装饰色调 */
  mood: 'warm' | 'fresh' | 'sky' | 'berry'
}

/**
 * 60 组由 150 字库自然拼成的双字词（基础 30 组 + 进阶第 4–6 册 30 组），
 * 覆盖颜色、大小、动物、水果、四季自然与日常用品。
 */
const BASE_MARKET_PHRASES: readonly MarketPhrase[] = [
  {
    id: 'hong_hua',
    hanziIds: ['hong', 'hua'],
    phrase: '红花',
    spokenTask: '小熊想要，红红的花，红花！',
    spokenWin: '拿对啦！红花，红红的小花！',
    mood: 'berry',
  },
  {
    id: 'huang_hua',
    hanziIds: ['huang', 'hua'],
    phrase: '黄花',
    spokenTask: '小熊想要，黄黄的花，黄花！',
    spokenWin: '太棒了！黄花，金黄的小花！',
    mood: 'warm',
  },
  {
    id: 'bai_yun',
    hanziIds: ['bai', 'yun'],
    phrase: '白云',
    spokenTask: '小熊想要，白白的云，白云！',
    spokenWin: '好厉害！白云，软软的白云！',
    mood: 'sky',
  },
  {
    id: 'lan_tian',
    hanziIds: ['lan', 'tian_sky'],
    phrase: '蓝天',
    spokenTask: '小熊想要，蓝蓝的天，蓝天！',
    spokenWin: '对啦！蓝天，晴朗的蓝天！',
    mood: 'sky',
  },
  {
    id: 'lv_ye',
    hanziIds: ['lv', 'ye'],
    phrase: '绿叶',
    spokenTask: '小熊想要，绿绿的叶，绿叶！',
    spokenWin: '真棒！绿叶，新鲜的小绿叶！',
    mood: 'fresh',
  },
  {
    id: 'lv_cao',
    hanziIds: ['lv', 'cao'],
    phrase: '绿草',
    spokenTask: '小熊想要，绿绿的草，绿草！',
    spokenWin: '找对啦！绿草，青青的小草！',
    mood: 'fresh',
  },
  {
    id: 'hong_guo',
    hanziIds: ['hong', 'guo'],
    phrase: '红果',
    spokenTask: '小熊想要，红红的果，红果！',
    spokenWin: '香香的！红果，红红的大苹果！',
    mood: 'berry',
  },
  {
    id: 'da_gua',
    hanziIds: ['da', 'gua'],
    phrase: '大瓜',
    spokenTask: '小熊想要，大大的瓜，大瓜！',
    spokenWin: '抱回家！大瓜，又大又甜的西瓜！',
    mood: 'fresh',
  },
  {
    id: 'da_yu',
    hanziIds: ['da', 'yu_fish'],
    phrase: '大鱼',
    spokenTask: '小熊想要，大大的鱼，大鱼！',
    spokenWin: '抓住啦！大鱼，游来游去的大鱼！',
    mood: 'sky',
  },
  {
    id: 'xiao_niao',
    hanziIds: ['xiao', 'niao'],
    phrase: '小鸟',
    spokenTask: '小熊想找，小小的小鸟，小鸟！',
    spokenWin: '叽叽喳喳！小鸟，可爱的小鸟！',
    mood: 'warm',
  },
  {
    id: 'xiao_mao',
    hanziIds: ['xiao', 'mao'],
    phrase: '小猫',
    spokenTask: '小熊想找，喵喵叫的，小猫！',
    spokenWin: '喵喵！小猫，软乎乎的小猫！',
    mood: 'warm',
  },
  {
    id: 'hei_mao',
    hanziIds: ['hei', 'mao'],
    phrase: '黑猫',
    spokenTask: '小熊想找，黑黑的猫，黑猫！',
    spokenWin: '酷酷的！黑猫，神气的小黑猫！',
    mood: 'warm',
  },
  {
    id: 'xiao_gou',
    hanziIds: ['xiao', 'gou'],
    phrase: '小狗',
    spokenTask: '小熊想找，汪汪叫的，小狗！',
    spokenWin: '汪汪！小狗，爱摇尾巴的小狗！',
    mood: 'warm',
  },
  {
    id: 'bai_tu',
    hanziIds: ['bai', 'tu_rabbit'],
    phrase: '白兔',
    spokenTask: '小熊想找，白白的兔，白兔！',
    spokenWin: '蹦蹦跳跳！白兔，长耳朵小白兔！',
    mood: 'berry',
  },
  {
    id: 'bai_yang',
    hanziIds: ['bai', 'yang'],
    phrase: '白羊',
    spokenTask: '小熊想找，白白的羊，白羊！',
    spokenWin: '咩咩叫！白羊，毛茸茸的小白羊！',
    mood: 'sky',
  },
  {
    id: 'huang_niu',
    hanziIds: ['huang', 'niu'],
    phrase: '黄牛',
    spokenTask: '小熊想找，黄黄的牛，黄牛！',
    spokenWin: '哞哞！黄牛，力气大大的小黄牛！',
    mood: 'warm',
  },
  {
    id: 'xiao_ma',
    hanziIds: ['xiao', 'ma_horse'],
    phrase: '小马',
    spokenTask: '小熊想找，嗒嗒跑的，小马！',
    spokenWin: '嗒嗒嗒！小马，跑得飞快的小马！',
    mood: 'warm',
  },
  {
    id: 'xiao_xiong',
    hanziIds: ['xiao', 'xiong'],
    phrase: '小熊',
    spokenTask: '小熊想找，胖乎乎的，小熊！',
    spokenWin: '哈哈！小熊，就是我小熊自己呀！',
    mood: 'warm',
  },
  {
    id: 'da_shan',
    hanziIds: ['da', 'shan'],
    phrase: '大山',
    spokenTask: '小熊想看，高高的山，大山！',
    spokenWin: '哇塞！大山，高高大大真壮观！',
    mood: 'fresh',
  },
  {
    id: 'shan_shui',
    hanziIds: ['shan', 'shui'],
    phrase: '山水',
    spokenTask: '小熊想画，有山又有水，山水！',
    spokenWin: '真美呀！山水，有山有水像幅画！',
    mood: 'sky',
  },
  {
    id: 'ri_yue',
    hanziIds: ['ri', 'yue'],
    phrase: '日月',
    spokenTask: '小熊想要，太阳和月亮，日月！',
    spokenWin: '亮晶晶！日月，白天的太阳和夜晚的月亮！',
    mood: 'warm',
  },
  {
    id: 'hua_cao',
    hanziIds: ['hua', 'cao'],
    phrase: '花草',
    spokenTask: '小熊想要，小花和小草，花草！',
    spokenWin: '香喷喷！花草，花园里长满花草！',
    mood: 'fresh',
  },
  {
    id: 'mu_men',
    hanziIds: ['mu_wood', 'men'],
    phrase: '木门',
    spokenTask: '小熊想要，木头做的门，木门！',
    spokenWin: '咚咚咚！木门，暖暖的小木门！',
    mood: 'warm',
  },
  {
    id: 'xiao_chuan',
    hanziIds: ['xiao', 'chuan'],
    phrase: '小船',
    spokenTask: '小熊想要，水上的船，小船！',
    spokenWin: '起航啦！小船，在水上晃呀晃！',
    mood: 'sky',
  },
  {
    id: 'xiao_che',
    hanziIds: ['xiao', 'che'],
    phrase: '小车',
    spokenTask: '小熊想要，嘟嘟开的车，小车！',
    spokenWin: '嘀嘀！小车，开着小车去玩咯！',
    mood: 'berry',
  },
  {
    id: 'xia_yu',
    hanziIds: ['xia', 'yu_rain'],
    phrase: '下雨',
    spokenTask: '窗外滴答滴答，找找，下雨！',
    spokenWin: '滴答滴答！下雨，小雨点落下来啦！',
    mood: 'sky',
  },
  {
    id: 'xia_xue',
    hanziIds: ['xia', 'xue'],
    phrase: '下雪',
    spokenTask: '冬天飘呀飘，找找，下雪！',
    spokenWin: '好漂亮！下雪，白白的雪花飘下来！',
    mood: 'sky',
  },
  {
    id: 'kan_shu',
    hanziIds: ['kan', 'shu'],
    phrase: '看书',
    spokenTask: '小熊最喜欢坐在木桌旁，看书！',
    spokenWin: '真乖！看书，一起翻开好看的绘本！',
    mood: 'fresh',
  },
  {
    id: 'chi_gua',
    hanziIds: ['chi', 'gua'],
    phrase: '吃瓜',
    spokenTask: '夏天热乎乎，小熊最想，吃瓜！',
    spokenWin: '啊呜！吃瓜，冰冰甜甜的大西瓜！',
    mood: 'fresh',
  },
  {
    id: 'hong_xin',
    hanziIds: ['hong', 'xin'],
    phrase: '红心',
    spokenTask: '小熊想送你一颗暖暖的，红心！',
    spokenWin: '抱一抱！红心，送给你一颗大爱心！',
    mood: 'berry',
  },
]

export const MARKET_PHRASES: readonly MarketPhrase[] = [
  ...BASE_MARKET_PHRASES,
  ...MARKET_PHRASES_EXTRA,
]

const PHRASE_BY_ID = new Map<string, MarketPhrase>(MARKET_PHRASES.map((item) => [item.id, item]))

export function getMarketPhraseById(id: string): MarketPhrase | undefined {
  return PHRASE_BY_ID.get(id)
}
