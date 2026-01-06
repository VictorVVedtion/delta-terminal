/**
 * Spirit Store - 统一的 Spirit 状态和偏好设置管理
 * 合并原 spiritStore 和 spiritPreferences
 */
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type { SpiritEvent as RealtimeSpiritEvent } from '../lib/spiritRealtime'
import type { SpiritState, SpiritEmotionState, SpiritEmotionVisual } from '../types/spirit'
import { SPIRIT_EMOTION_VISUALS } from '../types/spirit'

// ============================================
// Types
// ============================================

/**
 * 统一的 Spirit Event 类型 (兼容 Supabase 格式)
 */
export interface SpiritEvent {
  id: string
  timestamp: number
  type: string
  priority: 'p0' | 'p1' | 'p2' | 'p3' | 'p4'
  title: string
  content: string
  spiritState: SpiritState
  metadata?: Record<string, unknown>
}

/**
 * 通知偏好设置
 */
interface NotificationPreferences {
  p0: boolean // Critical (Risk)
  p1: boolean // High (Signals)
  p2: boolean // Normal (Execution)
}

/**
 * 用户偏好设置 (持久化)
 */
interface SpiritPreferences {
  notifications: NotificationPreferences
  soundEnabled: boolean
}

/**
 * 连接状态枚举
 */
export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting'

interface SpiritRuntimeState {
  currentState: SpiritState
  lastEvent: SpiritEvent | null
  history: SpiritEvent[]
  lastHeartbeat: number
  isConnected: boolean
  connectionStatus: ConnectionStatus
  connectionId: string | null
  reconnectAttempts: number
  emotion: SpiritEmotionState | null
  emotionVisual: SpiritEmotionVisual | null
}

interface SpiritStore extends SpiritRuntimeState, SpiritPreferences {
  setEvent: (event: SpiritEvent) => void
  setDormant: () => void
  checkHeartbeat: () => void
  setConnected: (connected: boolean) => void
  clearHistory: () => void

  setConnectionStatus: (status: ConnectionStatus) => void
  setConnectionId: (id: string | null) => void
  incrementReconnectAttempts: () => void
  resetReconnectAttempts: () => void

  setEmotion: (emotion: SpiritEmotionState | null, visual?: SpiritEmotionVisual | null) => void
  clearEmotion: () => void

  toggleNotification: (priority: 'p0' | 'p1' | 'p2') => void
  toggleSound: () => void
  setNotifications: (notifications: NotificationPreferences) => void
  resetPreferences: () => void
}

// ============================================
// Constants
// ============================================

const HISTORY_MAX_SIZE = 50
const HEARTBEAT_TIMEOUT = 15000 // 15 seconds

const DEFAULT_PREFERENCES: SpiritPreferences = {
  notifications: {
    p0: true,
    p1: true,
    p2: false,
  },
  soundEnabled: true,
}

const DEFAULT_RUNTIME_STATE: SpiritRuntimeState = {
  currentState: 'dormant',
  lastEvent: null,
  history: [],
  lastHeartbeat: 0,
  isConnected: false,
  connectionStatus: 'disconnected',
  connectionId: null,
  reconnectAttempts: 0,
  emotion: null,
  emotionVisual: null,
}

// ============================================
// Helpers
// ============================================

/**
 * 将 Supabase 事件格式转换为内部格式
 */
export function convertRealtimeEvent(raw: RealtimeSpiritEvent): SpiritEvent {
  return {
    id: raw.id,
    timestamp: new Date(raw.created_at).getTime(),
    type: raw.type,
    priority: raw.priority,
    title: raw.title,
    content: raw.content,
    spiritState: raw.spirit_state as SpiritState,
    metadata: raw.metadata,
  }
}

// ============================================
// Store
// ============================================

