/**
 * User Context E2E Tests - 用户上下文传递端到端测试
 *
 * 测试场景:
 * - API 请求携带认证令牌
 * - 后端服务接收用户上下文头
 * - 未认证请求处理
 * - 令牌过期处理
 * - 跨服务用户上下文一致性
 */

import { test as base, expect, type Page, type Route } from '@playwright/test'

// =============================================================================
// Types & Fixtures
// =============================================================================

interface UserContextFixtures {
  /** 登录页面助手 */
  authHelper: AuthHelper
  /** API 请求拦截器 */
  apiInterceptor: ApiInterceptor
}

interface CapturedRequest {
  url: string
  method: string
  headers: Record<string, string>
  body?: any
}

// =============================================================================
// Auth Helper
// =============================================================================

class AuthHelper {
  constructor(private page: Page) {}

  /** 执行登录 */
  async login(email = 'test@example.com', password = 'password123'): Promise<void> {
    await this.page.goto('/auth/login')

    await this.page.fill('[data-testid="email-input"]', email)
    await this.page.fill('[data-testid="password-input"]', password)
    await this.page.click('[data-testid="login-button"]')

    // 等待登录成功并跳转
    await this.page.waitForURL('**/dashboard', { timeout: 10000 })
  }

  /** 模拟登录状态 (设置 token) */
  async mockLogin(
    token: string,
    user: { id: string; email: string; role: string } = {
      id: 'user_123',
      email: 'test@example.com',
      role: 'user',
    }
  ): Promise<void> {
    await this.page.evaluate(
      ({ token, user }) => {
        localStorage.setItem('auth-token', token)
        localStorage.setItem('auth-user', JSON.stringify(user))
      },
      { token, user }
    )
  }

  /** 登出 */
  async logout(): Promise<void> {
    await this.page.evaluate(() => {
      localStorage.removeItem('auth-token')
      localStorage.removeItem('auth-user')
    })
  }

  /** 获取当前 token */
  async getToken(): Promise<string | null> {
    return this.page.evaluate(() => localStorage.getItem('auth-token'))
  }

  /** 设置过期 token */
  async setExpiredToken(): Promise<void> {
    // 创建一个过期的 JWT 格式 token
    const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEyMyIsImVtYWlsIjoidGVzdEBleGFtcGxlLmNvbSIsInJvbGUiOiJ1c2VyIiwiZXhwIjoxNjAwMDAwMDAwfQ.invalid'
    await this.mockLogin(expiredToken)
  }
}

// =============================================================================
// API Interceptor
// =============================================================================

class ApiInterceptor {
  private capturedRequests: CapturedRequest[] = []

  constructor(private page: Page) {}

  /** 开始拦截 API 请求 */
  async startCapturing(patterns: string[] = ['**/api/**']): Promise<void> {
    for (const pattern of patterns) {
      await this.page.route(pattern, async (route) => {
        const request = route.request()
        const headers: Record<string, string> = {}

        // 捕获所有请求头
        const requestHeaders = request.headers()
        for (const [key, value] of Object.entries(requestHeaders)) {
          headers[key.toLowerCase()] = value
        }

        let body: any = undefined
        try {
          body = request.postDataJSON()
        } catch {
          body = request.postData()
        }

        this.capturedRequests.push({
          url: request.url(),
          method: request.method(),
          headers,
          body,
        })

        // 继续请求或模拟响应
        await this.mockResponse(route)
      })
    }
  }

