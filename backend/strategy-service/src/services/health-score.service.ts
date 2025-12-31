/**
 * Health Score Service - S74 策略健康评分计算服务
 *
 * 基于五个维度计算策略健康评分：
 * - 盈利能力 (30%): profitRate, totalProfit, 近期收益趋势
 * - 风险控制 (25%): maxDrawdown, riskLevel, marginRatio
 * - 稳定性 (20%): 收益波动率, 夏普比率, 连续盈亏
 * - 执行质量 (15%): 订单成功率, 滑点, 成交时间
 * - 市场适应性 (10%): 运行时长, 调整频率, 市场覆盖
 */

import { PrismaClient, Prisma, HealthLevel, TrendDirection, RiskLevel } from '@prisma/client'
import type { Decimal } from '@prisma/client/runtime/library'

const prisma = new PrismaClient()

// 维度权重配置
const DIMENSION_WEIGHTS = {
  profitability: 0.3,
  riskControl: 0.25,
  stability: 0.2,
  executionQuality: 0.15,
  marketAdaptability: 0.1,
} as const

// 健康级别阈值
const HEALTH_THRESHOLDS = {
  healthy: 80,
  normal: 60,
  warning: 40,
  danger: 0,
} as const

// 类型定义
interface DimensionScore {
  score: number
  indicators: Record<string, number | string>
}

interface HealthScoreResult {
  overallScore: number
  level: HealthLevel
  trend: TrendDirection
  trendValue: number
  dimensions: {
    profitability: DimensionScore
    riskControl: DimensionScore
    stability: DimensionScore
    executionQuality: DimensionScore
    marketAdaptability: DimensionScore
  }
}

/**
 * 将 Decimal 转换为 number
 */
function toNumber(value: Decimal | null | undefined): number {
  if (value === null || value === undefined) return 0
  return Number(value)
}

/**
 * 根据分数获取健康级别
 */
function getHealthLevel(score: number): HealthLevel {
  if (score >= HEALTH_THRESHOLDS.healthy) return 'healthy'
  if (score >= HEALTH_THRESHOLDS.normal) return 'normal'
  if (score >= HEALTH_THRESHOLDS.warning) return 'warning'
  return 'danger'
}

/**
 * 计算盈利能力评分 (30%)
 */
async function calculateProfitability(strategyId: string): Promise<DimensionScore> {
  const strategy = await prisma.strategy.findUnique({
    where: { id: strategyId },
    select: {
      profitRate: true,
      totalProfit: true,
      winRate: true,
      totalTrades: true,
    },
  })

  if (!strategy) {
    return { score: 50, indicators: {} }
  }

  const profitRate = toNumber(strategy.profitRate)
  const winRate = toNumber(strategy.winRate)
  const totalTrades = strategy.totalTrades || 0

  // 获取最近30天执行记录计算收益趋势
  const recentExecutions = await prisma.strategyExecution.findMany({
    where: {
      strategyId,
      status: 'SUCCESS',
      completedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    },
    select: { profit: true },
    orderBy: { completedAt: 'desc' },
    take: 100,
  })

  const recentProfits = recentExecutions.map((e) => toNumber(e.profit))
  const recentTrend =
    recentProfits.length > 1
      ? (recentProfits.slice(0, 5).reduce((a, b) => a + b, 0) /
          Math.max(1, recentProfits.slice(0, 5).length) -
          recentProfits.slice(-5).reduce((a, b) => a + b, 0) /
            Math.max(1, recentProfits.slice(-5).length)) /
        100
      : 0

  // 计算评分 (0-100)
  let score = 50 // 基准分

  // 收益率贡献 (±30分)
  score += Math.min(30, Math.max(-30, profitRate * 3))

  // 胜率贡献 (±20分)
  score += (winRate - 50) * 0.4

  // 交易次数奖励 (最多+10分)
  score += Math.min(10, totalTrades / 10)

  // 近期趋势贡献 (±10分)
  score += Math.min(10, Math.max(-10, recentTrend * 10))

  score = Math.min(100, Math.max(0, Math.round(score)))

  return {
    score,
    indicators: {
      profitRate: `${profitRate.toFixed(2)}%`,
      winRate: `${winRate.toFixed(1)}%`,
      totalTrades,
      recentTrend: recentTrend > 0 ? 'up' : recentTrend < 0 ? 'down' : 'stable',
    },
  }
}

