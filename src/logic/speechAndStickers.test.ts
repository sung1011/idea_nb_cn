import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  createSpeechEngine,
  pickZhVoice,
  type AudioClipPlayer,
  type SpeakSynth,
  type SpeakUtterance,
} from './speechEngine'
import {
  dealSticker,
  emptyStickerBag,
  STICKER_IDS,
  STICKER_META,
  STICKER_POOL_SIZE,
} from './stickerPool'

describe('speechEngine', () => {
  it('picks local zh-CN natural voice over generic voices', () => {
    const picked = pickZhVoice([
      { lang: 'en-US', name: 'Samantha', localService: true },
      { lang: 'zh-TW', name: 'Meijia', localService: true },
      { lang: 'zh-CN', name: 'Tingting', localService: true },
    ])
    expect(picked?.name).toBe('Tingting')
  })

  it('respects mute unless forced, and falls back to Web Speech when static audio fails', async () => {
    const spoken: SpeakUtterance[] = []
    const synth: SpeakSynth = {
      getVoices: () => [{ lang: 'zh-CN', name: 'Tingting', localService: true }],
      cancel: vi.fn(),
      speak: (u) => spoken.push(u),
    }
    const clipPlayer: AudioClipPlayer = {
      play: vi.fn().mockResolvedValue(false),
      stop: vi.fn(),
    }

    let enabled = false
    const engine = createSpeechEngine({
      isEnabled: () => enabled,
      synth,
      clipPlayer,
      staticAudioKeys: new Set(['cue_hua']),
    })

    expect(engine.speak('花朵的，花')).toBe(false)
    expect(spoken).toHaveLength(0)

    // 手动点喇叭强制朗读
    expect(engine.speak('花朵的，花', { force: true })).toBe(true)
    expect(spoken).toHaveLength(1)
    expect(spoken[0]!.text).toBe('花朵的，花')

    // 开启声音后命中静态音频并验证失败回退
    enabled = true
    expect(engine.speak('花朵的，花', { audioKey: 'cue_hua' })).toBe(true)
    await Promise.resolve()
    expect(clipPlayer.play).toHaveBeenCalledWith('/idea_nb_cn/audio/cue_hua.mp3')
    expect(spoken).toHaveLength(2)
  })
})

describe('stickerPool', () => {
  it('deals all 25 stickers without duplicates before reshuffling and matches files on disk', () => {
    let bag = emptyStickerBag()
    const dealt: string[] = []
    for (let i = 0; i < STICKER_POOL_SIZE; i += 1) {
      const res = dealSticker(bag, () => 0.37)
      dealt.push(res.id)
      bag = res.bag
    }
    expect(new Set(dealt).size).toBe(STICKER_POOL_SIZE)

    // 下一轮应重新洗牌
    const nextRound = dealSticker(bag, () => 0.12)
    expect(nextRound.bag.next).toBe(1)

    for (const id of STICKER_IDS) {
      expect(STICKER_META[id].char.length).toBe(1)
      expect(STICKER_META[id].pinyin.length).toBeGreaterThan(0)
      const filePath = resolve(process.cwd(), `public/stickers/sticker-${id}.svg`)
      expect(existsSync(filePath)).toBe(true)
    }
  })
})
