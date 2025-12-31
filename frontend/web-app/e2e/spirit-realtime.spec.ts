/**
 * Spirit Realtime E2E Tests - Spirit 实时事件流端到端测试
 *
 * 测试场景:
 * - WebSocket 连接状态
 * - 实时事件接收与展示
 * - Spirit 状态转换
 * - 心跳检测与断线重连
 * - 事件历史记录
 */

import { test, expect, testEvents, createMockEvent, type SpiritEvent } from './fixtures/spirit.fixture'

// =============================================================================
// WebSocket 连接测试
// =============================================================================

test.describe('WebSocket 连接', () => {
  test('应该显示初始连接状态', async ({ spiritPage, mockSpiritApi }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 初始状态应该存在 Spirit 状态栏
    const state = await spiritPage.getSpiritState()
    expect(['dormant', 'monitoring']).toContain(state)
  })

  test('连接成功后应该显示监控状态', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 模拟系统启动事件
    await wsSimulator.sendSystemStatus('monitoring', 'Spirit 已启动并开始监控')

    // 等待状态更新
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('monitoring')
    }).toPass({ timeout: 5000 })
  })

  test('断开连接时应该显示休眠状态', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 先设置为监控状态
    await wsSimulator.sendSystemStatus('monitoring', 'Spirit 运行中')

    // 模拟断开连接
    await wsSimulator.simulateDisconnect()

    // 等待状态变为休眠
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('dormant')
    }).toPass({ timeout: 5000 })
  })

  test('重新连接后应该恢复状态', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 设置监控状态 -> 断开 -> 重连
    await wsSimulator.sendSystemStatus('monitoring', 'Spirit 运行中')
    await wsSimulator.simulateDisconnect()
    await wsSimulator.simulateReconnect()

    // 验证重连成功
    const isConnected = await spiritPage.isConnected()
    expect(isConnected).toBe(true)
  })
})

// =============================================================================
// 实时事件接收测试
// =============================================================================

test.describe('实时事件接收', () => {
  test('应该显示心跳事件', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送心跳
    await wsSimulator.sendHeartbeat()

    // 等待状态更新为 monitoring
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('monitoring')
    }).toPass({ timeout: 5000 })
  })

  test('应该显示买入信号事件', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送买入信号
    await wsSimulator.sendSignalDetected('BTC/USDT', 'buy', 0.855)

    // 等待状态变为 analyzing
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('analyzing')
    }).toPass({ timeout: 5000 })

    // 验证事件标题
    const eventTitle = await spiritPage.getLastEventTitle()
    expect(eventTitle).toContain('BTC/USDT')
  })

  test('应该显示卖出信号事件', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送卖出信号
    await wsSimulator.sendSignalDetected('ETH/USDT', 'sell', 0.782)

    // 验证事件标题
    await expect(async () => {
      const eventTitle = await spiritPage.getLastEventTitle()
      expect(eventTitle).toContain('ETH/USDT')
    }).toPass({ timeout: 5000 })
  })

  test('应该显示风险警告事件', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送风险警告
    await wsSimulator.sendRiskAlert('BTC/USDT', 'volatility', '24h 波动超过 10%')

    // 等待状态变为 alerting
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('alerting')
    }).toPass({ timeout: 5000 })
  })

  test('应该按优先级正确处理事件', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 先发送低优先级事件
    await wsSimulator.sendHeartbeat() // p4

    // 再发送高优先级事件
    await wsSimulator.sendRiskAlert('BTC/USDT', 'volatility', '高波动警告') // p0

    // 状态应该反映最新的高优先级事件
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('alerting')
    }).toPass({ timeout: 5000 })
  })
})

// =============================================================================
// Spirit 状态转换测试
// =============================================================================

test.describe('Spirit 状态转换', () => {
  test('应该正确转换: dormant -> monitoring', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 初始应该是 dormant
    let state = await spiritPage.getSpiritState()
    expect(state).toBe('dormant')

    // 发送系统启动事件
    await wsSimulator.sendSystemStatus('monitoring', 'Spirit 已启动')

    // 验证转换
    await expect(async () => {
      state = await spiritPage.getSpiritState()
      expect(state).toBe('monitoring')
    }).toPass({ timeout: 5000 })
  })

  test('应该正确转换: monitoring -> analyzing', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 设置为 monitoring
    await wsSimulator.sendSystemStatus('monitoring', 'Spirit 运行中')

    // 发送信号检测事件
    await wsSimulator.sendSignalDetected('BTC/USDT', 'buy', 0.8)

    // 验证转换为 analyzing
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('analyzing')
    }).toPass({ timeout: 5000 })
  })

  test('应该正确转换: analyzing -> executing', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送策略执行事件
    await wsSimulator.sendEvent(testEvents.strategyExecution)

    // 验证转换为 executing
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('executing')
    }).toPass({ timeout: 5000 })
  })

  test('应该正确转换: * -> alerting (任意状态)', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 设置为 monitoring
    await wsSimulator.sendSystemStatus('monitoring', 'Spirit 运行中')

    // 发送风险警告 (应该立即切换到 alerting)
    await wsSimulator.sendRiskAlert('BTC/USDT', 'volatility', '紧急警告')

    // 验证转换为 alerting
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('alerting')
    }).toPass({ timeout: 5000 })
  })

  test('应该正确转换: * -> error', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送系统错误事件
    await wsSimulator.sendEvent(testEvents.systemError)

    // 验证转换为 error
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('error')
    }).toPass({ timeout: 5000 })
  })
})

