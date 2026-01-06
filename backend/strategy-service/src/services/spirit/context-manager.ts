import Redis from 'ioredis';
import { config } from '../../config/index.js';
import { FastifyBaseLogger } from 'fastify';
import * as crypto from 'crypto';

/**
 * 消息角色
 */
export type MessageRole = 'user' | 'assistant' | 'system';

/**
 * 单条消息
 */
export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

/**
 * 用户偏好设置
 */
export interface UserPreferences {
  // 常用交易对
  favoriteSymbols?: string[];

  // 风险偏好
  riskTolerance?: 'conservative' | 'moderate' | 'aggressive';

  // 交互风格
  interactionStyle?: 'concise' | 'detailed' | 'technical';

  // 通知偏好
  notificationLevel?: 'all' | 'important' | 'critical';

  // 默认时间周期
  defaultTimeframe?: string;

  // 其他自定义偏好
  [key: string]: any;
}

/**
 * 会话上下文
 */
export interface SessionContext {
  sessionId: string;
  userId: string;
  messages: Message[];
  summary?: string; // 压缩后的历史摘要
  preferences: UserPreferences;
  createdAt: number;
  lastActiveAt: number;
  messageCount: number; // 总消息数（包括已压缩的）
  tokenEstimate: number; // token 使用估算
}

/**
 * 压缩配置
 */
interface CompressionConfig {
  maxMessages: number; // 超过此数量触发压缩
  maxTokens: number; // 超过此 token 数触发压缩
  keepRecentMessages: number; // 保留最近消息数
}

/**
 * 上下文管理器
 * 负责会话历史持久化、上下文压缩、用户偏好记忆
 */
export class ContextManager {
  private redis: Redis;
  private logger: FastifyBaseLogger;

  // Redis 键前缀
  private readonly SESSION_PREFIX = 'spirit:session:';
  private readonly PREFERENCES_PREFIX = 'spirit:preferences:';

  // 会话过期时间（24小时无活动）
  private readonly SESSION_TTL = 24 * 60 * 60; // 秒

  // 压缩配置
  private readonly compressionConfig: CompressionConfig = {
    maxMessages: 20,
    maxTokens: 4000,
    keepRecentMessages: 5,
  };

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
   * 加载会话上下文
   */
  public async loadSession(userId: string, sessionId: string): Promise<SessionContext | null> {
    const key = this.getSessionKey(userId, sessionId);

    try {
      const data = await this.redis.get(key);

      if (!data) {
        this.logger.debug({ userId, sessionId }, 'Session not found');
        return null;
      }

      const context = JSON.parse(data) as SessionContext;

      // 更新最后活跃时间
      context.lastActiveAt = Date.now();
      await this.saveSession(context);

      this.logger.info({ userId, sessionId, messageCount: context.messageCount }, 'Session loaded');

      return context;
    } catch (err) {
      this.logger.error({ err, userId, sessionId }, 'Failed to load session');
      return null;
    }
  }

  /**
   * 保存会话上下文
   */
  public async saveSession(context: SessionContext): Promise<void> {
    const key = this.getSessionKey(context.userId, context.sessionId);

    try {
      // 更新最后活跃时间
      context.lastActiveAt = Date.now();

      // 序列化并保存
      const data = JSON.stringify(context);
      await this.redis.setex(key, this.SESSION_TTL, data);

      this.logger.debug(
        {
          userId: context.userId,
          sessionId: context.sessionId,
          messageCount: context.messageCount,
          tokenEstimate: context.tokenEstimate,
        },
        'Session saved'
      );
    } catch (err) {
      this.logger.error({ err, context }, 'Failed to save session');
      throw err;
    }
  }