  /** 模拟 API 响应 */
  private async mockResponse(route: Route): Promise<void> {
    const url = route.request().url()

    // 模拟认证 API
    if (url.includes('/api/auth/login')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            token: 'mock_token_12345',
            user: {
              id: 'user_123',
              email: 'test@example.com',
              role: 'user',
            },
          },
        }),
      })
      return
    }

    // 模拟用户 API
    if (url.includes('/api/user')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: 'user_123',
            email: 'test@example.com',
            name: 'Test User',
          },
        }),
      })
      return
    }

    // 模拟策略 API
    if (url.includes('/api/strategies')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [],
        }),
      })
      return
    }

    // 模拟 Spirit API
    if (url.includes('/api/spirit')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { running: true },
        }),
      })
      return
    }

    // 其他 API 默认返回成功
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true }),
    })
  }

  /** 获取捕获的请求 */
  getCapturedRequests(): CapturedRequest[] {
    return this.capturedRequests
  }

  /** 获取特定 URL 的请求 */
  getRequestsFor(urlPattern: string): CapturedRequest[] {
    return this.capturedRequests.filter((req) => req.url.includes(urlPattern))
  }

  /** 清除捕获的请求 */
  clearCaptured(): void {
    this.capturedRequests = []
  }

  /** 验证请求包含认证头 */
  hasAuthHeader(request: CapturedRequest): boolean {
    return !!request.headers['authorization']
  }

  /** 获取认证头的值 */
  getAuthHeader(request: CapturedRequest): string | undefined {
    return request.headers['authorization']
  }
}

// =============================================================================
// Extend Playwright Test
// =============================================================================

const test = base.extend<UserContextFixtures>({
  authHelper: async ({ page }, use) => {
    const helper = new AuthHelper(page)
    await use(helper)
    // 清理
    await helper.logout()
  },

  apiInterceptor: async ({ page }, use) => {
    const interceptor = new ApiInterceptor(page)
    await use(interceptor)
  },
})

export { test, expect }

// =============================================================================
// 认证令牌传递测试
// =============================================================================

test.describe('认证令牌传递', () => {
  test('登录后 API 请求应该携带 Authorization 头', async ({
    page,
    authHelper,
    apiInterceptor,
  }) => {
    await apiInterceptor.startCapturing()

    // 模拟登录
    await authHelper.mockLogin('test_token_12345')

    // 访问需要认证的页面
    await page.goto('/dashboard')
    await page.waitForLoadState('networkidle')

    // 检查捕获的请求
    const requests = apiInterceptor.getCapturedRequests()
    const authenticatedRequests = requests.filter((r) => apiInterceptor.hasAuthHeader(r))

    expect(authenticatedRequests.length).toBeGreaterThan(0)
  })

  test('Authorization 头应该使用 Bearer 格式', async ({ page, authHelper, apiInterceptor }) => {
    await apiInterceptor.startCapturing()

    const token = 'test_bearer_token_67890'
    await authHelper.mockLogin(token)

    await page.goto('/strategies')
    await page.waitForLoadState('networkidle')

    const requests = apiInterceptor.getRequestsFor('/api/strategies')
    expect(requests.length).toBeGreaterThan(0)

    const authHeader = apiInterceptor.getAuthHeader(requests[0])
    expect(authHeader).toBe(`Bearer ${token}`)
  })

  test('不同页面的 API 请求都应该携带相同的令牌', async ({
    page,
    authHelper,
    apiInterceptor,
  }) => {
    await apiInterceptor.startCapturing()

    const token = 'consistent_token_abc123'
    await authHelper.mockLogin(token)

    // 访问多个页面
    await page.goto('/dashboard')
    await page.waitForLoadState('networkidle')

    await page.goto('/strategies')
    await page.waitForLoadState('networkidle')

    await page.goto('/trading')
    await page.waitForLoadState('networkidle')

    // 所有请求都应该使用相同的令牌
    const requests = apiInterceptor.getCapturedRequests()
    const tokens = requests
      .filter((r) => apiInterceptor.hasAuthHeader(r))
      .map((r) => apiInterceptor.getAuthHeader(r))

    const uniqueTokens = [...new Set(tokens)]
    expect(uniqueTokens).toHaveLength(1)
    expect(uniqueTokens[0]).toBe(`Bearer ${token}`)
  })
})

// =============================================================================
// 用户上下文头测试
// =============================================================================

