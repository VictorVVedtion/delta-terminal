/**
 * Spirit Event Emitter - Redis Pub/Sub 事件发布器
 * 从 strategy-service 迁移并优化
 */
import { Redis } from 'ioredis';
import type { FastifyBaseLogger } from 'fastify';
import type { SpiritState, SpiritPriority, SpiritEventType } from '@delta/common-types';
import { config } from '../config/index.js';

/**
 * Spirit 事件结构
 */
export interface SpiritEvent {
  id: string;
  timestamp: number;
  type: SpiritEventType;
  priority: SpiritPriority;
  spiritState: SpiritState;
  title: string;
  content: string;
  metadata?: Record<string, unknown>;
}

/**
 * Spirit 事件发布器
 * 通过 Redis Pub/Sub 广播事件到所有订阅者
 */
export class SpiritEmitter {
  private redis: Redis;
  private logger: FastifyBaseLogger;
  private readonly CHANNEL = 'spirit:events';

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.redis = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
      retryStrategy: (times) => {
        const delay = Math.min(times * 100, 3000);
        this.logger.warn({ times, delay }, 'Redis 重连中...');
        return delay;
      },
    });

    this.redis.on('connect', () => {
      this.logger.info('Spirit Emitter Redis 已连接');
    });

    this.redis.on('error', (err) => {
      this.logger.error({ error: err.message }, 'Spirit Emitter Redis 错误');
    });
  }

  /**
   * 发布 Spirit 事件
   */
  public async publish(
    type: SpiritEventType,
    priority: SpiritPriority,
    spiritState: SpiritState,
    title: string,
    content: string,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    const event: SpiritEvent = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      type,
      priority,
      spiritState,
      title,
      content,
      metadata,
    };

    try {
      await this.redis.publish(this.CHANNEL, JSON.stringify(event));

      this.logger.debug({
        eventId: event.id,
        type,
        priority,
        spiritState,
      }, '事件已发布');
    } catch (error) {
      this.logger.error({ error, event }, '发布事件失败');
      throw error;
    }
  }

  /**
   * 发布心跳事件
   */
  public async heartbeat(): Promise<void> {
    await this.publish(
      'heartbeat' as SpiritEventType,
      'p4',
      'monitoring',
      'Heartbeat',
      'System active'
    );
  }

  /**
   * 发布信号检测事件
   */
  public async signalDetected(
    symbol: string,
    action: string,
    reason: string,
    confidence: number,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.publish(
      'signal_detected' as SpiritEventType,
      'p1',
      'executing',
      `Signal: ${action.toUpperCase()} ${symbol}`,
      reason,
      { symbol, action, confidence, ...metadata }
    );
  }

  /**
   * 发布风险警告事件
   */
  public async riskAlert(
    symbol: string,
    alertType: string,
    reason: string,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.publish(
      'risk_alert' as SpiritEventType,
      'p0',
      'alerting',
      `Risk Alert: ${symbol}`,
      reason,
      { symbol, alertType, ...metadata }
    );
  }

  /**
   * 发布系统状态事件
   */
  public async systemStatus(
    title: string,
    content: string,
    state: SpiritState = 'monitoring'
  ): Promise<void> {
    await this.publish(
      'system_status' as SpiritEventType,
      'p2',
      state,
      title,
      content
    );
  }

  /**
   * 关闭连接
   */
  public async close(): Promise<void> {
    await this.redis.quit();
    this.logger.info('Spirit Emitter 已关闭');
  }
}
