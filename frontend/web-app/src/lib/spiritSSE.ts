/**
 * Spirit SSE Client - 基于 Server-Sent Events 的实时连接
 *
 * 功能:
 * - 自动重连 (指数退避策略)
 * - 心跳超时检测
 * - 连接状态管理
 * - 事件订阅和回调
 */

import type { SpiritEvent, SpiritEmotionState, SpiritEmotionVisual } from '../types/spirit'

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting'

export interface EmotionChangeEvent {
  emotion: SpiritEmotionState
  visual: SpiritEmotionVisual
}

export interface HeartbeatMessage {
  timestamp: number
  connectionId: string
}

export interface ConnectedMessage {
  connectionId: string
  timestamp: number
}

type SpiritEventCallback = (event: SpiritEvent) => void
type StatusChangeCallback = (status: ConnectionStatus) => void
type EmotionChangeCallback = (event: EmotionChangeEvent) => void

interface SSEClientConfig {
  url: string
  heartbeatTimeout?: number // 心跳超时时间 (ms)
  maxReconnectAttempts?: number // 最大重连次数
  reconnectDelays?: number[] // 重连延迟序列 (ms)
}

class SpiritSSEClient {
  private eventSource: EventSource | null = null
  private callbacks: Set<SpiritEventCallback> = new Set()
  private statusCallbacks: Set<StatusChangeCallback> = new Set()
  private emotionCallbacks: Set<EmotionChangeCallback> = new Set()

  private config: Required<SSEClientConfig>
  private status: ConnectionStatus = 'disconnected'
  private reconnectAttempt = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private heartbeatTimer: ReturnType<typeof setTimeout> | null = null

  private lastHeartbeat = 0
  private connectionId: string | null = null

  constructor(config: SSEClientConfig) {
    this.config = {
      url: config.url,
      heartbeatTimeout: config.heartbeatTimeout ?? 45000, // 45s (后端 30s 心跳 + 15s 容错)
      maxReconnectAttempts: config.maxReconnectAttempts ?? 5,
      reconnectDelays: config.reconnectDelays ?? [1000, 2000, 4000, 8000, 16000], // 指数退避
    }
  }

  /**
   * 订阅 Spirit 事件
   */
  subscribe(callback: SpiritEventCallback): () => void {
    this.callbacks.add(callback)

    // 如果尚未连接,则建立连接
    if (this.status === 'disconnected') {
      this.connect()
    }

    // 返回取消订阅函数
    return () => {
      this.callbacks.delete(callback)
      if (this.callbacks.size === 0) {
        this.disconnect()
      }
    }
  }

  onStatusChange(callback: StatusChangeCallback): () => void {
    this.statusCallbacks.add(callback)
    callback(this.status)
    return () => {
      this.statusCallbacks.delete(callback)
    }
  }

  onEmotionChange(callback: EmotionChangeCallback): () => void {
    this.emotionCallbacks.add(callback)
    return () => {
      this.emotionCallbacks.delete(callback)
    }
  }

  /**
   * 建立 SSE 连接
   */
  private connect() {
    if (this.eventSource) {
      console.warn('[Spirit SSE] 已存在连接,先关闭')
      this.disconnect()
    }

    this.updateStatus('connecting')
    console.log('[Spirit SSE] 正在连接...', this.config.url)

    try {
      this.eventSource = new EventSource(this.config.url)

      // 监听连接建立
      this.eventSource.addEventListener('connected', (e) => {
        const data = JSON.parse(e.data) as ConnectedMessage
        this.connectionId = data.connectionId
        this.lastHeartbeat = Date.now()
        this.reconnectAttempt = 0 // 重置重连计数

        this.updateStatus('connected')
        this.startHeartbeatMonitor()

        console.log('[Spirit SSE] 已连接', { connectionId: this.connectionId })
      })

      // 监听心跳
      this.eventSource.addEventListener('heartbeat', (e) => {
        const data = JSON.parse(e.data) as HeartbeatMessage
        this.lastHeartbeat = Date.now()
        console.debug('[Spirit SSE] 收到心跳', {
          connectionId: data.connectionId,
          timestamp: data.timestamp,
        })
      })

      this.eventSource.addEventListener('spirit_event', (e) => {
        try {
          const event = JSON.parse(e.data) as SpiritEvent
          this.notifyCallbacks(event)

          if ((event.type as string) === 'emotion_change' && event.metadata) {
            const emotionData = event.metadata as unknown as { data: EmotionChangeEvent }
            if (emotionData.data) {
              this.notifyEmotionCallbacks(emotionData.data)
            }
          }
        } catch (err) {
          console.error('[Spirit SSE] 解析事件失败', err)
        }
      })

      this.eventSource.addEventListener('emotion_change', (e) => {
        try {
          const data = JSON.parse(e.data) as EmotionChangeEvent
          this.notifyEmotionCallbacks(data)
        } catch (err) {
          console.error('[Spirit SSE] 解析情感事件失败', err)
        }
      })
      this.eventSource.onerror = (err) => {
        console.error('[Spirit SSE] 连接错误', err)
        this.handleDisconnect()
      }
    } catch (err) {
      console.error('[Spirit SSE] 创建连接失败', err)
      this.handleDisconnect()
    }
  }