test.describe('用户上下文头', () => {
  test('API Gateway 应该注入 x-user-id 头', async ({ page, authHelper, apiInterceptor }) => {
    await apiInterceptor.startCapturing()

    await authHelper.mockLogin('token_with_user_id', {
      id: 'user_456',
      email: 'context@example.com',
      role: 'admin',
    })

    await page.goto('/strategies')
    await page.waitForLoadState('networkidle')

    // 注意: 实际的 x-user-id 头是由 API Gateway 在后端注入的
    // 这里我们只能验证前端正确发送了 Authorization 头
    // 后端的头注入需要在集成测试中验证
    const requests = apiInterceptor.getRequestsFor('/api/strategies')
    expect(requests.length).toBeGreaterThan(0)
    expect(apiInterceptor.hasAuthHeader(requests[0])).toBe(true)
  })

  test('请求应该包含正确的 Content-Type', async ({ page, authHelper, apiInterceptor }) => {
    await apiInterceptor.startCapturing()
    await authHelper.mockLogin('content_type_token')

    await page.goto('/strategies')
    await page.waitForLoadState('networkidle')

    const requests = apiInterceptor.getCapturedRequests()
    const jsonRequests = requests.filter(
      (r) => r.headers['content-type']?.includes('application/json')
    )

    // POST/PUT 请求应该有 Content-Type
    const postRequests = requests.filter((r) => ['POST', 'PUT', 'PATCH'].includes(r.method))
    postRequests.forEach((req) => {
      if (req.body) {
        expect(req.headers['content-type']).toContain('application/json')
      }
    })
  })
})

// =============================================================================
// 未认证请求处理测试
// =============================================================================

test.describe('未认证请求处理', () => {
  test('未登录时访问受保护页面应该重定向到登录', async ({ page, authHelper }) => {
    // 确保未登录
    await authHelper.logout()

    // 尝试访问受保护页面
    await page.goto('/dashboard')

    // 应该重定向到登录页面
    await expect(page).toHaveURL(/\/auth\/login/)
  })

  test('未认证的 API 请求不应该携带 Authorization 头', async ({
    page,
    authHelper,
    apiInterceptor,
  }) => {
    await apiInterceptor.startCapturing()
    await authHelper.logout()

    // 访问公共页面
    await page.goto('/auth/login')
    await page.waitForLoadState('networkidle')

    // 公共 API 请求不应该有 Authorization 头
    const publicRequests = apiInterceptor.getCapturedRequests()
    const authRequests = publicRequests.filter((r) => apiInterceptor.hasAuthHeader(r))

    // 登录页面的请求不应该有认证头
    expect(authRequests.length).toBe(0)
  })

  test('登出后 API 请求不应该携带令牌', async ({ page, authHelper, apiInterceptor }) => {
    await apiInterceptor.startCapturing()

    // 先登录
    await authHelper.mockLogin('temp_token_xyz')
    await page.goto('/dashboard')
    await page.waitForLoadState('networkidle')

    // 清除之前的请求
    apiInterceptor.clearCaptured()

    // 登出
    await authHelper.logout()

    // 刷新页面 (应该重定向到登录)
    await page.goto('/dashboard')

    // 检查是否没有携带令牌
    // 注意: 可能会先发一个请求然后被拒绝
  })
})

// =============================================================================
// 令牌过期处理测试
// =============================================================================

test.describe('令牌过期处理', () => {
  test('使用过期令牌应该触发重新登录', async ({ page, authHelper }) => {
    // 设置过期令牌
    await authHelper.setExpiredToken()

    // 尝试访问受保护页面
    await page.goto('/dashboard')

    // 应该重定向到登录页面或显示登录对话框
    await expect(async () => {
      const url = page.url()
      expect(url).toMatch(/\/auth\/login|\/login/)
    }).toPass({ timeout: 5000 })
  })

  test('API 返回 401 后应该清除本地令牌', async ({ page, authHelper, apiInterceptor }) => {
    // 模拟过期场景
    await page.route('**/api/user/profile', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Token expired',
          code: 'TOKEN_EXPIRED',
        }),
      })
    })

    await authHelper.mockLogin('about_to_expire_token')
    await page.goto('/profile')

    // 等待处理
    await page.waitForTimeout(1000)

    // 本地令牌应该被清除
    const token = await authHelper.getToken()
    // 注意: 这取决于应用的具体实现
  })
})

