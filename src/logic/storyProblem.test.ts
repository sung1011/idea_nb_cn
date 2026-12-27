import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createApp, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getHanziById, HANZI_BANK } from '../data/hanziBank'
import { STATIC_AUDIO_KEYS } from '../data/staticAudioKeys'
import { getStorySentenceById, STORY_SENTENCES } from '../data/storySentences'
import storyView from '../views/storyView.vue'
import { buildStoryRound, isValidStoryQuestion } from './storyProblem'

function seededRng(seed = 73): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 0x100000000
    return state / 0x100000000
  }
}

describe('storySentences bank integrity', () => {
  it('contains 72 unique 5-char picture-book sentences with valid HANZI_BANK links and offline MP3s', () => {
    expect(STORY_SENTENCES).toHaveLength(72)

    const ids = new Set<string>()
    const coveredHanzi = new Set<string>()
    const defaultTierCounts = new Map<number, number>()

    for (const sentence of STORY_SENTENCES) {
      expect(ids.has(sentence.id)).toBe(false)
      ids.add(sentence.id)
      expect(getStorySentenceById(sentence.id)).toBe(sentence)
      expect(sentence.tokens).toHaveLength(5)

      // 双场景插图均有效
      expect(getHanziById(sentence.artIds[0])).toBeDefined()
      expect(getHanziById(sentence.artIds[1])).toBeDefined()

      // 整句文本与字列严格一致
      expect(sentence.tokens.map((t) => t.char).join('')).toBe(sentence.spokenFull)

      // 默认挖空位有效且指向 HANZI_BANK
      const defaultToken = sentence.tokens[sentence.defaultBlankIndex]
      expect(defaultToken).toBeDefined()
      expect(defaultToken?.hanziId).toBeDefined()
      const defaultEntry = getHanziById(defaultToken!.hanziId!)
      expect(defaultEntry).toBeDefined()
      defaultTierCounts.set(defaultEntry!.tier, (defaultTierCounts.get(defaultEntry!.tier) ?? 0) + 1)

      // 每句都配齐离线女声 MP3 与静态音频索引
      const audioKey = `story_${sentence.id}`
      expect(STATIC_AUDIO_KEYS.has(audioKey), `missing static key ${audioKey}`).toBe(true)
      expect(
        existsSync(resolve(process.cwd(), `public/audio/${audioKey}.mp3`)),
        `missing audio file for ${audioKey}`,
      ).toBe(true)

      // 所有带 hanziId 的字都与 HANZI_BANK 中的字完全匹配
      for (const token of sentence.tokens) {
        if (token.hanziId) {
          const entry = getHanziById(token.hanziId)
          expect(entry).toBeDefined()
          expect(entry!.char).toBe(token.char)
          coveredHanzi.add(token.hanziId)
        }
      }
    }

    // 第 1–3 册全部 60 字 100% 在小画书句库出现，且 1–6 册每册均有不少于 4 句默认挖空
    for (const entry of HANZI_BANK.filter((h) => h.tier <= 3)) {
      expect(coveredHanzi.has(entry.id), `tier ${entry.tier} char ${entry.char} (${entry.id}) uncovered`).toBe(true)
    }
    for (let tier = 1; tier <= 6; tier += 1) {
      expect(defaultTierCounts.get(tier) ?? 0).toBeGreaterThanOrEqual(4)
    }
  })
})

describe('storyProblem round generation (以熟带生)', () => {
  it('builds 10 unique valid story questions with 4 non-homophone options each', () => {
    const round = buildStoryRound({ rng: seededRng(29) })
    expect(round).toHaveLength(10)

    const seenSentences = new Set<string>()
    for (const q of round) {
      expect(isValidStoryQuestion(q)).toBe(true)
      expect(seenSentences.has(q.sentenceId)).toBe(false)
      seenSentences.add(q.sentenceId)
      expect(q.optionIds).toHaveLength(4)
      expect(q.optionIds).toContain(q.targetId)

      const target = getHanziById(q.targetId)!
      const distractorSyllables = q.optionIds
        .filter((id) => id !== q.targetId)
        .map((id) => getHanziById(id)!.syllable)
      expect(distractorSyllables).not.toContain(target.syllable)
    }
  })

  it('prioritizes focusIds as blank targets and favors sentences surrounded by mastered chars', () => {
    // 已知 小、猫、爱、吃，只留 鱼 作为重点待学字 -> 「小猫爱吃鱼」应挖空 鱼 并排到前面
    const round = buildStoryRound({
      masteredIds: ['xiao', 'mao', 'ai', 'chi'],
      focusIds: ['yu_fish'],
      count: 5,
      rng: seededRng(11),
    })
    expect(round[0]?.sentenceId).toBe('cat_fish')
    expect(round[0]?.targetId).toBe('yu_fish')
    expect(round[0]?.blankIndex).toBe(4)
  })

  it('returns empty array when every hanzi in all sentences is mastered', () => {
    const allIds = HANZI_BANK.map((h) => h.id)
    expect(buildStoryRound({ masteredIds: allIds, rng: seededRng(5) })).toEqual([])
  })
})

describe('storyView component interactions', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('renders tappable sentence tiles, blank slot, options, and vermilion praise stamp on win', async () => {
    const round = buildStoryRound({ count: 1, rng: seededRng(7) })
    const q = round[0]!
    const sentence = getStorySentenceById(q.sentenceId)!

    const onSpeak = vi.fn()
    const onTapToken = vi.fn()
    const onPick = vi.fn()
    const onToggleHint = vi.fn()

    const container = document.createElement('div')
    document.body.appendChild(container)

    const instance = createApp(storyView, {
      question: q,
      sentence,
      index: 0,
      total: 10,
      hintShown: false,
      showPinyin: true,
      busy: false,
      feedback: { mood: 'idle', pickedId: null, note: '', wrongSlots: [] },
      onSpeak,
      onTapToken,
      onPick,
      onToggleHint,
    })
    instance.mount(container)
    await nextTick()

    expect(container.querySelector('[data-view="story"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-story-token]').length).toBe(sentence.tokens.length)
    expect(container.querySelectorAll('[data-story-option]').length).toBe(4)
    expect(container.querySelector('[data-praise-stamp]')).toBeNull()

    // 点已显示的字触发 tapToken，点空缺位触发 speak
    const revealedIdx = q.blankIndex === 0 ? 1 : 0
    ;(container.querySelector(`[data-story-token="${revealedIdx}"]`) as HTMLButtonElement).click()
    expect(onTapToken).toHaveBeenCalledWith(revealedIdx)

    ;(container.querySelector(`[data-story-token="${q.blankIndex}"]`) as HTMLButtonElement).click()
    expect(onSpeak).toHaveBeenCalledTimes(1)

    ;(container.querySelector(`[data-story-option="${q.targetId}"]`) as HTMLButtonElement).click()
    expect(onPick).toHaveBeenCalledWith(q.targetId)

    instance.unmount()

    // 答对态显示朱砂小印章
    const winContainer = document.createElement('div')
    document.body.appendChild(winContainer)
    const winApp = createApp(storyView, {
      question: q,
      sentence,
      index: 0,
      total: 10,
      hintShown: false,
      showPinyin: true,
      busy: true,
      feedback: { mood: 'correct', pickedId: q.targetId, note: `${sentence.spokenFull}！`, wrongSlots: [] },
    })
    winApp.mount(winContainer)
    await nextTick()

    expect(winContainer.querySelector('[data-praise-stamp]')).not.toBeNull()
    winApp.unmount()
  })
})