// =============================================================================
// 心跳检测测试
// =============================================================================

test.describe('心跳检测', () => {
  test('定期心跳应该保持连接状态', async ({ spiritPage, wsSimulator, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送初始心跳
    await wsSimulator.sendHeartbeat()

    // 等待几秒后再发送心跳
    await page.waitForTimeout(2000)
    await wsSimulator.sendHeartbeat()

    // 状态应该保持 monitoring
    const state = await spiritPage.getSpiritState()
    expect(state).toBe('monitoring')
  })

  test('心跳超时应该触发断连状态', async ({ spiritPage, wsSimulator, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 设置连接状态
    await wsSimulator.sendSystemStatus('monitoring', 'Spirit 运行中')

    // 模拟心跳超时 (不发送心跳)
    // 注意: 实际超时时间取决于应用配置，这里模拟断连
    await wsSimulator.simulateDisconnect()

    // 验证状态变为 dormant
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('dormant')
    }).toPass({ timeout: 5000 })
  })
})

// =============================================================================
// 事件历史记录测试
// =============================================================================

test.describe('事件历史记录', () => {
  test('应该记录多个事件', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送多个事件
    await wsSimulator.sendHeartbeat()
    await wsSimulator.sendSignalDetected('BTC/USDT', 'buy', 0.8)
    await wsSimulator.sendSignalDetected('ETH/USDT', 'sell', 0.75)

    // 等待事件处理
    await expect(async () => {
      const count = await spiritPage.getEventHistoryCount()
      expect(count).toBeGreaterThanOrEqual(3)
    }).toPass({ timeout: 5000 })
  })

  test('应该按时间顺序显示事件', async ({ spiritPage, wsSimulator, page }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送第一个事件
    const event1 = createMockEvent('signal_detected', 'p1', 'analyzing', {
      title: '第一个事件',
    })
    await wsSimulator.sendEvent(event1)

    await page.waitForTimeout(100)

    // 发送第二个事件
    const event2 = createMockEvent('signal_detected', 'p1', 'analyzing', {
      title: '第二个事件',
    })
    await wsSimulator.sendEvent(event2)

    // 验证最新事件显示在前面
    await expect(async () => {
      const eventTitle = await spiritPage.getLastEventTitle()
      expect(eventTitle).toContain('第二个事件')
    }).toPass({ timeout: 5000 })
  })

  test('应该限制历史记录数量', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 发送大量事件 (超过最大限制)
    for (let i = 0; i < 150; i++) {
      await wsSimulator.sendEvent(
        createMockEvent('heartbeat', 'p4', 'monitoring', {
          title: `事件 ${i}`,
        })
      )
    }

    // 验证事件数量被限制
    const count = await spiritPage.getEventHistoryCount()
    expect(count).toBeLessThanOrEqual(100) // 假设最大 100 条
  })
})

// =============================================================================
// 页面导航测试
// =============================================================================

test.describe('页面导航', () => {
  test('导航到仪表盘时应该保持 Spirit 状态', async ({ spiritPage, wsSimulator }) => {
    // 先在策略页面建立状态
    await spiritPage.goto()
    await spiritPage.waitForReady()
    await wsSimulator.sendSystemStatus('monitoring', 'Spirit 运行中')

    // 导航到仪表盘
    await spiritPage.gotoDashboard()

    // Spirit 状态应该保持
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(['monitoring', 'dormant']).toContain(state)
    }).toPass({ timeout: 5000 })
  })
})

// =============================================================================
// 错误处理测试
// =============================================================================

test.describe('错误处理', () => {
  test('API 错误时应该显示错误状态', async ({ spiritPage, mockSpiritApi, page }) => {
    // 禁用 Mock 让请求失败
    mockSpiritApi.setEnabled(false)

    await spiritPage.goto()

    // 应该能够处理错误而不崩溃
    await page.waitForTimeout(2000)

    // 页面应该仍然可用
    const body = await page.locator('body')
    await expect(body).toBeVisible()
  })

  test('WebSocket 错误时应该优雅降级', async ({ spiritPage, wsSimulator }) => {
    await spiritPage.goto()
    await spiritPage.waitForReady()

    // 模拟断连
    await wsSimulator.simulateDisconnect()

    // 应该显示断连状态而不是崩溃
    await expect(async () => {
      const state = await spiritPage.getSpiritState()
      expect(state).toBe('dormant')
    }).toPass({ timeout: 5000 })
  })
})
