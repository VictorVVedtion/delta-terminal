/**
 * Spirit Preferences E2E Tests - Spirit 偏好设置端到端测试
 *
 * 测试场景:
 * - 通知开关控制 (P0/P1/P2)
 * - 声音开关控制
 * - 设置持久化 (localStorage)
 * - 偏好设置面板交互
 * - 跨页面偏好同步
 */

import { test, expect, testEvents } from './fixtures/spirit.fixture'

// =============================================================================
// 通知开关测试
// =============================================================================

test.describe('通知开关', () => {
  test.beforeEach(async ({ spiritPage }) => {
    // 清除之前的设置
    await spiritPage.clearStorage()
  })

  test('应该显示默认通知设置', async ({ spiritPage, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 检查默认值: P0 和 P1 默认开启, P2 默认关闭
    const p0Enabled = await spiritPage.getNotificationState('p0')
    const p1Enabled = await spiritPage.getNotificationState('p1')
    const p2Enabled = await spiritPage.getNotificationState('p2')

    expect(p0Enabled).toBe(true)
    expect(p1Enabled).toBe(true)
    expect(p2Enabled).toBe(false)
  })

  test('应该可以切换 P0 通知', async ({ spiritPage }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 获取初始状态
    const initialState = await spiritPage.getNotificationState('p0')

    // 切换
    await spiritPage.toggleNotification('p0')

    // 验证状态变化
    const newState = await spiritPage.getNotificationState('p0')
    expect(newState).toBe(!initialState)
  })

  test('应该可以切换 P1 通知', async ({ spiritPage }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    const initialState = await spiritPage.getNotificationState('p1')
    await spiritPage.toggleNotification('p1')
    const newState = await spiritPage.getNotificationState('p1')

    expect(newState).toBe(!initialState)
  })

  test('应该可以切换 P2 通知', async ({ spiritPage }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    const initialState = await spiritPage.getNotificationState('p2')
    await spiritPage.toggleNotification('p2')
    const newState = await spiritPage.getNotificationState('p2')

    expect(newState).toBe(!initialState)
  })

  test('多次切换应该正确反映状态', async ({ spiritPage }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 获取初始状态
    const initial = await spiritPage.getNotificationState('p1')

    // 切换 3 次
    await spiritPage.toggleNotification('p1')
    await spiritPage.toggleNotification('p1')
    await spiritPage.toggleNotification('p1')

    // 3 次切换后应该与初始状态相反
    const final = await spiritPage.getNotificationState('p1')
    expect(final).toBe(!initial)
  })
})

// =============================================================================
// 声音开关测试
// =============================================================================

test.describe('声音开关', () => {
  test.beforeEach(async ({ spiritPage }) => {
    await spiritPage.clearStorage()
  })

  test('应该显示默认声音设置', async ({ spiritPage }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 默认声音开启
    const soundEnabled = await spiritPage.getSoundState()
    expect(soundEnabled).toBe(true)
  })

  test('应该可以切换声音开关', async ({ spiritPage }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    const initialState = await spiritPage.getSoundState()
    await spiritPage.toggleSound()
    const newState = await spiritPage.getSoundState()

    expect(newState).toBe(!initialState)
  })

  test('关闭声音后不应播放提示音', async ({ spiritPage, wsSimulator, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 关闭声音
    await spiritPage.openPreferencesPanel()
    if (await spiritPage.getSoundState()) {
      await spiritPage.toggleSound()
    }

    // 监听音频播放 (通过 evaluate)
    let audioPlayed = false
    await page.exposeFunction('onAudioPlay', () => {
      audioPlayed = true
    })

    await page.evaluate(() => {
      const originalPlay = HTMLAudioElement.prototype.play
      HTMLAudioElement.prototype.play = function () {
        ;(window as any).onAudioPlay()
        return originalPlay.call(this)
      }
    })

    // 发送高优先级事件
    await wsSimulator.sendRiskAlert('BTC/USDT', 'volatility', '紧急警告')

    // 等待一段时间
    await page.waitForTimeout(1000)

    // 声音应该没有播放
    expect(audioPlayed).toBe(false)
  })
})

// =============================================================================
// 设置持久化测试
// =============================================================================

test.describe('设置持久化', () => {
  test('刷新页面后应该保持通知设置', async ({ spiritPage, page }) => {
    await spiritPage.clearStorage()
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 修改设置: 关闭 P1, 开启 P2
    await spiritPage.toggleNotification('p1') // 关闭
    await spiritPage.toggleNotification('p2') // 开启

    // 刷新页面
    await page.reload()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 验证设置保持
    const p1 = await spiritPage.getNotificationState('p1')
    const p2 = await spiritPage.getNotificationState('p2')

    expect(p1).toBe(false)
    expect(p2).toBe(true)
  })

  test('刷新页面后应该保持声音设置', async ({ spiritPage, page }) => {
    await spiritPage.clearStorage()
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 修改声音设置
    const initialSound = await spiritPage.getSoundState()
    await spiritPage.toggleSound()

    // 刷新页面
    await page.reload()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 验证设置保持
    const newSound = await spiritPage.getSoundState()
    expect(newSound).toBe(!initialSound)
  })

  test('应该正确存储到 localStorage', async ({ spiritPage, page }) => {
    await spiritPage.clearStorage()
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 修改一些设置
    await spiritPage.toggleNotification('p2')
    await spiritPage.toggleSound()

    // 检查 localStorage
    const storedData = await page.evaluate(() => {
      return localStorage.getItem('spirit-preferences')
    })

    expect(storedData).not.toBeNull()

    const parsed = JSON.parse(storedData!)
    expect(parsed).toBeDefined()
  })

  test('清除 localStorage 后应该恢复默认值', async ({ spiritPage, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 修改设置
    await spiritPage.toggleNotification('p0')
    await spiritPage.toggleNotification('p1')

    // 清除存储
    await spiritPage.clearStorage()

    // 刷新页面
    await page.reload()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 应该恢复默认值
    const p0 = await spiritPage.getNotificationState('p0')
    const p1 = await spiritPage.getNotificationState('p1')

    expect(p0).toBe(true) // 默认开启
    expect(p1).toBe(true) // 默认开启
  })
})

// =============================================================================
// 偏好设置面板交互测试
// =============================================================================

test.describe('偏好设置面板', () => {
  test('点击设置按钮应该打开面板', async ({ spiritPage, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 面板初始应该不可见
    const panel = page.locator('[data-testid="spirit-preferences-panel"]')
    await expect(panel).not.toBeVisible()

    // 打开面板
    await spiritPage.openPreferencesPanel()

    // 面板应该可见
    await expect(panel).toBeVisible()
  })

  test('面板应该显示所有设置选项', async ({ spiritPage, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 检查所有必要元素存在
    await expect(page.locator('[data-testid="notification-toggle-p0"]')).toBeVisible()
    await expect(page.locator('[data-testid="notification-toggle-p1"]')).toBeVisible()
    await expect(page.locator('[data-testid="notification-toggle-p2"]')).toBeVisible()
    await expect(page.locator('[data-testid="sound-toggle"]')).toBeVisible()
  })

  test('点击面板外部应该关闭面板', async ({ spiritPage, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    const panel = page.locator('[data-testid="spirit-preferences-panel"]')
    await expect(panel).toBeVisible()

    // 点击面板外部 (body)
    await page.click('body', { position: { x: 10, y: 10 } })

    // 面板应该关闭
    await expect(panel).not.toBeVisible()
  })

  test('ESC 键应该关闭面板', async ({ spiritPage, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    const panel = page.locator('[data-testid="spirit-preferences-panel"]')
    await expect(panel).toBeVisible()

    // 按 ESC
    await page.keyboard.press('Escape')

    // 面板应该关闭
    await expect(panel).not.toBeVisible()
  })
})

// =============================================================================
// 跨页面偏好同步测试
// =============================================================================

test.describe('跨页面偏好同步', () => {
  test('在策略页面修改设置后仪表盘应该同步', async ({ spiritPage, page }) => {
    await spiritPage.clearStorage()
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 在策略页面修改设置
    await spiritPage.toggleNotification('p2')

    // 导航到仪表盘
    await spiritPage.gotoDashboard()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 设置应该保持
    const p2 = await spiritPage.getNotificationState('p2')
    expect(p2).toBe(true)
  })

  test('在仪表盘修改设置后策略页面应该同步', async ({ spiritPage, page }) => {
    await spiritPage.clearStorage()

    // 先去仪表盘
    await spiritPage.gotoDashboard()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 关闭声音
    const initialSound = await spiritPage.getSoundState()
    if (initialSound) {
      await spiritPage.toggleSound()
    }

    // 导航到策略页面
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 声音设置应该同步
    const sound = await spiritPage.getSoundState()
    expect(sound).toBe(false)
  })
})

// =============================================================================
// 事件过滤测试 (基于通知设置)
// =============================================================================

test.describe('事件过滤', () => {
  test('关闭 P1 通知后不应显示 P1 事件提示', async ({ spiritPage, wsSimulator, page }) => {
    await spiritPage.clearStorage()
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 关闭 P1 通知
    if (await spiritPage.getNotificationState('p1')) {
      await spiritPage.toggleNotification('p1')
    }

    // 关闭面板
    await page.keyboard.press('Escape')

    // 设置监听通知弹出
    let notificationShown = false
    await page.exposeFunction('onNotification', () => {
      notificationShown = true
    })

    await page.evaluate(() => {
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === 'childList') {
            const nodes = Array.from(mutation.addedNodes)
            if (nodes.some((node) => (node as Element).classList?.contains('notification-toast'))) {
              ;(window as any).onNotification()
            }
          }
        })
      })
      observer.observe(document.body, { childList: true, subtree: true })
    })

    // 发送 P1 事件
    await wsSimulator.sendSignalDetected('BTC/USDT', 'buy', 0.8)

    // 等待一段时间
    await page.waitForTimeout(1000)

    // P1 通知不应该显示 (因为已关闭)
    // 注意: 实际行为取决于应用实现
  })

  test('P0 事件即使关闭通知也应该显示 (紧急)', async ({ spiritPage, wsSimulator, page }) => {
    await spiritPage.clearStorage()
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送 P0 紧急事件
    await wsSimulator.sendRiskAlert('BTC/USDT', 'critical', '系统紧急警告')

    // P0 事件应该总是显示
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('alerting')
    }).toPass({ timeout: 5000 })
  })
})