/**
 * 计算风险控制评分 (25%)
 */
async function calculateRiskControl(strategyId: string): Promise<DimensionScore> {
  const strategy = await prisma.strategy.findUnique({
    where: { id: strategyId },
    select: {
      maxDrawdown: true,
      riskLevel: true,
      currentCapital: true,
      initialCapital: true,
    },
  })

  if (!strategy) {
    return { score: 50, indicators: {} }
  }

  const maxDrawdown = toNumber(strategy.maxDrawdown) || 0
  const riskLevel = strategy.riskLevel

  let score = 70 // 基准分

  // 最大回撤惩罚 (回撤越大扣分越多)
  score -= maxDrawdown * 2

  // 风险等级调整
  const riskPenalty: Record<RiskLevel, number> = {
    LOW: 10,
    MEDIUM: 0,
    HIGH: -15,
    EXTREME: -30,
  }
  score += riskPenalty[riskLevel]

  // 资金保护率 (当前资金/初始资金)
  const capitalRatio =
    toNumber(strategy.currentCapital) / Math.max(1, toNumber(strategy.initialCapital))
  if (capitalRatio >= 1) {
    score += Math.min(15, (capitalRatio - 1) * 30) // 盈利奖励
  } else {
    score -= (1 - capitalRatio) * 40 // 亏损惩罚
  }

  score = Math.min(100, Math.max(0, Math.round(score)))

  return {
    score,
    indicators: {
      maxDrawdown: `${maxDrawdown.toFixed(2)}%`,
      riskLevel,
      capitalProtection: `${(capitalRatio * 100).toFixed(1)}%`,
    },
  }
}

/**
 * 计算稳定性评分 (20%)
 */
async function calculateStability(strategyId: string): Promise<DimensionScore> {
  // 获取最近执行记录计算收益波动率
  const executions = await prisma.strategyExecution.findMany({
    where: {
      strategyId,
      status: 'SUCCESS',
    },
    select: { profit: true, profitRate: true },
    orderBy: { completedAt: 'desc' },
    take: 100,
  })

  // 获取回测结果中的夏普比率
  const backtest = await prisma.backtestResult.findFirst({
    where: { strategyId },
    select: { sharpeRatio: true, winRate: true },
    orderBy: { createdAt: 'desc' },
  })

  const profits = executions.map((e) => toNumber(e.profit))

  // 计算收益标准差 (波动率)
  const mean = profits.length > 0 ? profits.reduce((a, b) => a + b, 0) / profits.length : 0
  const variance =
    profits.length > 1
      ? profits.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / (profits.length - 1)
      : 0
  const stdDev = Math.sqrt(variance)

  // 计算连续盈亏
  let maxConsecutiveWins = 0
  let maxConsecutiveLosses = 0
  let currentWins = 0
  let currentLosses = 0

  for (const profit of profits) {
    if (profit > 0) {
      currentWins++
      maxConsecutiveWins = Math.max(maxConsecutiveWins, currentWins)
      currentLosses = 0
    } else if (profit < 0) {
      currentLosses++
      maxConsecutiveLosses = Math.max(maxConsecutiveLosses, currentLosses)
      currentWins = 0
    }
  }

  let score = 60 // 基准分

  // 波动率惩罚 (波动越大扣分越多)
  const volatilityPenalty = Math.min(30, stdDev / 10)
  score -= volatilityPenalty

  // 夏普比率奖励
  const sharpeRatio = toNumber(backtest?.sharpeRatio)
  if (sharpeRatio > 0) {
    score += Math.min(25, sharpeRatio * 10)
  } else {
    score += Math.max(-15, sharpeRatio * 5)
  }

  // 连续盈亏平衡度
  const consistencyRatio = maxConsecutiveWins / Math.max(1, maxConsecutiveWins + maxConsecutiveLosses)
  score += (consistencyRatio - 0.5) * 20

  score = Math.min(100, Math.max(0, Math.round(score)))

  return {
    score,
    indicators: {
      volatility: stdDev.toFixed(2),
      sharpeRatio: sharpeRatio.toFixed(2),
      maxConsecutiveWins,
      maxConsecutiveLosses,
    },
  }
}

/**
 * 计算执行质量评分 (15%)
 */
