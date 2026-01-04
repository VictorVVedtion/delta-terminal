'use client'

import { useEffect, useRef } from 'react'
import { spiritSSEClient } from '@/lib/spiritSSE'
import { useSpiritStore } from '@/store/spiritStore'

/**
 * Spirit Provider - SSE 版本
 * 负责初始化 SSE 连接并同步到 Zustand Store
 *
 * 功能:
 * - 订阅 Spirit 事件流
 * - 监听连接状态变化
 * - 同步状态到 Store
 */
export function SpiritProvider({ children }: { children: React.ReactNode }) {
  const {
    setEvent,
    checkHeartbeat,
    setConnectionStatus,
    setConnectionId,
    incrementReconnectAttempts,
    resetReconnectAttempts
  } = useSpiritStore()

  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const prevStatusRef = useRef<string>('disconnected')

  useEffect(() => {
    console.log('[SpiritProvider] 初始化 SSE 连接')

    // 1. 订阅连接状态变化
    const unsubscribeStatus = spiritSSEClient.onStatusChange((status) => {
      console.log('[SpiritProvider] 连接状态变化:', prevStatusRef.current, '->', status)

      setConnectionStatus(status)

      // 更新连接 ID
      if (status === 'connected') {
        const connectionId = spiritSSEClient.getConnectionId()
        setConnectionId(connectionId)
        resetReconnectAttempts()
        console.log('[SpiritProvider] 已连接, ID:', connectionId)
      } else if (status === 'disconnected') {
        setConnectionId(null)
      } else if (status === 'reconnecting') {
        incrementReconnectAttempts()
      }

      prevStatusRef.current = status
    })

    // 2. 订阅 Spirit 事件
    const unsubscribeEvents = spiritSSEClient.subscribe((event) => {
      console.log('[SpiritProvider] 收到 Spirit 事件:', event.type, event.title)
      setEvent(event)
    })

    // 3. 启动心跳检测 (每秒检查一次)
    heartbeatIntervalRef.current = setInterval(() => {
      checkHeartbeat()
    }, 1000)

    return () => {
      console.log('[SpiritProvider] 清理 SSE 连接')
      unsubscribeStatus()
      unsubscribeEvents()

      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current)
      }
    }
  }, [
    setEvent,
    checkHeartbeat,
    setConnectionStatus,
    setConnectionId,
    incrementReconnectAttempts,
    resetReconnectAttempts
  ])

  return <>{children}</>
}










