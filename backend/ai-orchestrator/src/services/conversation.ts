/**
 * 对话历史管理服务
 *
 * 多层存储架构:
 * - L1: 内存缓存 (进程内，快速访问)
 * - L2: Redis (跨进程共享，TTL 24小时)
 * - L3: Supabase (持久化存储)
 *
 * 特性:
 * - 自动上下文压缩 (超过 token 限制时)
 * - 会话摘要生成
 * - 消息历史分页
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import Redis from 'ioredis'

// =============================================================================
// 类型定义
// =============================================================================

export interface ConversationMessage {
  id: string
  role: 'system' | 'user' | 'assistant'
  content: string
  tokenCount?: number
  createdAt: number
  metadata?: Record<string, unknown>
}

export interface Conversation {
  id: string
  userId: string
  title?: string
  summary?: string
  messages: ConversationMessage[]
  totalTokens: number
  createdAt: number
  updatedAt: number
  metadata?: {
    model?: string
    taskType?: string
    lastActivity?: number
  }
}

export interface ConversationListItem {
  id: string
  title?: string
  summary?: string
  messageCount: number
  createdAt: number
  updatedAt: number
}

export interface AddMessageOptions {
  conversationId: string
  message: Omit<ConversationMessage, 'id' | 'createdAt'>
  maxTokens?: number // 触发压缩的 token 阈值
}

export interface GetMessagesOptions {
  conversationId: string
  limit?: number
  offset?: number
  includeSystem?: boolean
}

// =============================================================================
// 常量配置
// =============================================================================

const REDIS_KEY_PREFIX = 'conv:'
const REDIS_TTL = 86400 // 24 小时
const DEFAULT_MAX_TOKENS = 100000 // 默认最大 token 数
const COMPRESSION_THRESHOLD = 0.8 // 80% 时开始压缩
const MAX_MESSAGES_IN_MEMORY = 100 // 内存中最大消息数
const SYNC_DEBOUNCE_MS = 3000 // 同步延迟

// 简单的 token 估算 (中文约 1.5 token/字，英文约 0.25 token/word)
function estimateTokens(text: string): number {
  const chineseChars = (text.match(/[\u4e00-\u9fff]/g) || []).length
  const otherChars = text.length - chineseChars
  return Math.ceil(chineseChars * 1.5 + otherChars * 0.4)
}

function generateId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function generateConversationId(): string {
  return `conv_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

// =============================================================================
// ConversationService
// =============================================================================

export class ConversationService {
  private redis: Redis | null = null
  private supabase: SupabaseClient | null = null
  private localCache = new Map<string, Conversation>()
  private pendingSyncs = new Map<string, NodeJS.Timeout>()

  constructor() {
    this.initConnections()
  }

  private initConnections(): void {
    // Redis 连接
    const redisUrl = process.env.REDIS_URL
    if (redisUrl) {
      try {
        this.redis = new Redis(redisUrl)
        console.log('[ConversationService] Redis connected')
      } catch (err) {
        console.warn('[ConversationService] Redis connection failed:', err)
      }
    }

    // Supabase 连接
    const supabaseUrl = process.env.SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (supabaseUrl && supabaseKey) {
      this.supabase = createClient(supabaseUrl, supabaseKey)
      console.log('[ConversationService] Supabase connected')
    }
  }

  // ===========================================================================
  // 会话管理
  // ===========================================================================

  /**
   * 创建新会话
   */
  async createConversation(
    userId: string,
    options?: { title?: string; systemPrompt?: string; metadata?: Record<string, unknown> }
  ): Promise<Conversation> {
    const now = Date.now()
    const messages: ConversationMessage[] = []

    // 添加系统提示词
    if (options?.systemPrompt) {
      messages.push({
        id: generateId(),
        role: 'system',
        content: options.systemPrompt,
        tokenCount: estimateTokens(options.systemPrompt),
        createdAt: now,
      })
    }

    const conversation: Conversation = {
      id: generateConversationId(),
      userId,
      title: options?.title,
      messages,
      totalTokens: messages.reduce((sum, m) => sum + (m.tokenCount || 0), 0),
      createdAt: now,
      updatedAt: now,
      metadata: options?.metadata,
    }

    // 保存到各层存储
    this.localCache.set(conversation.id, conversation)
    await this.saveToRedis(conversation)
    this.scheduleSyncToSupabase(conversation.id)

    return conversation
  }

  /**
   * 获取会话
   */
  async getConversation(conversationId: string): Promise<Conversation | null> {
    // L1: 内存缓存
    const cached = this.localCache.get(conversationId)
    if (cached) {
      return cached
    }

    // L2: Redis
    const redisData = await this.loadFromRedis(conversationId)
    if (redisData) {
      this.localCache.set(conversationId, redisData)
      return redisData
    }

    // L3: Supabase
    const supabaseData = await this.loadFromSupabase(conversationId)
    if (supabaseData) {
      this.localCache.set(conversationId, supabaseData)
      await this.saveToRedis(supabaseData)
      return supabaseData
    }

    return null
  }

  /**
   * 获取用户的会话列表
   */
  async listConversations(
    userId: string,
    options?: { limit?: number; offset?: number }
  ): Promise<ConversationListItem[]> {
    const limit = options?.limit || 20
    const offset = options?.offset || 0

    if (!this.supabase) {
      // 如果没有 Supabase，从内存中获取
      const conversations = Array.from(this.localCache.values())
        .filter((c) => c.userId === userId)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(offset, offset + limit)

      return conversations.map((c) => ({
        id: c.id,
        title: c.title,
        summary: c.summary,
        messageCount: c.messages.length,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }))
    }

    const { data, error } = await this.supabase
      .from('conversations')
      .select('id, title, summary, message_count, created_at, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (error) {
      console.error('[ConversationService] List conversations error:', error)
      return []
    }

    return (data || []).map((row) => ({
      id: row.id,
      title: row.title,
      summary: row.summary,
      messageCount: row.message_count,
      createdAt: new Date(row.created_at).getTime(),
      updatedAt: new Date(row.updated_at).getTime(),
    }))
  }

  /**
   * 删除会话
   */
  async deleteConversation(conversationId: string): Promise<boolean> {
    // 从所有层删除
    this.localCache.delete(conversationId)

    if (this.redis) {
      await this.redis.del(`${REDIS_KEY_PREFIX}${conversationId}`)
    }

    if (this.supabase) {
      const { error } = await this.supabase.from('conversations').delete().eq('id', conversationId)

      if (error) {
        console.error('[ConversationService] Delete error:', error)
        return false
      }
    }

    return true
  }

  // ===========================================================================
  // 消息管理
  // ===========================================================================

  /**
   * 添加消息到会话
   */
  async addMessage(options: AddMessageOptions): Promise<ConversationMessage | null> {
    const { conversationId, message, maxTokens = DEFAULT_MAX_TOKENS } = options

    let conversation = await this.getConversation(conversationId)
    if (!conversation) {
      return null
    }

    // 创建新消息
    const newMessage: ConversationMessage = {
      id: generateId(),
      role: message.role,
      content: message.content,
      tokenCount: message.tokenCount || estimateTokens(message.content),
      createdAt: Date.now(),
      metadata: message.metadata,
    }

    // 添加消息
    conversation.messages.push(newMessage)
    conversation.totalTokens += newMessage.tokenCount || 0
    conversation.updatedAt = Date.now()

    // 检查是否需要压缩
    const compressionThreshold = maxTokens * COMPRESSION_THRESHOLD
    if (conversation.totalTokens > compressionThreshold) {
      conversation = await this.compressConversation(conversation, maxTokens)
    }

    // 更新标题 (如果是第一条用户消息)
    if (!conversation.title && message.role === 'user') {
      conversation.title = this.generateTitle(message.content)
    }

    // 保存更新
    this.localCache.set(conversationId, conversation)
    await this.saveToRedis(conversation)
    this.scheduleSyncToSupabase(conversationId)

    return newMessage
  }

  /**
   * 获取会话消息
   */
  async getMessages(options: GetMessagesOptions): Promise<ConversationMessage[]> {
    const { conversationId, limit = 50, offset = 0, includeSystem = true } = options

    const conversation = await this.getConversation(conversationId)
    if (!conversation) {
      return []
    }

    let messages = conversation.messages
    if (!includeSystem) {
      messages = messages.filter((m) => m.role !== 'system')
    }

    // 从最新开始返回
    const startIndex = Math.max(0, messages.length - offset - limit)
    const endIndex = messages.length - offset

    return messages.slice(startIndex, endIndex)
  }

  /**
   * 获取用于 LLM 调用的消息格式
   */
  async getMessagesForLLM(
    conversationId: string,
    maxTokens?: number
  ): Promise<{ role: 'system' | 'user' | 'assistant'; content: string }[]> {
    const conversation = await this.getConversation(conversationId)
    if (!conversation) {
      return []
    }

    const messages = conversation.messages
    const limit = maxTokens || DEFAULT_MAX_TOKENS

    // 如果超过限制，从最新的消息开始保留
    let currentTokens = 0
    const result: typeof messages = []

    // 系统消息始终保留
    const systemMessages = messages.filter((m) => m.role === 'system')
    for (const msg of systemMessages) {
      currentTokens += msg.tokenCount || 0
      result.push(msg)
    }

    // 从最新消息开始添加
    const nonSystemMessages = messages.filter((m) => m.role !== 'system').reverse()
    for (const msg of nonSystemMessages) {
      const msgTokens = msg.tokenCount || 0
      if (currentTokens + msgTokens > limit) {
        break
      }
      currentTokens += msgTokens
      result.push(msg)
    }

    // 恢复顺序
    return result
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((m) => ({ role: m.role, content: m.content }))
  }

  // ===========================================================================
  // 上下文压缩
  // ===========================================================================

  /**
   * 压缩会话历史
   */
  private async compressConversation(
    conversation: Conversation,
    maxTokens: number
  ): Promise<Conversation> {
    const messages = conversation.messages
    const systemMessages = messages.filter((m) => m.role === 'system')
    const nonSystemMessages = messages.filter((m) => m.role !== 'system')

    // 策略: 保留系统消息 + 最近的消息 + 生成摘要
    const systemTokens = systemMessages.reduce((sum, m) => sum + (m.tokenCount || 0), 0)
    const availableTokens = maxTokens - systemTokens - 500 // 预留 500 tokens 给摘要

    // 保留最近的消息
    const recentMessages: ConversationMessage[] = []
    let recentTokens = 0

    for (let i = nonSystemMessages.length - 1; i >= 0; i--) {
      const msg = nonSystemMessages[i]
      const msgTokens = msg.tokenCount || 0

      if (recentTokens + msgTokens > availableTokens * 0.7) {
        break
      }

      recentMessages.unshift(msg)
      recentTokens += msgTokens
    }

    // 为被移除的消息生成摘要
    const removedMessages = nonSystemMessages.slice(
      0,
      nonSystemMessages.length - recentMessages.length
    )
    if (removedMessages.length > 0) {
      const summary = this.generateSummary(removedMessages)
      conversation.summary = summary

      // 添加摘要作为系统消息
      const summaryMessage: ConversationMessage = {
        id: generateId(),
        role: 'system',
        content: `[对话历史摘要]: ${summary}`,
        tokenCount: estimateTokens(summary),
        createdAt: Date.now(),
        metadata: { type: 'summary', compressedCount: removedMessages.length },
      }

      conversation.messages = [...systemMessages, summaryMessage, ...recentMessages]
    } else {
      conversation.messages = [...systemMessages, ...recentMessages]
    }

    // 重新计算 token 数
    conversation.totalTokens = conversation.messages.reduce(
      (sum, m) => sum + (m.tokenCount || 0),
      0
    )

    console.log(
      `[ConversationService] Compressed conversation ${conversation.id}: ${messages.length} -> ${conversation.messages.length} messages`
    )

    return conversation
  }

  /**
   * 生成对话摘要 (简单实现，可后续接入 LLM)
   */
  private generateSummary(messages: ConversationMessage[]): string {
    // 简单摘要: 提取关键信息
    const userMessages = messages.filter((m) => m.role === 'user')
    const topics = userMessages.map((m) => {
      // 提取前 50 个字符作为话题
      return m.content.slice(0, 50).replace(/\n/g, ' ')
    })

    if (topics.length === 0) {
      return '无对话历史'
    }

    if (topics.length <= 3) {
      return `用户讨论了: ${topics.join('; ')}`
    }

    return `用户讨论了 ${topics.length} 个话题，包括: ${topics.slice(-3).join('; ')}`
  }

  /**
   * 生成会话标题
   */
  private generateTitle(firstMessage: string): string {
    // 从第一条消息生成标题
    const cleaned = firstMessage.replace(/\n/g, ' ').trim()
    if (cleaned.length <= 30) {
      return cleaned
    }
    return cleaned.slice(0, 27) + '...'
  }

  // ===========================================================================
  // 存储层操作
  // ===========================================================================

  private async saveToRedis(conversation: Conversation): Promise<void> {
    if (!this.redis) return

    try {
      const key = `${REDIS_KEY_PREFIX}${conversation.id}`
      // 只存储最近 100 条消息到 Redis
      const trimmedConversation = {
        ...conversation,
        messages: conversation.messages.slice(-MAX_MESSAGES_IN_MEMORY),
      }
      await this.redis.setex(key, REDIS_TTL, JSON.stringify(trimmedConversation))
    } catch (err) {
      console.error('[ConversationService] Redis save error:', err)
    }
  }

  private async loadFromRedis(conversationId: string): Promise<Conversation | null> {
    if (!this.redis) return null

    try {
      const key = `${REDIS_KEY_PREFIX}${conversationId}`
      const data = await this.redis.get(key)
      if (data) {
        return JSON.parse(data)
      }
    } catch (err) {
      console.error('[ConversationService] Redis load error:', err)
    }
    return null
  }

  private scheduleSyncToSupabase(conversationId: string): void {
    // 取消之前的同步任务
    const existingTimer = this.pendingSyncs.get(conversationId)
    if (existingTimer) {
      clearTimeout(existingTimer)
    }

    // 调度新的同步任务
    const timer = setTimeout(() => {
      void this.syncToSupabase(conversationId)
      this.pendingSyncs.delete(conversationId)
    }, SYNC_DEBOUNCE_MS)

    this.pendingSyncs.set(conversationId, timer)
  }

  private async syncToSupabase(conversationId: string): Promise<void> {
    if (!this.supabase) return

    const conversation = this.localCache.get(conversationId)
    if (!conversation) return

    try {
      // Upsert 会话
      await this.supabase.from('conversations').upsert(
        {
          id: conversation.id,
          user_id: conversation.userId,
          title: conversation.title,
          summary: conversation.summary,
          message_count: conversation.messages.length,
          total_tokens: conversation.totalTokens,
          metadata: conversation.metadata,
          created_at: new Date(conversation.createdAt).toISOString(),
          updated_at: new Date(conversation.updatedAt).toISOString(),
        },
        { onConflict: 'id' }
      )

      // 存储消息 (只存储最近 1000 条)
      const recentMessages = conversation.messages.slice(-1000)
      if (recentMessages.length > 0) {
        await this.supabase.from('conversation_messages').upsert(
          recentMessages.map((m) => ({
            id: m.id,
            conversation_id: conversation.id,
            role: m.role,
            content: m.content,
            token_count: m.tokenCount,
            metadata: m.metadata,
            created_at: new Date(m.createdAt).toISOString(),
          })),
          { onConflict: 'id' }
        )
      }
    } catch (err) {
      console.error('[ConversationService] Supabase sync error:', err)
    }
  }

  private async loadFromSupabase(conversationId: string): Promise<Conversation | null> {
    if (!this.supabase) return null

    try {
      // 获取会话
      const { data: convData, error: convError } = await this.supabase
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .single()

      if (convError || !convData) return null

      // 获取消息
      const { data: msgData, error: msgError } = await this.supabase
        .from('conversation_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(1000)

      if (msgError) {
        console.error('[ConversationService] Load messages error:', msgError)
      }

      const messages: ConversationMessage[] = (msgData || []).map((row) => ({
        id: row.id,
        role: row.role,
        content: row.content,
        tokenCount: row.token_count,
        createdAt: new Date(row.created_at).getTime(),
        metadata: row.metadata,
      }))

      return {
        id: convData.id,
        userId: convData.user_id,
        title: convData.title,
        summary: convData.summary,
        messages,
        totalTokens: convData.total_tokens,
        createdAt: new Date(convData.created_at).getTime(),
        updatedAt: new Date(convData.updated_at).getTime(),
        metadata: convData.metadata,
      }
    } catch (err) {
      console.error('[ConversationService] Supabase load error:', err)
    }
    return null
  }

  // ===========================================================================
  // 生命周期
  // ===========================================================================

  /**
   * 优雅关闭
   */
  async shutdown(): Promise<void> {
    // 立即同步所有待处理的会话
    for (const [conversationId, timer] of this.pendingSyncs) {
      clearTimeout(timer)
      await this.syncToSupabase(conversationId)
    }
    this.pendingSyncs.clear()

    if (this.redis) {
      await this.redis.quit()
    }

    console.log('[ConversationService] Shutdown complete')
  }
}

// 单例导出
export const conversationService = new ConversationService()
