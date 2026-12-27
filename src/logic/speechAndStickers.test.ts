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
  parseStickerBag,
  resolveUnlockedStickers,
  STICKER_IDS,
  STICKER_META,
  STICKER_POOL_SIZE,
} from './stickerPool'

function createFakeSynth(options?: {
  busy?: boolean
  paused?: boolean
  voices?: { lang: string; name: string; localService?: boolean }[]
}) {
  const spoken: SpeakUtterance[] = []
  let busy = options?.busy ?? false
  let paused = options?.paused ?? false
  const cancel = vi.fn(() => {
    busy = false
  })
  const resume = vi.fn(() => {
    paused = false
  })
  const synth: SpeakSynth = {
    getVoices: () =>
      options?.voices ?? [
        { lang: 'zh-CN', name: 'Google 普通话', localService: false },
        { lang: 'zh-CN', name: 'Tingting', localService: true },
      ],
    isBusy: () => busy,
    isPaused: () => paused,
    resume,
    cancel,
    speak: (u) => {
      spoken.push(u)
    },
  }
  return {
    synth,
    spoken,
    cancel,
    resume,
    setBusy: (v: boolean) => {
      busy = v
    },
  }
}

describe('speechEngine', () => {
  it('strictly prefers local zh-CN natural voice over remote network voices', () => {
    const picked = pickZhVoice([
      { lang: 'en-US', name: 'Samantha', localService: true },
      { lang: 'zh-CN', name: 'Google 普通话', localService: false },
      { lang: 'zh-TW', name: 'Meijia', localService: true },
      { lang: 'zh-CN', name: 'Tingting', localService: true },
    ])
    expect(picked?.name).toBe('Tingting')
  })

  it('does NOT call cancel when idle, and delays speak after cancel when busy to avoid browser swallowing', () => {
    const fake = createFakeSynth({ busy: false })
    const timers: { fn: () => void; ms: number }[] = []
    const engine = createSpeechEngine({
      isEnabled: () => true,
      synth: fake.synth,
      clipPlayer: null,
      schedule: (fn, ms) => {
        timers.push({ fn, ms })
        return timers.length
      },
      cancelTimer: vi.fn(),
    })

    // 空闲时同步直接 speak，不调用 cancel
    engine.speak('太阳的，日')
    expect(fake.cancel).not.toHaveBeenCalled()
    expect(fake.spoken).toHaveLength(1)
    expect(fake.spoken[0]!.pitch).toBe(1.0)

    // 正在朗读时先 cancel 再延后 60ms 播新句
    fake.setBusy(true)
    engine.speak('月亮的，月')
    expect(fake.cancel).toHaveBeenCalledTimes(1)
    expect(fake.spoken).toHaveLength(1)
    const delayed = timers.find((t) => t.ms === 60)
    expect(delayed).toBeDefined()
    delayed!.fn()
    expect(fake.spoken).toHaveLength(2)
    expect(fake.spoken[1]!.text).toBe('月亮的，月')
  })

  it('retries once with system default voice when bound voice errors or stalls without starting', () => {
    const fake = createFakeSynth({ busy: false })
    const timers: { fn: () => void; ms: number }[] = []
    const engine = createSpeechEngine({
      isEnabled: () => true,
      synth: fake.synth,
      clipPlayer: null,
      schedule: (fn, ms) => {
        timers.push({ fn, ms })
        return timers.length
      },
      cancelTimer: vi.fn(),
    })

    engine.speak('花朵的，花')
    expect(fake.spoken).toHaveLength(1)
    expect(fake.spoken[0]!.voice?.name).toBe('Tingting')

    // 模拟 450ms 看门狗超时且未启动，自动降级 voice=null 重试一次
    const watchdog = timers.find((t) => t.ms === 450)
    expect(watchdog).toBeDefined()
    watchdog!.fn()
    expect(fake.spoken).toHaveLength(2)
    expect(fake.spoken[1]!.voice).toBeNull()
    expect(fake.spoken[1]!.lang).toBe('zh-CN')
  })

  it('respects mute unless forced, and falls back to Web Speech when static audio fails', async () => {
    const fake = createFakeSynth({ busy: false })
    const clipPlayer: AudioClipPlayer = {
      play: vi.fn().mockResolvedValue(false),
      stop: vi.fn(),
    }

    let enabled = false
    const engine = createSpeechEngine({
      isEnabled: () => enabled,
      synth: fake.synth,
      clipPlayer,
      staticAudioKeys: new Set(['cue_hua']),
    })

    expect(engine.speak('花朵的，花')).toBe(false)
    expect(fake.spoken).toHaveLength(0)

    // 手动点喇叭强制朗读
    expect(engine.speak('花朵的，花', { force: true })).toBe(true)
    expect(fake.spoken).toHaveLength(1)
    expect(fake.spoken[0]!.text).toBe('花朵的，花')

    // 开启声音后命中静态音频并验证失败回退
    enabled = true
    expect(engine.speak('花朵的，花', { audioKey: 'cue_hua' })).toBe(true)
    await Promise.resolve()
    expect(clipPlayer.play).toHaveBeenCalledWith('/idea_nb_cn/audio/cue_hua.mp3')
    expect(fake.spoken).toHaveLength(2)
  })

  it('ships every registered static MP3 clip under public/audio/', async () => {
    const { STATIC_AUDIO_KEYS } = await import('./speechEngine')
    expect(STATIC_AUDIO_KEYS.size).toBeGreaterThanOrEqual(300)
    for (const key of STATIC_AUDIO_KEYS) {
      const mp3Path = resolve(process.cwd(), `public/audio/${key}.mp3`)
      expect(existsSync(mp3Path), `missing audio file: ${mp3Path}`).toBe(true)
    }
  })
})

