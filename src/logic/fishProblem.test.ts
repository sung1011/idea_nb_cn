import { createApp, defineComponent, h, nextTick, reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getHanziById, hanziForScope } from '../data/hanziBank'
import fishView from '../views/fishView.vue'
import {
  buildFishRound,
  findClosestFishIndex,
  isValidFishQuestion,
  type FishQuestion,
} from './fishProblem'

function seededRng(seed = 42): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 0x100000000
    return state / 0x100000000
  }
}

describe('fishProblem', () => {
  it('generates 10 valid questions across all scopes with 4 unique non-homophone options', () => {
    for (const scope of ['tier1', 'tier2', 'all'] as const) {
      const allowedIds = new Set(hanziForScope(scope).map((entry) => entry.id))
      const round = buildFishRound({ scope, rng: seededRng(scope.length * 17 + 3) })
      expect(round).toHaveLength(10)

      const targetIds = new Set<string>()
      for (const q of round) {
        expect(isValidFishQuestion(q)).toBe(true)
        expect(targetIds.has(q.targetId)).toBe(false)
        targetIds.add(q.targetId)
        expect(allowedIds.has(q.targetId)).toBe(true)

        for (const optionId of q.optionIds) {
          expect(allowedIds.has(optionId)).toBe(true)
        }
        const syllables = q.optionIds.map((id) => getHanziById(id)!.syllable)
        expect(new Set(syllables).size).toBe(4)
      }
    }
  })

  it('gently mixes at most 2 valid in-scope reviewIds and ignores duplicates or out-of-scope IDs', () => {
    const round = buildFishRound({
      scope: 'tier1',
      reviewIds: ['hong', 'unknown_id', 'hua', 'hua', 'shan', 'shui', 'huo'],
      rng: seededRng(13),
    })
    const targets = new Set(round.map((q) => q.targetId))
    expect(targets.has('hua')).toBe(true)
    expect(targets.has('shan')).toBe(true)
    expect(targets.has('hong')).toBe(false)
    expect(round).toHaveLength(10)

    const single = buildFishRound({
      scope: 'tier1',
      reviewIds: ['hua', 'shan'],
      count: 1,
      rng: seededRng(13),
    })
    expect(single).toHaveLength(1)
    expect(single[0]!.targetId).toBe('hua')

    expect(buildFishRound({ scope: 'tier1', count: 0, rng: seededRng(5) })).toEqual([])
  })

  it('validates FishQuestion structure, bank membership, uniqueness, and syllable clashes', () => {
    const valid: FishQuestion = {
      targetId: 'yu_fish',
      optionIds: ['yu_fish', 'shan', 'shui', 'huo'],
    }
    expect(isValidFishQuestion(valid)).toBe(true)

    expect(isValidFishQuestion(null)).toBe(false)
    expect(isValidFishQuestion('fish')).toBe(false)
    expect(isValidFishQuestion({ targetId: 'missing', optionIds: ['ri', 'yue', 'shan', 'shui'] })).toBe(false)
    expect(isValidFishQuestion({ targetId: 'ri', optionIds: ['ri', 'yue', 'shan'] })).toBe(false)
    expect(isValidFishQuestion({ targetId: 'ri', optionIds: ['ri', 'ri', 'shan', 'shui'] })).toBe(false)
    expect(isValidFishQuestion({ targetId: 'ri', optionIds: ['yue', 'shan', 'shui', 'huo'] })).toBe(false)
    // 同音字冲突（yu_fish 与 yu_rain 音节均为 yu）
    expect(
      isValidFishQuestion({
        targetId: 'yu_fish',
        optionIds: ['yu_fish', 'yu_rain', 'shan', 'shui'],
      }),
    ).toBe(false)
  })

  it('findClosestFishIndex finds the nearest fish within snapRadius or returns -1', () => {
    const fish = [
      { x: 100, y: 80 },
      { x: 220, y: 150 },
      { x: 140, y: 220 },
      { x: 260, y: 290 },
    ]

    expect(findClosestFishIndex(105, 84, fish, 40)).toBe(0)
    expect(findClosestFishIndex(218, 152, fish, 30)).toBe(1)
    // 精确落在边界 snapRadius 上也应吸住
    expect(findClosestFishIndex(140, 260, fish, 40)).toBe(2)
    // 全部超出吸附半径返回 -1
    expect(findClosestFishIndex(0, 0, fish, 50)).toBe(-1)
    // 多个候选均在半径内时取最近的一条
    expect(
      findClosestFishIndex(
        100,
        100,
        [
          { x: 130, y: 100 },
          { x: 112, y: 100 },
        ],
        40,
      ),
    ).toBe(1)
    // 边界异常入参安全处理
    expect(findClosestFishIndex(100, 100, [], 40)).toBe(-1)
    expect(findClosestFishIndex(100, 100, fish, -1)).toBe(-1)
    expect(findClosestFishIndex(100, 80, fish, 0)).toBe(0)
    expect(findClosestFishIndex(Number.NaN, 80, fish, 40)).toBe(-1)
  })
})

