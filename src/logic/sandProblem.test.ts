import { createApp, h, nextTick, reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getHanziById } from '../data/hanziBank'
import type { TransientFeedback } from '../session/appSession'
import sandView from '../views/sandView.vue'
import {
  advanceBrushProgress,
  buildSandRound,
  isFullyUncovered,
  isValidSandQuestion,
  type SandQuestion,
} from './sandProblem'

function seededRng(seed = 42): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 0x100000000
    return state / 0x100000000
  }
}

describe('sandProblem', () => {
  it('generates 10 valid questions per scope with 4 unique non-homophone options', () => {
    for (const scope of ['tier1', 'tier2', 'all'] as const) {
      const round = buildSandRound({ scope, rng: seededRng(scope.length * 13) })
      expect(round).toHaveLength(10)

      const seenTargets = new Set<string>()
      for (const q of round) {
        expect(isValidSandQuestion(q)).toBe(true)
        expect(seenTargets.has(q.targetId)).toBe(false)
        seenTargets.add(q.targetId)

        const target = getHanziById(q.targetId)!
        if (scope === 'tier1') expect(target.tier).toBe(1)
        if (scope === 'tier2') expect(target.tier).toBeLessThanOrEqual(2)

        const syllables = q.optionIds.map((id) => getHanziById(id)!.syllable)
        expect(new Set(syllables).size).toBe(4)
        expect(q.optionIds).toContain(q.targetId)
      }
    }
  })

  it('gently mixes at most 2 in-scope unique reviewIds', () => {
    const round = buildSandRound({
      scope: 'tier1',
      reviewIds: ['hua', 'hua', 'hong', 'unknown_id', 'shan', 'shui', 'ri'],
      rng: seededRng(31),
    })
    expect(round).toHaveLength(10)

    const targets = new Set(round.map((q) => q.targetId))
    // hua 和 shan 是前两个在 tier1 内的错字，hong 属于 tier3 应被忽略
    expect(targets.has('hua')).toBe(true)
    expect(targets.has('shan')).toBe(true)
    expect(targets.has('hong')).toBe(false)
  })

  it('respects custom count values including small and zero counts', () => {
    expect(buildSandRound({ scope: 'tier1', count: 0, rng: seededRng(1) })).toEqual([])
    const single = buildSandRound({
      scope: 'tier1',
      reviewIds: ['ri', 'yue'],
      count: 1,
      rng: seededRng(2),
    })
    expect(single).toHaveLength(1)
    expect(isValidSandQuestion(single[0])).toBe(true)
    expect(single[0]!.targetId).toBe('ri')
  })

  it('validates SandQuestion structure and rejects duplicate IDs or homophone syllables', () => {
    expect(
      isValidSandQuestion({
        targetId: 'ri',
        optionIds: ['ri', 'yue', 'shan', 'shui'],
      }),
    ).toBe(true)

    expect(isValidSandQuestion(null)).toBe(false)
    expect(isValidSandQuestion('ri')).toBe(false)
    expect(isValidSandQuestion({ targetId: 'missing', optionIds: ['ri', 'yue', 'shan', 'shui'] })).toBe(false)
    expect(isValidSandQuestion({ targetId: 'ri', optionIds: ['ri', 'yue', 'shan'] })).toBe(false)
    expect(isValidSandQuestion({ targetId: 'ri', optionIds: ['yue', 'shan', 'shui', 'huo'] })).toBe(false)
    expect(isValidSandQuestion({ targetId: 'ri', optionIds: ['ri', 'ri', 'shan', 'shui'] })).toBe(false)
    // 同音字冲突（yu_rain 与 yu_fish 同为 syllable "yu"）
    expect(
      isValidSandQuestion({
        targetId: 'yu_rain',
        optionIds: ['yu_rain', 'yu_fish', 'shan', 'shui'],
      }),
    ).toBe(false)
  })

  it('advances and clamps brush progress within 0..100 and detects full uncover', () => {
    expect(advanceBrushProgress(0, 35)).toBe(35)
    expect(advanceBrushProgress(35, 35)).toBe(70)
    expect(advanceBrushProgress(70, 35)).toBe(100)
    expect(advanceBrushProgress(100, 10)).toBe(100)
    expect(advanceBrushProgress(10, -25)).toBe(0)
    expect(advanceBrushProgress(40, -15)).toBe(25)
    expect(advanceBrushProgress(Number.NaN, 20)).toBe(20)
    expect(advanceBrushProgress(50, Number.NaN)).toBe(50)

    expect(isFullyUncovered(-5)).toBe(false)
    expect(isFullyUncovered(0)).toBe(false)
    expect(isFullyUncovered(99.9)).toBe(false)
    expect(isFullyUncovered(Number.NaN)).toBe(false)
    expect(isFullyUncovered(Number.POSITIVE_INFINITY)).toBe(false)
    expect(isFullyUncovered(100)).toBe(true)
    expect(isFullyUncovered(120)).toBe(true)
  })
})

