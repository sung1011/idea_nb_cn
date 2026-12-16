export type PlayKind = 'orchard' | 'picto' | 'market'

export const PLAY_OPTIONS: readonly {
  id: PlayKind
  label: string
}[] = [
  { id: 'orchard', label: '🍎 摘果子' },
  { id: 'picto', label: '🖼️ 魔术窗' },
  { id: 'market', label: '🧺 逛超市' },
]

export const ROUND_SIZE = 10

export function isPlayKind(value: unknown): value is PlayKind {
  return value === 'orchard' || value === 'picto' || value === 'market'
}
