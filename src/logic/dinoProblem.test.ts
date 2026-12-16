import { createApp, defineComponent, h, nextTick, reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getHanziById, hanziForScope, type BankScope } from '../data/hanziBank'
import type { TransientFeedback } from '../session/appSession'
import dinoView from '../views/dinoView.vue'
import {
  buildDinoRound,
  computeMouthOpenness,
  computePupilOffset,
  isValidDinoQuestion,
  type DinoQuestion,
} from './dinoProblem'
import { ROUND_SIZE } from './playKind'

function seededRng(seed = 42): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 0x100000000
    return state / 0x100000000
  }
}

describe('dinoProblem logic', () => {
  it.each<BankScope>(['tier1', 'tier2', 'all'])(
    'generates %s rounds of 10 unique questions with 4 distinct-syllable options',
    (scope) => {
      const round = buildDinoRound({ scope, rng: seededRng(13) })
      expect(round).toHaveLength(ROUND_SIZE)

      const allowedIds = new Set(hanziForScope(scope).map((item) => item.id))
      const targetIds = new Set<string>()

      for (const q of round) {
        expect(isValidDinoQuestion(q)).toBe(true)
        expect(allowedIds.has(q.targetId)).toBe(true)
        expect(targetIds.has(q.targetId)).toBe(false)
        targetIds.add(q.targetId)

        expect(q.optionIds).toHaveLength(4)
        expect(q.optionIds).toContain(q.targetId)
        for (const optId of q.optionIds) {
          expect(allowedIds.has(optId)).toBe(true)
        }
        const syllables = q.optionIds.map((id) => getHanziById(id)!.syllable)
        expect(new Set(syllables).size).toBe(4)
      }
    },
  )

  it('gently mixes at most 2 in-scope deduplicated reviewIds', () => {
    const round = buildDinoRound({
      scope: 'tier1',
      reviewIds: ['hong', 'unknown_id', 'hua', 'hua', 'shan', 'shui', 'huo'],
      count: 6,
      rng: seededRng(21),
    })

    expect(round).toHaveLength(6)
    const targets = new Set(round.map((q) => q.targetId))
    // hong 是 tier3，unknown_id 不存在；hua 与 shan 是前 2 个合法且去重后的复习字
    expect(targets.has('hua')).toBe(true)
    expect(targets.has('shan')).toBe(true)
    expect(targets.has('hong')).toBe(false)
  })

  it('respects custom small counts including 0 and 1', () => {
    expect(buildDinoRound({ scope: 'tier1', count: 0, rng: seededRng(1) })).toEqual([])

    const single = buildDinoRound({
      scope: 'tier1',
      reviewIds: ['ri', 'yue'],
      count: 1,
      rng: seededRng(2),
    })
    expect(single).toHaveLength(1)
    expect(single[0]!.targetId).toBe('ri')
    expect(isValidDinoQuestion(single[0])).toBe(true)
  })

  it('validates DinoQuestion strictly including duplicate syllable checks', () => {
    expect(
      isValidDinoQuestion({
        targetId: 'ri',
        optionIds: ['ri', 'yue', 'shan', 'shui'],
      }),
    ).toBe(true)

    expect(isValidDinoQuestion(null)).toBe(false)
    expect(isValidDinoQuestion('ri')).toBe(false)
    expect(isValidDinoQuestion({ targetId: 'nope', optionIds: ['ri', 'yue', 'shan', 'shui'] })).toBe(false)
    // targetId 不在 optionIds 中
    expect(isValidDinoQuestion({ targetId: 'huo', optionIds: ['ri', 'yue', 'shan', 'shui'] })).toBe(false)
    // 选项数量不足 4 个
    expect(isValidDinoQuestion({ targetId: 'ri', optionIds: ['ri', 'yue', 'shan'] })).toBe(false)
    // 重复字 ID
    expect(isValidDinoQuestion({ targetId: 'ri', optionIds: ['ri', 'ri', 'shan', 'shui'] })).toBe(false)
    // 同音节冲突（yu_rain 与 yu_fish 同为 yu；mu_wood 与 mu_eye 同为 mu）
    expect(
      isValidDinoQuestion({ targetId: 'yu_rain', optionIds: ['yu_rain', 'yu_fish', 'shan', 'shui'] }),
    ).toBe(false)
    expect(
      isValidDinoQuestion({ targetId: 'mu_wood', optionIds: ['mu_wood', 'mu_eye', 'ri', 'yue'] }),
    ).toBe(false)
  })

  it('computes progressive mouth openness and bounded pupil tracking offset', () => {
    expect(computeMouthOpenness(260)).toBe(0)
    expect(computeMouthOpenness(220)).toBe(0)
    const mid = computeMouthOpenness(126)
    const near = computeMouthOpenness(60)
    expect(mid).toBeGreaterThan(0)
    expect(near).toBeGreaterThan(mid)
    expect(computeMouthOpenness(32)).toBe(1)
    expect(computeMouthOpenness(0)).toBe(1)
    expect(computeMouthOpenness(Number.NaN)).toBe(0)

    expect(computePupilOffset(0, 0)).toEqual({ x: 0, y: 0 })
    const right = computePupilOffset(240, 0, 4.2)
    expect(right.x).toBeCloseTo(4.2, 1)
    expect(right.y).toBe(0)
    const diag = computePupilOffset(300, 400, 5)
    expect(Math.hypot(diag.x, diag.y)).toBeLessThanOrEqual(5.05)
    expect(computePupilOffset(Number.NaN, 10)).toEqual({ x: 0, y: 0 })
  })
})

