import { createApp, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getHanziById } from '../data/hanziBank'
import { getTraceById, TRACE_BANK, type TracePoint } from '../data/traceBank'
import traceView from '../views/traceView.vue'
import {
  buildTraceRound,
  evaluateStrokeTrace,
  isValidTraceQuestion,
  polylineLength,
  samplePolylinePoint,
  strokeToSvgPath,
} from './traceProblem'

function seededRng(seed = 101): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 0x100000000
    return state / 0x100000000
  }
}

describe('traceBank integrity', () => {
  it('contains 40 unique beginner characters with valid 0..100 stroke coordinates', () => {
    expect(TRACE_BANK).toHaveLength(40)

    const expectedCounts: Record<string, number> = {
      一: 1,
      二: 2,
      三: 3,
      四: 5,
      五: 4,
      六: 4,
      七: 2,
      八: 2,
      九: 2,
      十: 2,
      人: 2,
      大: 3,
      木: 4,
      口: 3,
      日: 4,
      月: 4,
      山: 3,
      水: 4,
      火: 4,
      土: 3,
      上: 3,
      下: 3,
      小: 3,
      女: 3,
      门: 3,
      马: 3,
      天: 4,
      云: 4,
      牛: 4,
      手: 4,
      心: 4,
      少: 4,
      车: 4,
      风: 4,
      书: 4,
      田: 5,
      石: 5,
      白: 5,
      瓜: 5,
      目: 5,
    }

    const ids = new Set<string>()
    const chars = new Set<string>()

    for (const entry of TRACE_BANK) {
      expect(ids.has(entry.id)).toBe(false)
      expect(chars.has(entry.char)).toBe(false)
      ids.add(entry.id)
      chars.add(entry.char)

      expect(getTraceById(entry.id)).toBe(entry)
      expect(entry.strokes).toHaveLength(expectedCounts[entry.char]!)

      if (entry.artHanziId) {
        expect(getHanziById(entry.artHanziId)).toBeDefined()
      }

      for (const stroke of entry.strokes) {
        expect(stroke.name.length).toBeGreaterThan(0)
        expect(stroke.points.length).toBeGreaterThanOrEqual(2)
        for (const [x, y] of stroke.points) {
          expect(x).toBeGreaterThanOrEqual(0)
          expect(x).toBeLessThanOrEqual(100)
          expect(y).toBeGreaterThanOrEqual(0)
          expect(y).toBeLessThanOrEqual(100)
        }
      }
    }

    expect(getTraceById('nonexistent')).toBeUndefined()
  })
})

describe('traceProblem round generation & validation', () => {
  it('builds 10 unique valid trace questions gently ordered by stroke count', () => {
    const round = buildTraceRound({ rng: seededRng(37) })
    expect(round).toHaveLength(10)

    const seen = new Set<string>()
    let prevStrokes = 0
    for (const q of round) {
      expect(isValidTraceQuestion(q)).toBe(true)
      expect(seen.has(q.traceId)).toBe(false)
      seen.add(q.traceId)

      const strokeCount = getTraceById(q.traceId)!.strokes.length
      expect(strokeCount).toBeGreaterThanOrEqual(prevStrokes)
      prevStrokes = strokeCount
    }
  })

  it('respects custom count and clamps safely to bank bounds', () => {
    expect(buildTraceRound({ count: 0, rng: seededRng(1) })).toHaveLength(0)
    expect(buildTraceRound({ count: 5, rng: seededRng(2) })).toHaveLength(5)
    expect(buildTraceRound({ count: 99, rng: seededRng(3) })).toHaveLength(TRACE_BANK.length)
  })

  it('validates TraceQuestion shapes strictly', () => {
    expect(isValidTraceQuestion({ traceId: 'ri' })).toBe(true)
    expect(isValidTraceQuestion({ traceId: 'unknown_char' })).toBe(false)
    expect(isValidTraceQuestion({})).toBe(false)
    expect(isValidTraceQuestion(null)).toBe(false)
    expect(isValidTraceQuestion('ri')).toBe(false)
  })
})

describe('strokeToSvgPath & polyline sampling', () => {
  it('formats SVG path commands cleanly', () => {
    expect(strokeToSvgPath([])).toBe('')
    expect(strokeToSvgPath([[20, 30]])).toBe('M 20 30')
    expect(
      strokeToSvgPath([
        [16, 51],
        [50.24, 50],
        [84, 49],
      ]),
    ).toBe('M 16 51 L 50.2 50 L 84 49')
  })

  it('samples polyline start, midpoint, and end accurately', () => {
    const corner: readonly TracePoint[] = [
      [20, 20],
      [70, 20],
      [70, 70],
    ]
    expect(polylineLength(corner)).toBe(100)
    expect(samplePolylinePoint(corner, 0).point).toEqual([20, 20])
    expect(samplePolylinePoint(corner, 0.5).point).toEqual([70, 20])
    expect(samplePolylinePoint(corner, 1).point).toEqual([70, 70])
  })
})

