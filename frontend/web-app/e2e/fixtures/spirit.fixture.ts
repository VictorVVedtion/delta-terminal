/**
 * Spirit E2E Test Fixture
 *
 * 提供 Spirit 实时事件测试的统一 fixture
 * - WebSocket 模拟
 * - 事件注入
 * - 状态验证
 */

import { type Page, type Route, test as base } from '@playwright/test'

// =============================================================================
// Types
// =============================================================================

export type SpiritState = 'dormant' | 'monitoring' | 'analyzing' | 'executing' | 'alerting' | 'error'
export type SpiritPriority = 'p0' | 'p1' | 'p2' | 'p3' | 'p4'

export interface SpiritEvent {
  id: string
  created_at: string
  type: string
  priority: SpiritPriority
  title: string
  content: string
  spirit_state: SpiritState
  metadata?: Record<string, unknown>
}

interface SpiritTestFixtures {
  /** Spirit 页面 Page Object */
  spiritPage: SpiritPage
  /** Mock Spirit API 控制器 */
  mockSpiritApi: MockSpiritApiController
  /** WebSocket 模拟器 */
  wsSimulator: WebSocketSimulator
}

// =============================================================================
// Page Object: SpiritPage
// =============================================================================

export class SpiritPage {
  constructor(private page: Page) {}

  /** 导航到策略页面（包含 Spirit 状态栏） */
  async goto(): Promise<void> {
    await this.page.goto('/strategies')
    await this.page.waitForLoadState('networkidle')
  }

  /** 导航到仪表盘 */
  async gotoDashboard(): Promise<void> {
    await this.page.goto('/dashboard')
    await this.page.waitForLoadState('networkidle')
  }

  /** 等待页面就绪 */
  async waitForReady(): Promise<void> {
    // 等待 Spirit 状态栏出现
    await this.page.waitForSelector('[data-testid="spirit-status"], [class*="SpiritStatus"]', {
      timeout: 10000,
    })
  }

  /** 获取 Spirit 状态 */
  async getSpiritState(): Promise<string> {
    const stateElement = this.page.locator(
      '[data-testid="spirit-state"], [class*="spirit-state"], [class*="SpiritOrb"]'
    )
    const stateText = await stateElement.getAttribute('data-state')
    return stateText || 'unknown'
  }

  /** 检查是否连接 */
  async isConnected(): Promise<boolean> {
    const connectedIndicator = this.page.locator(
      '[data-testid="spirit-connected"], [class*="connected"]'
    )
    return connectedIndicator.isVisible()
  }

  /** 获取最后事件标题 */
  async getLastEventTitle(): Promise<string | null> {
    const eventTitle = this.page.locator('[data-testid="spirit-last-event-title"]')
    if (await eventTitle.isVisible()) {
      return eventTitle.textContent()
    }
    return null
  }

  /** 打开 Spirit 偏好设置面板 */
  async openPreferencesPanel(): Promise<void> {
    const settingsButton = this.page.locator(
      '[data-testid="spirit-settings"], button:has([class*="Settings"])'
    )
    await settingsButton.click()
    await this.page.waitForSelector('[data-testid="spirit-preferences-panel"]', { timeout: 5000 })
  }

  /** 切换通知设置 */
  async toggleNotification(priority: 'p0' | 'p1' | 'p2'): Promise<void> {
    const toggle = this.page.locator(`[data-testid="notification-toggle-${priority}"]`)
    await toggle.click()
  }

  /** 切换声音设置 */
  async toggleSound(): Promise<void> {
    const toggle = this.page.locator('[data-testid="sound-toggle"]')
    await toggle.click()
  }

  /** 获取通知设置状态 */
  async getNotificationState(priority: 'p0' | 'p1' | 'p2'): Promise<boolean> {
    const toggle = this.page.locator(`[data-testid="notification-toggle-${priority}"]`)
    const checked = await toggle.getAttribute('data-state')
    return checked === 'checked'
  }

  /** 获取声音设置状态 */
  async getSoundState(): Promise<boolean> {
    const toggle = this.page.locator('[data-testid="sound-toggle"]')
    const checked = await toggle.getAttribute('data-state')
    return checked === 'checked'
  }

  /** 等待事件出现 */
  async waitForEvent(timeout = 10000): Promise<void> {
    await this.page.waitForSelector('[data-testid="spirit-event"]', { timeout })
  }

  /** 获取事件历史数量 */
  async getEventHistoryCount(): Promise<number> {
    const events = this.page.locator('[data-testid="spirit-event"]')
    return events.count()
  }

  /** 清除 localStorage */
  async clearStorage(): Promise<void> {
    await this.page.evaluate(() => {
      localStorage.removeItem('spirit-preferences')
    })
  }
}

// =============================================================================
// Mock API Controller
// =============================================================================

