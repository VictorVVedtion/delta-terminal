/**
 * Strategy Health Score Types
 * S74: 策略健康评分系统
 *
 * 五维度评分体系:
 * - 盈利能力 (30%): 夏普比率、收益回撤比、胜率
 * - 风险控制 (25%): 最大回撤、波动率、VaR
 * - 策略稳定性 (20%): 收益一致性、参数敏感度
 * - 执行质量 (15%): 滑点、成交率、延迟
 * - 市场适应性 (10%): 不同行情表现、相关性
 */

// =============================================================================
// Health Score Level
// =============================================================================

/** 健康状态级别 */
export type HealthLevel = 'healthy' | 'normal' | 'warning' | 'danger'

/** 健康状态配置 */
export const HEALTH_LEVEL_CONFIG: Record<
  HealthLevel,
  { min: number; max: number; color: string; label: string; bgColor: string }
> = {
  healthy: { min: 80, max: 100, color: '#22c55e', label: '健康', bgColor: 'bg-green-500' },
  normal: { min: 60, max: 79, color: '#eab308', label: '一般', bgColor: 'bg-yellow-500' },
  warning: { min: 40, max: 59, color: '#f97316', label: '警告', bgColor: 'bg-orange-500' },
  danger: { min: 0, max: 39, color: '#ef4444', label: '危险', bgColor: 'bg-red-500' },
}

/** 根据分数获取健康级别 */
export function getHealthLevel(score: number): HealthLevel {
  if (score >= 80) return 'healthy'
  if (score >= 60) return 'normal'
  if (score >= 40) return 'warning'
  return 'danger'
}

/** 根据分数获取配置 */
export function getHealthConfig(score: number) {
  return HEALTH_LEVEL_CONFIG[getHealthLevel(score)]
}

// =============================================================================
// Health Dimensions
// =============================================================================

/** 健康评分维度类型 */
export type HealthDimension =
  | 'profitability'   // 盈利能力
  | 'riskControl'     // 风险控制
  | 'stability'       // 策略稳定性
  | 'executionQuality' // 执行质量
  | 'marketAdaptability' // 市场适应性

/** 维度配置 */
export interface DimensionConfig {
  key: HealthDimension
  label: string
  weight: number
  description: string
  indicators: string[]
  color: string
}

/** 五维度配置 */
export const HEALTH_DIMENSIONS: DimensionConfig[] = [
  {
    key: 'profitability',
    label: '盈利能力',
    weight: 0.30,
    description: '衡量策略的盈利表现',
    indicators: ['夏普比率', '收益回撤比', '胜率'],
    color: '#3b82f6', // blue
  },
  {
    key: 'riskControl',
    label: '风险控制',
    weight: 0.25,
    description: '衡量策略的风险管理能力',
    indicators: ['最大回撤', '波动率', 'VaR'],
    color: '#ef4444', // red
  },
  {
    key: 'stability',
    label: '策略稳定性',
    weight: 0.20,
    description: '衡量策略收益的稳定程度',
    indicators: ['收益一致性', '参数敏感度'],
    color: '#22c55e', // green
  },
  {
    key: 'executionQuality',
    label: '执行质量',
    weight: 0.15,
    description: '衡量策略的执行效率',
    indicators: ['滑点', '成交率', '延迟'],
    color: '#a855f7', // purple
  },
  {
    key: 'marketAdaptability',
    label: '市场适应性',
    weight: 0.10,
    description: '衡量策略对不同市场环境的适应能力',
    indicators: ['不同行情表现', '相关性'],
    color: '#f59e0b', // amber
  },
]

/** 维度评分详情 */
export interface DimensionScore {
  dimension: HealthDimension
  score: number // 0-100
  trend: 'up' | 'down' | 'stable'
  trendValue: number // 与上周相比变化值
  indicators: IndicatorScore[]
}

/** 单个指标评分 */
export interface IndicatorScore {
  name: string
  value: number | string
  score: number // 0-100
  benchmark?: number | string // 基准值
  status: 'good' | 'normal' | 'poor'
}

// =============================================================================
// Health Score Data
// =============================================================================

/** 策略健康评分数据 */
export interface StrategyHealthScore {
  /** 策略 ID */
  strategyId: string
  /** 策略名称 */
  strategyName: string
  /** 综合健康评分 (0-100) */
  overallScore: number
  /** 健康级别 */
  level: HealthLevel
  /** 趋势方向 */
  trend: 'up' | 'down' | 'stable'
  /** 趋势变化值 (与上周相比) */
  trendValue: number
  /** 各维度评分 */
  dimensions: DimensionScore[]
  /** 最后更新时间 */
  updatedAt: number
  /** 下次更新时间 (每小时整点) */
  nextUpdateAt: number
}

/** 健康评分历史记录 */
export interface HealthScoreHistory {
  /** 时间戳 */
  timestamp: number
  /** 综合评分 */
  overallScore: number
  /** 各维度评分 */
  dimensions: Record<HealthDimension, number>
  /** 关键事件 (如参数调整、市场异常) */
  event?: {
    type: 'parameter_change' | 'market_anomaly' | 'alert' | 'optimization'
    description: string
  }
}

/** 健康评分趋势数据 (用于图表) */
export interface HealthScoreTrend {
  strategyId: string
  /** 时间范围 */
  period: '7d' | '30d' | '90d'
  /** 历史记录 */
  history: HealthScoreHistory[]
  /** 平均分 */
  averageScore: number
  /** 最高分 */
  maxScore: number
  /** 最低分 */
  minScore: number
}

// =============================================================================
// Health Alert
// =============================================================================

/** 健康告警配置 */
export interface HealthAlertConfig {
  /** 是否启用告警 */
  enabled: boolean
  /** 告警阈值 (默认 60) */
  threshold: number
  /** 通知渠道 */
  channels: {
    app: boolean
    email: boolean
    telegram?: boolean
  }
}

