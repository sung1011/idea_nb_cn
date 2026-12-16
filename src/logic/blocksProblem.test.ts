import { createApp, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  COMPOUND_BANK,
  DISTRACTOR_PARTS,
  getCompoundById,
  type CompoundEntry,
  type RadicalPart,
} from '../data/compoundBank'
import { getHanziById } from '../data/hanziBank'
import blocksView from '../views/blocksView.vue'
import {
  buildBlocksRound,
  evaluateBlockSlots,
  isValidBlocksQuestion,
  type BlocksQuestion,
} from './blocksProblem'

function seededRng(seed = 42): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 0x100000000
    return state / 0x100000000
  }
}

describe('compoundBank integrity', () => {
  it('defines 16 kid-friendly compounds with valid artHanziIds and unique part ids', () => {
    expect(COMPOUND_BANK).toHaveLength(16)

    const compoundIds = new Set<string>()
    const chars = new Set<string>()
    const allPartIds = new Set<string>()

    for (const entry of COMPOUND_BANK) {
      expect(compoundIds.has(entry.id)).toBe(false)
      compoundIds.add(entry.id)
      expect(chars.has(entry.char)).toBe(false)
      chars.add(entry.char)

      expect(getCompoundById(entry.id)).toBe(entry)
      expect(entry.pinyin.length).toBeGreaterThan(0)
      expect(entry.word.length).toBeGreaterThan(0)
      expect(entry.spokenCue.length).toBeGreaterThan(0)
      expect(entry.story.length).toBeGreaterThan(0)
      expect(['lr', 'tb']).toContain(entry.layout)

      if (entry.artHanziId) {
        expect(getHanziById(entry.artHanziId)).toBeDefined()
      }

      const [p0, p1] = entry.parts
      expect(p0.id).not.toBe(p1.id)
      expect(allPartIds.has(p0.id)).toBe(false)
      expect(allPartIds.has(p1.id)).toBe(false)
      allPartIds.add(p0.id)
      allPartIds.add(p1.id)
    }

    // 相同偏旁的字（林 = 木+木、从 = 人+人）拥有两个独立 id
    const lin = getCompoundById('lin')!
    expect(lin.parts[0].glyph).toBe('木')
    expect(lin.parts[1].glyph).toBe('木')
    expect(lin.parts[0].id).not.toBe(lin.parts[1].id)

    const cong = getCompoundById('cong')!
    expect(cong.parts[0].glyph).toBe('人')
    expect(cong.parts[1].glyph).toBe('人')
    expect(cong.parts[0].id).not.toBe(cong.parts[1].id)
  })

  it('provides unique distractor radical parts covering common pictographs', () => {
    expect(DISTRACTOR_PARTS.length).toBeGreaterThanOrEqual(8)
    const ids = new Set(DISTRACTOR_PARTS.map((p) => p.id))
    const glyphs = new Set(DISTRACTOR_PARTS.map((p) => p.glyph))
    expect(ids.size).toBe(DISTRACTOR_PARTS.length)
    expect(glyphs.size).toBe(DISTRACTOR_PARTS.length)
    for (const expected of ['火', '水', '山', '虫', '鱼', '月', '口', '门']) {
      expect(glyphs.has(expected)).toBe(true)
    }
  })
})

