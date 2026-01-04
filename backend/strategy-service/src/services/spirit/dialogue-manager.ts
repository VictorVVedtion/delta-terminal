import Redis from 'ioredis';
import { config } from '../../config/index.js';
import { FastifyBaseLogger } from 'fastify';

/**
 * 对话状态
 */
export type DialogueState =
  | 'idle'           // 空闲：无活动对话
  | 'thinking'       // 思考：AI 正在处理输入
  | 'responding'     // 响应：AI 正在生成回复
  | 'awaiting_input' // 等待输入：等待用户提供更多信息
  | 'paused';        // 暂停：对话被用户暂停

/**
 * 对话意图
 */
export interface DialogueIntent {
  primary: string; // 主要意图
  subGoals: string[]; // 子目标列表
  progress: number; // 完成进度 0-100
  context: Record<string, any>; // 收集的参数
  createdAt: number;
  updatedAt: number;
}

/**
 * 恢复信息
 */
export interface ResumeInfo {
  canResume: boolean;
  intent?: DialogueIntent;
  state?: DialogueState;
  message?: string;
}

/**
 * 对话状态记录
 */
interface DialogueStateRecord {
  sessionId: string;
  state: DialogueState;
  updatedAt: number;
}

/**
 * 对话管理器
 * 负责对话状态机、意图追踪、对话恢复
 */
export class DialogueManager {
  private redis: Redis;
  private logger: FastifyBaseLogger;

  // Redis 键前缀
  private readonly STATE_PREFIX = 'spirit:dialogue:state:';
  private readonly INTENT_PREFIX = 'spirit:dialogue:intent:';

  // 状态/意图过期时间（1小时）
  private readonly TTL = 60 * 60; // 秒