describe('stickerPool', () => {
  it('deals all 40 stickers without duplicates before reshuffling and ships SVGs + offline MP3s on disk', async () => {
    const { STATIC_AUDIO_KEYS } = await import('./speechEngine')
    expect(STICKER_POOL_SIZE).toBe(40)

    let bag = emptyStickerBag()
    const dealt: string[] = []
    for (let i = 0; i < STICKER_POOL_SIZE; i += 1) {
      const res = dealSticker(bag, () => 0.37)
      dealt.push(res.id)
      bag = res.bag
    }
    expect(new Set(dealt).size).toBe(STICKER_POOL_SIZE)

    const nextRound = dealSticker(bag, () => 0.12)
    expect(nextRound.bag.next).toBe(1)

    for (const id of STICKER_IDS) {
      expect(STICKER_META[id].char.length).toBe(1)
      expect(STICKER_META[id].pinyin.length).toBeGreaterThan(0)
      const svgPath = resolve(process.cwd(), `public/stickers/sticker-${id}.svg`)
      expect(existsSync(svgPath), `missing SVG: ${svgPath}`).toBe(true)
      expect(STATIC_AUDIO_KEYS.has(`sticker_${id}`), `missing key sticker_${id}`).toBe(true)
      expect(STATIC_AUDIO_KEYS.has(`sticker_award_${id}`), `missing key sticker_award_${id}`).toBe(true)
      expect(existsSync(resolve(process.cwd(), `public/audio/sticker_${id}.mp3`))).toBe(true)
      expect(existsSync(resolve(process.cwd(), `public/audio/sticker_award_${id}.mp3`))).toBe(true)
    }
  })

  it('upgrades legacy 25-sticker bags cleanly and prioritizes unowned stickers on reshuffle', () => {
    const legacy25 = STICKER_IDS.slice(0, 25)
    const upgraded = parseStickerBag(legacy25, 10)
    expect(upgraded.order).toHaveLength(40)
    expect(upgraded.next).toBe(10)
    expect(upgraded.order.slice(0, 10)).toEqual(legacy25.slice(0, 10))

    // 即使旧存档缺少 unlockedStickers，也能从旧袋进度完整恢复已收集贴纸
    const recovered = resolveUnlockedStickers({ saved: [], bag: upgraded })
    expect(recovered).toHaveLength(10)
    for (const id of legacy25.slice(0, 10)) expect(recovered).toContain(id)

    // 已收齐旧版 25 枚贴纸后重洗袋子：接下来 15 次必全部优先发出新增的 15 枚国风贴纸
    let bag = emptyStickerBag()
    const new15Set = new Set(STICKER_IDS.slice(25))
    const pickedNew: string[] = []
    for (let i = 0; i < 15; i += 1) {
      const dealt = dealSticker(bag, () => 0.42, legacy25)
      pickedNew.push(dealt.id)
      bag = dealt.bag
    }
    expect(new Set(pickedNew)).toEqual(new15Set)
  })
})