describe('blocksProblem', () => {
  it('builds a default 10-question round with unique compounds and 4 non-colliding tray blocks', () => {
    const round = buildBlocksRound({ rng: seededRng(17) })
    expect(round).toHaveLength(10)

    const seenCompounds = new Set<string>()
    for (const q of round) {
      expect(isValidBlocksQuestion(q)).toBe(true)
      expect(seenCompounds.has(q.compoundId)).toBe(false)
      seenCompounds.add(q.compoundId)

      const compound = getCompoundById(q.compoundId)!
      expect(q.trayParts).toHaveLength(4)

      const ids = q.trayParts.map((p) => p.id)
      expect(new Set(ids).size).toBe(4)
      expect(ids).toContain(compound.parts[0].id)
      expect(ids).toContain(compound.parts[1].id)

      const requiredGlyphs = new Set([compound.parts[0].glyph, compound.parts[1].glyph])
      const distractors = q.trayParts.filter(
        (p) => p.id !== compound.parts[0].id && p.id !== compound.parts[1].id,
      )
      expect(distractors).toHaveLength(2)
      for (const dist of distractors) {
        expect(requiredGlyphs.has(dist.glyph)).toBe(false)
      }
      expect(distractors[0]!.glyph).not.toBe(distractors[1]!.glyph)
    }
  })

  it('generates valid trays across all 16 compounds including identical-part characters', () => {
    const fullRound = buildBlocksRound({ count: 16, rng: seededRng(99) })
    expect(fullRound).toHaveLength(16)
    for (const q of fullRound) {
      expect(isValidBlocksQuestion(q)).toBe(true)
    }

    const linQ = fullRound.find((q) => q.compoundId === 'lin')!
    const muBlocks = linQ.trayParts.filter((p) => p.glyph === '木')
    expect(muBlocks).toHaveLength(2)
    expect(muBlocks[0]!.id).not.toBe(muBlocks[1]!.id)
  })

  it('evaluates exact matches, identical-part permutations, partial matches, and swapped order', () => {
    const ming = getCompoundById('ming')! // 日 + 月
    const [ri, yue] = ming.parts
    const huo = DISTRACTOR_PARTS.find((p) => p.glyph === '火')!
    const shan = DISTRACTOR_PARTS.find((p) => p.glyph === '山')!

    expect(evaluateBlockSlots(ming, [ri, yue])).toEqual({ ok: true })

    // 相同偏旁（林 = 木 + 木）：任意互换两块「木」都算正确
    const lin = getCompoundById('lin')!
    const [mu1, mu2] = lin.parts
    expect(evaluateBlockSlots(lin, [mu1, mu2])).toEqual({ ok: true })
    expect(evaluateBlockSlots(lin, [mu2, mu1])).toEqual({ ok: true })

    // 相同偏旁（从 = 人 + 人）
    const cong = getCompoundById('cong')!
    const [ren1, ren2] = cong.parts
    expect(evaluateBlockSlots(cong, [ren2, ren1])).toEqual({ ok: true })

    // 顺序颠倒（明：月 + 日）
    const swapped = evaluateBlockSlots(ming, [yue, ri])
    expect(swapped).toEqual({
      ok: false,
      wrongSlots: [0, 1],
      keptSlots: [null, null],
      swapped: true,
    })

    // 放对第一格、第二格放错
    const keepFirst = evaluateBlockSlots(ming, [ri, huo])
    expect(keepFirst).toEqual({
      ok: false,
      wrongSlots: [1],
      keptSlots: [ri, null],
      swapped: false,
    })

    // 第一格放错、放对第二格
    const keepSecond = evaluateBlockSlots(ming, [huo, yue])
    expect(keepSecond).toEqual({
      ok: false,
      wrongSlots: [0],
      keptSlots: [null, yue],
      swapped: false,
    })

    // 两格都错
    const bothWrong = evaluateBlockSlots(ming, [huo, shan])
    expect(bothWrong).toEqual({
      ok: false,
      wrongSlots: [0, 1],
      keptSlots: [null, null],
      swapped: false,
    })

    // 含有空槽
    expect(evaluateBlockSlots(ming, [ri, null])).toEqual({
      ok: false,
      wrongSlots: [1],
      keptSlots: [ri, null],
      swapped: false,
    })
    expect(evaluateBlockSlots(ming, [null, null])).toEqual({
      ok: false,
      wrongSlots: [0, 1],
      keptSlots: [null, null],
      swapped: false,
    })
  })

  it('rejects malformed BlocksQuestion payloads in isValidBlocksQuestion', () => {
    const valid = buildBlocksRound({ count: 1, rng: seededRng(5) })[0]!
    const compound = getCompoundById(valid.compoundId)!

    expect(isValidBlocksQuestion(valid)).toBe(true)
    expect(isValidBlocksQuestion(null)).toBe(false)
    expect(isValidBlocksQuestion({})).toBe(false)
    expect(isValidBlocksQuestion({ compoundId: 'unknown', trayParts: valid.trayParts })).toBe(false)
    expect(isValidBlocksQuestion({ compoundId: valid.compoundId, trayParts: valid.trayParts.slice(0, 3) })).toBe(false)

    // Duplicate part id
    expect(
      isValidBlocksQuestion({
        compoundId: valid.compoundId,
        trayParts: [compound.parts[0], compound.parts[0], compound.parts[1], DISTRACTOR_PARTS[0]!],
      }),
    ).toBe(false)

    // Distractor colliding by glyph with a required part
    const collidingDistractor: RadicalPart = {
      id: 'bad_dup_glyph',
      glyph: compound.parts[0].glyph,
      meaning: '重复',
      color: '#ff0000',
    }
    const cleanDist = DISTRACTOR_PARTS.find(
      (p) => p.glyph !== compound.parts[0].glyph && p.glyph !== compound.parts[1].glyph,
    )!
    expect(
      isValidBlocksQuestion({
        compoundId: valid.compoundId,
        trayParts: [compound.parts[0], compound.parts[1], collidingDistractor, cleanDist],
      }),
    ).toBe(false)
  })
})

