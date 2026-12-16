export type PlayKind =
  | 'orchard'
  | 'dino'
  | 'sand'
  | 'fish'
  | 'wheel'
  | 'blocks'
  | 'trace'
  | 'picto'
  | 'market'

export const PLAY_OPTIONS: readonly {
  id: PlayKind
  label: string
}[] = [
  { id: 'orchard', label: '🍎 摘果子' },
  { id: 'dino', label: '🦖 喂恐龙' },
  { id: 'sand', label: '🧽 挖沙宝' },
  { id: 'fish', label: '🎣 钓字鱼' },
  { id: 'wheel', label: '🎡 拼词机' },
  { id: 'blocks', label: '🧩 拼积木' },
  { id: 'trace', label: '🪄 萤火虫' },
  { id: 'picto', label: '🖼️ 魔术窗' },
  { id: 'market', label: '🧺 逛超市' },
]

export const ROUND_SIZE = 10

const PLAY_KIND_SET = new Set<string>(PLAY_OPTIONS.map((item) => item.id))

export function isPlayKind(value: unknown): value is PlayKind {
  return typeof value === 'string' && PLAY_KIND_SET.has(value)
}