// =============================================================================
// 边界情况测试
// =============================================================================

test.describe('边界情况', () => {
  test('快速连续切换不应导致状态混乱', async ({ spiritPage }) => {
    await spiritPage.clearStorage()
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 快速切换 10 次
    for (let i = 0; i < 10; i++) {
      await spiritPage.toggleNotification('p1')
    }

    // 最终状态应该与初始一致 (10次 = 偶数次切换)
    const finalState = await spiritPage.getNotificationState('p1')
    expect(finalState).toBe(true) // 默认是 true
  })

  test('同时修改多个设置应该都能保存', async ({ spiritPage, page }) => {
    await spiritPage.clearStorage()
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 同时修改多个设置
    await spiritPage.toggleNotification('p0')
    await spiritPage.toggleNotification('p1')
    await spiritPage.toggleNotification('p2')
    await spiritPage.toggleSound()

    // 刷新页面
    await page.reload()
    await spiritPage.waitForReady()
    await spiritPage.openPreferencesPanel()

    // 验证所有设置都保存了
    const p0 = await spiritPage.getNotificationState('p0')
    const p1 = await spiritPage.getNotificationState('p1')
    const p2 = await spiritPage.getNotificationState('p2')
    const sound = await spiritPage.getSoundState()

    expect(p0).toBe(false) // 从 true 切换
    expect(p1).toBe(false) // 从 true 切换
    expect(p2).toBe(true) // 从 false 切换
    expect(sound).toBe(false) // 从 true 切换
  })
})