  /**
   * 断开连接
   */
  disconnect() {
    this.stopHeartbeatMonitor()
    this.stopReconnectTimer()

    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
      console.log('[Spirit SSE] 已断开连接')
    }

    this.connectionId = null
    this.updateStatus('disconnected')
  }

  /**
   * 处理断开连接
   */
  private handleDisconnect() {
    this.stopHeartbeatMonitor()

    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
    }

    // 判断是否需要重连
    if (this.reconnectAttempt < this.config.maxReconnectAttempts) {
      this.scheduleReconnect()
    } else {
      console.error('[Spirit SSE] 达到最大重连次数,停止重连')
      this.updateStatus('disconnected')
    }
  }

  /**
   * 调度重连
   */
  private scheduleReconnect() {
    this.stopReconnectTimer()

    const delay =
      this.config.reconnectDelays[
        Math.min(this.reconnectAttempt, this.config.reconnectDelays.length - 1)
      ]

    this.reconnectAttempt++
    this.updateStatus('reconnecting')

    console.log('[Spirit SSE] 将在 %dms 后重连 (第 %d 次)', delay, this.reconnectAttempt)

    this.reconnectTimer = setTimeout(() => {
      this.connect()
    }, delay)
  }

  /**
   * 停止重连定时器
   */
  private stopReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  /**
   * 启动心跳监控
   */
  private startHeartbeatMonitor() {
    this.stopHeartbeatMonitor()

    this.heartbeatTimer = setInterval(() => {
      const now = Date.now()
      const elapsed = now - this.lastHeartbeat

      if (elapsed > this.config.heartbeatTimeout) {
        console.warn('[Spirit SSE] 心跳超时 (%.1fs),重新连接', elapsed / 1000)
        this.handleDisconnect()
      }
    }, 5000) // 每 5s 检查一次
  }

  /**
   * 停止心跳监控
   */
  private stopHeartbeatMonitor() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  /**
   * 更新连接状态
   */
  private updateStatus(status: ConnectionStatus) {
    if (this.status === status) {
      return
    }

    this.status = status
    this.statusCallbacks.forEach((cb) => {
      try {
        cb(status)
      } catch (err) {
        console.error('[Spirit SSE] 状态回调错误', err)
      }
    })
  }

  private notifyCallbacks(event: SpiritEvent) {
    this.callbacks.forEach((cb) => {
      try {
        cb(event)
      } catch (err) {
        console.error('[Spirit SSE] 事件回调错误', err)
      }
    })
  }

  private notifyEmotionCallbacks(event: EmotionChangeEvent) {
    this.emotionCallbacks.forEach((cb) => {
      try {
        cb(event)
      } catch (err) {
        console.error('[Spirit SSE] 情感回调错误', err)
      }
    })
  }

  getStatus(): ConnectionStatus {
    return this.status
  }

  /**
   * 获取连接 ID
   */
  getConnectionId(): string | null {
    return this.connectionId
  }

  /**
   * 获取最后心跳时间
   */
  getLastHeartbeat(): number {
    return this.lastHeartbeat
  }

  /**
   * 手动触发重连
   */
  reconnect() {
    console.log('[Spirit SSE] 手动触发重连')
    this.reconnectAttempt = 0
    this.disconnect()
    this.connect()
  }
}

// 创建单例 (配置通过环境变量)
export const spiritSSEClient = new SpiritSSEClient({
  url: process.env.NEXT_PUBLIC_SPIRIT_SSE_URL || 'http://localhost:4003/api/v1/spirit/stream',
})
