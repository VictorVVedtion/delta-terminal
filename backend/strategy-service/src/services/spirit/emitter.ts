import Redis from 'ioredis';
import { config } from '../../config/index.js';
import { FastifyBaseLogger, FastifyReply } from 'fastify';
import { SpiritEvent, SpiritEventType, SpiritPriority, SpiritState } from '@delta/common-types';
import crypto from 'crypto';

/**
 * SSE 连接信息
 */
interface SSEConnection {
  id: string;
  reply: FastifyReply;
  lastHeartbeat: number;
  connectedAt: number;
}

/**
 * SSE 心跳消息
 */
interface HeartbeatMessage {
  timestamp: number;
  connectionId: string;
}

export class SpiritEmitter {
  private pub: Redis;
  private logger: FastifyBaseLogger;
  private channel = 'spirit:events';

  // SSE 连接池
  private connections: Map<string, SSEConnection> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private readonly HEARTBEAT_INTERVAL = 30000; // 30 秒

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.pub = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db
    });

    // 启动心跳定时器
    this.startHeartbeat();
  }

  public async publish(
    type: SpiritEventType,
    priority: SpiritPriority,
    spiritState: SpiritState,
    title: string,
    content: string,
    metadata?: Record<string, any>
  ) {
    const event: SpiritEvent = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      type,
      priority,
      spiritState,
      title,
      content,
      metadata
    };

    try {
      await this.pub.publish(this.channel, JSON.stringify(event));
      // Log critical events
      if (priority === 'p0' || priority === 'p1') {
        this.logger.info({ event }, 'Spirit high priority event published');
      }
    } catch (err) {
      this.logger.error({ err, event }, 'Failed to publish Spirit event');
    }
  }

  /**
   * 注册 SSE 连接
   */
  public registerConnection(reply: FastifyReply): string {
    const connectionId = crypto.randomUUID();
    const connection: SSEConnection = {
      id: connectionId,
      reply,
      lastHeartbeat: Date.now(),
      connectedAt: Date.now()
    };

    this.connections.set(connectionId, connection);
    this.logger.info({ connectionId, total: this.connections.size }, 'SSE connection registered');

    return connectionId;
  }

  /**
   * 移除 SSE 连接
   */
  public removeConnection(connectionId: string): void {
    if (this.connections.delete(connectionId)) {
      this.logger.info({ connectionId, total: this.connections.size }, 'SSE connection removed');
    }
  }

  /**
   * 广播事件到所有 SSE 连接
   */
  public broadcastEvent(event: SpiritEvent): void {
    const deadConnections: string[] = [];

    this.connections.forEach((conn, id) => {
      try {
        if (!conn.reply.raw.writable) {
          deadConnections.push(id);
          return;
        }

        conn.reply.raw.write(`event: spirit_event\n`);
        conn.reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
      } catch (err) {
        this.logger.error({ err, connectionId: id }, 'Failed to send event to SSE connection');
        deadConnections.push(id);
      }
    });

    // 清理死连接
    deadConnections.forEach(id => this.removeConnection(id));
  }

  /**
   * 发送心跳到所有连接
   */
  private sendHeartbeat(): void {
    const deadConnections: string[] = [];

    this.connections.forEach((conn, id) => {
      try {
        if (!conn.reply.raw.writable) {
          deadConnections.push(id);
          return;
        }

        const heartbeat: HeartbeatMessage = {
          timestamp: Date.now(),
          connectionId: id
        };

        conn.reply.raw.write(`event: heartbeat\n`);
        conn.reply.raw.write(`data: ${JSON.stringify(heartbeat)}\n\n`);

        conn.lastHeartbeat = Date.now();
      } catch (err) {
        this.logger.error({ err, connectionId: id }, 'Failed to send heartbeat');
        deadConnections.push(id);
      }
    });

    // 清理死连接
    deadConnections.forEach(id => this.removeConnection(id));

    if (this.connections.size > 0) {
      this.logger.debug({ connections: this.connections.size }, 'Heartbeat sent to all connections');
    }
  }

  /**
   * 启动心跳定时器
   */
  private startHeartbeat(): void {
    if (this.heartbeatInterval) {
      return;
    }

    this.heartbeatInterval = setInterval(() => {
      this.sendHeartbeat();
    }, this.HEARTBEAT_INTERVAL);

    this.logger.info({ interval: this.HEARTBEAT_INTERVAL }, 'Heartbeat timer started');
  }

  /**
   * 停止心跳定时器
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
      this.logger.info('Heartbeat timer stopped');
    }
  }

  /**
   * 获取连接统计
   */
  public getConnectionStats() {
    return {
      total: this.connections.size,
      connections: Array.from(this.connections.values()).map(conn => ({
        id: conn.id,
        connectedAt: conn.connectedAt,
        lastHeartbeat: conn.lastHeartbeat,
        uptime: Date.now() - conn.connectedAt
      }))
    };
  }

  public async close() {
    this.stopHeartbeat();

    // 关闭所有 SSE 连接
    this.connections.forEach((conn, id) => {
      try {
        conn.reply.raw.end();
      } catch (err) {
        this.logger.error({ err, connectionId: id }, 'Failed to close SSE connection');
      }
    });
    this.connections.clear();

    this.pub.disconnect();
  }
}










