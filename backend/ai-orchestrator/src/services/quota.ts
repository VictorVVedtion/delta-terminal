import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import Redis from 'ioredis'

import type { SubscriptionPlan, UsageStats, UserStatus } from '../types/index.js'

interface PlanConfig {
  monthlyCredits: number
  maxCallsPerDay: number
  allowedTiers: string[]
  features: string[]
}

const PLAN_CONFIGS: Record<SubscriptionPlan, PlanConfig> = {
  free: {
    monthlyCredits: 100,
    maxCallsPerDay: 50,
    allowedTiers: ['tier2', 'tier3'],
    features: ['基础模型访问', '每日限量调用'],
  },
  pro: {
    monthlyCredits: 5000,
    maxCallsPerDay: 500,
    allowedTiers: ['tier1', 'tier2', 'tier3'],
    features: ['全部模型访问', '优先响应', 'Agent 功能'],
  },
  enterprise: {
    monthlyCredits: -1,
    maxCallsPerDay: -1,
    allowedTiers: ['tier1', 'tier2', 'tier3'],
    features: ['无限制访问', '专属支持', '自定义配置'],
  },
}

interface UserUsageRecord {
  userId: string
  plan: SubscriptionPlan
  monthlyUsed: number
  dailyCalls: number
  lastResetDate: string
  totalCost: number
}

const REDIS_KEY_PREFIX = 'ai:quota:'
const CACHE_TTL = 86400 * 32
const SYNC_DEBOUNCE_MS = 5000

export class QuotaService {
  private redis: Redis | null = null
  private supabase: SupabaseClient | null = null
  private localCache = new Map<string, UserUsageRecord>()
  private pendingSyncs = new Map<string, NodeJS.Timeout>()

  constructor() {
    this.initRedis()
    this.initSupabase()
  }

  private initRedis(): void {
    const redisUrl = process.env.REDIS_URL
    if (redisUrl) {
      try {
        this.redis = new Redis(redisUrl, {
          maxRetriesPerRequest: 3,
          retryStrategy: (times) => Math.min(times * 100, 3000),
        })
        this.redis.on('error', (err) => {
          console.error('[QuotaService] Redis error:', err.message)
        })
        this.redis.on('connect', () => {
          console.log('[QuotaService] Redis connected')
        })
      } catch {
        console.warn('[QuotaService] Redis unavailable, using local cache')
        this.redis = null
      }
    } else {
      console.warn('[QuotaService] REDIS_URL not set, using local cache')
    }
  }

  private initSupabase(): void {
    const supabaseUrl = process.env.SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (supabaseUrl && supabaseKey) {
      this.supabase = createClient(supabaseUrl, supabaseKey)
      console.log('[QuotaService] Supabase connected for persistence')
    } else {
      console.warn('[QuotaService] Supabase not configured, persistence disabled')
    }
  }

  async getUserStatus(userId: string): Promise<UserStatus> {
    const record = await this.getOrCreateRecord(userId)
    const planConfig = PLAN_CONFIGS[record.plan]

    const today = new Date().toISOString().split('T')[0]
    if (record.lastResetDate !== today) {
      record.dailyCalls = 0
      record.lastResetDate = today
      await this.saveRecord(userId, record)
    }

    const canUseAI = this.checkCanUseAI(record, planConfig)
    const remainingCredits =
      planConfig.monthlyCredits === -1
        ? 999999
        : Math.max(0, planConfig.monthlyCredits - record.monthlyUsed)

    return {
      userId,
      subscription: {
        plan: record.plan,
        status: 'active',
        currentPeriodEnd: this.getMonthEnd(),
      },
      credits: {
        balance: remainingCredits,
        used: record.monthlyUsed,
        monthlyLimit: planConfig.monthlyCredits,
      },
      limits: {
        canUseAI,
        allowedModels: this.getAllowedModels(record.plan),
        maxCallsPerDay: planConfig.maxCallsPerDay,
        remainingCallsToday:
          planConfig.maxCallsPerDay === -1
            ? 999999
            : Math.max(0, planConfig.maxCallsPerDay - record.dailyCalls),
      },
    }
  }

  async checkModelAccess(
    userId: string,
    modelId: string
  ): Promise<{ allowed: boolean; reason?: string }> {
    const status = await this.getUserStatus(userId)

    if (!status.limits.canUseAI) {
      return { allowed: false, reason: '已达到调用限制' }
    }

    if (status.subscription.plan === 'enterprise') {
      return { allowed: true }
    }

    if (
      status.limits.allowedModels.includes('*') ||
      status.limits.allowedModels.includes(modelId)
    ) {
      return { allowed: true }
    }

    return { allowed: false, reason: '当前订阅计划不支持此模型' }
  }

  async recordUsage(userId: string, usage: UsageStats): Promise<void> {
    const record = await this.getOrCreateRecord(userId)

    record.monthlyUsed += usage.totalCost
    record.dailyCalls += 1
    record.totalCost += usage.totalCost

    await this.saveRecord(userId, record)

    void this.recordUsageHistory(userId, usage)

    console.log(`[QuotaService] User ${userId} usage recorded:`, {
      cost: usage.totalCost.toFixed(6),
      monthlyUsed: record.monthlyUsed.toFixed(4),
      dailyCalls: record.dailyCalls,
    })
  }