describe('fishView interactions & animation lifecycle', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  function mountFishView(overrides: Partial<{
    hintShown: boolean
    showPinyin: boolean
    busy: boolean
    mood: 'idle' | 'correct' | 'wrong'
    pickedId: string | null
    note: string
  }> = {}) {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const state = reactive({
      question: {
        targetId: 'yu_fish',
        optionIds: ['yu_fish', 'shan', 'shui', 'huo'],
      } as FishQuestion,
      index: 0,
      total: 10,
      hintShown: overrides.hintShown ?? false,
      showPinyin: overrides.showPinyin ?? true,
      busy: overrides.busy ?? false,
      speaking: false,
      promptHeard: false,
      feedback: {
        mood: overrides.mood ?? 'idle',
        pickedId: overrides.pickedId ?? null,
        note: overrides.note ?? '',
        wrongSlots: [] as number[],
      },
    })

    const onSpeak = vi.fn()
    const onToggleHint = vi.fn()
    const onHook = vi.fn()
    const onPick = vi.fn()

    const Host = defineComponent({
      setup() {
        return () =>
          h(fishView, {
            question: state.question,
            index: state.index,
            total: state.total,
            hintShown: state.hintShown,
            showPinyin: state.showPinyin,
            busy: state.busy,
            speaking: state.speaking,
            promptHeard: state.promptHeard,
            feedback: state.feedback,
            onSpeak,
            onToggleHint,
            onHook,
            onPick,
          })
      },
    })

    const app = createApp(Host)
    app.mount(container)

    return {
      container,
      state,
      onSpeak,
      onToggleHint,
      onHook,
      onPick,
      unmount() {
        app.unmount()
        container.remove()
      },
    }
  }

  it('renders 4 fish options, toggles pinyin and hint art, and supports forgiving direct tap', async () => {
    const { container, state, onSpeak, onToggleHint, onHook, onPick, unmount } = mountFishView()
    await nextTick()

    expect(container.querySelector('[data-view="fish"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-fish-option]')).toHaveLength(4)
    expect(container.querySelectorAll('[data-pinyin]')).toHaveLength(4)

    state.showPinyin = false
    await nextTick()
    expect(container.querySelectorAll('[data-pinyin]')).toHaveLength(0)

    ;(container.querySelector('[data-speak-btn]') as HTMLButtonElement).click()
    expect(onSpeak).toHaveBeenCalledTimes(1)

    ;(container.querySelector('[data-fish-hint-btn]') as HTMLButtonElement).click()
    expect(onToggleHint).toHaveBeenCalledTimes(1)
    state.hintShown = true
    await nextTick()
    expect(container.querySelector('[data-fish-hint-card] [data-art-id="yu_fish"]')).not.toBeNull()

    const targetFish = container.querySelector('[data-fish-option="yu_fish"]') as HTMLButtonElement
    targetFish.click()
    await nextTick()
    expect(onHook).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledWith('yu_fish')

    unmount()
  })

  it('snaps magnetic hook on pointer drag and reels fish on upward lift without double-picking', async () => {
    const { container, onHook, onPick, unmount } = mountFishView()
    await nextTick()

    const pond = container.querySelector('[data-fish-pond]') as HTMLDivElement
    const fishBtn = container.querySelector('[data-fish-option="shan"]') as HTMLButtonElement

    // 模拟在鱼塘中点击/按住某条鱼再往上提起收杆
    fishBtn.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 1,
        pointerType: 'touch',
        clientX: 130,
        clientY: 160,
      }),
    )
    await nextTick()
    expect(onHook).toHaveBeenCalledTimes(1)
    expect(onPick).not.toHaveBeenCalled()

    pond.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 1,
        pointerType: 'touch',
        clientX: 130,
        clientY: 80,
      }),
    )
    await nextTick()
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledWith('shan')

    // 随后的 pointerup 和 click 不应重复触发 pick
    pond.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 1,
        pointerType: 'touch',
        clientX: 130,
        clientY: 80,
      }),
    )
    fishBtn.click()
    await nextTick()
    expect(onPick).toHaveBeenCalledTimes(1)

    unmount()
  })

  it('snaps magnetic hook on open-water drag via findClosestFishIndex and reels on pointerup', async () => {
    const { container, onHook, onPick, unmount } = mountFishView()
    await nextTick()

    const pond = container.querySelector('[data-fish-pond]') as HTMLDivElement
    // Lane 0 initial pos at t=0: xPct ≈ 63.5% of 360 ≈ 228.7, yPct ≈ 25.4% of 340 ≈ 86.4
    // Start in empty open water (left side), then drag near Lane 0 fish and release
    pond.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 2,
        pointerType: 'touch',
        clientX: 40,
        clientY: 20,
      }),
    )
    expect(onHook).not.toHaveBeenCalled()

    pond.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 2,
        pointerType: 'touch',
        clientX: 228,
        clientY: 86,
      }),
    )
    await nextTick()
    expect(onHook).toHaveBeenCalledTimes(1)
    expect(onPick).not.toHaveBeenCalled()

    pond.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 2,
        pointerType: 'touch',
        clientX: 228,
        clientY: 86,
      }),
    )
    await nextTick()
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledWith('yu_fish')

    unmount()
  })

  it('pauses requestAnimationFrame when busy or reduced motion and cleans up on unmount', async () => {
    let nextId = 1
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => nextId++)
    const cafSpy = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {})

    const { state, unmount } = mountFishView({ busy: false })
    await nextTick()
    expect(rafSpy).toHaveBeenCalledTimes(1)

    state.busy = true
    await nextTick()
    expect(cafSpy).toHaveBeenCalledTimes(1)

    state.busy = false
    await nextTick()
    expect(rafSpy).toHaveBeenCalledTimes(2)

    unmount()
    expect(cafSpy).toHaveBeenCalledTimes(2)

    // 验证 prefers-reduced-motion: reduce 时不启动动画循环
    rafSpy.mockClear()
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query.includes('prefers-reduced-motion'),
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(() => true),
        }) as unknown as MediaQueryList,
    )

    const reduced = mountFishView({ busy: false })
    await nextTick()
    expect(rafSpy).not.toHaveBeenCalled()
    reduced.unmount()
    matchMediaSpy.mockRestore()
  })
})