  // 内存缓存（减少 Redis 调用）
  private stateCache: Map<string, DialogueState> = new Map();
  private intentCache: Map<string, DialogueIntent> = new Map();

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.redis = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
    });
  }

  /**
   * 获取对话状态
   */
  public async getState(sessionId: string): Promise<DialogueState> {
    // 先检查缓存
    if (this.stateCache.has(sessionId)) {
      return this.stateCache.get(sessionId)!;
    }

    const key = this.getStateKey(sessionId);

    try {
      const data = await this.redis.get(key);

      if (!data) {
        return 'idle';
      }

      const record = JSON.parse(data) as DialogueStateRecord;

      // 更新缓存
      this.stateCache.set(sessionId, record.state);

      return record.state;
    } catch (err) {
      this.logger.error({ err, sessionId }, 'Failed to get dialogue state');
      return 'idle';
    }
  }

  /**
   * 设置对话状态
   */
  public async setState(sessionId: string, state: DialogueState): Promise<void> {
    const key = this.getStateKey(sessionId);

    const record: DialogueStateRecord = {
      sessionId,
      state,
      updatedAt: Date.now(),
    };

    try {
      await this.redis.setex(key, this.TTL, JSON.stringify(record));

      // 更新缓存
      this.stateCache.set(sessionId, state);

      this.logger.debug({ sessionId, state }, 'Dialogue state updated');
    } catch (err) {
      this.logger.error({ err, sessionId, state }, 'Failed to set dialogue state');
      throw err;
    }
  }

  /**
   * 追踪意图
   */
  public async trackIntent(sessionId: string, intent: DialogueIntent): Promise<void> {
    const key = this.getIntentKey(sessionId);

    // 更新时间戳
    intent.updatedAt = Date.now();

    if (!intent.createdAt) {
      intent.createdAt = Date.now();
    }

    try {
      await this.redis.setex(key, this.TTL, JSON.stringify(intent));

      // 更新缓存
      this.intentCache.set(sessionId, intent);

      this.logger.info({
        sessionId,
        primary: intent.primary,
        progress: intent.progress,
        subGoalsCount: intent.subGoals.length,
      }, 'Intent tracked');
    } catch (err) {
      this.logger.error({ err, sessionId, intent }, 'Failed to track intent');
      throw err;
    }
  }

  /**
   * 获取当前意图
   */
  public async getCurrentIntent(sessionId: string): Promise<DialogueIntent | null> {
    // 先检查缓存
    if (this.intentCache.has(sessionId)) {
      return this.intentCache.get(sessionId)!;
    }

    const key = this.getIntentKey(sessionId);

    try {
      const data = await this.redis.get(key);

      if (!data) {
        return null;
      }

      const intent = JSON.parse(data) as DialogueIntent;

      // 更新缓存
      this.intentCache.set(sessionId, intent);

      return intent;
    } catch (err) {
      this.logger.error({ err, sessionId }, 'Failed to get current intent');
      return null;
    }
  }

  /**
   * 更新意图进度
   */
  public async updateIntentProgress(
    sessionId: string,
    progress: number,
    context?: Record<string, any>
  ): Promise<void> {
    const intent = await this.getCurrentIntent(sessionId);

    if (!intent) {
      this.logger.warn({ sessionId }, 'Cannot update progress: no active intent');
      return;
    }

    intent.progress = Math.max(0, Math.min(100, progress)); // 确保在 0-100 范围

    if (context) {
      intent.context = { ...intent.context, ...context };
    }

    await this.trackIntent(sessionId, intent);

    this.logger.debug({ sessionId, progress: intent.progress }, 'Intent progress updated');
  }

  /**
   * 完成子目标
   */
  public async completeSubGoal(sessionId: string, subGoal: string): Promise<void> {
    const intent = await this.getCurrentIntent(sessionId);

    if (!intent) {
      this.logger.warn({ sessionId }, 'Cannot complete sub-goal: no active intent');
      return;
    }

    // 移除已完成的子目标
    intent.subGoals = intent.subGoals.filter(sg => sg !== subGoal);

    // 更新进度（基于剩余子目标）
    const totalSteps = intent.context.totalSteps || intent.subGoals.length + 1;
    const completedSteps = totalSteps - intent.subGoals.length;
    intent.progress = Math.floor((completedSteps / totalSteps) * 100);

    await this.trackIntent(sessionId, intent);

    this.logger.info({
      sessionId,
      completedSubGoal: subGoal,
      remainingSubGoals: intent.subGoals.length,
      progress: intent.progress,
    }, 'Sub-goal completed');
  }

  /**
   * 添加子目标
   */
  public async addSubGoal(sessionId: string, subGoal: string): Promise<void> {
    const intent = await this.getCurrentIntent(sessionId);

    if (!intent) {
      this.logger.warn({ sessionId }, 'Cannot add sub-goal: no active intent');
      return;
    }

    if (!intent.subGoals.includes(subGoal)) {
      intent.subGoals.push(subGoal);
      await this.trackIntent(sessionId, intent);

      this.logger.debug({ sessionId, subGoal }, 'Sub-goal added');
    }
  }

  /**
   * 判断是否可以恢复对话
   */
  public async canResume(sessionId: string): Promise<boolean> {
    const state = await this.getState(sessionId);
    const intent = await this.getCurrentIntent(sessionId);

    // 如果有未完成的意图，且状态不是 idle，则可以恢复
    return intent !== null && intent.progress < 100 && state !== 'idle';
  }

  /**
   * 恢复对话
   */
  public async resumeDialogue(sessionId: string): Promise<ResumeInfo> {
    const canResume = await this.canResume(sessionId);

    if (!canResume) {
      return {
        canResume: false,
        message: '没有可恢复的对话',
      };
    }

    const intent = await this.getCurrentIntent(sessionId);
    const state = await this.getState(sessionId);

    // 生成恢复消息
    const message = this.generateResumeMessage(intent!);

    // 设置状态为等待输入
    await this.setState(sessionId, 'awaiting_input');

    this.logger.info({
      sessionId,
      intent: intent!.primary,
      progress: intent!.progress,
    }, 'Dialogue resumed');

    return {
      canResume: true,
      intent: intent || undefined,
      state,
      message,
    };
  }

  /**
   * 生成恢复消息
   */
  private generateResumeMessage(intent: DialogueIntent): string {
    const parts: string[] = [];

    parts.push(`我们上次在进行：${intent.primary}`);

    if (intent.progress > 0) {
      parts.push(`当前进度：${intent.progress}%`);
    }

    if (intent.subGoals.length > 0) {
      parts.push(`\n剩余步骤：`);
      intent.subGoals.forEach((sg, idx) => {
        parts.push(`${idx + 1}. ${sg}`);
      });
    }

    if (Object.keys(intent.context).length > 0) {
      parts.push(`\n已收集的信息：`);
      Object.entries(intent.context).forEach(([key, value]) => {
        if (key !== 'totalSteps' && typeof value !== 'object') {
          parts.push(`- ${key}: ${value}`);
        }
      });
    }

    parts.push('\n是否继续？');

    return parts.join('\n');
  }

  /**
   * 清除意图
   */
  public async clearIntent(sessionId: string): Promise<void> {
    const key = this.getIntentKey(sessionId);

    try {
      await this.redis.del(key);

      // 清除缓存
      this.intentCache.delete(sessionId);

      this.logger.debug({ sessionId }, 'Intent cleared');
    } catch (err) {
      this.logger.error({ err, sessionId }, 'Failed to clear intent');
    }
  }

  /**
   * 重置状态为 idle
   */
  public async resetState(sessionId: string): Promise<void> {
    await this.setState(sessionId, 'idle');
    await this.clearIntent(sessionId);

    this.logger.info({ sessionId }, 'Dialogue state reset');
  }

  /**
   * 创建新意图
   */
  public async createIntent(
    sessionId: string,
    primary: string,
    subGoals: string[] = [],
    initialContext: Record<string, any> = {}
  ): Promise<DialogueIntent> {
    const intent: DialogueIntent = {
      primary,
      subGoals,
      progress: 0,
      context: {
        ...initialContext,
        totalSteps: subGoals.length,
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await this.trackIntent(sessionId, intent);

    return intent;
  }

  /**
   * 获取对话统计
   */
  public async getDialogueStats(sessionId: string) {
    const state = await this.getState(sessionId);
    const intent = await this.getCurrentIntent(sessionId);

    return {
      sessionId,
      state,
      hasActiveIntent: intent !== null,
      intent: intent ? {
        primary: intent.primary,
        progress: intent.progress,
        remainingSteps: intent.subGoals.length,
        elapsedTime: Date.now() - intent.createdAt,
      } : null,
    };
  }

  /**
   * 清理缓存
   */
  public clearCache(): void {
    this.stateCache.clear();
    this.intentCache.clear();
    this.logger.debug('Dialogue manager cache cleared');
  }

  /**
   * 生成状态 Redis 键
   */
  private getStateKey(sessionId: string): string {
    return `${this.STATE_PREFIX}${sessionId}`;
  }

  /**
   * 生成意图 Redis 键
   */
  private getIntentKey(sessionId: string): string {
    return `${this.INTENT_PREFIX}${sessionId}`;
  }

  /**
   * 关闭 Redis 连接
   */
  public async close(): Promise<void> {
    this.clearCache();
    await this.redis.quit();
  }
}