describe('blocksView interactions', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  function mountBlocksView(overrides?: {
    compound?: CompoundEntry
    question?: BlocksQuestion
    slots?: readonly [string | null, string | null]
    hintShown?: boolean
    showPinyin?: boolean
    busy?: boolean
    feedback?: {
      mood: 'idle' | 'correct' | 'wrong'
      pickedId: string | null
      note: string
      wrongSlots: number[]
    }
  }) {
    const compound = overrides?.compound ?? getCompoundById('ming')!
    const question =
      overrides?.question ??
      ({
        compoundId: compound.id,
        trayParts: [
          compound.parts[0],
          compound.parts[1],
          DISTRACTOR_PARTS[0]!, // 火
          DISTRACTOR_PARTS[2]!, // 山
        ],
      } satisfies BlocksQuestion)

    const handlers = {
      onSpeak: vi.fn(),
      onToggleHint: vi.fn(),
      onPlacePart: vi.fn(),
      onTapTrayPart: vi.fn(),
      onRemoveSlot: vi.fn(),
      onSubmit: vi.fn(),
    }

    const container = document.createElement('div')
    document.body.appendChild(container)
    const app = createApp({
      render: () =>
        h(blocksView, {
          question,
          compound,
          slots: overrides?.slots ?? [null, null],
          index: 0,
          total: 10,
          hintShown: overrides?.hintShown ?? false,
          showPinyin: overrides?.showPinyin ?? true,
          busy: overrides?.busy ?? false,
          speaking: false,
          promptHeard: false,
          feedback: overrides?.feedback ?? {
            mood: 'idle',
            pickedId: null,
            note: '',
            wrongSlots: [],
          },
          ...handlers,
        }),
    })
    app.mount(container)

    return {
      container,
      compound,
      question,
      handlers,
      unmount() {
        app.unmount()
        container.remove()
      },
    }
  }

  it('supports tap-to-place, meaning hints, slot removal, and submit button readiness', async () => {
    const ming = getCompoundById('ming')!
    const { container, compound, handlers, unmount } = mountBlocksView({
      compound: ming,
      slots: [ming.parts[0].id, null],
      hintShown: true,
    })
    await nextTick()

    expect(container.querySelector('[data-view="blocks"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-block-slot]').length).toBe(2)
    expect(container.querySelectorAll('[data-tray-part]').length).toBe(4)
    expect(container.querySelectorAll('[data-part-meaning]').length).toBeGreaterThanOrEqual(4)

    const submitBtn = container.querySelector('[data-blocks-submit]') as HTMLButtonElement
    expect(submitBtn.disabled).toBe(true)

    const trayBtn = container.querySelector(
      `[data-tray-part="${compound.parts[1].id}"]`,
    ) as HTMLButtonElement
    trayBtn.click()
    expect(handlers.onTapTrayPart).toHaveBeenCalledTimes(1)
    expect(handlers.onTapTrayPart).toHaveBeenCalledWith(compound.parts[1].id)

    // Pointer tap (< 8px move) followed by browser click should only emit tapTrayPart once
    trayBtn.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 3,
        button: 0,
        clientX: 40,
        clientY: 320,
      }),
    )
    window.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 3,
        clientX: 42,
        clientY: 321,
      }),
    )
    trayBtn.click()
    expect(handlers.onTapTrayPart).toHaveBeenCalledTimes(2)

    const slot0 = container.querySelector('[data-block-slot="0"]') as HTMLButtonElement
    slot0.click()
    expect(handlers.onRemoveSlot).toHaveBeenCalledWith(0)

    const hintBtn = container.querySelector('[data-blocks-hint-btn]') as HTMLButtonElement
    hintBtn.click()
    expect(handlers.onToggleHint).toHaveBeenCalledTimes(1)

    unmount()
  })

  it('supports pointer drag-and-drop directly onto a workbench slot and merged celebration reveal', async () => {
    const ming = getCompoundById('ming')!
    const { container, handlers, unmount } = mountBlocksView({
      compound: ming,
      slots: [ming.parts[0].id, ming.parts[1].id],
    })
    await nextTick()

    const submitBtn = container.querySelector('[data-blocks-submit]') as HTMLButtonElement
    expect(submitBtn.disabled).toBe(false)
    submitBtn.click()
    expect(handlers.onSubmit).toHaveBeenCalledTimes(1)

    const slot1 = container.querySelector('[data-block-slot="1"]') as HTMLButtonElement
    vi.spyOn(slot1, 'getBoundingClientRect').mockReturnValue({
      left: 200,
      top: 100,
      right: 300,
      bottom: 200,
      width: 100,
      height: 100,
      x: 200,
      y: 100,
      toJSON: () => ({}),
    })

    const trayBtn = container.querySelector(
      `[data-tray-part="${ming.parts[1].id}"]`,
    ) as HTMLButtonElement
    trayBtn.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 1,
        button: 0,
        clientX: 40,
        clientY: 320,
      }),
    )
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 1,
        clientX: 250,
        clientY: 150,
      }),
    )
    await nextTick()
    expect(slot1.classList.contains('hovering')).toBe(true)

    window.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 1,
        clientX: 250,
        clientY: 150,
      }),
    )
    expect(handlers.onPlacePart).toHaveBeenCalledTimes(1)
    expect(handlers.onPlacePart).toHaveBeenCalledWith(1, ming.parts[1].id)
    expect(handlers.onTapTrayPart).not.toHaveBeenCalled()

    unmount()

    // Verify correct merge celebration displays assembled hanzi-text with pinyin
    const solved = mountBlocksView({
      compound: ming,
      slots: [ming.parts[0].id, ming.parts[1].id],
      busy: true,
      showPinyin: true,
      feedback: {
        mood: 'correct',
        pickedId: ming.id,
        note: '明亮的明！',
        wrongSlots: [],
      },
    })
    await nextTick()
    const assembled = solved.container.querySelector('[data-assembled-char]')
    expect(assembled).not.toBeNull()
    expect(assembled?.querySelector('[data-hanzi-char]')?.textContent).toBe('明')
    expect(assembled?.querySelector('[data-pinyin]')?.textContent).toBe('míng')
    solved.unmount()
  })
})
