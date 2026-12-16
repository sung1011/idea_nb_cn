export type SpeakFailReason = 'unsupported' | 'error'

export type SpeakVoice = {
  lang: string
  name: string
  localService?: boolean
}

export type SpeakUtterance = {
  text: string
  lang: string
  rate: number
  pitch: number
  voice: SpeakVoice | null
  onerror: ((event: { error?: string }) => void) | null
}

export type SpeakSynth = {
  getVoices(): SpeakVoice[]
  cancel(): void
  speak(utterance: SpeakUtterance): void
}

export type AudioClipPlayer = {
  play(url: string): Promise<boolean>
  stop(): void
}

export type SpeechEngine = {
  speak(text: string, options?: { audioKey?: string; rate?: number; force?: boolean }): boolean
  cancel(): void
}

/**
 * 预生成静态音频白名单。
 * 将来在 public/audio/<audioKey>.mp3 放入爸妈录音或 TTS 音频后，在此注册对应 key，
 * 引擎即可自动优先播放静态音频，加载失败时无缝回退至 Web Speech API。
 */
export const STATIC_AUDIO_KEYS: ReadonlySet<string> = new Set<string>()

function scoreZhVoice(voice: SpeakVoice): number {
  const lang = voice.lang.toLowerCase().replace('_', '-')
  if (!lang.startsWith('zh')) return -1
  let score = 10
  if (lang === 'zh-cn' || lang.startsWith('zh-cn-') || lang.startsWith('zh-hans')) score += 20
  else if (lang === 'zh') score += 10
  if (voice.localService) score += 5
  if (/tingting|xiaoxiao|xiaoyi|meijia|yunxi|lili|sin-ji|google\s*普通话/i.test(voice.name)) {
    score += 4
  }
  return score
}

export function pickZhVoice<T extends SpeakVoice>(voices: T[]): T | undefined {
  let best: T | undefined
  let bestScore = -1
  for (const voice of voices) {
    const score = scoreZhVoice(voice)
    if (score > bestScore) {
      bestScore = score
      best = voice
    }
  }
  return best
}

let cachedVoices: SpeechSynthesisVoice[] = []
let listeningSynth: SpeechSynthesis | null = null

function syncNativeVoices(raw: SpeechSynthesis): SpeechSynthesisVoice[] {
  const fresh = raw.getVoices()
  if (fresh.length > 0) {
    cachedVoices = [...fresh]
  }
  if (listeningSynth !== raw && typeof raw.addEventListener === 'function') {
    listeningSynth = raw
    try {
      raw.addEventListener('voiceschanged', () => {
        const updated = raw.getVoices()
        if (updated.length > 0) cachedVoices = [...updated]
      })
    } catch {
      // 旧版 WebView 忽略
    }
  }
  return fresh.length > 0 ? [...fresh] : cachedVoices
}

export function wrapBrowserSynth(raw: SpeechSynthesis | undefined | null): SpeakSynth | null {
  if (!raw || typeof SpeechSynthesisUtterance === 'undefined') return null
  syncNativeVoices(raw)
  return {
    getVoices: () =>
      syncNativeVoices(raw).map((voice) => ({
        lang: voice.lang,
        name: voice.name,
        localService: voice.localService,
      })),
    cancel: () => {
      try {
        raw.cancel()
      } catch {
        // ignore
      }
    },
    speak(utterance) {
      const native = new SpeechSynthesisUtterance(utterance.text)
      native.lang = utterance.lang
      native.rate = utterance.rate
      native.pitch = utterance.pitch
      const nativeList = syncNativeVoices(raw)
      const match = nativeList.find(
        (voice) => voice.lang === utterance.voice?.lang && voice.name === utterance.voice?.name,
      )
      if (match) native.voice = match
      native.onerror = (event) => {
        utterance.onerror?.({ error: event.error })
      }
      raw.speak(native)
    },
  }
}

export function createBrowserAudioPlayer(): AudioClipPlayer {
  let active: HTMLAudioElement | null = null
  return {
    async play(url: string): Promise<boolean> {
      if (typeof Audio === 'undefined') return false
      try {
        if (active) {
          active.pause()
          active.currentTime = 0
        }
        const audio = new Audio(url)
        active = audio
        await audio.play()
        return true
      } catch {
        return false
      }
    },
    stop() {
      if (!active) return
      try {
        active.pause()
        active.currentTime = 0
      } catch {
        // ignore
      }
      active = null
    },
  }
}

export function speakChinese(options: {
  text: string
  synth: SpeakSynth | null
  rate?: number
  pitch?: number
  onerror?: (event: { error?: string }) => void
}): { ok: true } | { ok: false; reason: SpeakFailReason } {
  const synth = options.synth
  if (!synth) return { ok: false, reason: 'unsupported' }
  try {
    synth.cancel()
    const utterance: SpeakUtterance = {
      text: options.text,
      lang: 'zh-CN',
      rate: options.rate ?? 0.88,
      pitch: options.pitch ?? 1.04,
      voice: pickZhVoice(synth.getVoices()) ?? null,
      onerror: options.onerror ?? null,
    }
    synth.speak(utterance)
    return { ok: true }
  } catch {
    return { ok: false, reason: 'error' }
  }
}

export function createSpeechEngine(options: {
  isEnabled: () => boolean
  synth?: SpeakSynth | null
  clipPlayer?: AudioClipPlayer | null
  baseUrl?: string
  staticAudioKeys?: ReadonlySet<string>
}): SpeechEngine {
  const synth =
    options.synth !== undefined
      ? options.synth
      : typeof window !== 'undefined'
        ? wrapBrowserSynth(window.speechSynthesis)
        : null
  const clipPlayer = options.clipPlayer !== undefined ? options.clipPlayer : createBrowserAudioPlayer()
  const baseUrl = options.baseUrl ?? (typeof import.meta !== 'undefined' ? import.meta.env.BASE_URL : '/')
  const audioKeys = options.staticAudioKeys ?? STATIC_AUDIO_KEYS

  function audioUrl(key: string): string {
    const root = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    return `${root}audio/${key}.mp3`
  }

  return {
    speak(text, opts) {
      if (!opts?.force && !options.isEnabled()) return false
      if (!text.trim()) return false
      clipPlayer?.stop()
      const key = opts?.audioKey
      if (key && audioKeys.has(key) && clipPlayer) {
        void clipPlayer.play(audioUrl(key)).then((ok) => {
          if (!ok) {
            speakChinese({ text, synth, rate: opts?.rate })
          }
        })
        return true
      }
      return speakChinese({ text, synth, rate: opts?.rate }).ok
    },
    cancel() {
      clipPlayer?.stop()
      try {
        synth?.cancel()
      } catch {
        // ignore
      }
    },
  }
}