async function calculateExecutionQuality(strategyId: string): Promise<DimensionScore> {
  // 统计执行成功率
  const executionStats = await prisma.strategyExecution.groupBy({
    by: ['status'],
    where: { strategyId },
    _count: true,
  })

  const totalExecutions = executionStats.reduce((sum, s) => sum + s._count, 0)
  const successfulExecutions = executionStats.find((s) => s.status === 'SUCCESS')?._count || 0
  const failedExecutions = executionStats.find((s) => s.status === 'FAILED')?._count || 0

  const successRate = totalExecutions > 0 ? (successfulExecutions / totalExecutions) * 100 : 100

  // 计算平均滑点 (预期价格 vs 实际成交价)
  const executionsWithPrices = await prisma.strategyExecution.findMany({
    where: {
      strategyId,
      status: 'SUCCESS',
      price: { not: null },
      avgPrice: { not: null },
    },
    select: { price: true, avgPrice: true },
    take: 50,
  })

  const slippages = executionsWithPrices.map((e) => {
    const expectedPrice = toNumber(e.price)
    const actualPrice = toNumber(e.avgPrice)
    return expectedPrice > 0 ? Math.abs((actualPrice - expectedPrice) / expectedPrice) * 100 : 0
  })

  const avgSlippage = slippages.length > 0 ? slippages.reduce((a, b) => a + b, 0) / slippages.length : 0

  let score = 70 // 基准分

  // 成功率贡献 (±25分)
  score += (successRate - 90) * 2.5

  // 滑点惩罚 (滑点越大扣分越多)
  score -= Math.min(20, avgSlippage * 20)

  // 执行次数奖励 (经验积累)
  score += Math.min(10, totalExecutions / 20)

  score = Math.min(100, Math.max(0, Math.round(score)))

  return {
    score,
    indicators: {
      successRate: `${successRate.toFixed(1)}%`,
      avgSlippage: `${avgSlippage.toFixed(3)}%`,
      totalExecutions,
      failedExecutions,
    },
  }
}

/**
 * 计算市场适应性评分 (10%)
 */
async function calculateMarketAdaptability(strategyId: string): Promise<DimensionScore> {
  const strategy = await prisma.strategy.findUnique({
    where: { id: strategyId },
    select: {
      createdAt: true,
      startedAt: true,
      updatedAt: true,
      status: true,
      type: true,
    },
  })

  if (!strategy) {
    return { score: 50, indicators: {} }
  }

  const runningDays = strategy.startedAt
    ? Math.floor((Date.now() - strategy.startedAt.getTime()) / (24 * 60 * 60 * 1000))
    : 0

  // 计算策略调整频率 (通过版本更新)
  const versionCount = await prisma.strategy.count({
    where: {
      OR: [{ id: strategyId }, { parentId: strategyId }],
    },
  })

  let score = 60 // 基准分

  // 运行时长奖励 (最多+20分)
  score += Math.min(20, runningDays / 7) // 每周+约3分

  // 活跃状态奖励
  if (strategy.status === 'ACTIVE') {
    score += 10
  } else if (strategy.status === 'PAUSED') {
    score += 5
  }

  // 策略迭代奖励 (表示有优化)
  score += Math.min(10, versionCount * 2)

  score = Math.min(100, Math.max(0, Math.round(score)))

  return {
    score,
    indicators: {
      runningDays,
      status: strategy.status,
      versionCount,
      strategyType: strategy.type,
    },
  }
}

/**
 * 计算趋势 (与上次评分比较)
 */
async function calculateTrend(
  strategyId: string,
  currentScore: number
): Promise<{ trend: TrendDirection; trendValue: number }> {
  const lastScore = await prisma.healthScoreHistory.findFirst({
    where: { strategyId },
    orderBy: { recordedAt: 'desc' },
    select: { overallScore: true },
  })

  if (!lastScore) {
    return { trend: 'stable', trendValue: 0 }
  }

  const diff = currentScore - lastScore.overallScore
  const trendValue = Math.abs(diff)

  if (diff > 2) return { trend: 'up', trendValue }
  if (diff < -2) return { trend: 'down', trendValue: -trendValue }
  return { trend: 'stable', trendValue: 0 }
}

/**
 * 计算策略健康评分 (主入口)
 */
