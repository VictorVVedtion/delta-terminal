/**
 * Spirit 路由 - WebSocket 和 REST API
 * 包含心跳超时处理、并发连接限制、客户端心跳响应
 */
import type { FastifyInstance } from 'fastify'
import type { WebSocket } from 'ws'
import { Redis } from 'ioredis'
import { config } from '../config/index.js'
import type { SpiritEvent } from '../services/emitter.js'
import type { SpiritDaemon } from '../services/daemon.js'
import type { MarketSignal } from '../services/engine.js'

// =============================================================================
// 配置常量
// =============================================================================

const MAX_HISTORY = config.spirit.eventHistorySize
const MAX_CONNECTIONS = 100 // 最大并发连接数
const HEARTBEAT_INTERVAL = 30000 // 服务端心跳间隔 30秒
const CLIENT_TIMEOUT = 60000 // 客户端超时 60秒

// =============================================================================
// 客户端管理
// =============================================================================

interface ClientInfo {
  socket: WebSocket
  lastActivity: number
  clientId: string
  connectedAt: number
}

const clients = new Map<string, ClientInfo>()
const eventHistory: SpiritEvent[] = []
let heartbeatTimer: NodeJS.Timeout | null = null

function generateClientId(): string {
  return `spirit-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function cleanupClient(clientId: string, app: FastifyInstance): void {
  const client = clients.get(clientId)
  if (client) {
    try {
      if (client.socket.readyState === 1) {
        client.socket.close(1000, 'Connection closed')
      }
    } catch {
      // Ignore close errors
    }
    clients.delete(clientId)
    app.log.info({ clientId, remaining: clients.size }, 'Spirit 客户端已清理')
  }
}

function broadcastToClients(payload: string): void {
  for (const [clientId, client] of clients) {
    try {
      if (client.socket.readyState === 1) {
        client.socket.send(payload)
      }
    } catch {
      // 发送失败，标记为需要清理
      clients.delete(clientId)
    }
  }
}

// =============================================================================
// 心跳管理
// =============================================================================

function startHeartbeatMonitor(app: FastifyInstance): void {
  if (heartbeatTimer) return

  heartbeatTimer = setInterval(() => {
    const now = Date.now()
    const timeoutClients: string[] = []

    for (const [clientId, client] of clients) {
      // 检查客户端是否超时
      if (now - client.lastActivity > CLIENT_TIMEOUT) {
        timeoutClients.push(clientId)
        continue
      }

      // 发送服务端心跳 ping
      try {
        if (client.socket.readyState === 1) {
          client.socket.send(
            JSON.stringify({
              type: 'ping',
              timestamp: now,
            })
          )
        }
      } catch {
        timeoutClients.push(clientId)
      }
    }

    // 清理超时客户端
    for (const clientId of timeoutClients) {
      app.log.warn({ clientId }, 'Spirit 客户端心跳超时，断开连接')
      cleanupClient(clientId, app)
    }
  }, HEARTBEAT_INTERVAL)
}

function stopHeartbeatMonitor(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
}

// =============================================================================
// 路由注册
// =============================================================================

export async function spiritRoutes(app: FastifyInstance, daemon: SpiritDaemon): Promise<void> {
  // Redis 订阅
  const sub = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    db: config.redis.db,
  })

  await sub.subscribe('spirit:events')

  sub.on('message', (_channel, message) => {
    try {
      const event = JSON.parse(message) as SpiritEvent

      // 保存到历史
      eventHistory.unshift(event)
      if (eventHistory.length > MAX_HISTORY) {
        eventHistory.pop()
      }

      // 广播到所有 WebSocket 客户端
      broadcastToClients(JSON.stringify({ type: 'spirit_event', data: event }))
    } catch (error) {
      app.log.error({ error }, '处理 Spirit 事件消息失败')
    }
  })

  // 启动心跳监控
  startHeartbeatMonitor(app)

  /**
   * WebSocket 端点
   * GET /api/v1/spirit/ws
   */
  ;(app as any).get('/api/v1/spirit/ws', { websocket: true }, (socket: WebSocket) => {
    // 检查并发连接限制
    if (clients.size >= MAX_CONNECTIONS) {
      app.log.warn(
        { currentCount: clients.size, max: MAX_CONNECTIONS },
        'Spirit 连接数已达上限，拒绝新连接'
      )
      socket.close(1013, 'Maximum connections reached')
      return
    }

    const clientId = generateClientId()
    const now = Date.now()

    clients.set(clientId, {
      socket,
      lastActivity: now,
      clientId,
      connectedAt: now,
    })

    app.log.info({ clientId, clientCount: clients.size }, 'Spirit WebSocket 客户端已连接')

    // 发送连接确认
    socket.send(
      JSON.stringify({
        type: 'connected',
        clientId,
        message: 'Spirit WebSocket connected',
        timestamp: now,
        config: {
          heartbeatInterval: HEARTBEAT_INTERVAL,
          clientTimeout: CLIENT_TIMEOUT,
        },
      })
    )

    // 发送最近的事件历史
    if (eventHistory.length > 0) {
      socket.send(
        JSON.stringify({
          type: 'history',
          data: eventHistory.slice(0, 10),
        })
      )
    }

    // 处理客户端消息
    socket.on('message', (data) => {
      const client = clients.get(clientId)
      if (!client) return

      // 更新最后活动时间
      client.lastActivity = Date.now()

      try {
        const message = JSON.parse(data.toString())

        switch (message.type) {
          case 'ping':
            // 客户端心跳，回复 pong
            socket.send(
              JSON.stringify({
                type: 'pong',
                timestamp: Date.now(),
                clientTimestamp: message.timestamp,
              })
            )
            break

          case 'pong':
            // 客户端响应服务端 ping，已更新 lastActivity
            break

          default:
            app.log.debug({ type: message.type }, 'Spirit 收到未知消息类型')
        }
      } catch {
        // 非 JSON 消息，忽略
      }
    })

    socket.on('close', (code, reason) => {
      app.log.info(
        { clientId, code, reason: reason?.toString(), remaining: clients.size - 1 },
        'Spirit WebSocket 客户端断开'
      )
      clients.delete(clientId)
    })

    socket.on('error', (err) => {
      app.log.error({ clientId, error: err.message }, 'WebSocket 错误')
      clients.delete(clientId)
    })
  })

  /**
   * 获取 Spirit 状态
   * GET /api/v1/spirit/status
   */
  app.get('/api/v1/spirit/status', async () => {
    const status = await daemon.getStatus()

    // 计算连接统计
    const connectionStats = {
      total: clients.size,
      max: MAX_CONNECTIONS,
      available: MAX_CONNECTIONS - clients.size,
    }

    return {
      success: true,
      data: {
        ...status,
        connections: connectionStats,
        eventHistorySize: eventHistory.length,
        heartbeatConfig: {
          interval: HEARTBEAT_INTERVAL,
          timeout: CLIENT_TIMEOUT,
        },
      },
    }
  })

  /**
   * 获取连接详情
   * GET /api/v1/spirit/connections
   */
  app.get('/api/v1/spirit/connections', async () => {
    const now = Date.now()
    const connections = Array.from(clients.values()).map((c) => ({
      clientId: c.clientId,
      connectedAt: c.connectedAt,
      lastActivity: c.lastActivity,
      idleMs: now - c.lastActivity,
      durationMs: now - c.connectedAt,
    }))

    return {
      success: true,
      data: {
        total: connections.length,
        max: MAX_CONNECTIONS,
        connections,
      },
    }
  })

  /**
   * 获取事件历史
   * GET /api/v1/spirit/history
   */
  app.get<{
    Querystring: { limit?: string; offset?: string }
  }>('/api/v1/spirit/history', async (request) => {
    const limit = Math.min(parseInt(request.query.limit || '50', 10), MAX_HISTORY)
    const offset = parseInt(request.query.offset || '0', 10)

    return {
      success: true,
      data: eventHistory.slice(offset, offset + limit),
      pagination: {
        total: eventHistory.length,
        limit,
        offset,
      },
    }
  })

  /**
   * 手动提交市场信号
   * POST /api/v1/spirit/signal
   */
  app.post<{
    Body: MarketSignal
  }>('/api/v1/spirit/signal', async (request, reply) => {
    const signal = request.body

    if (!signal.symbol || !signal.price) {
      return reply.code(400).send({
        success: false,
        error: '缺少必要参数: symbol 和 price',
      })
    }

    await daemon.submitSignal({
      ...signal,
      timestamp: signal.timestamp || Date.now(),
      indicators: signal.indicators || {},
    })

    return {
      success: true,
      message: '信号已提交',
    }
  })

  /**
   * 健康检查
   * GET /api/v1/spirit/health
   */
  app.get('/api/v1/spirit/health', async () => {
    const status = await daemon.getStatus()
    return {
      status: status.running ? 'healthy' : 'unhealthy',
      connections: clients.size,
      maxConnections: MAX_CONNECTIONS,
      timestamp: new Date().toISOString(),
    }
  })

  // 清理钩子
  app.addHook('onClose', async () => {
    stopHeartbeatMonitor()
    await sub.quit()
    for (const [clientId] of clients) {
      cleanupClient(clientId, app)
    }
    clients.clear()
  })

  app.log.info('Spirit 路由已注册 (含心跳超时处理、并发限制)')
}