/** 健康告警记录 */
export interface HealthAlert {
  id: string
  strategyId: string
  strategyName: string
  /** 触发时评分 */
  score: number
  /** 告警阈值 */
  threshold: number
  /** 下降原因摘要 */
  reason: string
  /** 影响的维度 */
  affectedDimensions: HealthDimension[]
  /** 告警级别 */
  severity: 'low' | 'medium' | 'high'
  /** 触发时间 */
  triggeredAt: number
  /** 是否已读 */
  read: boolean
  /** 是否已处理 */
  resolved: boolean
}

// =============================================================================
// Multi-Strategy Comparison
// =============================================================================

/** 多策略对比数据 (雷达图用) */
export interface StrategyComparisonData {
  strategies: Array<{
    id: string
    name: string
    color: string
    scores: Record<HealthDimension, number>
  }>
}

// =============================================================================
// Calculation Helpers
// =============================================================================

/**
 * 计算综合健康评分
 * 综合评分 = Σ(维度评分 × 权重)
 */
export function calculateOverallScore(dimensions: DimensionScore[]): number {
  let totalScore = 0
  let totalWeight = 0

  for (const dim of dimensions) {
    const config = HEALTH_DIMENSIONS.find((d) => d.key === dim.dimension)
    if (config) {
      totalScore += dim.score * config.weight
      totalWeight += config.weight
    }
  }

  // 归一化 (确保权重和为 1)
  return Math.round(totalWeight > 0 ? totalScore / totalWeight : 0)
}

/**
 * 计算趋势
 */
export function calculateTrend(
  current: number,
  previous: number
): { trend: 'up' | 'down' | 'stable'; value: number } {
  const diff = current - previous
  const threshold = 2 // 2分以内视为稳定

  if (Math.abs(diff) <= threshold) {
    return { trend: 'stable', value: diff }
  }
  return { trend: diff > 0 ? 'up' : 'down', value: diff }
}

/**
 * 格式化评分显示
 */
export function formatScore(score: number): string {
  return Math.round(score).toString()
}

/**
 * 格式化趋势显示
 */
export function formatTrend(trend: 'up' | 'down' | 'stable', value: number): string {
  const absValue = Math.abs(value).toFixed(1)
  switch (trend) {
    case 'up':
      return `↑ +${absValue}`
    case 'down':
      return `↓ -${absValue}`
    default:
      return '→ 0'
  }
}

// =============================================================================
// Default Values
// =============================================================================

/** 默认告警配置 */
export const DEFAULT_HEALTH_ALERT_CONFIG: HealthAlertConfig = {
  enabled: true,
  threshold: 60,
  channels: {
    app: true,
    email: false,
    telegram: false,
  },
}

// =============================================================================
// Mock Data Generators (for development)
// =============================================================================

/** 生成模拟维度评分 */
export function generateMockDimensionScores(): DimensionScore[] {
  return HEALTH_DIMENSIONS.map((dim) => {
    const score = Math.floor(Math.random() * 40) + 60 // 60-100
    const trendValue = Math.floor(Math.random() * 10) - 5 // -5 to +5
    return {
      dimension: dim.key,
      score,
      trend: trendValue > 2 ? 'up' : trendValue < -2 ? 'down' : 'stable',
      trendValue,
      indicators: dim.indicators.map((name) => ({
        name,
        value: Math.random() * 100,
        score: Math.floor(Math.random() * 40) + 60,
        status: Math.random() > 0.3 ? 'good' : Math.random() > 0.5 ? 'normal' : 'poor',
      })),
    }
  })
}

/** 生成模拟策略健康评分 */
export function generateMockHealthScore(strategyId: string, strategyName: string): StrategyHealthScore {
  const dimensions = generateMockDimensionScores()
  const overallScore = calculateOverallScore(dimensions)
  const previousScore = overallScore + Math.floor(Math.random() * 10) - 5
  const { trend, value } = calculateTrend(overallScore, previousScore)

  return {
    strategyId,
    strategyName,
    overallScore,
    level: getHealthLevel(overallScore),
    trend,
    trendValue: value,
    dimensions,
    updatedAt: Date.now(),
    nextUpdateAt: Date.now() + 3600000, // 1 hour later
  }
}

/** 生成模拟趋势数据 */
export function generateMockTrendData(
  strategyId: string,
  period: '7d' | '30d' | '90d' = '30d'
): HealthScoreTrend {
  const days = period === '7d' ? 7 : period === '30d' ? 30 : 90
  const history: HealthScoreHistory[] = []
  let baseScore = 75

  for (let i = days - 1; i >= 0; i--) {
    const timestamp = Date.now() - i * 24 * 60 * 60 * 1000
    const variation = Math.floor(Math.random() * 10) - 5
    baseScore = Math.max(30, Math.min(100, baseScore + variation))

    history.push({
      timestamp,
      overallScore: baseScore,
      dimensions: {
        profitability: baseScore + Math.floor(Math.random() * 10) - 5,
        riskControl: baseScore + Math.floor(Math.random() * 10) - 5,
        stability: baseScore + Math.floor(Math.random() * 10) - 5,
        executionQuality: baseScore + Math.floor(Math.random() * 10) - 5,
        marketAdaptability: baseScore + Math.floor(Math.random() * 10) - 5,
      },
      event:
        Math.random() > 0.9
          ? {
              type: 'parameter_change',
              description: '参数调整',
            }
          : undefined,
    })
  }

  const scores = history.map((h) => h.overallScore)
  return {
    strategyId,
    period,
    history,
    averageScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    maxScore: Math.max(...scores),
    minScore: Math.min(...scores),
  }
}