describe('dinoView interactive UX', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  function mountDinoView(overrides?: {
    question?: DinoQuestion
    hintShown?: boolean
    showPinyin?: boolean
    busy?: boolean
    speaking?: boolean
    promptHeard?: boolean
    feedback?: TransientFeedback
  }) {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const onSpeak = vi.fn()
    const onToggleHint = vi.fn()
    const onPick = vi.fn()
    const onGrab = vi.fn()

    const state = reactive({
      question: overrides?.question ?? {
        targetId: 'ri',
        optionIds: ['ri', 'yue', 'shan', 'shui'],
      },
      index: 0,
      total: 10,
      hintShown: overrides?.hintShown ?? false,
      showPinyin: overrides?.showPinyin ?? true,
      busy: overrides?.busy ?? false,
      speaking: overrides?.speaking ?? false,
      promptHeard: overrides?.promptHeard ?? false,
      feedback: overrides?.feedback ?? {
        mood: 'idle' as const,
        pickedId: null as string | null,
        note: '',
        wrongSlots: [] as number[],
      },
    })

    const Host = defineComponent({
      setup() {
        return () =>
          h(dinoView, {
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
            onPick,
            onGrab,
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
      onPick,
      onGrab,
      unmount() {
        app.unmount()
        container.remove()
      },
    }
  }

  it('renders 4 cookies, speaker invite/speaking states, and on-demand picture hint', async () => {
    const { container, state, onSpeak, onToggleHint, unmount } = mountDinoView()
    await nextTick()

    expect(container.querySelector('[data-view="dino"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-dino-cookie]').length).toBe(4)
    expect(container.querySelectorAll('[data-pinyin]').length).toBe(4)

    const speakBtn = container.querySelector('[data-speak-btn]') as HTMLButtonElement
    expect(speakBtn.classList.contains('invite')).toBe(true)
    expect(speakBtn.textContent).toContain('点我听声音')
    speakBtn.click()
    expect(onSpeak).toHaveBeenCalledTimes(1)

    state.speaking = true
    await nextTick()
    expect(speakBtn.classList.contains('speaking')).toBe(true)
    expect(speakBtn.classList.contains('invite')).toBe(false)

    const hintBtn = container.querySelector('[data-dino-hint-btn]') as HTMLButtonElement
    expect(container.querySelector('[data-dino-hint-card]')).toBeNull()
    hintBtn.click()
    expect(onToggleHint).toHaveBeenCalledTimes(1)

    state.hintShown = true
    await nextTick()
    expect(container.querySelector('[data-dino-hint-card] [data-art-id="ri"]')).not.toBeNull()

    unmount()
  })

  it('supports drag-and-feed over dino with dynamic eyes, progressive mouth opening, and drop detection', async () => {
    const { container, onGrab, onPick, unmount } = mountDinoView()
    await nextTick()

    const dropzone = container.querySelector('[data-dino-dropzone]') as HTMLElement
    const dinoSvg = container.querySelector('[data-dino-svg]') as unknown as SVGSVGElement
    const cookie = container.querySelector('[data-dino-cookie="ri"]') as HTMLButtonElement

    // 模拟屏幕位置：恐龙位于顶部 (100, 100) 尺寸 220x190，嘴中心在 (210, 208)
    const mockRect: DOMRect = {
      left: 100,
      top: 100,
      right: 320,
      bottom: 290,
      width: 220,
      height: 190,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    }
    vi.spyOn(dropzone, 'getBoundingClientRect').mockReturnValue(mockRect)
    vi.spyOn(dinoSvg, 'getBoundingClientRect').mockReturnValue(mockRect)

    // 从下方托盘 (210, 460) 抓起饼干
    cookie.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 1,
        clientX: 210,
        clientY: 460,
      }),
    )
    await nextTick()
    expect(onGrab).toHaveBeenCalledTimes(1)
    expect(Number(dinoSvg.getAttribute('data-mouth-open'))).toBe(0)

    // 拖近到嘴巴 120px 处 (250, 328) -> 悬浮饼干出现，恐龙张嘴变大且眼珠向右下方追随
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 1,
        clientX: 250,
        clientY: 328,
      }),
    )
    await nextTick()
    expect(container.querySelector('[data-dino-floating-cookie]')).not.toBeNull()
    const midOpen = Number(dinoSvg.getAttribute('data-mouth-open'))
    expect(midOpen).toBeGreaterThan(0.45)
    const pupils = container.querySelector('[data-dino-pupils]')
    expect(pupils?.getAttribute('transform')).not.toBe('translate(0, 0)')

    // 再拖到嘴巴正上方 (210, 208) -> 嘴巴张到最大 (1.00)
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 1,
        clientX: 210,
        clientY: 208,
      }),
    )
    await nextTick()
    expect(Number(dinoSvg.getAttribute('data-mouth-open'))).toBe(1)

    // 松手喂食 -> 触发 pick('ri') 并收起悬浮饼干
    window.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 1,
        clientX: 210,
        clientY: 208,
      }),
    )
    await nextTick()
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledWith('ri')
    expect(container.querySelector('[data-dino-floating-cookie]')).toBeNull()

    // 拖动超出 10px 但松手在恐龙区域外 -> 不触发 pick
    cookie.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 2,
        clientX: 210,
        clientY: 460,
      }),
    )
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 2,
        clientX: 260,
        clientY: 460,
      }),
    )
    window.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 2,
        clientX: 260,
        clientY: 460,
      }),
    )
    await nextTick()
    expect(onPick).toHaveBeenCalledTimes(1)

    // pointercancel 取消拖拽后清理浮层且不触发 pick
    cookie.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 5,
        clientX: 210,
        clientY: 460,
      }),
    )
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 5,
        clientX: 210,
        clientY: 340,
      }),
    )
    await nextTick()
    expect(container.querySelector('[data-dino-floating-cookie]')).not.toBeNull()
    window.dispatchEvent(
      new PointerEvent('pointercancel', {
        bubbles: true,
        pointerId: 5,
      }),
    )
    await nextTick()
    expect(container.querySelector('[data-dino-floating-cookie]')).toBeNull()
    expect(onPick).toHaveBeenCalledTimes(1)

    unmount()
  })

  it('supports forgiving tap (<10px movement) and direct click fallback without double-emitting', async () => {
    const { container, onGrab, onPick, unmount } = mountDinoView()
    await nextTick()

    const cookie = container.querySelector('[data-dino-cookie="shan"]') as HTMLButtonElement

    // 直接 click（例如键盘或测试触发）也能平滑提交
    cookie.click()
    await nextTick()
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledWith('shan')

    // 轻点（移动 < 10px）+ 浏览器紧跟触发的 click -> 只再触发一次 pick
    const secondCookie = container.querySelector('[data-dino-cookie="shui"]') as HTMLButtonElement
    secondCookie.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 3,
        clientX: 120,
        clientY: 420,
      }),
    )
    window.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 3,
        clientX: 124,
        clientY: 422,
      }),
    )
    secondCookie.click()
    await nextTick()

    expect(onGrab).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledTimes(2)
    expect(onPick).toHaveBeenLastCalledWith('shui')

    unmount()
  })

  it('renders correct and wrong feedback visuals and respects busy lock', async () => {
    const { container, state, onGrab, onPick, unmount } = mountDinoView({ busy: true })
    await nextTick()

    const cookie = container.querySelector('[data-dino-cookie="yue"]') as HTMLButtonElement
    cookie.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 4, clientX: 50, clientY: 50 }))
    cookie.click()
    expect(onGrab).not.toHaveBeenCalled()
    expect(onPick).not.toHaveBeenCalled()

    state.feedback = { mood: 'correct', pickedId: 'ri', note: '太阳的日！', wrongSlots: [] }
    await nextTick()
    expect(container.querySelector('.crunch-burst')).not.toBeNull()
    expect(container.querySelector('[data-feedback-note]')?.textContent).toContain('太阳的日！')

    state.feedback = { mood: 'wrong', pickedId: 'yue', note: '这是月亮的月，再试试看', wrongSlots: [] }
    await nextTick()
    expect(container.querySelector('.spit-puff')).not.toBeNull()
    expect(container.querySelector('[data-feedback-note]')?.textContent).toContain('再试试看')

    unmount()
  })
})