  /**
   * 创建新会话
   */
  public async createSession(userId: string, sessionId?: string): Promise<SessionContext> {
    const newSessionId = sessionId || crypto.randomUUID();

    // 加载用户偏好
    const preferences = await this.loadPreferences(userId);

    const context: SessionContext = {
      sessionId: newSessionId,
      userId,
      messages: [],
      preferences,
      createdAt: Date.now(),
      lastActiveAt: Date.now(),
      messageCount: 0,
      tokenEstimate: 0,
    };

    await this.saveSession(context);

    this.logger.info({ userId, sessionId: newSessionId }, 'New session created');

    return context;
  }

  /**
   * 添加消息到会话
   */
  public async addMessage(
    context: SessionContext,
    role: MessageRole,
    content: string,
    metadata?: Record<string, any>
  ): Promise<SessionContext> {
    const message: Message = {
      id: crypto.randomUUID(),
      role,
      content,
      timestamp: Date.now(),
      metadata,
    };

    context.messages.push(message);
    context.messageCount++;
    context.tokenEstimate += this.estimateTokens(content);

    // 检查是否需要压缩
    if (this.shouldCompress(context)) {
      this.logger.info({ sessionId: context.sessionId }, 'Triggering context compression');
      context = await this.compressContext(context);
    }

    await this.saveSession(context);

    return context;
  }

  /**
   * 压缩上下文
   * 保留最近的消息，将旧消息压缩为摘要
   */
  public async compressContext(context: SessionContext): Promise<SessionContext> {
    const { keepRecentMessages } = this.compressionConfig;

    if (context.messages.length <= keepRecentMessages) {
      this.logger.debug({ sessionId: context.sessionId }, 'No compression needed');
      return context;
    }

    try {
      // 分离要保留的消息和要压缩的消息
      const toCompress = context.messages.slice(0, -keepRecentMessages);
      const toKeep = context.messages.slice(-keepRecentMessages);

      // 生成压缩摘要
      const summary = await this.generateSummary(toCompress, context.summary);

      // 更新上下文
      context.messages = toKeep;
      context.summary = summary;
      context.tokenEstimate = this.estimateContextTokens(context);

      this.logger.info(
        {
          sessionId: context.sessionId,
          compressedMessages: toCompress.length,
          keptMessages: toKeep.length,
          newTokenEstimate: context.tokenEstimate,
        },
        'Context compressed'
      );

      return context;
    } catch (err) {
      this.logger.error({ err, sessionId: context.sessionId }, 'Failed to compress context');
      // 压缩失败时返回原上下文
      return context;
    }
  }

  /**
   * 生成消息摘要（模拟 LLM 调用）
   */
  private async generateSummary(messages: Message[], existingSummary?: string): Promise<string> {
    // TODO: 实际应该调用 LLM 生成摘要
    // 这里使用简单的模拟实现

    const messageCount = messages.length;
    const userMessages = messages.filter((m) => m.role === 'user').length;
    const assistantMessages = messages.filter((m) => m.role === 'assistant').length;

    const summaryParts: string[] = [];

    if (existingSummary) {
      summaryParts.push(existingSummary);
    }

    summaryParts.push(
      `[压缩片段: ${messageCount} 条消息 (用户: ${userMessages}, 助手: ${assistantMessages})]`
    );

    // 提取关键信息
    const topics = this.extractTopics(messages);
    if (topics.length > 0) {
      summaryParts.push(`主题: ${topics.join(', ')}`);
    }

    return summaryParts.join('\n');
  }

  /**
   * 提取消息主题（简单实现）
   */
  private extractTopics(messages: Message[]): string[] {
    const topics: Set<string> = new Set();

    // 简单的关键词匹配
    const keywords = ['策略', '交易', '风险', '回测', '优化', '市场', '信号', '订单'];

    messages.forEach((msg) => {
      keywords.forEach((keyword) => {
        if (msg.content.includes(keyword)) {
          topics.add(keyword);
        }
      });
    });

    return Array.from(topics).slice(0, 5); // 最多返回5个主题
  }

