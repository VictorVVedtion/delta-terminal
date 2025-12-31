/**
 * useSpiritConnection Hook Tests - Spirit 连接 Hook 单元测试
 * 覆盖 Supabase Realtime 订阅、连接状态、心跳检测等核心功能
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

import { useSpiritConnection } from '../useSpiritConnection'
import { useSpiritStore } from '@/store/spiritStore'
import { spiritClient } from '@/lib/spiritRealtime'

// =============================================================================
// Mocks
// =============================================================================

// Mock spiritClient
vi.mock('@/lib/spiritRealtime', () => ({
  spiritClient: {
    subscribe: vi.fn(),
    isConnected: vi.fn(),
  },
}))

// 模拟 Spirit 事件
const mockSpiritEvent = {
  id: 'event_1',
  created_at: '2025-01-01T00:00:00.000Z',
  type: 'signal_detected',
  priority: 'p1' as const,
  title: 'Signal Detected',
  content: 'BTC/USDT showing bullish pattern',
  spirit_state: 'analyzing',
  metadata: { symbol: 'BTC/USDT' },
}

describe('useSpiritConnection', () => {
  let mockUnsubscribe: vi.Mock
  let subscribeCallback: ((event: any) => void) | null = null

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()

    // 设置 subscribe mock
    mockUnsubscribe = vi.fn()
    vi.mocked(spiritClient.subscribe).mockImplementation((callback) => {
      subscribeCallback = callback
      return mockUnsubscribe
    })

    // 默认连接状态
    vi.mocked(spiritClient.isConnected).mockReturnValue(true)

    // 重置 store
    act(() => {
      useSpiritStore.setState({
        currentState: 'dormant',
        lastEvent: null,
        history: [],
        lastHeartbeat: 0,
        isConnected: false,
        notifications: { p0: true, p1: true, p2: false },
        soundEnabled: true,
      })
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
    subscribeCallback = null
  })

  // =============================================================================
  // 初始化测试
  // =============================================================================

  describe('初始化', () => {
    it('应该订阅 Spirit 事件', () => {
      renderHook(() => useSpiritConnection())

      expect(spiritClient.subscribe).toHaveBeenCalledTimes(1)
      expect(spiritClient.subscribe).toHaveBeenCalledWith(expect.any(Function))
    })

    it('应该返回初始连接状态', () => {
      const { result } = renderHook(() => useSpiritConnection())

      expect(result.current.isConnected).toBe(false)
    })

    it('应该在卸载时取消订阅', () => {
      const { unmount } = renderHook(() => useSpiritConnection())

      unmount()

      expect(mockUnsubscribe).toHaveBeenCalled()
    })
  })

  // =============================================================================
  // 事件处理测试
  // =============================================================================

  describe('事件处理', () => {
    it('应该在收到事件时更新 store', () => {
      renderHook(() => useSpiritConnection())

      // 模拟收到事件
      act(() => {
        subscribeCallback!(mockSpiritEvent)
      })

      const state = useSpiritStore.getState()
      expect(state.lastEvent).toBeDefined()
      expect(state.lastEvent?.type).toBe('signal_detected')
      expect(state.lastEvent?.title).toBe('Signal Detected')
    })

    it('应该正确转换事件格式', () => {
      renderHook(() => useSpiritConnection())

      act(() => {
        subscribeCallback!(mockSpiritEvent)
      })

      const event = useSpiritStore.getState().lastEvent
      expect(event).toEqual({
        id: 'event_1',
        timestamp: new Date('2025-01-01T00:00:00.000Z').getTime(),
        type: 'signal_detected',
        priority: 'p1',
        title: 'Signal Detected',
        content: 'BTC/USDT showing bullish pattern',
        spiritState: 'analyzing',
        metadata: { symbol: 'BTC/USDT' },
      })
    })

    it('应该将事件添加到历史记录', () => {
      renderHook(() => useSpiritConnection())

      act(() => {
        subscribeCallback!(mockSpiritEvent)
      })

      const history = useSpiritStore.getState().history
      expect(history).toHaveLength(1)
      expect(history[0].id).toBe('event_1')
    })

    it('应该更新 Spirit 状态', () => {
      renderHook(() => useSpiritConnection())

      act(() => {
        subscribeCallback!(mockSpiritEvent)
      })

      expect(useSpiritStore.getState().currentState).toBe('analyzing')
    })
  })

  // =============================================================================
  // 连接状态检查测试
  // =============================================================================

  describe('连接状态检查', () => {
    it('应该定期检查连接状态', () => {
      renderHook(() => useSpiritConnection())

      // 初始状态：还没调用 isConnected（interval 需要 2 秒才触发）
      expect(spiritClient.isConnected).not.toHaveBeenCalled()

      // 前进 2 秒触发第一次检查
      act(() => {
        vi.advanceTimersByTime(2000)
      })

      expect(spiritClient.isConnected).toHaveBeenCalledTimes(1)

      // 再前进 2 秒触发第二次检查
      act(() => {
        vi.advanceTimersByTime(2000)
      })

      expect(spiritClient.isConnected).toHaveBeenCalledTimes(2)
    })

    it('连接时应该更新 isConnected 状态', () => {
      vi.mocked(spiritClient.isConnected).mockReturnValue(true)

      const { result } = renderHook(() => useSpiritConnection())

      act(() => {
        vi.advanceTimersByTime(2000)
      })

      expect(result.current.isConnected).toBe(true)
    })

    it('断开连接时应该设置为 dormant 状态', () => {
      vi.mocked(spiritClient.isConnected).mockReturnValue(false)

      renderHook(() => useSpiritConnection())

      act(() => {
        vi.advanceTimersByTime(2000)
      })

      expect(useSpiritStore.getState().currentState).toBe('dormant')
    })
  })

  // =============================================================================
  // 心跳检测测试
  // =============================================================================

  describe('心跳检测', () => {
    it('应该定期检查心跳', () => {
      const checkHeartbeatSpy = vi.spyOn(useSpiritStore.getState(), 'checkHeartbeat')

      renderHook(() => useSpiritConnection())

      // 前进 5 秒触发心跳检查
      act(() => {
        vi.advanceTimersByTime(5000)
      })

      expect(checkHeartbeatSpy).toHaveBeenCalled()
    })

    it('心跳超时时应该设置为 dormant', () => {
      renderHook(() => useSpiritConnection())

      // 设置一个旧的心跳时间（超过 15 秒前）
      act(() => {
        useSpiritStore.setState({
          lastHeartbeat: Date.now() - 20000,
          currentState: 'monitoring',
        })
      })

      // 触发心跳检查
      act(() => {
        vi.advanceTimersByTime(5000)
      })

      expect(useSpiritStore.getState().currentState).toBe('dormant')
    })

    it('心跳有效时应该保持当前状态', () => {
      renderHook(() => useSpiritConnection())

      // 设置一个最近的心跳时间
      act(() => {
        useSpiritStore.setState({
          lastHeartbeat: Date.now(),
          currentState: 'monitoring',
        })
      })

      // 触发心跳检查
      act(() => {
        vi.advanceTimersByTime(5000)
      })

      expect(useSpiritStore.getState().currentState).toBe('monitoring')
    })
  })

  // =============================================================================
  // 清理测试
  // =============================================================================

  describe('清理', () => {
    it('应该在卸载时清理所有定时器', () => {
      const { unmount } = renderHook(() => useSpiritConnection())

      unmount()

      // 确保定时器被清理（不会继续调用）
      const callCountBefore = vi.mocked(spiritClient.isConnected).mock.calls.length

      act(() => {
        vi.advanceTimersByTime(10000)
      })

      expect(spiritClient.isConnected).toHaveBeenCalledTimes(callCountBefore)
    })
  })

  // =============================================================================
  // 多次挂载测试
  // =============================================================================

  describe('多次挂载', () => {
    it('应该处理重复挂载和卸载', () => {
      const { unmount: unmount1 } = renderHook(() => useSpiritConnection())
      unmount1()

      const { unmount: unmount2 } = renderHook(() => useSpiritConnection())
      unmount2()

      expect(mockUnsubscribe).toHaveBeenCalledTimes(2)
      expect(spiritClient.subscribe).toHaveBeenCalledTimes(2)
    })
  })
})
