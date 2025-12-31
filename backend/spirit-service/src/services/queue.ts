/**
 * Spirit Queue - BullMQ 任务队列管理
 * 从 strategy-service 迁移并优化
 */
import { Queue, Worker, type Job, type Processor } from 'bullmq';
import type { FastifyBaseLogger } from 'fastify';
import { config } from '../config/index.js';

/**
 * 队列名称常量
 */
export const QUEUE_NAMES = {
  HEARTBEAT: 'spirit_heartbeat',
  MARKET_SCAN: 'spirit_market-scan',
  SIGNAL_CHECK: 'spirit_signal-check',
  EXECUTE: 'spirit_execute',
  LLM_CALL: 'spirit_llm-call',
} as const;

type QueueName = typeof QUEUE_NAMES[keyof typeof QUEUE_NAMES];

/**
 * Redis 连接配置
 */
const redisConnection = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  db: config.redis.db,
};

/**
 * Spirit 队列管理器
 */
export class SpiritQueue {
  private queues: Map<QueueName, Queue> = new Map();
  private workers: Map<QueueName, Worker> = new Map();
  private logger: FastifyBaseLogger;

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.initializeQueues();
  }

  /**
   * 初始化所有队列
   */
  private initializeQueues() {
    Object.values(QUEUE_NAMES).forEach((name) => {
      const queue = new Queue(name, {
        connection: redisConnection,
        defaultJobOptions: {
          removeOnComplete: 100,
          removeOnFail: 500,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
        },
      });

      queue.on('error', (err) => {
        this.logger.error({ queue: name, error: err.message }, '队列错误');
      });

      this.queues.set(name, queue);
      this.logger.debug({ queue: name }, '队列已初始化');
    });
  }

  /**
   * 获取队列实例
   */
  public getQueue(name: QueueName): Queue | undefined {
    return this.queues.get(name);
  }

  /**
   * 注册 Worker 处理器
   */
  public registerWorker<T>(
    queueName: QueueName,
    processor: Processor<T>
  ): Worker<T> {
    const existingWorker = this.workers.get(queueName);
    if (existingWorker) {
      this.logger.warn({ queue: queueName }, 'Worker 已存在，跳过注册');
      return existingWorker as Worker<T>;
    }

    const worker = new Worker<T>(queueName, processor, {
      connection: redisConnection,
      concurrency: 5,
    });

    worker.on('completed', (job: Job<T>) => {
      this.logger.debug({ queue: queueName, jobId: job.id }, '任务完成');
    });

    worker.on('failed', (job: Job<T> | undefined, err: Error) => {
      this.logger.error({
        queue: queueName,
        jobId: job?.id,
        error: err.message,
      }, '任务失败');
    });

    worker.on('error', (err: Error) => {
      this.logger.error({ queue: queueName, error: err.message }, 'Worker 错误');
    });

    this.workers.set(queueName, worker);
    this.logger.info({ queue: queueName }, 'Worker 已注册');

    return worker;
  }

  /**
   * 添加任务到队列
   */
  public async addJob<T>(
    queueName: QueueName,
    name: string,
    data: T,
    options?: { repeat?: { pattern: string }; delay?: number; priority?: number }
  ): Promise<Job<T> | undefined> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      this.logger.error({ queue: queueName }, '队列不存在');
      return undefined;
    }

    try {
      const job = await queue.add(name, data, options);
      this.logger.debug({ queue: queueName, jobId: job.id, name }, '任务已添加');
      return job as Job<T>;
    } catch (error) {
      this.logger.error({ queue: queueName, name, error }, '添加任务失败');
      throw error;
    }
  }

  /**
   * 清理重复任务
   */
  public async clearRepeatableJobs(queueName: QueueName): Promise<void> {
    const queue = this.queues.get(queueName);
    if (!queue) return;

    const repeatables = await queue.getRepeatableJobs();
    for (const job of repeatables) {
      await queue.removeRepeatableByKey(job.key);
    }
    this.logger.info({ queue: queueName, count: repeatables.length }, '重复任务已清理');
  }

  /**
   * 获取队列状态
   */
  public async getQueueStats(queueName: QueueName): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  } | null> {
    const queue = this.queues.get(queueName);
    if (!queue) return null;

    const [waiting, active, completed, failed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
    ]);

    return { waiting, active, completed, failed };
  }

  /**
   * 关闭所有队列和 Worker
   */
  public async close(): Promise<void> {
    // 关闭 Workers
    for (const [name, worker] of this.workers) {
      await worker.close();
      this.logger.debug({ worker: name }, 'Worker 已关闭');
    }

    // 关闭队列
    for (const [name, queue] of this.queues) {
      await queue.close();
      this.logger.debug({ queue: name }, '队列已关闭');
    }

    this.logger.info('所有队列和 Worker 已关闭');
  }
}