  estimateCost(modelId: string, estimatedTokens: number): number {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const model = require('./config.js').AI_MODELS?.[modelId] as
      | { inputPrice: number; outputPrice: number }
      | undefined
    if (!model) return 0

    const inputTokens = Math.floor(estimatedTokens * 0.6)
    const outputTokens = Math.floor(estimatedTokens * 0.4)

    return (inputTokens * model.inputPrice + outputTokens * model.outputPrice) / 1_000_000
  }

  private async getOrCreateRecord(userId: string): Promise<UserUsageRecord> {
    const cacheKey = `${REDIS_KEY_PREFIX}${userId}`

    if (this.redis) {
      try {
        const data = await this.redis.get(cacheKey)
        if (data) {
          const record = JSON.parse(data) as UserUsageRecord
          this.localCache.set(userId, record)
          return record
        }
      } catch (err) {
        console.error('[QuotaService] Redis get error:', err)
      }
    }

    const cached = this.localCache.get(userId)
    if (cached) return cached

    if (this.supabase) {
      const record = await this.loadFromSupabase(userId)
      if (record) {
        await this.cacheRecord(userId, record)
        return record
      }
    }

    const newRecord: UserUsageRecord = {
      userId,
      plan: 'enterprise',
      monthlyUsed: 0,
      dailyCalls: 0,
      lastResetDate: new Date().toISOString().split('T')[0],
      totalCost: 0,
    }

    await this.saveRecord(userId, newRecord)
    return newRecord
  }

  private async loadFromSupabase(userId: string): Promise<UserUsageRecord | null> {
    if (!this.supabase) return null

    try {
      const { data, error } = await this.supabase
        .from('user_ai_usage')
        .select('*')
        .eq('user_id', userId)
        .single()

      if (error || !data) return null

      return {
        userId: data.user_id,
        plan: data.plan as SubscriptionPlan,
        monthlyUsed: parseFloat(data.monthly_used),
        dailyCalls: data.daily_calls,
        lastResetDate: data.last_reset_date,
        totalCost: parseFloat(data.total_cost),
      }
    } catch {
      return null
    }
  }

  private async saveRecord(userId: string, record: UserUsageRecord): Promise<void> {
    await this.cacheRecord(userId, record)
    this.scheduleSyncToSupabase(userId, record)
  }

  private async cacheRecord(userId: string, record: UserUsageRecord): Promise<void> {
    this.localCache.set(userId, record)

    if (this.redis) {
      try {
        const cacheKey = `${REDIS_KEY_PREFIX}${userId}`
        await this.redis.setex(cacheKey, CACHE_TTL, JSON.stringify(record))
      } catch (err) {
        console.error('[QuotaService] Redis set error:', err)
      }
    }
  }

  private scheduleSyncToSupabase(userId: string, record: UserUsageRecord): void {
    if (!this.supabase) return

    const existing = this.pendingSyncs.get(userId)
    if (existing) clearTimeout(existing)

    const timeout = setTimeout(() => {
      void this.syncToSupabase(userId, record)
      this.pendingSyncs.delete(userId)
    }, SYNC_DEBOUNCE_MS)

    this.pendingSyncs.set(userId, timeout)
  }

  private async syncToSupabase(userId: string, record: UserUsageRecord): Promise<void> {
    if (!this.supabase) return

    try {
      await this.supabase.from('user_ai_usage').upsert(
        {
          user_id: userId,
          plan: record.plan,
          monthly_used: record.monthlyUsed,
          daily_calls: record.dailyCalls,
          last_reset_date: record.lastResetDate,
          total_cost: record.totalCost,
        },
        { onConflict: 'user_id' }
      )
    } catch (err) {
      console.error('[QuotaService] Supabase sync error:', err)
    }
  }

  private async recordUsageHistory(userId: string, usage: UsageStats): Promise<void> {
    if (!this.supabase) return

    try {
      await this.supabase.from('ai_usage_history').insert({
        user_id: userId,
        model_id: 'unknown',
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        total_cost: usage.totalCost,
        request_type: 'chat',
      })
    } catch {
      // Silently ignore history recording failures
    }
  }

  private checkCanUseAI(record: UserUsageRecord, planConfig: PlanConfig): boolean {
    if (record.plan === 'enterprise') return true
    if (record.monthlyUsed >= planConfig.monthlyCredits) return false
    if (record.dailyCalls >= planConfig.maxCallsPerDay) return false
    return true
  }

  private getAllowedModels(plan: SubscriptionPlan): string[] {
    if (plan === 'enterprise') return ['*']

    const planConfig = PLAN_CONFIGS[plan]
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
    const { AI_MODELS } = require('./config.js')

    return Object.values(AI_MODELS as Record<string, { id: string; tier: string }>)
      .filter((m) => planConfig.allowedTiers.includes(m.tier))
      .map((m) => m.id)
  }

  private getMonthEnd(): number {
    const now = new Date()
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)
    return nextMonth.getTime()
  }
}

export const quotaService = new QuotaService()