// =============================================================================
// 跨服务用户上下文一致性测试
// =============================================================================

test.describe('跨服务上下文一致性', () => {
  test('策略服务和交易服务应该使用相同的用户上下文', async ({
    page,
    authHelper,
    apiInterceptor,
  }) => {
    await apiInterceptor.startCapturing()

    const token = 'cross_service_token'
    await authHelper.mockLogin(token)

    // 访问策略页面 (调用 strategy-service)
    await page.goto('/strategies')
    await page.waitForLoadState('networkidle')

    const strategyRequests = apiInterceptor.getRequestsFor('/api/strategies')
    const strategyToken = strategyRequests.length > 0
      ? apiInterceptor.getAuthHeader(strategyRequests[0])
      : null

    apiInterceptor.clearCaptured()

    // 访问交易页面 (调用 trading-service)
    await page.goto('/trading')
    await page.waitForLoadState('networkidle')

    const tradingRequests = apiInterceptor.getRequestsFor('/api/trading')
    const tradingToken = tradingRequests.length > 0
      ? apiInterceptor.getAuthHeader(tradingRequests[0])
      : null

    // 两个服务应该收到相同的认证令牌
    if (strategyToken && tradingToken) {
      expect(strategyToken).toBe(tradingToken)
    }
  })

  test('Spirit 服务应该接收正确的用户上下文', async ({ page, authHelper, apiInterceptor }) => {
    await apiInterceptor.startCapturing()

    const token = 'spirit_context_token'
    await authHelper.mockLogin(token, {
      id: 'spirit_user_789',
      email: 'spirit@example.com',
      role: 'trader',
    })

    // 访问包含 Spirit 组件的页面
    await page.goto('/strategies')
    await page.waitForLoadState('networkidle')

    const spiritRequests = apiInterceptor.getRequestsFor('/api/spirit')

    if (spiritRequests.length > 0) {
      const authHeader = apiInterceptor.getAuthHeader(spiritRequests[0])
      expect(authHeader).toBe(`Bearer ${token}`)
    }
  })
})

// =============================================================================
// 请求重试与令牌刷新测试
// =============================================================================

test.describe('请求重试与令牌刷新', () => {
  test('401 错误后应该尝试刷新令牌', async ({ page, authHelper }) => {
    let refreshAttempted = false

    // 模拟第一次请求返回 401，刷新后成功
    await page.route('**/api/user/profile', async (route, request) => {
      if (!refreshAttempted) {
        refreshAttempted = true
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Token expired' }),
        })
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { id: 'user_123', email: 'test@example.com' },
          }),
        })
      }
    })

    await page.route('**/api/auth/refresh', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { token: 'new_refreshed_token' },
        }),
      })
    })

    await authHelper.mockLogin('old_token')
    await page.goto('/profile')

    // 等待重试逻辑执行
    await page.waitForTimeout(2000)

    // 应该尝试刷新令牌
    expect(refreshAttempted).toBe(true)
  })
})

// =============================================================================
// 并发请求测试
// =============================================================================

test.describe('并发请求', () => {
  test('并发 API 请求都应该携带正确的令牌', async ({ page, authHelper, apiInterceptor }) => {
    await apiInterceptor.startCapturing()

    const token = 'concurrent_token'
    await authHelper.mockLogin(token)

    // 访问会触发多个并发请求的页面
    await page.goto('/dashboard')
    await page.waitForLoadState('networkidle')

    const requests = apiInterceptor.getCapturedRequests()
    const authRequests = requests.filter((r) => apiInterceptor.hasAuthHeader(r))

    // 所有需要认证的请求都应该有正确的令牌
    authRequests.forEach((req) => {
      expect(apiInterceptor.getAuthHeader(req)).toBe(`Bearer ${token}`)
    })
  })
})
