export type SoundKind = 'tap' | 'hop' | 'pop' | 'correct' | 'wrong' | 'complete'

/** 中国五声音阶（宫商角徵羽：C5, D5, E5, G5, A5, C6） */
export const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const

export type SoundPlayer = {
  play(kind: SoundKind, step?: number): void
  unlock?: () => void
}

type ToneStep = {
  freq: number
  endFreq?: number
  delaySec?: number
  durationSec: number
  gain: number
  type?: OscillatorType
  /** 二次泛音倍数（如 2 模拟古筝/木琴明亮共鸣） */
  overtone?: number
  /** 三次泛音倍数（柔和拨弦质感） */
  overtone2?: number
}

function getAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    AudioContext?: new () => AudioContext
    webkitAudioContext?: new () => AudioContext
  }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

function pentatonicNote(step: number): number {
  const safe = Math.abs(Math.floor(step)) % PENTATONIC_HZ.length
  return PENTATONIC_HZ[safe]!
}

export function createSoundPlayer(isEnabled: () => boolean): SoundPlayer {
  let ctx: AudioContext | null = null
  let unlocked = false

  function getOrCreateContext(): AudioContext | null {
    const Ctor = getAudioContextCtor()
    if (!Ctor) return null
    try {
      if (!ctx) ctx = new Ctor()
      return ctx
    } catch {
      return null
    }
  }

  function unlock() {
    const audio = getOrCreateContext()
    if (!audio) return
    try {
      if (audio.state === 'suspended') {
        void audio.resume().catch(() => {})
      }
      if (!unlocked && typeof audio.createBuffer === 'function' && typeof audio.createBufferSource === 'function') {
        // 播放 1 采样静音脉冲，解锁 iOS Safari Web Audio 会话
        const buffer = audio.createBuffer(1, 1, 22050)
        const source = audio.createBufferSource()
        source.buffer = buffer
        source.connect(audio.destination)
        source.start(0)
        unlocked = true
      }
    } catch {
      // 忽略受限环境异常
    }
  }

  function scheduleSteps(audio: AudioContext, steps: readonly ToneStep[]) {
    try {
      const base = audio.currentTime + 0.005
      for (const step of steps) {
        const start = base + (step.delaySec ?? 0)
        const stop = start + step.durationSec
        const osc = audio.createOscillator()
        const amp = audio.createGain()
        osc.type = step.type ?? 'sine'
        osc.frequency.setValueAtTime(step.freq, start)
        if (step.endFreq) {
          osc.frequency.exponentialRampToValueAtTime(step.endFreq, stop)
        }
        // 快速拨弦起音 + 温润古筝/木琴余韵
        const attack = Math.min(0.01, step.durationSec * 0.18)
        amp.gain.setValueAtTime(0.0001, start)
        amp.gain.linearRampToValueAtTime(step.gain, start + attack)
        amp.gain.exponentialRampToValueAtTime(0.0001, stop)
        osc.connect(amp)
        amp.connect(audio.destination)
        osc.start(start)
        osc.stop(stop + 0.018)

        // 二次泛音：手机外放更清亮圆润
        if (step.overtone) {
          const harm = audio.createOscillator()
          const harmAmp = audio.createGain()
          harm.type = 'sine'
          harm.frequency.setValueAtTime(step.freq * step.overtone, start)
          harmAmp.gain.setValueAtTime(0.0001, start)
          harmAmp.gain.linearRampToValueAtTime(step.gain * 0.24, start + attack)
          harmAmp.gain.exponentialRampToValueAtTime(0.0001, start + step.durationSec * 0.62)
          harm.connect(harmAmp)
          harmAmp.connect(audio.destination)
          harm.start(start)
          harm.stop(stop + 0.015)
        }

        // 三次柔和泛音：模拟拨动筝弦时的瞬态木质光泽
        if (step.overtone2) {
          const h3 = audio.createOscillator()
          const h3Amp = audio.createGain()
          h3.type = 'triangle'
          h3.frequency.setValueAtTime(step.freq * step.overtone2, start)
          h3Amp.gain.setValueAtTime(0.0001, start)
          h3Amp.gain.linearRampToValueAtTime(step.gain * 0.09, start + attack)
          h3Amp.gain.exponentialRampToValueAtTime(0.0001, start + step.durationSec * 0.36)
          h3.connect(h3Amp)
          h3Amp.connect(audio.destination)
          h3.start(start)
          h3.stop(stop + 0.015)
        }
      }
    } catch {
      // 音频受限环境静默降级
    }
  }

  function playSteps(steps: readonly ToneStep[]) {
    if (!isEnabled()) return
    const audio = getOrCreateContext()
    if (!audio) return
    try {
      if (audio.state === 'suspended') {
        void audio
          .resume()
          .then(() => {
            if (isEnabled() && audio.state === 'running') {
              scheduleSteps(audio, steps)
            }
          })
          .catch(() => {})
        return
      }
      scheduleSteps(audio, steps)
    } catch {
      // ignore
    }
  }

  return {
    unlock,
    play(kind: SoundKind, step?: number) {
      if (!isEnabled()) return
      if (kind === 'tap') {
        const freq = step !== undefined ? pentatonicNote(step) : 523.25
        playSteps([
          { freq, durationSec: 0.085, gain: 0.17, type: 'triangle', overtone: 2 },
        ])
        return
      }
      if (kind === 'hop') {
        // 每描完一笔或步进一次，沿五声音阶宫→商→角→徵→羽上行拨弦
        const freq = pentatonicNote(step ?? 0)
        playSteps([
          { freq, durationSec: 0.16, gain: 0.2, type: 'sine', overtone: 2, overtone2: 3 },
        ])
        return
      }
      if (kind === 'pop') {
        const freq = step !== undefined ? pentatonicNote(step) : 659.25
        playSteps([
          { freq, endFreq: freq * 1.12, durationSec: 0.11, gain: 0.19, type: 'sine', overtone: 2 },
        ])
        return
      }
      if (kind === 'wrong') {
        // 温润低音木鱼轻叩（D4 → C4），不刺耳不吓人
        playSteps([
          { freq: 293.66, endFreq: 261.63, durationSec: 0.13, gain: 0.16, type: 'triangle' },
          { freq: 261.63, endFreq: 220.0, delaySec: 0.1, durationSec: 0.14, gain: 0.14, type: 'triangle' },
        ])
        return
      }
      if (kind === 'correct') {
        // 清脆古筝三连音（宫 C5 → 角 E5 → 徵 G5）
        playSteps([
          { freq: 523.25, durationSec: 0.14, gain: 0.21, type: 'sine', overtone: 2, overtone2: 3 },
          { freq: 659.25, delaySec: 0.075, durationSec: 0.16, gain: 0.22, type: 'sine', overtone: 2, overtone2: 3 },
          { freq: 783.99, delaySec: 0.15, durationSec: 0.24, gain: 0.24, type: 'sine', overtone: 2, overtone2: 3 },
        ])
        return
      }
      // 整轮通关：五声音阶欢快古筝琶音（C5 → D5 → E5 → G5 → A5 → C6）
      playSteps([
        { freq: 523.25, durationSec: 0.14, gain: 0.2, type: 'sine', overtone: 2, overtone2: 3 },
        { freq: 587.33, delaySec: 0.07, durationSec: 0.14, gain: 0.2, type: 'sine', overtone: 2 },
        { freq: 659.25, delaySec: 0.14, durationSec: 0.15, gain: 0.21, type: 'sine', overtone: 2, overtone2: 3 },
        { freq: 783.99, delaySec: 0.21, durationSec: 0.17, gain: 0.22, type: 'sine', overtone: 2 },
        { freq: 880.0, delaySec: 0.28, durationSec: 0.19, gain: 0.23, type: 'sine', overtone: 2, overtone2: 3 },
        { freq: 1046.5, delaySec: 0.36, durationSec: 0.34, gain: 0.25, type: 'sine', overtone: 2, overtone2: 3 },
      ])
    },
  }
}
