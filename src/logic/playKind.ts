export type PlayKind = 'trace' | 'picto' | 'sand' | 'fish' | 'market' | 'story'

export const PLAY_OPTIONS: readonly {
  id: PlayKind
  label: string
  icon: string
  shortName: string
}[] = [
  { id: 'trace', label: '🪄 萤火虫', icon: '🪄', shortName: '萤火虫' },
  { id: 'picto', label: '🖼️ 魔术窗', icon: '🖼️', shortName: '魔术窗' },
  { id: 'sand', label: '🧽 挖沙宝', icon: '🧽', shortName: '挖沙宝' },
  { id: 'fish', label: '🎣 钓字鱼', icon: '🎣', shortName: '钓字鱼' },
  { id: 'market', label: '🧺 逛超市', icon: '🧺', shortName: '逛超市' },
  { id: 'story', label: '📖 小画书', icon: '📖', shortName: '小画书' },
]

export const ROUND_SIZE = 10

const PLAY_KIND_SET = new Set<string>(PLAY_OPTIONS.map((item) => item.id))

export function isPlayKind(value: unknown): value is PlayKind {
  return typeof value === 'string' && PLAY_KIND_SET.has(value)
}