export async function calculateHealthScore(strategyId: string): Promise<HealthScoreResult> {
  // 并行计算五个维度
  const [profitability, riskControl, stability, executionQuality, marketAdaptability] =
    await Promise.all([
      calculateProfitability(strategyId),
      calculateRiskControl(strategyId),
      calculateStability(strategyId),
      calculateExecutionQuality(strategyId),
      calculateMarketAdaptability(strategyId),
    ])

  // 计算加权综合评分
  const overallScore = Math.round(
    profitability.score * DIMENSION_WEIGHTS.profitability +
      riskControl.score * DIMENSION_WEIGHTS.riskControl +
      stability.score * DIMENSION_WEIGHTS.stability +
      executionQuality.score * DIMENSION_WEIGHTS.executionQuality +
      marketAdaptability.score * DIMENSION_WEIGHTS.marketAdaptability
  )

  const level = getHealthLevel(overallScore)
  const { trend, trendValue } = await calculateTrend(strategyId, overallScore)

  return {
    overallScore,
    level,
    trend,
    trendValue,
    dimensions: {
      profitability,
      riskControl,
      stability,
      executionQuality,
      marketAdaptability,
    },
  }
}

/**
 * 保存健康评分到数据库
 */
export async function saveHealthScore(strategyId: string, result: HealthScoreResult): Promise<void> {
  const { overallScore, level, trend, trendValue, dimensions } = result

  // 更新或创建健康评分记录
  await prisma.strategyHealthScore.upsert({
    where: { strategyId },
    create: {
      strategyId,
      overallScore,
      level,
      trend,
      trendValue,
      profitability: dimensions.profitability.score,
      riskControl: dimensions.riskControl.score,
      stability: dimensions.stability.score,
      executionQuality: dimensions.executionQuality.score,
      marketAdaptability: dimensions.marketAdaptability.score,
      dimensionDetails: dimensions as unknown as Prisma.InputJsonValue,
      nextUpdateAt: new Date(Date.now() + 60 * 60 * 1000), // 1小时后更新
    },
    update: {
      overallScore,
      level,
      trend,
      trendValue,
      profitability: dimensions.profitability.score,
      riskControl: dimensions.riskControl.score,
      stability: dimensions.stability.score,
      executionQuality: dimensions.executionQuality.score,
      marketAdaptability: dimensions.marketAdaptability.score,
      dimensionDetails: dimensions as unknown as Prisma.InputJsonValue,
      calculatedAt: new Date(),
      nextUpdateAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  })

  // 保存历史记录
  await prisma.healthScoreHistory.create({
    data: {
      strategyId,
      overallScore,
      level,
      profitability: dimensions.profitability.score,
      riskControl: dimensions.riskControl.score,
      stability: dimensions.stability.score,
      executionQuality: dimensions.executionQuality.score,
      marketAdaptability: dimensions.marketAdaptability.score,
    },
  })
}

/**
 * 获取策略健康评分
 */
export async function getHealthScore(strategyId: string) {
  const existing = await prisma.strategyHealthScore.findUnique({
    where: { strategyId },
  })

  // 如果不存在或已过期，重新计算
  if (!existing || (existing.nextUpdateAt && existing.nextUpdateAt < new Date())) {
    const result = await calculateHealthScore(strategyId)
    await saveHealthScore(strategyId, result)
    return result
  }

  // 返回缓存的评分
  return {
    overallScore: existing.overallScore,
    level: existing.level,
    trend: existing.trend,
    trendValue: Number(existing.trendValue),
    dimensions: existing.dimensionDetails as unknown as HealthScoreResult['dimensions'],
  }
}

/**
 * 批量获取多个策略的健康评分
 */
export async function getHealthScores(strategyIds: string[]) {
  const results: Record<string, HealthScoreResult> = {}

  await Promise.all(
    strategyIds.map(async (id) => {
      results[id] = await getHealthScore(id)
    })
  )

  return results
}

/**
 * 获取健康评分历史趋势
 */
export async function getHealthScoreTrend(strategyId: string, days: number = 30) {
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

  const history = await prisma.healthScoreHistory.findMany({
    where: {
      strategyId,
      recordedAt: { gte: startDate },
    },
    orderBy: { recordedAt: 'asc' },
    select: {
      overallScore: true,
      level: true,
      recordedAt: true,
    },
  })

  return history.map((h) => ({
    score: h.overallScore,
    level: h.level,
    timestamp: h.recordedAt.getTime(),
  }))
}
