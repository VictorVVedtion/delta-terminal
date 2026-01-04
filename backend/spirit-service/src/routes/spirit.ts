/**
 * Spirit 路由 - WebSocket 和 REST API
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { WebSocket } from 'ws';
import { Redis } from 'ioredis';
import { config } from '../config/index.js';
import type { SpiritEvent } from '../services/emitter.js';
import type { SpiritDaemon } from '../services/daemon.js';
import type { MarketSignal } from '../services/engine.js';

// 事件历史缓存
const eventHistory: SpiritEvent[] = [];
const MAX_HISTORY = config.spirit.eventHistorySize;

// WebSocket 客户端集合
const clients = new Set<WebSocket>();

/**
 * Spirit 路由注册
 */
export async function spiritRoutes(
  app: FastifyInstance,
  daemon: SpiritDaemon
): Promise<void> {
  // Redis 订阅
  const sub = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    db: config.redis.db,
  });

  await sub.subscribe('spirit:events');

  sub.on('message', (_channel, message) => {
    try {
      const event = JSON.parse(message) as SpiritEvent;

      // 保存到历史
      eventHistory.unshift(event);
      if (eventHistory.length > MAX_HISTORY) {
        eventHistory.pop();
      }

      // 广播到所有 WebSocket 客户端
      const payload = JSON.stringify({ type: 'spirit_event', data: event });
      for (const client of clients) {
        if (client.readyState === 1) {
          client.send(payload);
        }
      }
    } catch (error) {
      app.log.error({ error }, '处理 Spirit 事件消息失败');
    }
  });

  /**
   * WebSocket 端点
   * GET /api/v1/spirit/ws
   */
  (app as any).get('/api/v1/spirit/ws', { websocket: true }, (socket: WebSocket) => {
    clients.add(socket);
    app.log.info({ clientCount: clients.size }, 'Spirit WebSocket 客户端已连接');

    // 发送连接确认
    socket.send(JSON.stringify({
      type: 'connected',
      message: 'Spirit WebSocket connected',
      timestamp: Date.now(),
    }));

    // 发送最近的事件历史
    if (eventHistory.length > 0) {
      socket.send(JSON.stringify({
        type: 'history',
        data: eventHistory.slice(0, 10),
      }));
    }

    socket.on('close', () => {
      clients.delete(socket);
      app.log.info({ clientCount: clients.size }, 'Spirit WebSocket 客户端已断开');
    });

    socket.on('error', (err) => {
      app.log.error({ error: err.message }, 'WebSocket 错误');
      clients.delete(socket);
    });
  });

  /**
   * 获取 Spirit 状态
   * GET /api/v1/spirit/status
   */
  app.get('/api/v1/spirit/status', async () => {
    const status = await daemon.getStatus();
    return {
      success: true,
      data: {
        ...status,
        connectedClients: clients.size,
        eventHistorySize: eventHistory.length,
      },
    };
  });

  /**
   * 获取事件历史
   * GET /api/v1/spirit/history
   */
  app.get<{
    Querystring: { limit?: string; offset?: string };
  }>('/api/v1/spirit/history', async (request) => {
    const limit = Math.min(parseInt(request.query.limit || '50', 10), MAX_HISTORY);
    const offset = parseInt(request.query.offset || '0', 10);

    return {
      success: true,
      data: eventHistory.slice(offset, offset + limit),
      pagination: {
        total: eventHistory.length,
        limit,
        offset,
      },
    };
  });

  /**
   * 手动提交市场信号
   * POST /api/v1/spirit/signal
   */
  app.post<{
    Body: MarketSignal;
  }>('/api/v1/spirit/signal', async (request, reply) => {
    const signal = request.body;

    if (!signal.symbol || !signal.price) {
      return reply.code(400).send({
        success: false,
        error: '缺少必要参数: symbol 和 price',
      });
    }

    await daemon.submitSignal({
      ...signal,
      timestamp: signal.timestamp || Date.now(),
      indicators: signal.indicators || {},
    });

    return {
      success: true,
      message: '信号已提交',
    };
  });

  /**
   * 健康检查
   * GET /api/v1/spirit/health
   */
  app.get('/api/v1/spirit/health', async () => {
    const status = await daemon.getStatus();
    return {
      status: status.running ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
    };
  });

  // 清理
  app.addHook('onClose', async () => {
    await sub.quit();
    for (const client of clients) {
      client.close();
    }
    clients.clear();
  });

  app.log.info('Spirit 路由已注册');
}