export const useSpiritStore = create<SpiritStore>()(
  persist(
    (set, get) => ({
      // 运行时状态初始值
      ...DEFAULT_RUNTIME_STATE,

      // 偏好设置初始值
      ...DEFAULT_PREFERENCES,

      // ========== 运行时状态操作 ==========

      setEvent: (event: SpiritEvent) =>
        set((state) => {
          // 如果事件包含状态，则更新当前状态
          const newState = event.spiritState || state.currentState

          // 添加到历史记录 (保留最近 HISTORY_MAX_SIZE 条)
          const newHistory = [event, ...state.history].slice(0, HISTORY_MAX_SIZE)

          return {
            currentState: newState,
            lastEvent: event,
            history: newHistory,
            lastHeartbeat: Date.now(),
          }
        }),

      setDormant: () => set({ currentState: 'dormant' }),

      setConnected: (connected: boolean) => set({ isConnected: connected }),

      checkHeartbeat: () => {
        const { lastHeartbeat, currentState } = get()
        // 如果超过 HEARTBEAT_TIMEOUT 没有心跳，且当前不是休眠或错误状态，则设为休眠
        if (
          Date.now() - lastHeartbeat > HEARTBEAT_TIMEOUT &&
          currentState !== 'dormant' &&
          currentState !== 'error'
        ) {
          set({ currentState: 'dormant' })
        }
      },

      clearHistory: () => set({ history: [], lastEvent: null }),

      // ========== SSE 连接状态操作 ==========

      setConnectionStatus: (status: ConnectionStatus) =>
        set({
          connectionStatus: status,
          isConnected: status === 'connected',
        }),

      setConnectionId: (id: string | null) => set({ connectionId: id }),

      incrementReconnectAttempts: () =>
        set((state) => ({ reconnectAttempts: state.reconnectAttempts + 1 })),

      resetReconnectAttempts: () => set({ reconnectAttempts: 0 }),

      setEmotion: (emotion: SpiritEmotionState | null, visual?: SpiritEmotionVisual | null) =>
        set({
          emotion,
          emotionVisual: visual ?? (emotion ? SPIRIT_EMOTION_VISUALS[emotion.current] : null),
        }),

      clearEmotion: () => set({ emotion: null, emotionVisual: null }),

      toggleNotification: (priority: 'p0' | 'p1' | 'p2') =>
        set((state) => ({
          notifications: {
            ...state.notifications,
            [priority]: !state.notifications[priority],
          },
        })),

      toggleSound: () =>
        set((state) => ({
          soundEnabled: !state.soundEnabled,
        })),

      setNotifications: (notifications: NotificationPreferences) => set({ notifications }),

      resetPreferences: () =>
        set({
          ...DEFAULT_PREFERENCES,
        }),
    }),
    {
      name: 'spirit-preferences', // localStorage key (保持与原来一致)
      storage: createJSONStorage(() => localStorage),
      // 只持久化偏好设置，不持久化运行时状态
      partialize: (state) => ({
        notifications: state.notifications,
        soundEnabled: state.soundEnabled,
      }),
    }
  )
)

// ============================================
// Selectors (优化性能)
// ============================================

/**
 * 获取当前 Spirit 状态
 */
export const selectCurrentState = (state: SpiritStore) => state.currentState

/**
 * 获取最后一个事件
 */
export const selectLastEvent = (state: SpiritStore) => state.lastEvent

/**
 * 获取连接状态
 */
export const selectIsConnected = (state: SpiritStore) => state.isConnected

/**
 * 获取连接状态 (详细)
 */
export const selectConnectionStatus = (state: SpiritStore) => state.connectionStatus

/**
 * 获取连接 ID
 */
export const selectConnectionId = (state: SpiritStore) => state.connectionId

/**
 * 获取重连次数
 */
export const selectReconnectAttempts = (state: SpiritStore) => state.reconnectAttempts

/**
 * 获取通知偏好设置
 */
export const selectNotifications = (state: SpiritStore) => state.notifications

/**
 * 获取声音设置
 */
export const selectSoundEnabled = (state: SpiritStore) => state.soundEnabled

export const selectHistory = (state: SpiritStore) => state.history

export const selectEmotion = (state: SpiritStore) => state.emotion

export const selectEmotionVisual = (state: SpiritStore) => state.emotionVisual

// ============================================
// Backward Compatibility
// ============================================

/**
 * @deprecated 使用 useSpiritStore 代替
 * 为了向后兼容，导出 useSpiritPreferences 别名
 */
export const useSpiritPreferences = useSpiritStore