describe('evaluateStrokeTrace (forgiving 5yo finger evaluator)', () => {
  it('accepts exact traces for every stroke in TRACE_BANK', () => {
    for (const entry of TRACE_BANK) {
      for (const stroke of entry.strokes) {
        expect(evaluateStrokeTrace(stroke, stroke.points)).toEqual({ ok: true })
      }
    }
  })

  it('accepts wobbly 5-year-old finger traces within generous tolerances', () => {
    const yiStroke = getTraceById('yi')!.strokes[0]!
    const wobbly: TracePoint[] = [
      [22, 62],
      [34, 40],
      [50, 65],
      [68, 38],
      [78, 56],
    ]
    expect(evaluateStrokeTrace(yiStroke, wobbly)).toEqual({ ok: true })

    // 孩子写「月」的横折钩时忘了勾起尾巴，也温和通过
    const yueHook = getTraceById('yue')!.strokes[1]!
    expect(
      evaluateStrokeTrace(yueHook, [
        [34, 22],
        [70, 21],
        [71, 80],
      ]),
    ).toEqual({ ok: true })
  })

  it('allows generous single taps and short swipes for short dot strokes (length < 16)', () => {
    const huoDot = getTraceById('huo')!.strokes[0]!
    expect(polylineLength(huoDot.points)).toBeLessThan(16)

    // 轻点中心附近
    expect(evaluateStrokeTrace(huoDot, [[25, 42]])).toEqual({ ok: true })
    // 稍微偏一点但在 26 半径内
    expect(evaluateStrokeTrace(huoDot, [[38, 50]])).toEqual({ ok: true })
    // 远离点画
    expect(evaluateStrokeTrace(huoDot, [[80, 80]])).toEqual({ ok: false, reason: 'off_start' })
    // 从点画拖太远
    expect(
      evaluateStrokeTrace(huoDot, [
        [25, 42],
        [82, 82],
      ]),
    ).toEqual({ ok: false, reason: 'off_end' })
  })

  it('rejects too-short, wrong-start/reversed, off-end, and off-path strokes clearly', () => {
    const yiStroke = getTraceById('yi')!.strokes[0]!

    // 空轨迹或太短（< 45%）
    expect(evaluateStrokeTrace(yiStroke, [])).toEqual({ ok: false, reason: 'too_short' })
    expect(evaluateStrokeTrace(yiStroke, [[16, 51]])).toEqual({ ok: false, reason: 'too_short' })
    expect(
      evaluateStrokeTrace(yiStroke, [
        [16, 51],
        [34, 51],
      ]),
    ).toEqual({ ok: false, reason: 'too_short' })

    // 反向画横（从右到左）：起点偏离
    expect(
      evaluateStrokeTrace(yiStroke, [
        [84, 49],
        [16, 51],
      ]),
    ).toEqual({ ok: false, reason: 'off_start' })

    // 长度超过 45% 但终点偏离超过 28
    expect(
      evaluateStrokeTrace(yiStroke, [
        [16, 51],
        [52, 50],
      ]),
    ).toEqual({ ok: false, reason: 'off_end' })

    // 起点终点都对，但中间大幅绕远偏离路径 > 30
    expect(
      evaluateStrokeTrace(yiStroke, [
        [16, 51],
        [50, 92],
        [84, 49],
      ]),
    ).toEqual({ ok: false, reason: 'off_path' })
  })
})

describe('traceView component interactions', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('renders sand tray and emits strokeDone / strokeRetry / speak on pointer interaction', async () => {
    const entry = getTraceById('yi')!
    const onSpeak = vi.fn()
    const onStrokeDone = vi.fn()
    const onStrokeRetry = vi.fn()

    const container = document.createElement('div')
    document.body.appendChild(container)

    const instance = createApp(traceView, {
      question: { traceId: entry.id },
      entry,
      completedStrokes: 0,
      index: 0,
      total: 10,
      showPinyin: true,
      busy: false,
      speaking: false,
      promptHeard: false,
      feedback: { mood: 'idle', pickedId: null, note: '', wrongSlots: [] },
      onSpeak,
      onStrokeDone,
      onStrokeRetry,
    })
    instance.mount(container)
    await nextTick()

    expect(container.querySelector('[data-view="trace"]')).not.toBeNull()
    expect(container.querySelector('[data-trace-stroke-pill]')?.textContent).toContain('第 1 / 1 笔')
    expect(container.querySelector('[data-trace-stroke-pill]')?.textContent).toContain('横')

    ;(container.querySelector('[data-trace-speak]') as HTMLButtonElement).click()
    expect(onSpeak).toHaveBeenCalledTimes(1)

    const pad = container.querySelector('[data-trace-pad]') as SVGSVGElement
    pad.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        right: 100,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    // 画太短 -> 温和重试
    pad.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 16, clientY: 50 }))
    pad.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 24, clientY: 50 }))
    pad.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 24, clientY: 50 }))
    await nextTick()
    expect(onStrokeRetry).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-trace-note]')?.textContent).toContain('顺着小萤火虫再画一次哦')

    // 顺着横画完 -> 触发 strokeDone(0)
    pad.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, clientX: 16, clientY: 51 }))
    pad.dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, clientX: 50, clientY: 50 }))
    pad.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, clientX: 84, clientY: 49 }))
    await nextTick()
    expect(onStrokeDone).toHaveBeenCalledWith(0)

    instance.unmount()
  })

  it('shows glowing celebration medallion and hanzi-art when character is completed', async () => {
    const entry = getTraceById('ri')!
    const container = document.createElement('div')
    document.body.appendChild(container)

    const instance = createApp(traceView, {
      question: { traceId: entry.id },
      entry,
      completedStrokes: entry.strokes.length,
      index: 2,
      total: 10,
      showPinyin: false,
      busy: true,
      feedback: { mood: 'correct', pickedId: entry.id, note: '日 · 太阳', wrongSlots: [] },
    })
    instance.mount(container)
    await nextTick()

    expect(container.querySelectorAll('[data-pinyin]').length).toBe(0)
    expect(container.querySelector('[data-trace-celebration]')).not.toBeNull()
    expect(container.querySelector('[data-trace-celebration] [data-art-id="ri"]')).not.toBeNull()
    expect(container.querySelector('[data-trace-firefly]')).toBeNull()

    instance.unmount()
  })
})
