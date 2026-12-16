export type SoundKind = 'tap' | 'hop' | 'pop' | 'correct' | 'wrong' | 'complete'

export type SoundPlayer = {
  play(kind: SoundKind): void
}

type ToneStep = {
  freq: number
  endFreq?: number
  delaySec?: number
  durationSec: number
  gain: number
  type?: OscillatorType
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

  function ensureContext(): AudioContext | null {
    if (!isEnabled()) return null
    const Ctor = getAudioContextCtor()
    if (!Ctor) return null
    try {
      if (!ctx) ctx = new Ctor()
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {})
      }
      return ctx
    } catch {
      return null
    }
  }

  function playSteps(steps: readonly ToneStep[]) {
    const audio = ensureContext()
    if (!audio) return
    try {
      const base = audio.currentTime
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
        amp.gain.setValueAtTime(0.0001, start)
        amp.gain.linearRampToValueAtTime(step.gain, start + Math.min(0.012, step.durationSec * 0.25))
        amp.gain.exponentialRampToValueAtTime(0.0001, stop)
        osc.connect(amp)
        amp.connect(audio.destination)
        osc.start(start)
        osc.stop(stop + 0.01)
      }
    } catch {
      // 音频受限环境静默降级
    }
  }

  return {
    play(kind: SoundKind) {
      if (!isEnabled()) return
      if (kind === 'tap') {
        playSteps([{ freq: 520, endFreq: 380, durationSec: 0.045, gain: 0.055, type: 'triangle' }])
        return
      }
      if (kind === 'hop') {
        playSteps([{ freq: 360, endFreq: 640, durationSec: 0.075, gain: 0.065, type: 'sine' }])
        return
      }
      if (kind === 'pop') {
        playSteps([{ freq: 440, endFreq: 760, durationSec: 0.065, gain: 0.06, type: 'sine' }])
        return
      }
      if (kind === 'wrong') {
        playSteps([
          { freq: 260, endFreq: 205, durationSec: 0.11, gain: 0.055, type: 'triangle' },
          { freq: 215, endFreq: 180, delaySec: 0.09, durationSec: 0.11, gain: 0.045, type: 'triangle' },
        ])
        return
      }
      if (kind === 'correct') {
        playSteps([
          { freq: 523.25, durationSec: 0.11, gain: 0.075, type: 'sine' },
          { freq: 659.25, delaySec: 0.075, durationSec: 0.16, gain: 0.08, type: 'sine' },
        ])
        return
      }
      playSteps([
        { freq: 523.25, durationSec: 0.11, gain: 0.075, type: 'sine' },
        { freq: 659.25, delaySec: 0.08, durationSec: 0.12, gain: 0.075, type: 'sine' },
        { freq: 783.99, delaySec: 0.16, durationSec: 0.14, gain: 0.08, type: 'sine' },
        { freq: 1046.5, delaySec: 0.25, durationSec: 0.26, gain: 0.085, type: 'sine' },
      ])
    },
  }
}