  /**
   * 判断是否需要压缩
   */
  private shouldCompress(context: SessionContext): boolean {
    return (
      context.messages.length > this.compressionConfig.maxMessages ||
      context.tokenEstimate > this.compressionConfig.maxTokens
    );
  }

  /**
   * 估算文本 token 数（粗略估计）
   * 中文: 1字 ≈ 2 tokens
   * 英文: 1词 ≈ 1.3 tokens
   */
  private estimateTokens(text: string): number {
    // 统计中文字符
    const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length;

    // 统计英文单词（粗略）
    const words = text.split(/\s+/).length;

    return Math.ceil(chineseChars * 2 + words * 1.3);
  }

  /**
   * 估算整个上下文的 token 数
   */
  private estimateContextTokens(context: SessionContext): number {
    let total = 0;

    // 消息内容
    context.messages.forEach((msg) => {
      total += this.estimateTokens(msg.content);
    });

    // 摘要
    if (context.summary) {
      total += this.estimateTokens(context.summary);
    }

    return total;
  }

  /**
   * 加载用户偏好
   */
  public async loadPreferences(userId: string): Promise<UserPreferences> {
    const key = this.getPreferencesKey(userId);

    try {
      const data = await this.redis.get(key);

      if (!data) {
        // 返回默认偏好
        return this.getDefaultPreferences();
      }

      return JSON.parse(data) as UserPreferences;
    } catch (err) {
      this.logger.error({ err, userId }, 'Failed to load preferences');
      return this.getDefaultPreferences();
    }
  }

  /**
   * 更新用户偏好
   */
  public async updatePreferences(userId: string, prefs: Partial<UserPreferences>): Promise<void> {
    const key = this.getPreferencesKey(userId);

    try {
      // 加载现有偏好
      const existing = await this.loadPreferences(userId);

      // 合并更新
      const updated = { ...existing, ...prefs };

      // 保存（无过期时间，永久保存）
      await this.redis.set(key, JSON.stringify(updated));

      this.logger.info({ userId, updatedFields: Object.keys(prefs) }, 'Preferences updated');
    } catch (err) {
      this.logger.error({ err, userId, prefs }, 'Failed to update preferences');
      throw err;
    }
  }

  /**
   * 删除会话
   */
  public async deleteSession(userId: string, sessionId: string): Promise<void> {
    const key = this.getSessionKey(userId, sessionId);

    try {
      await this.redis.del(key);
      this.logger.info({ userId, sessionId }, 'Session deleted');
    } catch (err) {
      this.logger.error({ err, userId, sessionId }, 'Failed to delete session');
      throw err;
    }
  }

  /**
   * 列出用户的所有会话
   */
  public async listUserSessions(userId: string): Promise<string[]> {
    const pattern = `${this.SESSION_PREFIX}${userId}:*`;

    try {
      const keys = await this.redis.keys(pattern);

      // 提取 sessionId
      const sessionIds = keys.map((key) => {
        const parts = key.split(':');
        return parts[parts.length - 1];
      });

      return sessionIds;
    } catch (err) {
      this.logger.error({ err, userId }, 'Failed to list user sessions');
      return [];
    }
  }

  /**
   * 获取默认偏好
   */
  private getDefaultPreferences(): UserPreferences {
    return {
      favoriteSymbols: ['BTCUSDT', 'ETHUSDT'],
      riskTolerance: 'moderate',
      interactionStyle: 'detailed',
      notificationLevel: 'important',
      defaultTimeframe: '1h',
    };
  }

  /**
   * 生成会话 Redis 键
   */
  private getSessionKey(userId: string, sessionId: string): string {
    return `${this.SESSION_PREFIX}${userId}:${sessionId}`;
  }

  /**
   * 生成偏好 Redis 键
   */
  private getPreferencesKey(userId: string): string {
    return `${this.PREFERENCES_PREFIX}${userId}`;
  }

  /**
   * 关闭 Redis 连接
   */
  public async close(): Promise<void> {
    await this.redis.quit();
  }
}