interface MockSpiritApiController {
  /** 设置状态响应 */
  setStatusResponse: (status: { running: boolean; queues: Record<string, unknown> }) => void
  /** 设置历史事件 */
  setHistoryResponse: (events: SpiritEvent[]) => void
  /** 模拟发送信号 */
  simulateSignal: (signal: { symbol: string; price: number }) => void
  /** 启用/禁用 Mock */
  setEnabled: (enabled: boolean) => void
  /** 重置 */
  reset: () => void
}

class MockSpiritApiControllerImpl implements MockSpiritApiController {
  private page: Page
  private enabled = true
  private statusResponse = { running: true, queues: {} }
  private historyResponse: SpiritEvent[] = []

  constructor(page: Page) {
    this.page = page
  }

  setStatusResponse(status: { running: boolean; queues: Record<string, unknown> }): void {
    this.statusResponse = status
  }

  setHistoryResponse(events: SpiritEvent[]): void {
    this.historyResponse = events
  }

  simulateSignal(_signal: { symbol: string; price: number }): void {
    // 信号通过 WebSocket 模拟器发送
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
  }

  reset(): void {
    this.enabled = true
    this.statusResponse = { running: true, queues: {} }
    this.historyResponse = []
  }

  async setupRoutes(): Promise<void> {
    // Mock Spirit status API
    await this.page.route('**/api/spirit/status', async (route) => {
      if (!this.enabled) {
        await route.continue()
        return
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            ...this.statusResponse,
            connectedClients: 1,
            eventHistorySize: this.historyResponse.length,
          },
        }),
      })
    })

    // Mock Spirit history API
    await this.page.route('**/api/spirit/history*', async (route) => {
      if (!this.enabled) {
        await route.continue()
        return
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: this.historyResponse,
          pagination: {
            total: this.historyResponse.length,
            limit: 50,
            offset: 0,
          },
        }),
      })
    })

    // Mock Spirit signal API
    await this.page.route('**/api/spirit/signal', async (route) => {
      if (!this.enabled) {
        await route.continue()
        return
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: '信号已提交',
        }),
      })
    })

    // Mock Spirit health API
    await this.page.route('**/api/spirit/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: this.statusResponse.running ? 'healthy' : 'unhealthy',
          timestamp: new Date().toISOString(),
        }),
      })
    })
  }
}

// =============================================================================
// WebSocket Simulator
// =============================================================================

interface WebSocketSimulator {
  /** 模拟发送 Spirit 事件 */
  sendEvent: (event: SpiritEvent) => Promise<void>
  /** 模拟心跳 */
  sendHeartbeat: () => Promise<void>
  /** 模拟系统状态 */
  sendSystemStatus: (state: SpiritState, message: string) => Promise<void>
  /** 模拟风险警告 */
  sendRiskAlert: (symbol: string, riskType: string, reason: string) => Promise<void>
  /** 模拟信号检测 */
  sendSignalDetected: (symbol: string, action: string, confidence: number) => Promise<void>
  /** 模拟连接断开 */
  simulateDisconnect: () => Promise<void>
  /** 模拟连接恢复 */
  simulateReconnect: () => Promise<void>
}

class WebSocketSimulatorImpl implements WebSocketSimulator {
  private page: Page
  private eventIdCounter = 0

  constructor(page: Page) {
    this.page = page
  }

  private generateEventId(): string {
    return `evt_test_${++this.eventIdCounter}_${Date.now()}`
  }

  async sendEvent(event: SpiritEvent): Promise<void> {
    // 通过 evaluate 注入事件到页面
    await this.page.evaluate((evt) => {
      // 触发自定义事件模拟 WebSocket 消息
      const customEvent = new CustomEvent('spirit:event', { detail: evt })
      window.dispatchEvent(customEvent)

      // 直接更新 store (如果可访问)
      const spiritStore = (window as any).__SPIRIT_STORE__
      if (spiritStore) {
        spiritStore.getState().setEvent({
          id: evt.id,
          timestamp: new Date(evt.created_at).getTime(),
          type: evt.type,
          priority: evt.priority,
          title: evt.title,
          content: evt.content,
          spiritState: evt.spirit_state,
          metadata: evt.metadata,
        })
      }
    }, event)
  }

  async sendHeartbeat(): Promise<void> {
    await this.sendEvent({
      id: this.generateEventId(),
      created_at: new Date().toISOString(),
      type: 'heartbeat',
      priority: 'p4',
      title: 'Spirit 心跳',
      content: 'Spirit 守护进程运行正常',
      spirit_state: 'monitoring',
      metadata: { timestamp: Date.now() },
    })
  }

