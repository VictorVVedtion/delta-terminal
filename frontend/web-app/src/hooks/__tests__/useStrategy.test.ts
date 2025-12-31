/**
 * useStrategy Hook Tests - 策略管理 Hook 单元测试
 * 覆盖策略 CRUD、WebSocket 订阅、状态同步等核心功能
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

import { useStrategies, useStrategy, useAIChat } from '../useStrategy'
import { useStrategyStore } from '@/store'
import { apiClient } from '@/lib/api'
import { wsClient } from '@/lib/websocket'

// =============================================================================
// Mocks
// =============================================================================

// Mock API client
vi.mock('@/lib/api', () => ({
  apiClient: {
    getStrategies: vi.fn(),
    getStrategy: vi.fn(),
    createStrategy: vi.fn(),
    updateStrategy: vi.fn(),
    deleteStrategy: vi.fn(),
    startStrategy: vi.fn(),
    stopStrategy: vi.fn(),
    chatWithAI: vi.fn(),
    generateStrategy: vi.fn(),
  },
}))

// Mock WebSocket client
vi.mock('@/lib/websocket', () => ({
  wsClient: {
    subscribeStrategyUpdates: vi.fn(),
    off: vi.fn(),
  },
}))

// 模拟策略数据
const mockStrategy = {
  id: 'strategy_1',
  name: 'Test Strategy',
  status: 'stopped' as const,
  type: 'momentum',
  symbol: 'BTC/USDT',
  pnl: 150.5,
  winRate: 65.5,
  trades: 42,
}

const mockStrategies = [
  mockStrategy,
  {
    id: 'strategy_2',
    name: 'Test Strategy 2',
    status: 'running' as const,
    type: 'grid',
    symbol: 'ETH/USDT',
    pnl: -50.0,
    winRate: 45.0,
    trades: 20,
  },
]

describe('useStrategies', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // 重置 store
    act(() => {
      useStrategyStore.setState({
        strategies: [],
        activeStrategyId: null,
      })
    })

    // 默认 mock 返回
    vi.mocked(apiClient.getStrategies).mockResolvedValue(mockStrategies)
    vi.mocked(wsClient.subscribeStrategyUpdates).mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // =============================================================================
  // 初始化测试
  // =============================================================================

  describe('初始化', () => {
    it('应该在挂载时加载策略列表', async () => {
      const { result } = renderHook(() => useStrategies())

      expect(result.current.loading).toBe(true)

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.strategies).toHaveLength(2)
      expect(apiClient.getStrategies).toHaveBeenCalledTimes(1)
    })

    it('应该订阅 WebSocket 策略更新', async () => {
      renderHook(() => useStrategies())

      await waitFor(() => {
        expect(wsClient.subscribeStrategyUpdates).toHaveBeenCalled()
      })
    })

    it('应该在卸载时取消订阅', async () => {
      const { unmount } = renderHook(() => useStrategies())

      await waitFor(() => {
        expect(wsClient.subscribeStrategyUpdates).toHaveBeenCalled()
      })

      unmount()

      expect(wsClient.off).toHaveBeenCalledWith('strategy_update', expect.any(Function))
    })

    it('加载失败时应该设置错误', async () => {
      const error = new Error('Failed to fetch')
      vi.mocked(apiClient.getStrategies).mockRejectedValueOnce(error)

      const { result } = renderHook(() => useStrategies())

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.error).toEqual(error)
    })
  })

  // =============================================================================
  // createStrategy 测试
  // =============================================================================

  describe('createStrategy', () => {
    it('应该创建新策略', async () => {
      const newStrategy = { ...mockStrategy, id: 'strategy_new' }
      vi.mocked(apiClient.createStrategy).mockResolvedValueOnce(newStrategy)

      const { result } = renderHook(() => useStrategies())

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      let created: any
      await act(async () => {
        created = await result.current.createStrategy({ name: 'New Strategy' })
      })

      expect(created).toEqual(newStrategy)
      expect(apiClient.createStrategy).toHaveBeenCalledWith({ name: 'New Strategy' })
    })

    it('创建失败时应该抛出错误', async () => {
      const error = new Error('Create failed')
      vi.mocked(apiClient.createStrategy).mockRejectedValueOnce(error)

      const { result } = renderHook(() => useStrategies())

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      await expect(result.current.createStrategy({ name: 'New' })).rejects.toThrow('Create failed')
    })
  })

  // =============================================================================
  // updateStrategy 测试
  // =============================================================================

  describe('updateStrategy', () => {
    it('应该更新策略', async () => {
      const updatedStrategy = { ...mockStrategy, name: 'Updated Name' }
      vi.mocked(apiClient.updateStrategy).mockResolvedValueOnce(updatedStrategy)

      const { result } = renderHook(() => useStrategies())

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      let updated: any
      await act(async () => {
        updated = await result.current.updateStrategy('strategy_1', { name: 'Updated Name' })
      })

      expect(updated).toEqual(updatedStrategy)
      expect(apiClient.updateStrategy).toHaveBeenCalledWith('strategy_1', { name: 'Updated Name' })
    })
  })

  // =============================================================================
  // deleteStrategy 测试
  // =============================================================================

  describe('deleteStrategy', () => {
    it('应该删除策略', async () => {
      vi.mocked(apiClient.deleteStrategy).mockResolvedValueOnce(undefined)

      const { result } = renderHook(() => useStrategies())

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      await act(async () => {
        await result.current.deleteStrategy('strategy_1')
      })

      expect(apiClient.deleteStrategy).toHaveBeenCalledWith('strategy_1')
    })
  })

  // =============================================================================
  // startStrategy / stopStrategy 测试
  // =============================================================================

  describe('startStrategy', () => {
    it('应该启动策略', async () => {
      vi.mocked(apiClient.startStrategy).mockResolvedValueOnce(undefined)

      const { result } = renderHook(() => useStrategies())

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      await act(async () => {
        await result.current.startStrategy('strategy_1')
      })

      expect(apiClient.startStrategy).toHaveBeenCalledWith('strategy_1')
    })
  })

  describe('stopStrategy', () => {
    it('应该停止策略', async () => {
      vi.mocked(apiClient.stopStrategy).mockResolvedValueOnce(undefined)

      const { result } = renderHook(() => useStrategies())

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      await act(async () => {
        await result.current.stopStrategy('strategy_2')
      })

      expect(apiClient.stopStrategy).toHaveBeenCalledWith('strategy_2')
    })
  })

  // =============================================================================
  // refetch 测试
  // =============================================================================

  describe('refetch', () => {
    it('应该重新加载策略列表', async () => {
      const { result } = renderHook(() => useStrategies())

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(apiClient.getStrategies).toHaveBeenCalledTimes(1)

      await act(async () => {
        await result.current.refetch()
      })

      expect(apiClient.getStrategies).toHaveBeenCalledTimes(2)
    })
  })
})

// =============================================================================
// useStrategy 单个策略 Hook 测试
// =============================================================================

describe('useStrategy', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(apiClient.getStrategy).mockResolvedValue(mockStrategy)
  })

  it('应该加载单个策略', async () => {
    const { result } = renderHook(() => useStrategy('strategy_1'))

    expect(result.current.loading).toBe(true)

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.strategy).toEqual(mockStrategy)
    expect(apiClient.getStrategy).toHaveBeenCalledWith('strategy_1')
  })

  it('加载失败时应该设置错误', async () => {
    const error = new Error('Not found')
    vi.mocked(apiClient.getStrategy).mockRejectedValueOnce(error)

    const { result } = renderHook(() => useStrategy('invalid_id'))

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.error).toEqual(error)
    expect(result.current.strategy).toBeNull()
  })

  it('应该支持 refetch', async () => {
    const { result } = renderHook(() => useStrategy('strategy_1'))

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    await act(async () => {
      await result.current.refetch()
    })

    expect(apiClient.getStrategy).toHaveBeenCalledTimes(2)
  })
})

// =============================================================================
// useAIChat Hook 测试
// =============================================================================

describe('useAIChat', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('sendMessage', () => {
    it('应该发送消息并返回响应', async () => {
      vi.mocked(apiClient.chatWithAI).mockResolvedValueOnce({
        conversationId: 'conv_1',
        response: 'AI response',
      })

      const { result } = renderHook(() => useAIChat())

      let response: string = ''
      await act(async () => {
        response = await result.current.sendMessage('Hello')
      })

      expect(response).toBe('AI response')
      expect(result.current.conversationId).toBe('conv_1')
    })

    it('应该在后续消息中使用 conversationId', async () => {
      vi.mocked(apiClient.chatWithAI)
        .mockResolvedValueOnce({ conversationId: 'conv_1', response: 'First' })
        .mockResolvedValueOnce({ conversationId: 'conv_1', response: 'Second' })

      const { result } = renderHook(() => useAIChat())

      await act(async () => {
        await result.current.sendMessage('First message')
      })

      await act(async () => {
        await result.current.sendMessage('Second message')
      })

      expect(apiClient.chatWithAI).toHaveBeenLastCalledWith('Second message', 'conv_1')
    })

    it('发送失败时应该设置错误', async () => {
      const error = new Error('Chat failed')
      vi.mocked(apiClient.chatWithAI).mockRejectedValueOnce(error)

      const { result } = renderHook(() => useAIChat())

      await act(async () => {
        await expect(result.current.sendMessage('Test')).rejects.toThrow('Chat failed')
      })

      // 等待状态更新
      await waitFor(() => {
        expect(result.current.error).toEqual(error)
      })
    })
  })

  describe('generateStrategy', () => {
    it('应该生成策略', async () => {
      const generatedStrategy = { name: 'Generated Strategy', config: {} }
      vi.mocked(apiClient.generateStrategy).mockResolvedValueOnce(generatedStrategy)

      const { result } = renderHook(() => useAIChat())

      let strategy: any
      await act(async () => {
        strategy = await result.current.generateStrategy('Create a momentum strategy')
      })

      expect(strategy).toEqual(generatedStrategy)
      expect(apiClient.generateStrategy).toHaveBeenCalledWith('Create a momentum strategy')
    })
  })

  describe('resetConversation', () => {
    it('应该重置对话 ID', async () => {
      vi.mocked(apiClient.chatWithAI).mockResolvedValueOnce({
        conversationId: 'conv_1',
        response: 'Response',
      })

      const { result } = renderHook(() => useAIChat())

      await act(async () => {
        await result.current.sendMessage('Hello')
      })

      expect(result.current.conversationId).toBe('conv_1')

      act(() => {
        result.current.resetConversation()
      })

      expect(result.current.conversationId).toBeNull()
    })
  })

  describe('loading 状态', () => {
    it('应该在请求期间设置 loading', async () => {
      let resolvePromise: (value: any) => void
      const promise = new Promise((resolve) => {
        resolvePromise = resolve
      })
      vi.mocked(apiClient.chatWithAI).mockReturnValueOnce(promise as any)

      const { result } = renderHook(() => useAIChat())

      expect(result.current.loading).toBe(false)

      act(() => {
        result.current.sendMessage('Test')
      })

      expect(result.current.loading).toBe(true)

      await act(async () => {
        resolvePromise!({ conversationId: 'conv_1', response: 'Done' })
        await promise
      })

      expect(result.current.loading).toBe(false)
    })
  })
})
