export type SoundKind = 'tap' | 'hop' | 'pop' | 'correct' | 'wrong' | 'complete'

export type SoundPlayer = {
  play(kind: SoundKind): void
  unlock?: () => void
}

type ToneStep = {
  freq: number
  endFreq?: number
  delaySec?: number
  durationSec: number
  gain: number
  type?: OscillatorType
  overtone?: number
}

function getAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    AudioContext?: new () => AudioContext
    webkitAudioContext?: new () => AudioContext
  }
  return w.AudioContext ?? w.webkitAudioContext ?? null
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
        const attack = Math.min(0.012, step.durationSec * 0.22)
        amp.gain.setValueAtTime(0.0001, start)
        amp.gain.linearRampToValueAtTime(step.gain, start + attack)
        amp.gain.exponentialRampToValueAtTime(0.0001, stop)
        osc.connect(amp)
        amp.connect(audio.destination)
        osc.start(start)
        osc.stop(stop + 0.015)

        // 柔和木琴泛音，手机外放更清晰圆润
        if (step.overtone) {
          const harm = audio.createOscillator()
          const harmAmp = audio.createGain()
          harm.type = 'sine'
          harm.frequency.setValueAtTime(step.freq * step.overtone, start)
          harmAmp.gain.setValueAtTime(0.0001, start)
          harmAmp.gain.linearRampToValueAtTime(step.gain * 0.28, start + attack)
          harmAmp.gain.exponentialRampToValueAtTime(0.0001, start + step.durationSec * 0.65)
          harm.connect(harmAmp)
          harmAmp.connect(audio.destination)
          harm.start(start)
          harm.stop(stop + 0.015)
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
    play(kind: SoundKind) {
      if (!isEnabled()) return
      if (kind === 'tap') {
        playSteps([{ freq: 560, endFreq: 420, durationSec: 0.06, gain: 0.18, type: 'triangle' }])
        return
      }
      if (kind === 'hop') {
        playSteps([
          { freq: 420, endFreq: 680, durationSec: 0.085, gain: 0.2, type: 'sine', overtone: 2 },
        ])
        return
      }
      if (kind === 'pop') {
        playSteps([
          { freq: 480, endFreq: 820, durationSec: 0.08, gain: 0.2, type: 'sine', overtone: 2 },
        ])
        return
      }
      if (kind === 'wrong') {
        playSteps([
          { freq: 290, endFreq: 220, durationSec: 0.12, gain: 0.18, type: 'triangle' },
          { freq: 235, endFreq: 185, delaySec: 0.1, durationSec: 0.13, gain: 0.16, type: 'triangle' },
        ])
        return
      }
      if (kind === 'correct') {
        playSteps([
          { freq: 523.25, durationSec: 0.12, gain: 0.22, type: 'sine', overtone: 2 },
          { freq: 659.25, delaySec: 0.085, durationSec: 0.18, gain: 0.24, type: 'sine', overtone: 2 },
        ])
        return
      }
      playSteps([
        { freq: 523.25, durationSec: 0.12, gain: 0.22, type: 'sine', overtone: 2 },
        { freq: 659.25, delaySec: 0.085, durationSec: 0.13, gain: 0.22, type: 'sine', overtone: 2 },
        { freq: 783.99, delaySec: 0.17, durationSec: 0.15, gain: 0.24, type: 'sine', overtone: 2 },
        { freq: 1046.5, delaySec: 0.26, durationSec: 0.28, gain: 0.26, type: 'sine', overtone: 2 },
      ])
    },
  }
}
