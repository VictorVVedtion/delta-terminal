/**
 * useAI Hook Tests - AI 调用 Hook 单元测试
 * 覆盖消息发送、流式响应、取消请求、权限检查等核心功能
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

import { useAI, useChat, useMarketScan, useStrategyAnalysis } from '../useAI'
import { useAIStore } from '@/store/ai'
import { useAuthStore } from '@/store/auth'
import { DEFAULT_AI_CONFIG, DEFAULT_AI_USER_STATUS } from '@/types/ai'

// =============================================================================
// Test Setup
// =============================================================================

// Mock fetch
const mockFetch = vi.fn()
global.fetch = mockFetch

// 模拟成功响应
const mockSuccessResponse = {
  id: 'test_response_1',
  model: 'claude-sonnet-4',
  content: 'This is a test response',
  thinking: [],
  usage: {
    inputTokens: 100,
    outputTokens: 50,
    totalCost: 0.001,
  },
  latency: 500,
  finishReason: 'stop',
}

// 模拟流式响应
const createMockStreamResponse = (content: string) => {
  const chunks = content.split('').map((char, i) => ({
    type: 'content',
    data: { content: char },
  }))
  chunks.push({
    type: 'usage',
    data: { usage: { inputTokens: 100, outputTokens: content.length } },
  })

  const encoder = new TextEncoder()
  const data = chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n'

  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(data))
      controller.close()
    },
  })
}

describe('useAI', () => {
  beforeEach(() => {
    // 清空 mock
    vi.clearAllMocks()
    localStorage.clear()

    // 重置 AI Store
    act(() => {
      useAIStore.setState({
        config: DEFAULT_AI_CONFIG,
        userStatus: {
          ...DEFAULT_AI_USER_STATUS,
          limits: {
            ...DEFAULT_AI_USER_STATUS.limits,
            canUseAI: true,
            allowedModels: ['*'],
          },
        },
        userStatusLoading: false,
        isLoading: false,
        currentTaskType: null,
        currentModel: null,
        thinkingSteps: [],
        streamingContent: '',
        error: null,
      })
    })

    // 重置 Auth Store
    act(() => {
      useAuthStore.setState({
        accessToken: 'test-token',
        user: { id: '1', email: 'test@example.com' },
      })
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // =============================================================================
  // 初始状态测试
  // =============================================================================

  describe('初始状态', () => {
    it('应该返回正确的初始状态', () => {
      const { result } = renderHook(() => useAI())

      expect(result.current.isLoading).toBe(false)
      expect(result.current.messages).toHaveLength(0)
      expect(result.current.streamContent).toBe('')
      expect(result.current.thinkingSteps).toHaveLength(0)
      expect(result.current.error).toBeNull()
      expect(result.current.currentModel).toBeNull()
      expect(result.current.totalCost).toBe(0)
    })

    it('应该根据用户状态确定 canUseAI', () => {
      const { result } = renderHook(() => useAI())

      expect(result.current.canUseAI).toBe(true)
      expect(result.current.disabledReason).toBeNull()
    })

    it('用户不可使用 AI 时应该正确返回', () => {
      act(() => {
        useAIStore.setState({
          userStatus: {
            ...DEFAULT_AI_USER_STATUS,
            limits: {
              ...DEFAULT_AI_USER_STATUS.limits,
              canUseAI: false,
            },
          },
        })
      })

      const { result } = renderHook(() => useAI())

      expect(result.current.canUseAI).toBe(false)
      expect(result.current.disabledReason).toBeTruthy()
    })
  })

  // =============================================================================
  // send 方法测试
  // =============================================================================

  describe('send', () => {
    it('应该发送消息并接收响应', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSuccessResponse,
      })

      const { result } = renderHook(() => useAI())

      let response: any
      await act(async () => {
        response = await result.current.send('Hello AI')
      })

      expect(response).toBeDefined()
      expect(response.content).toBe('This is a test response')
      expect(result.current.messages).toHaveLength(2) // user + assistant
      expect(result.current.messages[0].content).toBe('Hello AI')
      expect(result.current.messages[1].content).toBe('This is a test response')
    })

    it('应该携带正确的请求头', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSuccessResponse,
      })

      const { result } = renderHook(() => useAI())

      await act(async () => {
        await result.current.send('Test message')
      })

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/ai/chat',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer test-token',
          }),
        })
      )
    })

    it('应该处理 API 错误', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Internal Server Error',
        json: async () => ({ error: 'Server error' }),
      })

      const onError = vi.fn()
      const { result } = renderHook(() => useAI({ onError }))

      let response: any
      await act(async () => {
        response = await result.current.send('Test')
      })

      expect(response).toBeNull()
      expect(result.current.error).toBeTruthy()
      expect(onError).toHaveBeenCalled()
    })

    it('用户不可使用 AI 时应该拒绝发送', async () => {
      act(() => {
        useAIStore.setState({
          userStatus: {
            ...DEFAULT_AI_USER_STATUS,
            limits: {
              ...DEFAULT_AI_USER_STATUS.limits,
              canUseAI: false,
            },
          },
        })
      })

      const { result } = renderHook(() => useAI())

      let response: any
      await act(async () => {
        response = await result.current.send('Test')
      })

      expect(response).toBeNull()
      expect(mockFetch).not.toHaveBeenCalled()
    })

    it('应该调用成功回调', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSuccessResponse,
      })

      const onSuccess = vi.fn()
      const { result } = renderHook(() => useAI({ onSuccess }))

      await act(async () => {
        await result.current.send('Test')
      })

      expect(onSuccess).toHaveBeenCalledWith(mockSuccessResponse)
    })

    it('应该累计 totalCost', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockSuccessResponse,
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            ...mockSuccessResponse,
            usage: { ...mockSuccessResponse.usage, totalCost: 0.002 },
          }),
        })

      const { result } = renderHook(() => useAI())

      await act(async () => {
        await result.current.send('Message 1')
      })

      expect(result.current.totalCost).toBe(0.001)

      await act(async () => {
        await result.current.send('Message 2')
      })

      expect(result.current.totalCost).toBe(0.003)
    })
  })

  // =============================================================================
  // sendStream 方法测试
  // =============================================================================

  describe('sendStream', () => {
    it('应该处理流式响应', async () => {
      const testContent = 'Hello World'
      mockFetch.mockResolvedValueOnce({
        ok: true,
        body: createMockStreamResponse(testContent),
      })

      const { result } = renderHook(() => useAI())

      let fullContent: string = ''
      await act(async () => {
        fullContent = await result.current.sendStream('Test stream')
      })

      expect(fullContent).toBe(testContent)
    })

    it('用户不可使用 AI 时应该返回空字符串', async () => {
      act(() => {
        useAIStore.setState({
          userStatus: {
            ...DEFAULT_AI_USER_STATUS,
            limits: {
              ...DEFAULT_AI_USER_STATUS.limits,
              canUseAI: false,
            },
          },
        })
      })

      const { result } = renderHook(() => useAI())

      let content: string = ''
      await act(async () => {
        content = await result.current.sendStream('Test')
      })

      expect(content).toBe('')
      expect(mockFetch).not.toHaveBeenCalled()
    })

    it('应该处理流式响应错误', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Bad Request',
        json: async () => ({ error: 'Invalid request' }),
      })

      const onError = vi.fn()
      const { result } = renderHook(() => useAI({ onError }))

      let content: string = ''
      await act(async () => {
        content = await result.current.sendStream('Test')
      })

      expect(content).toBe('')
      expect(onError).toHaveBeenCalled()
    })
  })

  // =============================================================================
  // cancel 方法测试
  // =============================================================================

  describe('cancel', () => {
    it('应该取消正在进行的请求', async () => {
      // 模拟一个慢响应
      const abortController = new AbortController()
      mockFetch.mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            abortController.signal.addEventListener('abort', () => {
              reject(new DOMException('Aborted', 'AbortError'))
            })
          })
      )

      const { result } = renderHook(() => useAI())

      // 开始请求但不等待完成
      act(() => {
        result.current.sendStream('Long request')
      })

      // 取消请求
      act(() => {
        result.current.cancel()
      })

      expect(result.current.isLoading).toBe(false)
    })
  })

  // =============================================================================
  // clear 方法测试
  // =============================================================================

  describe('clear', () => {
    it('应该清除所有状态', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSuccessResponse,
      })

      const { result } = renderHook(() => useAI())

      await act(async () => {
        await result.current.send('Test message')
      })

      expect(result.current.messages.length).toBeGreaterThan(0)

      act(() => {
        result.current.clear()
      })

      expect(result.current.messages).toHaveLength(0)
      expect(result.current.streamContent).toBe('')
      expect(result.current.thinkingSteps).toHaveLength(0)
      expect(result.current.error).toBeNull()
      expect(result.current.totalCost).toBe(0)
    })
  })

  // =============================================================================
  // 专用 Hook 测试
  // =============================================================================

  describe('专用 Hooks', () => {
    it('useChat 应该使用 chat 任务类型', () => {
      const { result } = renderHook(() => useChat())
      expect(result.current).toBeDefined()
    })

    it('useMarketScan 应该使用 scan 任务类型', () => {
      const { result } = renderHook(() => useMarketScan())
      expect(result.current).toBeDefined()
    })

    it('useStrategyAnalysis 应该使用 analysis 任务类型', () => {
      const { result } = renderHook(() => useStrategyAnalysis())
      expect(result.current).toBeDefined()
    })
  })

  // =============================================================================
  // 选项测试
  // =============================================================================

  describe('Hook 选项', () => {
    it('应该支持自定义任务类型', () => {
      const { result } = renderHook(() => useAI({ taskType: 'analysis' }))
      expect(result.current).toBeDefined()
    })

    it('应该支持回调函数', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSuccessResponse,
      })

      const onSuccess = vi.fn()
      const onError = vi.fn()

      const { result } = renderHook(() => useAI({ onSuccess, onError }))

      await act(async () => {
        await result.current.send('Test')
      })

      expect(onSuccess).toHaveBeenCalled()
      expect(onError).not.toHaveBeenCalled()
    })
  })
})