describe('sandView interactions', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  function mountSandView(initialQuestion: SandQuestion) {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const events = {
      speak: vi.fn(),
      toggleHint: vi.fn(),
      brush: vi.fn(),
      uncover: vi.fn(),
      pick: vi.fn(),
    }

    const state = reactive<{
      question: SandQuestion
      index: number
      total: number
      hintShown: boolean
      showPinyin: boolean
      busy: boolean
      speaking: boolean
      promptHeard: boolean
      feedback: TransientFeedback
    }>({
      question: initialQuestion,
      index: 0,
      total: 10,
      hintShown: false,
      showPinyin: true,
      busy: false,
      speaking: false,
      promptHeard: false,
      feedback: { mood: 'idle', pickedId: null, note: '', wrongSlots: [] },
    })

    const app = createApp({
      render() {
        return h(sandView, {
          question: state.question,
          index: state.index,
          total: state.total,
          hintShown: state.hintShown,
          showPinyin: state.showPinyin,
          busy: state.busy,
          speaking: state.speaking,
          promptHeard: state.promptHeard,
          feedback: state.feedback,
          onSpeak: events.speak,
          onToggleHint: events.toggleHint,
          onBrush: events.brush,
          onUncover: events.uncover,
          onPick: events.pick,
        })
      },
    })
    app.mount(container)

    return {
      container,
      state,
      events,
      unmount() {
        app.unmount()
        container.remove()
      },
    }
  }

  it('uncovers a mound in 3 taps, emits uncover once, and allows picking without re-burying on wrong feedback', async () => {
    const question: SandQuestion = {
      targetId: 'ri',
      optionIds: ['ri', 'yue', 'shan', 'shui'],
    }
    const { container, state, events, unmount } = mountSandView(question)
    await nextTick()

    const mound = container.querySelector('[data-sand-mound="ri"]') as HTMLElement
    const cover = mound.querySelector('.sand-cover') as HTMLElement
    expect(mound).not.toBeNull()
    expect(container.querySelector('[data-sand-tile="ri"]')).toBeNull()

    // 3 次点击搓开沙堆（0 -> 35 -> 70 -> 100）
    cover.click()
    await nextTick()
    expect(mound.getAttribute('data-progress')).toBe('35')
    expect(events.uncover).not.toHaveBeenCalled()

    cover.click()
    await nextTick()
    expect(mound.getAttribute('data-progress')).toBe('70')
    expect(events.uncover).not.toHaveBeenCalled()

    cover.click()
    await nextTick()
    expect(mound.getAttribute('data-progress')).toBe('100')
    expect(events.uncover).toHaveBeenCalledTimes(1)
    expect(events.uncover).toHaveBeenCalledWith('ri')
    expect(events.brush).toHaveBeenCalled()
    expect(events.pick).not.toHaveBeenCalled()

    // 挖出后再次点沙堆不会重复触发 uncover
    cover.click()
    await nextTick()
    expect(events.uncover).toHaveBeenCalledTimes(1)

    // 点击已挖出的字牌触发 pick
    const tileBtn = container.querySelector('[data-sand-tile="ri"]') as HTMLButtonElement
    expect(tileBtn).not.toBeNull()
    expect(tileBtn.disabled).toBe(false)
    tileBtn.click()
    await nextTick()
    expect(events.pick).toHaveBeenCalledWith('ri')

    // 答错反馈不会把已经挖出的字牌重新埋回去
    state.feedback = {
      mood: 'wrong',
      pickedId: 'ri',
      note: '这是「日」，再找找哦',
      wrongSlots: [],
    }
    await nextTick()
    expect(mound.getAttribute('data-progress')).toBe('100')
    expect(tileBtn.classList.contains('wrong')).toBe(true)

    // 切题后全部沙堆重置为 0
    state.index = 1
    state.question = {
      targetId: 'huo',
      optionIds: ['huo', 'mu_wood', 'lin', 'yun'],
    }
    state.feedback = { mood: 'idle', pickedId: null, note: '', wrongSlots: [] }
    await nextTick()
    const nextMound = container.querySelector('[data-sand-mound="huo"]') as HTMLElement
    expect(nextMound.getAttribute('data-progress')).toBe('0')
    expect(container.querySelector('[data-sand-tile="huo"]')).toBeNull()

    unmount()
  })

  it('supports continuous pointer sweeping across multiple mounds in one finger stroke', async () => {
    const question: SandQuestion = {
      targetId: 'ri',
      optionIds: ['ri', 'yue', 'shan', 'shui'],
    }
    const { container, events, unmount } = mountSandView(question)
    await nextTick()

    const pit = container.querySelector('.sand-pit') as HTMLElement
    const moundA = container.querySelector('[data-sand-mound="ri"]') as HTMLElement
    const moundB = container.querySelector('[data-sand-mound="yue"]') as HTMLElement

    // 模拟两座相邻沙堆的屏幕区域
    vi.spyOn(moundA, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 120,
      bottom: 120,
      width: 120,
      height: 120,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    vi.spyOn(moundB, 'getBoundingClientRect').mockReturnValue({
      left: 140,
      top: 0,
      right: 260,
      bottom: 120,
      width: 120,
      height: 120,
      x: 140,
      y: 0,
      toJSON: () => ({}),
    })

    pit.dispatchEvent(
      new PointerEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 20,
        clientY: 60,
        bubbles: true,
      }),
    )

    // 不抬手连续从沙堆 A 扫过沙堆 B
    for (const x of [40, 60, 80, 100, 150, 180, 210, 240]) {
      pit.dispatchEvent(
        new PointerEvent('pointermove', {
          pointerId: 1,
          pointerType: 'touch',
          clientX: x,
          clientY: 60,
          bubbles: true,
        }),
      )
    }

    window.dispatchEvent(
      new PointerEvent('pointerup', {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 240,
        clientY: 60,
        bubbles: true,
      }),
    )
    await nextTick()

    expect(Number(moundA.getAttribute('data-progress'))).toBeGreaterThan(0)
    expect(Number(moundB.getAttribute('data-progress'))).toBeGreaterThan(0)
    expect(events.brush).toHaveBeenCalled()

    unmount()
  })
})
