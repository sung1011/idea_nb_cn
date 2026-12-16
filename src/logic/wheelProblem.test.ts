import { createApp, h, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getHanziById } from '../data/hanziBank'
import {
  getWheelModifier,
  getWheelTargetById,
  WHEEL_MODIFIERS,
  WHEEL_OBJECT_IDS,
  WHEEL_TARGETS,
} from '../data/wheelCombos'
import wheelView from '../views/wheelView.vue'
import {
  buildWheelRound,
  isValidWheelQuestion,
  WHEEL_DRUM_SIZE,
  wrapWheelIndex,
  type WheelQuestion,
} from './wheelProblem'

function seededRng(seed = 42): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 0x100000000
    return state / 0x100000000
  }
}

describe('wheelCombos data integrity', () => {
  it('defines all 8 required left modifiers and 16 required right objects from HANZI_BANK', () => {
    expect(WHEEL_MODIFIERS.map((m) => m.id)).toEqual([
      'hong',
      'huang',
      'lan',
      'lv',
      'bai',
      'hei',
      'da',
      'xiao',
    ])

    for (const mod of WHEEL_MODIFIERS) {
      expect(getHanziById(mod.id)).toBeDefined()
      expect(getWheelModifier(mod.id)).toEqual(mod)
      expect(mod.badgeLabel.length).toBeGreaterThan(0)
      if (mod.effectKind === 'color') {
        expect(mod.tint).toMatch(/^#[0-9a-f]{6}$/i)
      } else {
        expect(typeof mod.scale).toBe('number')
        expect(mod.scale!).toBeGreaterThan(0)
      }
    }
    expect(getWheelModifier('nonexistent')).toBeUndefined()

    const requiredObjects = [
      'hua',
      'yu_fish',
      'mao',
      'gua',
      'niao',
      'yun',
      'guo',
      'yang',
      'tu_rabbit',
      'ye',
      'cao',
      'xiong',
      'chuan',
      'che',
      'shan',
      'gou',
    ]
    expect(new Set(WHEEL_OBJECT_IDS).size).toBe(WHEEL_OBJECT_IDS.length)
    for (const id of requiredObjects) {
      expect(WHEEL_OBJECT_IDS).toContain(id)
      expect(getHanziById(id)).toBeDefined()
    }
  })

  it('defines at least 16 unique natural targets whose leftId + rightId equal phrase', () => {
    expect(WHEEL_TARGETS.length).toBeGreaterThanOrEqual(16)
    const seenIds = new Set<string>()
    const seenPhrases = new Set<string>()

    for (const target of WHEEL_TARGETS) {
      expect(seenIds.has(target.id)).toBe(false)
      expect(seenPhrases.has(target.phrase)).toBe(false)
      seenIds.add(target.id)
      seenPhrases.add(target.phrase)

      const left = getHanziById(target.leftId)
      const right = getHanziById(target.rightId)
      expect(left).toBeDefined()
      expect(right).toBeDefined()
      expect(getWheelModifier(target.leftId)).toBeDefined()
      expect(WHEEL_OBJECT_IDS).toContain(target.rightId)
      expect(`${left!.char}${right!.char}`).toBe(target.phrase)
      expect(target.spokenTask).toContain(target.phrase)
      expect(target.spokenWin).toContain(target.phrase)
      expect(getWheelTargetById(target.id)).toEqual(target)
    }

    expect(getWheelTargetById('missing_target')).toBeUndefined()
  })
})

describe('wrapWheelIndex', () => {
  it('wraps positive, zero, and negative steps cleanly without returning -0', () => {
    expect(wrapWheelIndex(0, 5)).toBe(0)
    expect(wrapWheelIndex(4, 5)).toBe(4)
    expect(wrapWheelIndex(5, 5)).toBe(0)
    expect(wrapWheelIndex(7, 5)).toBe(2)
    expect(wrapWheelIndex(-1, 5)).toBe(4)
    expect(wrapWheelIndex(-5, 5)).toBe(0)
    expect(Object.is(wrapWheelIndex(-5, 5), 0)).toBe(true)
    expect(wrapWheelIndex(-6, 5)).toBe(4)
    expect(wrapWheelIndex(-11, 5)).toBe(4)
    expect(wrapWheelIndex(3, 0)).toBe(0)
    expect(wrapWheelIndex(3, -2)).toBe(0)
  })
})

describe('buildWheelRound & isValidWheelQuestion', () => {
  it('generates 10 unique valid wheel questions that never start already solved', () => {
    for (const seed of [1, 17, 42, 99, 2026]) {
      const round = buildWheelRound({ rng: seededRng(seed) })
      expect(round).toHaveLength(10)

      const targetIds = new Set<string>()
      for (const q of round) {
        expect(isValidWheelQuestion(q)).toBe(true)
        expect(targetIds.has(q.targetId)).toBe(false)
        targetIds.add(q.targetId)

        const target = getWheelTargetById(q.targetId)!
        expect(q.leftWheelIds).toHaveLength(WHEEL_DRUM_SIZE)
        expect(q.rightWheelIds).toHaveLength(WHEEL_DRUM_SIZE)
        expect(new Set(q.leftWheelIds).size).toBe(WHEEL_DRUM_SIZE)
        expect(new Set(q.rightWheelIds).size).toBe(WHEEL_DRUM_SIZE)
        expect(q.leftWheelIds).toContain(target.leftId)
        expect(q.rightWheelIds).toContain(target.rightId)

        const initLeft = q.leftWheelIds[q.initialLeftIndex]
        const initRight = q.rightWheelIds[q.initialRightIndex]
        expect(initLeft === target.leftId && initRight === target.rightId).toBe(false)
      }
    }
  })

  it('gently prioritizes up to 2 targets matching reviewIds', () => {
    const round = buildWheelRound({
      reviewIds: ['hei', 'tu_rabbit', 'shan', 'gou', 'unknown_id'],
      rng: seededRng(77),
    })
    expect(round).toHaveLength(10)

    const reviewSet = new Set(['hei', 'tu_rabbit', 'shan', 'gou'])
    const matched = round.filter((q) => {
      const t = getWheelTargetById(q.targetId)!
      return reviewSet.has(t.leftId) || reviewSet.has(t.rightId)
    })
    expect(matched.length).toBeGreaterThanOrEqual(2)
  })

  it('supports custom count values including 0 and smaller rounds', () => {
    expect(buildWheelRound({ count: 0, rng: seededRng(3) })).toEqual([])
    const small = buildWheelRound({ count: 3, reviewIds: ['hong'], rng: seededRng(5) })
    expect(small).toHaveLength(3)
    expect(small.every((q) => isValidWheelQuestion(q))).toBe(true)
  })

  it('validates and rejects malformed or pre-solved wheel questions', () => {
    const valid: WheelQuestion = {
      targetId: 'hong_hua',
      leftWheelIds: ['hong', 'huang', 'lv', 'da', 'xiao'],
      rightWheelIds: ['hua', 'yu_fish', 'mao', 'gua', 'niao'],
      initialLeftIndex: 1,
      initialRightIndex: 0, // only right matches initially, combo is 黄花 !== 红花 -> valid
    }
    expect(isValidWheelQuestion(valid)).toBe(true)

    expect(isValidWheelQuestion(null)).toBe(false)
    expect(isValidWheelQuestion({})).toBe(false)
    expect(isValidWheelQuestion({ ...valid, targetId: 'unknown' })).toBe(false)
    expect(isValidWheelQuestion({ ...valid, leftWheelIds: ['hong', 'lv', 'da', 'xiao'] })).toBe(
      false,
    )
    expect(
      isValidWheelQuestion({ ...valid, leftWheelIds: ['hong', 'hong', 'lv', 'da', 'xiao'] }),
    ).toBe(false)
    expect(
      isValidWheelQuestion({ ...valid, rightWheelIds: ['yu_fish', 'mao', 'gua', 'niao', 'yun'] }),
    ).toBe(false)
    expect(
      isValidWheelQuestion({ ...valid, rightWheelIds: ['hua', 'fake_id', 'mao', 'gua', 'niao'] }),
    ).toBe(false)
    expect(isValidWheelQuestion({ ...valid, initialLeftIndex: -1 })).toBe(false)
    expect(isValidWheelQuestion({ ...valid, initialLeftIndex: 5 })).toBe(false)
    expect(isValidWheelQuestion({ ...valid, initialRightIndex: 1.5 })).toBe(false)
    // Already solved initial combo MUST fail validation
    expect(
      isValidWheelQuestion({ ...valid, initialLeftIndex: 0, initialRightIndex: 0 }),
    ).toBe(false)
  })
})

describe('wheelView interactive widget', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('renders live color/size showcase, emits drum steps on click & swipe, and pulls lever via drag or click', async () => {
    const target = getWheelTargetById('hong_hua')!
    const question: WheelQuestion = {
      targetId: 'hong_hua',
      leftWheelIds: ['lv', 'da', 'xiao', 'hong', 'hei'],
      rightWheelIds: ['yu_fish', 'hua', 'mao', 'gua', 'niao'],
      initialLeftIndex: 0,
      initialRightIndex: 0,
    }

    const leftIdx = ref(0)
    const rightIdx = ref(0)
    const onSpeak = vi.fn()
    const onToggleHint = vi.fn()
    const onStepLeft = vi.fn((delta: -1 | 1) => {
      leftIdx.value = wrapWheelIndex(leftIdx.value + delta, question.leftWheelIds.length)
    })
    const onStepRight = vi.fn((delta: -1 | 1) => {
      rightIdx.value = wrapWheelIndex(rightIdx.value + delta, question.rightWheelIds.length)
    })
    const onPull = vi.fn()

    const container = document.createElement('div')
    document.body.appendChild(container)
    const app = createApp({
      setup() {
        return () =>
          h(wheelView, {
            question,
            target,
            leftIndex: leftIdx.value,
            rightIndex: rightIdx.value,
            index: 0,
            total: 10,
            hintShown: false,
            showPinyin: true,
            busy: false,
            speaking: false,
            promptHeard: false,
            feedback: { mood: 'idle', pickedId: null, note: '', wrongSlots: [] },
            onSpeak,
            onToggleHint,
            onStepLeft,
            onStepRight,
            onPull,
          })
      },
    })
    app.mount(container)
    await nextTick()

    // Initial showcase: 绿 + 鱼 -> color effect + live combo pill "绿鱼"
    const showcase = container.querySelector('[data-wheel-showcase]') as HTMLElement
    expect(showcase.classList.contains('effect-color')).toBe(true)
    expect(container.querySelector('[data-wheel-combo]')?.textContent).toContain('绿')
    expect(container.querySelector('[data-wheel-combo]')?.textContent).toContain('鱼')

    // Click ▼ on left drum -> moves to 'da' (size big effect!)
    ;(container.querySelector('[data-wheel-left-next]') as HTMLButtonElement).click()
    await nextTick()
    expect(onStepLeft).toHaveBeenCalledWith(1)
    expect(showcase.classList.contains('size-big')).toBe(true)

    // Vertical swipe up on left drum barrel (>= 32px) -> moves to 'xiao' (size small!)
    const leftBarrel = container.querySelector('[data-wheel-left] .drum-barrel') as HTMLElement
    leftBarrel.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientY: 200 }))
    leftBarrel.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientY: 160 }))
    leftBarrel.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientY: 160 }))
    await nextTick()
    expect(onStepLeft).toHaveBeenCalledTimes(2)
    expect(showcase.classList.contains('size-small')).toBe(true)

    // Pull lever via downward pointer drag -> triggers pull once
    const lever = container.querySelector('[data-wheel-pull]') as HTMLButtonElement
    lever.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, clientY: 100 }))
    lever.dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, clientY: 148 }))
    lever.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, clientY: 148 }))
    // Trailing synthetic click from the same drag gesture must NOT double-trigger
    lever.click()
    await nextTick()
    expect(onPull).toHaveBeenCalledTimes(1)

    // Subsequent direct click on lever triggers pull cleanly
    await new Promise((resolve) => setTimeout(resolve, 0))
    lever.click()
    await nextTick()
    expect(onPull).toHaveBeenCalledTimes(2)

    // Speaker & hint controls emit properly
    ;(container.querySelector('[data-wheel-speak]') as HTMLButtonElement).click()
    ;(container.querySelector('[data-wheel-hint-btn]') as HTMLButtonElement).click()
    expect(onSpeak).toHaveBeenCalledTimes(1)
    expect(onToggleHint).toHaveBeenCalledTimes(1)

    app.unmount()
  })
})
