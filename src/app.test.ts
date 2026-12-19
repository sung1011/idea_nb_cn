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
      'story',
    ])
    const tabs = Array.from(dock.querySelectorAll('[data-play-tab]')) as HTMLButtonElement[]
    expect(tabs.length).toBe(6)
    expect(tabs[0]?.dataset.playTab).toBe('trace')
    expect(tabs[1]?.dataset.playTab).toBe('picto')
    expect(tabs[5]?.dataset.playTab).toBe('story')

    // 依次点击全部 6 个玩法书签，验证都能正常挂载对应视图
    for (const item of PLAY_OPTIONS) {
      const tab = container.querySelector(`[data-play-tab="${item.id}"]`) as HTMLButtonElement
      tab.click()
      await nextTick()
      expect(container.querySelector(`[data-view="${item.id}"]`)).not.toBeNull()
      expect(tab.getAttribute('aria-selected')).toBe('true')
    }

    // 短按右上角「设置」只弹长按提示，不会误打开设置页
    const gearBtn = container.querySelector('[data-open-settings]') as HTMLButtonElement
    gearBtn.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }))
    gearBtn.dispatchEvent(new PointerEvent('pointerup', { button: 0 }))
    await nextTick()
    expect(container.querySelector('[data-settings-view]')).toBeNull()
    expect(container.querySelector('[data-hold-tip]')).not.toBeNull()

    // 键盘 Enter（或长按 1 秒）打开设置并点击「隐藏拼音」
    gearBtn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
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

  it('opens word wall via parent long-press lock, supports focus words and mastered filters, and updates live round', async () => {
    vi.useFakeTimers()
    try {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([{ id: 'v0.6.0', version: '0.6.0', date: '2026-12-19', summary: 'p1' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ) as typeof fetch
      const { container, session, unmount } = mountApp()
      await nextTick()

      const initialTraceId = session.traceQuestion.value!.traceId
      // 预设该字已连对 3 次，验证小星星建议区出现
      session.state.correctStreaks[initialTraceId] = 3

      // 长按 1 秒打开设置 -> 进入「已学会的字 / 今日重点」子页
      const gearBtn = container.querySelector('[data-open-settings]') as HTMLButtonElement
      gearBtn.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }))
      vi.advanceTimersByTime(1050)
      await nextTick()
      expect(container.querySelector('[data-open-mastered]')).not.toBeNull()
      ;(container.querySelector('[data-open-mastered]') as HTMLButtonElement).click()
      await nextTick()

      expect(container.querySelector('[data-mastered-view]')).not.toBeNull()
      expect(container.querySelectorAll('[data-master-tile]').length).toBe(160)
      expect(container.querySelector('[data-master-suggest-box]')).not.toBeNull()

      // 切到「📌 挑今日重点」模式并勾选「红」
      ;(container.querySelector('[data-wall-mode="focus"]') as HTMLButtonElement).click()
      await nextTick()
      ;(container.querySelector('[data-master-tile="hong"]') as HTMLButtonElement).click()
      await nextTick()
      expect(container.querySelector('[data-focus-banner]')).not.toBeNull()
      ;(container.querySelector('[data-master-filter="focus"]') as HTMLButtonElement).click()
      await nextTick()
      expect(container.querySelectorAll('[data-master-tile]').length).toBe(1)

      // 切回「全部」与「🎓 标记已学会」模式，勾掉当前在学字
      ;(container.querySelector('[data-master-filter="all"]') as HTMLButtonElement).click()
      ;(container.querySelector('[data-wall-mode="mastered"]') as HTMLButtonElement).click()
      await nextTick()
      ;(container.querySelector(`[data-master-tile="${initialTraceId}"]`) as HTMLButtonElement).click()
      await nextTick()

      // 切到「已学」筛选，只显示刚勾中的 1 个字
      ;(container.querySelector('[data-master-filter="mastered"]') as HTMLButtonElement).click()
      await nextTick()
      expect(container.querySelectorAll('[data-master-tile]').length).toBe(1)

      // 返回设置 -> 返回游戏，该字已立即从当前局移除
      ;(container.querySelector('[data-mastered-back]') as HTMLButtonElement).click()
      await nextTick()
      expect(container.querySelector('[data-settings-view]')).not.toBeNull()
      expect(container.querySelector('[data-mastered-summary]')?.textContent).toContain('1 / 160')
      ;(container.querySelector('[data-settings-back]') as HTMLButtonElement).click()
      await nextTick()

      expect(session.state.trace!.questions.some((q) => q.traceId === initialTraceId)).toBe(false)
      expect(session.state.focusIds).toContain('hong')
      unmount()
    } finally {
      vi.useRealTimers()
    }
  })
})
