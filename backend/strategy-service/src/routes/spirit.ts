import { FastifyPluginAsync } from 'fastify';
import Redis from 'ioredis';
import { config } from '../config/index.js';
import { SpiritEvent } from '@delta/common-types';

// Store for connected WebSocket clients
const clients = new Set<WebSocket>();

// Store for recent events (in-memory cache)
const eventHistory: SpiritEvent[] = [];
const MAX_HISTORY = 100;

interface EmotionStateSnapshot {
  current: string;
  intensity: number;
  triggered_by: string;
  timestamp: string;
}

let currentState = {
  status: 'dormant' as string,
  lastHeartbeat: 0,
  lastEvent: null as SpiritEvent | null,
  emotion: null as EmotionStateSnapshot | null,
};

export const spiritRoutes: FastifyPluginAsync = async (fastify) => {
  // Subscribe to Redis Spirit events channel
  const sub = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    db: config.redis.db,
  });

  sub.subscribe('spirit:events', (err) => {
    if (err) {
      fastify.log.error({ err }, 'Failed to subscribe to spirit:events');
    } else {
      fastify.log.info('Subscribed to spirit:events Redis channel');
    }
  });

  // Import emitter from app instance (will be set in app.ts)
  let emitter: any = null;

  sub.on('message', (channel, message) => {
    if (channel === 'spirit:events') {
      try {
        const event = JSON.parse(message) as SpiritEvent;

        currentState = {
          status: event.spiritState || currentState.status,
          lastHeartbeat: Date.now(),
          lastEvent: event,
          emotion: currentState.emotion,
        };

        // Add to history
        eventHistory.unshift(event);
        if (eventHistory.length > MAX_HISTORY) {
          eventHistory.pop();
        }

        // Broadcast to all connected WebSocket clients
        const payload = JSON.stringify({
          type: 'spirit_event',
          data: event,
        });

        clients.forEach((client) => {
          if (client.readyState === 1) {
            // WebSocket.OPEN
            client.send(payload);
          }
        });

        // Broadcast to SSE clients via emitter
        if (emitter) {
          emitter.broadcastEvent(event);
        }

        // Log high priority events
        if (event.priority === 'p0' || event.priority === 'p1') {
          fastify.log.info({ event: event.title }, 'Spirit high priority event');
        }
      } catch (err) {
        fastify.log.error({ err, message }, 'Failed to parse spirit event');
      }
    }
  });

  // Cleanup on server close
  fastify.addHook('onClose', async () => {
    sub.disconnect();
    clients.clear();
  });

  fastify.get('/spirit/status', async () => {
    const now = Date.now();
    const isOnline = now - currentState.lastHeartbeat < 15000;

    const daemon = (fastify as any).spiritDaemon;
    let emotionState = currentState.emotion;
    let emotionVisual = null;

    if (daemon) {
      const engine = daemon.getEngine();
      emotionState = engine.getEmotionState();
      emotionVisual = engine.getEmotionVisual();
    }

    return {
      status: isOnline ? currentState.status : 'offline',
      lastHeartbeat: currentState.lastHeartbeat,
      lastEvent: currentState.lastEvent,
      uptime: isOnline ? now - (eventHistory[eventHistory.length - 1]?.timestamp || now) : 0,
      connectedClients: clients.size,
      emotion: emotionState,
      emotionVisual,
    };
  });

  fastify.get('/spirit/emotion', async (_, reply) => {
    const daemon = (fastify as any).spiritDaemon;
    if (!daemon) {
      return reply.code(500).send({
        success: false,
        error: 'Spirit daemon not initialized',
      });
    }

    const engine = daemon.getEngine();
    return {
      success: true,
      data: {
        state: engine.getEmotionState(),
        visual: engine.getEmotionVisual(),
        history: engine.getEmotionHistory(10),
      },
    };
  });

  fastify.post<{
    Body: { trigger: string; context?: string };
  }>('/spirit/emotion/trigger', async (request, reply) => {
    const { trigger, context } = request.body;

    const daemon = (fastify as any).spiritDaemon;
    if (!daemon) {
      return reply.code(500).send({
        success: false,
        error: 'Spirit daemon not initialized',
      });
    }

    const engine = daemon.getEngine();
    const newState = engine.triggerEmotion(trigger, context);

    if (emitter && newState) {
      emitter.broadcastEvent({
        type: 'emotion_change',
        spiritState: currentState.status,
        title: 'Spirit Emotion Changed',
        description: `Emotion: ${newState.current} (${Math.round(newState.intensity * 100)}%)`,
        priority: 'p3',
        timestamp: Date.now(),
        data: { emotion: newState, visual: engine.getEmotionVisual() },
      });
    }

    return {
      success: true,
      data: {
        state: newState,
        visual: engine.getEmotionVisual(),
      },
    };
  });

  // GET /spirit/history - Get event history
  fastify.get('/spirit/history', async (request) => {
    const { limit = 50 } = request.query as { limit?: number };
    return {
      events: eventHistory.slice(0, Math.min(limit, MAX_HISTORY)),
      total: eventHistory.length,
    };
  });

  // GET /spirit/stream - SSE 端点
  fastify.get('/spirit/stream', async (request, reply) => {
    // 设置 SSE headers
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // 禁用 nginx 缓冲
    });

    // 获取 emitter 实例
    const appEmitter = (fastify as any).spiritEmitter;
    if (!appEmitter) {
      fastify.log.error('Spirit emitter not initialized');
      reply.raw.end();
      return;
    }

    // 注册连接
    const connectionId = appEmitter.registerConnection(reply);

    // 发送初始连接消息
    reply.raw.write(`event: connected\n`);
    reply.raw.write(`data: ${JSON.stringify({ connectionId, timestamp: Date.now() })}\n\n`);

    // 更新 emitter 引用 (如果还未设置)
    if (!emitter) {
      emitter = appEmitter;
    }

    // 监听客户端断开连接
    request.raw.on('close', () => {
      appEmitter.removeConnection(connectionId);
      fastify.log.debug({ connectionId }, 'SSE client disconnected');
    });

    request.raw.on('error', (err) => {
      fastify.log.error({ err, connectionId }, 'SSE connection error');
      appEmitter.removeConnection(connectionId);
    });
  });

  // GET /spirit/connections - 获取连接统计
  fastify.get('/spirit/connections', async () => {
    const appEmitter = (fastify as any).spiritEmitter;
    if (!appEmitter) {
      return { total: 0, connections: [] };
    }
    return appEmitter.getConnectionStats();
  });

  // WebSocket endpoint 已迁移至 Supabase Realtime
  // 前端直接连接 Supabase Realtime 订阅 spirit_events 表的 INSERT 事件
  // 保留此注释以供参考

  // --- 对话功能 API ---

  /**
   * POST /spirit/message - 发送消息到 SPIRIT 引擎
   * 支持多轮对话和上下文记忆
   */
  fastify.post<{
    Body: {
      userId: string;
      sessionId?: string;
      content: string;
      metadata?: Record<string, any>;
    };
  }>('/spirit/message', async (request, reply) => {
    const { userId, sessionId, content, metadata } = request.body;

    if (!userId || !content) {
      return reply.code(400).send({
        success: false,
        error: 'userId and content are required',
      });
    }

    try {
      // 获取 DecisionEngine 实例
      const daemon = (fastify as any).spiritDaemon;
      if (!daemon) {
        return reply.code(500).send({
          success: false,
          error: 'Spirit daemon not initialized',
        });
      }

      const engine = daemon.getEngine();

      // 处理消息
      const response = await engine.handleMessage({
        userId,
        sessionId,
        content,
        metadata,
      });

      return reply.send({
        success: true,
        data: response,
      });
    } catch (err) {
      fastify.log.error({ err, userId, sessionId }, 'Failed to handle message');
      return reply.code(500).send({
        success: false,
        error: (err as Error).message,
      });
    }
  });

  /**
   * GET /spirit/session/:sessionId - 获取会话统计
   */
  fastify.get<{
    Params: { sessionId: string };
  }>('/spirit/session/:sessionId', async (request, reply) => {
    const { sessionId } = request.params;

    try {
      const daemon = (fastify as any).spiritDaemon;
      if (!daemon) {
        return reply.code(500).send({
          success: false,
          error: 'Spirit daemon not initialized',
        });
      }

      const engine = daemon.getEngine();
      const stats = await engine.getSessionStats(sessionId);

      return reply.send({
        success: true,
        data: stats,
      });
    } catch (err) {
      fastify.log.error({ err, sessionId }, 'Failed to get session stats');
      return reply.code(500).send({
        success: false,
        error: (err as Error).message,
      });
    }
  });

  /**
   * POST /spirit/session/:sessionId/resume - 恢复会话
   */
  fastify.post<{
    Params: { sessionId: string };
    Body: { userId: string };
  }>('/spirit/session/:sessionId/resume', async (request, reply) => {
    const { sessionId } = request.params;
    const { userId } = request.body;

    if (!userId) {
      return reply.code(400).send({
        success: false,
        error: 'userId is required',
      });
    }

    try {
      const daemon = (fastify as any).spiritDaemon;
      if (!daemon) {
        return reply.code(500).send({
          success: false,
          error: 'Spirit daemon not initialized',
        });
      }

      const engine = daemon.getEngine();
      const resumeData = await engine.resumeDialogue(userId, sessionId);

      if (!resumeData) {
        return reply.code(404).send({
          success: false,
          error: 'Session not found or cannot be resumed',
        });
      }

      return reply.send({
        success: true,
        data: resumeData,
      });
    } catch (err) {
      fastify.log.error({ err, sessionId, userId }, 'Failed to resume session');
      return reply.code(500).send({
        success: false,
        error: (err as Error).message,
      });
    }
  });
};