  async sendSystemStatus(state: SpiritState, message: string): Promise<void> {
    await this.sendEvent({
      id: this.generateEventId(),
      created_at: new Date().toISOString(),
      type: 'system_status',
      priority: 'p3',
      title: 'Spirit 状态更新',
      content: message,
      spirit_state: state,
    })
  }

  async sendRiskAlert(symbol: string, riskType: string, reason: string): Promise<void> {
    await this.sendEvent({
      id: this.generateEventId(),
      created_at: new Date().toISOString(),
      type: 'risk_alert',
      priority: 'p0',
      title: `⚠️ ${symbol} 风险警告`,
      content: reason,
      spirit_state: 'alerting',
      metadata: { symbol, riskType },
    })
  }

  async sendSignalDetected(symbol: string, action: string, confidence: number): Promise<void> {
    await this.sendEvent({
      id: this.generateEventId(),
      created_at: new Date().toISOString(),
      type: 'signal_detected',
      priority: 'p1',
      title: `📊 ${symbol} 信号`,
      content: `建议${action === 'buy' ? '买入' : action === 'sell' ? '卖出' : '观望'}，置信度 ${(confidence * 100).toFixed(1)}%`,
      spirit_state: 'analyzing',
      metadata: { symbol, action, confidence },
    })
  }

  async simulateDisconnect(): Promise<void> {
    await this.page.evaluate(() => {
      const customEvent = new CustomEvent('spirit:disconnect')
      window.dispatchEvent(customEvent)

      const spiritStore = (window as any).__SPIRIT_STORE__
      if (spiritStore) {
        spiritStore.getState().setConnected(false)
        spiritStore.getState().setDormant()
      }
    })
  }

  async simulateReconnect(): Promise<void> {
    await this.page.evaluate(() => {
      const customEvent = new CustomEvent('spirit:reconnect')
      window.dispatchEvent(customEvent)

      const spiritStore = (window as any).__SPIRIT_STORE__
      if (spiritStore) {
        spiritStore.getState().setConnected(true)
      }
    })
  }
}

// =============================================================================
// Extend Playwright Test
// =============================================================================

export const test = base.extend<SpiritTestFixtures>({
  spiritPage: async ({ page }, use) => {
    const spiritPage = new SpiritPage(page)
    await use(spiritPage)
  },

  mockSpiritApi: async ({ page }, use) => {
    const controller = new MockSpiritApiControllerImpl(page)
    await controller.setupRoutes()
    await use(controller)
    controller.reset()
  },

  wsSimulator: async ({ page }, use) => {
    const simulator = new WebSocketSimulatorImpl(page)
    await use(simulator)
  },
})

export { expect } from '@playwright/test'

// =============================================================================
// Test Helpers
// =============================================================================

/** 创建模拟事件 */
export function createMockEvent(
  type: string,
  priority: SpiritPriority,
  state: SpiritState,
  overrides: Partial<SpiritEvent> = {}
): SpiritEvent {
  return {
    id: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    created_at: new Date().toISOString(),
    type,
    priority,
    title: `${type} Event`,
    content: `This is a ${type} event`,
    spirit_state: state,
    ...overrides,
  }
}

/** 预设的测试事件 */
export const testEvents = {
  heartbeat: createMockEvent('heartbeat', 'p4', 'monitoring', {
    title: 'Spirit 心跳',
    content: 'Spirit 守护进程运行正常',
  }),

  signalBuy: createMockEvent('signal_detected', 'p1', 'analyzing', {
    title: '📊 BTC/USDT 买入信号',
    content: '建议买入，置信度 85.5%',
    metadata: { symbol: 'BTC/USDT', action: 'buy', confidence: 0.855 },
  }),

  signalSell: createMockEvent('signal_detected', 'p1', 'analyzing', {
    title: '📊 ETH/USDT 卖出信号',
    content: '建议卖出，置信度 78.2%',
    metadata: { symbol: 'ETH/USDT', action: 'sell', confidence: 0.782 },
  }),

  riskAlert: createMockEvent('risk_alert', 'p0', 'alerting', {
    title: '⚠️ BTC/USDT 高波动警告',
    content: '24h 波动超过 10%，建议谨慎操作',
    metadata: { symbol: 'BTC/USDT', riskType: 'volatility', change24h: -12.5 },
  }),

  strategyExecution: createMockEvent('strategy_execution', 'p2', 'executing', {
    title: '🚀 策略执行中',
    content: '正在执行 BTC 抄底策略',
    metadata: { strategyId: 'strategy_001', symbol: 'BTC/USDT' },
  }),

  systemStart: createMockEvent('system_status', 'p3', 'monitoring', {
    title: 'Spirit 已启动',
    content: '守护进程已初始化并开始监控',
  }),

  systemError: createMockEvent('system_status', 'p0', 'error', {
    title: 'Spirit 错误',
    content: '连接到数据源失败',
  }),
}
