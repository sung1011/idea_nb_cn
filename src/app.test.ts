import { createApp, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import app from './app.vue'
import { PLAY_OPTIONS } from './logic/playKind'
import { createAppSession } from './session/appSession'

function mountApp() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const speech = { speak: vi.fn(() => true), cancel: vi.fn(), unlock: vi.fn(), describeVoice: () => 'Test' }
  const sound = { play: vi.fn(), unlock: vi.fn() }
  const session = createAppSession({
    speech,
    sound,
    rng: () => 0.2,
  })
  const instance = createApp(app, { session })
  instance.mount(container)
  return {
    container,
    session,
    speech,
    unmount() {
      instance.unmount()
      container.remove()
    },
  }
}

describe('一起认 app UI flows', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
    localStorage.clear()
    document.body.innerHTML = ''
  })

  it('defaults to trace first, picto second, switches across all 5 modes, and toggles pinyin live', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([{ id: 'v0.2.1', version: '0.2.1', date: '2026-12-16', summary: '5 modes' }]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as typeof fetch
    const { container, unmount } = mountApp()
    await nextTick()

    // 默认在首位玩法「🪄 萤火虫」且显示拼音
    expect(container.querySelector('[data-view="trace"]')).not.toBeNull()
    expect(container.querySelector('[data-trace-pad]')).not.toBeNull()
    expect(container.querySelectorAll('[data-pinyin]').length).toBeGreaterThan(0)

    const dock = container.querySelector('[data-play-switch]') as HTMLElement
    expect(dock).not.toBeNull()
    expect(PLAY_OPTIONS.map((item) => item.id)).toEqual([
      'trace',
      'picto',
      'sand',
      'fish',
      'market',
    ])
    const tabs = Array.from(dock.querySelectorAll('[data-play-tab]')) as HTMLButtonElement[]
    expect(tabs.length).toBe(5)
    expect(tabs[0]?.dataset.playTab).toBe('trace')
    expect(tabs[1]?.dataset.playTab).toBe('picto')

    // 依次点击全部 5 个玩法书签，验证都能正常挂载对应视图
    for (const item of PLAY_OPTIONS) {
      const tab = container.querySelector(`[data-play-tab="${item.id}"]`) as HTMLButtonElement
      tab.click()
      await nextTick()
      expect(container.querySelector(`[data-view="${item.id}"]`)).not.toBeNull()
      expect(tab.getAttribute('aria-selected')).toBe('true')
    }

    // 打开设置并点击「隐藏拼音」
    ;(container.querySelector('[data-open-settings]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelector('[data-settings-view]')).not.toBeNull()
    ;(container.querySelector('[data-pinyin-off]') as HTMLButtonElement).click()
    await nextTick()
    ;(container.querySelector('[data-settings-back]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelectorAll('[data-pinyin]').length).toBe(0)

    // 切到「魔术窗」验证无拼音渲染且「变一变」正常
    ;(container.querySelector('[data-play-tab="picto"]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelector('[data-view="picto"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-pinyin]').length).toBe(0)
    ;(container.querySelector('[data-picto-morph-btn]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelector('.morph-char')).not.toBeNull()

    unmount()
  })

  it('opens mastered-words sub-view from Settings, filters tabs, and immediately excludes toggled char on return', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([{ id: 'v0.3.0', version: '0.3.0', date: '2026-12-18', summary: 'mastered' }]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as typeof fetch
    const { container, session, unmount } = mountApp()
    await nextTick()

    const initialTraceId = session.traceQuestion.value!.traceId
    // 预设该字已连对 3 次，验证小星星建议区出现
    session.state.correctStreaks[initialTraceId] = 3

    // 打开设置 -> 进入「已学会的字」子页
    ;(container.querySelector('[data-open-settings]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelector('[data-open-mastered]')).not.toBeNull()
    ;(container.querySelector('[data-open-mastered]') as HTMLButtonElement).click()
    await nextTick()

    expect(container.querySelector('[data-mastered-view]')).not.toBeNull()
    expect(container.querySelectorAll('[data-master-tile]').length).toBe(64)
    expect(container.querySelector('[data-master-suggest-box]')).not.toBeNull()

    // 点选当前在学字标为已学会
    ;(container.querySelector(`[data-master-tile="${initialTraceId}"]`) as HTMLButtonElement).click()
    await nextTick()

    // 切到「已学会」筛选，只显示刚勾中的 1 个字
    ;(container.querySelector('[data-master-filter="mastered"]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelectorAll('[data-master-tile]').length).toBe(1)

    // 返回设置 -> 返回游戏，该字已立即从当前局移除
    ;(container.querySelector('[data-mastered-back]') as HTMLButtonElement).click()
    await nextTick()
    expect(container.querySelector('[data-settings-view]')).not.toBeNull()
    expect(container.querySelector('[data-mastered-summary]')?.textContent).toContain('1 / 64')
    ;(container.querySelector('[data-settings-back]') as HTMLButtonElement).click()
    await nextTick()

    expect(session.state.trace!.questions.some((q) => q.traceId === initialTraceId)).toBe(false)
    unmount()
  })
})
