import { STATIC_AUDIO_KEYS } from '../data/staticAudioKeys'

export { STATIC_AUDIO_KEYS }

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
  onstart?: (() => void) | null
  onend?: (() => void) | null
  onerror?: ((event: { error?: string }) => void) | null
}

export type SpeakSynth = {
  getVoices(): SpeakVoice[]
  isBusy(): boolean
  isPaused(): boolean
  resume(): void
  cancel(): void
  speak(utterance: SpeakUtterance): void
}

export type AudioClipPlayer = {
  play(url: string): Promise<boolean>
  stop(): void
  unlock?: () => void
  setOnEnded?: (cb: (() => void) | null) => void
}

export type SpeechEngine = {
  speak(text: string, options?: { audioKey?: string; rate?: number; force?: boolean }): boolean
  cancel(): void
  unlock?: () => void
  describeVoice?: () => string
}

/**
 * 强引用活跃的 SpeechSynthesisUtterance，防止 Chrome / Safari 垃圾回收提前中止朗读。
 */
const retainedUtterances = new Set<SpeechSynthesisUtterance>()

function scoreZhVoice(voice: SpeakVoice): number {
  const lang = voice.lang.toLowerCase().replace('_', '-')
  if (!lang.startsWith('zh')) return -1
  let score = 10
  // 严格优先本机离线中文语音，避免网络 TTS 语音在弱网/代理环境静默卡死
  if (voice.localService) score += 50
  if (lang === 'zh-cn' || lang.startsWith('zh-cn-') || lang.startsWith('zh-hans')) score += 20
  else if (lang === 'zh') score += 10
  else score += 4
  if (
    /tingting|ting-ting|xiaoxiao|xiaoyi|meijia|yunxi|lili|sin-ji|yating|huihui|yaoyao/i.test(
      voice.name,
    )
  ) {
    score += 6
  }
  // 避开已知容易超时或质量较差的语音标识
  if (/compact|eloquence|espeak/i.test(voice.name)) {
    score -= 8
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
  let fresh: SpeechSynthesisVoice[] = []
  try {
    fresh = raw.getVoices()
  } catch {
    fresh = []
  }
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
    isBusy: () => {
      try {
        return Boolean(raw.speaking || raw.pending)
      } catch {
        return false
      }
    },
    isPaused: () => {
      try {
        return Boolean(raw.paused)
      } catch {
        return false
      }
    },
    resume: () => {
      try {
        raw.resume()
      } catch {
        // ignore
      }
    },
    cancel: () => {
      try {
        raw.cancel()
      } catch {
        // ignore
      }
      retainedUtterances.clear()
    },
    speak(utterance) {
      const native = new SpeechSynthesisUtterance(utterance.text)
      native.lang = utterance.lang
      native.rate = utterance.rate
      native.pitch = utterance.pitch
      if (utterance.voice) {
        const nativeList = syncNativeVoices(raw)
        const match = nativeList.find(
          (voice) => voice.lang === utterance.voice?.lang && voice.name === utterance.voice?.name,
        )
        if (match) native.voice = match
      }
      retainedUtterances.add(native)
      // 防止极端情况下集合膨胀
      if (retainedUtterances.size > 16) {
        const oldest = retainedUtterances.values().next().value
        if (oldest) retainedUtterances.delete(oldest)
      }
      native.onstart = () => {
        utterance.onstart?.()
      }
      native.onend = () => {
        retainedUtterances.delete(native)
        utterance.onend?.()
      }
      native.onerror = (event) => {
        retainedUtterances.delete(native)
        utterance.onerror?.({ error: event.error })
      }
      if (raw.paused) {
        try {
          raw.resume()
        } catch {
          // ignore
        }
      }
      raw.speak(native)
    },
  }
}

// 44 字节静音 WAV，用于在首次点击手势时解锁 iOS Safari 音频播放通道
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'

export function createBrowserAudioPlayer(): AudioClipPlayer {
  let active: HTMLAudioElement | null = null
  let unlocked = false
  let onEndedCb: (() => void) | null = null

  function ensureAudio(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null
    if (!active) {
      active = new Audio()
      active.preload = 'auto'
      active.onended = () => {
        onEndedCb?.()
      }
      active.onerror = () => {
        onEndedCb?.()
      }
    }
    return active
  }

  return {
    unlock() {
      if (unlocked) return
      const audio = ensureAudio()
      if (!audio) return
      unlocked = true
      try {
        // 仅在尚未播放真实音频时用极短静音数据解锁移动端自动播放限制
        if (!audio.src || audio.paused) {
          audio.src = SILENT_WAV_DATA_URI
          audio.muted = true
          const p = audio.play()
          if (p && typeof p.then === 'function') {
            void p
              .then(() => {
                if (audio.src === SILENT_WAV_DATA_URI) {
                  audio.pause()
                  audio.currentTime = 0
                }
                audio.muted = false
              })
              .catch(() => {
                audio.muted = false
              })
          } else {
            audio.muted = false
          }
        }
      } catch {
        audio.muted = false
      }
    },
    setOnEnded(cb) {
      onEndedCb = cb
    },
    async play(url: string): Promise<boolean> {
      const audio = ensureAudio()
      if (!audio) return false
      try {
        audio.pause()
        audio.muted = false
        audio.src = url
        audio.currentTime = 0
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
    },
  }
}

export function speakChinese(options: {
  text: string
  synth: SpeakSynth | null
  rate?: number
  pitch?: number
  useVoice?: boolean
  onstart?: () => void
  onend?: () => void
  onerror?: (event: { error?: string }) => void
}): { ok: true; usedVoice: boolean } | { ok: false; reason: SpeakFailReason } {
  const synth = options.synth
  if (!synth) return { ok: false, reason: 'unsupported' }
  try {
    if (synth.isPaused()) synth.resume()
    const pickedVoice =
      options.useVoice === false ? null : (pickZhVoice(synth.getVoices()) ?? null)
    const utterance: SpeakUtterance = {
      text: options.text,
      lang: 'zh-CN',
      rate: options.rate ?? 0.9,
      // iOS Safari 部分中文语音非默认 pitch 会静默失败，保持 1.0 最稳
      pitch: options.pitch ?? 1.0,
      voice: pickedVoice,
      onstart: options.onstart ?? null,
      onend: options.onend ?? null,
      onerror: options.onerror ?? null,
    }
    synth.speak(utterance)
    return { ok: true, usedVoice: pickedVoice !== null }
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
  onSpeakingChange?: (speaking: boolean) => void
  schedule?: (fn: () => void, ms: number) => number
  cancelTimer?: (id: number) => void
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
  const schedule =
    options.schedule ??
    ((fn: () => void, ms: number) =>
      typeof window !== 'undefined' ? window.setTimeout(fn, ms) : Number(setTimeout(fn, ms)))
  const cancelTimer =
    options.cancelTimer ??
    ((id: number) => {
      if (typeof window !== 'undefined') window.clearTimeout(id)
      else clearTimeout(id)
    })

  let speakSeq = 0
  let delayTimer = 0
  let watchdogTimer = 0
  let unlocked = false

  function clearTimers() {
    if (delayTimer) {
      cancelTimer(delayTimer)
      delayTimer = 0
    }
    if (watchdogTimer) {
      cancelTimer(watchdogTimer)
      watchdogTimer = 0
    }
  }

  function setSpeaking(next: boolean) {
    options.onSpeakingChange?.(next)
  }

  function audioUrl(key: string): string {
    const root = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    return `${root}audio/${key}.mp3`
  }

  function dispatchSpeech(text: string, rate: number | undefined, seq: number, allowVoice: boolean) {
    if (seq !== speakSeq || !synth) return
    let started = false
    let retried = false

    const triggerFallback = () => {
      if (retried || !allowVoice || seq !== speakSeq || !synth) return
      retried = true
      if (synth.isBusy()) synth.cancel()
      synth.resume()
      dispatchSpeech(text, rate, seq, false)
    }

    const res = speakChinese({
      text,
      synth,
      rate,
      useVoice: allowVoice,
      onstart: () => {
        if (seq !== speakSeq) return
        started = true
        if (watchdogTimer) {
          cancelTimer(watchdogTimer)
          watchdogTimer = 0
        }
        setSpeaking(true)
      },
      onend: () => {
        if (seq !== speakSeq) return
        if (watchdogTimer) {
          cancelTimer(watchdogTimer)
          watchdogTimer = 0
        }
        setSpeaking(false)
      },
      onerror: (event) => {
        if (seq !== speakSeq) return
        if (watchdogTimer) {
          cancelTimer(watchdogTimer)
          watchdogTimer = 0
        }
        const err = event.error ?? ''
        if (err !== 'canceled' && err !== 'interrupted' && allowVoice) {
          triggerFallback()
          return
        }
        setSpeaking(false)
      },
    })

    if (!res.ok) {
      setSpeaking(false)
      return
    }

    // 看门狗：若 450ms 内仍未启动且空闲（典型 Chrome/Safari 卡队列或绑定语音失效），自动 resume 并改用系统默认中文语音重试一次
    watchdogTimer = schedule(() => {
      watchdogTimer = 0
      if (seq !== speakSeq || started || !synth) return
      if (synth.isPaused()) synth.resume()
      if (!synth.isBusy() && res.usedVoice) {
        triggerFallback()
      }
    }, 450)
  }

  function speakViaSynth(text: string, rate?: number) {
    if (!synth) return false
    clearTimers()
    speakSeq += 1
    const seq = speakSeq

    // 关键修复：空闲时绝不调用 cancel()，直接同步 speak() 保留 iOS Safari 用户手势信任；
    // 仅在正在播放/排队时 cancel，并延后 60ms 再 speak 防止 Chrome/Safari 同帧吞音。
    if (synth.isBusy()) {
      synth.cancel()
      delayTimer = schedule(() => {
        delayTimer = 0
        dispatchSpeech(text, rate, seq, true)
      }, 60)
      return true
    }

    dispatchSpeech(text, rate, seq, true)
    return true
  }

  let activeClipSeq = 0
  clipPlayer?.setOnEnded?.(() => {
    if (activeClipSeq === speakSeq) {
      setSpeaking(false)
    }
  })

  return {
    unlock() {
      clipPlayer?.unlock?.()
      if (unlocked || !synth) return
      unlocked = true
      try {
        synth.getVoices()
        if (synth.isPaused()) synth.resume()
      } catch {
        // ignore
      }
    },
    describeVoice() {
      if (audioKeys.size > 0 && clipPlayer) {
        return '内置温暖女声语音包（离线 MP3 · 自动回退本机语音）'
      }
      if (!synth) return '当前浏览器不支持语音朗读'
      const picked = pickZhVoice(synth.getVoices())
      if (!picked) return '系统默认中文语音（zh-CN）'
      return `${picked.name} (${picked.lang}${picked.localService ? ' · 本机' : ' · 网络'})`
    },
    speak(text, opts) {
      if (!opts?.force && !options.isEnabled()) return false
      if (!text.trim()) return false
      clipPlayer?.stop()
      const key = opts?.audioKey
      if (key && audioKeys.has(key) && clipPlayer) {
        clearTimers()
        try {
          if (synth?.isBusy()) synth.cancel()
        } catch {
          // ignore
        }
        speakSeq += 1
        const seq = speakSeq
        activeClipSeq = seq
        setSpeaking(true)
        void clipPlayer.play(audioUrl(key)).then((ok) => {
          if (seq !== speakSeq) return
          if (!ok) {
            speakViaSynth(text, opts?.rate)
          } else if (!clipPlayer.setOnEnded) {
            setSpeaking(false)
          }
        })
        return true
      }
      return speakViaSynth(text, opts?.rate)
    },
    cancel() {
      speakSeq += 1
      activeClipSeq = 0
      clearTimers()
      clipPlayer?.stop()
      setSpeaking(false)
      try {
        if (synth?.isBusy()) synth.cancel()
      } catch {
        // ignore
      }
    },
  }
}
