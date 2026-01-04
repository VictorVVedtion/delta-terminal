/**
 * Score Calculator - S07 综合评分计算引擎
 *
 * 计算多因子策略的加权综合评分
 */

import type {
  FactorCondition,
  ConditionGroup,
  ConditionOperator,
  FactorScore,
  CompositeScore,
} from '@delta/common-types'

// =============================================================================
// Types
// =============================================================================

/** 市场数据快照 */
export interface MarketDataSnapshot {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
  // 技术指标值
  indicators: Record<string, number | { value: number; signal?: number }>
}

/** 因子评估结果 */
interface FactorEvaluation {
  satisfied: boolean
  value?: number
}

// =============================================================================
// Indicator Evaluation Functions
// =============================================================================

/**
 * 评估单个因子条件
 */
function evaluateFactor(
  condition: FactorCondition,
  marketData: MarketDataSnapshot
): FactorEvaluation {
  const indicatorKey = condition.type.toLowerCase()
  const indicatorData = marketData.indicators[indicatorKey]

  if (indicatorData === undefined) {
    return { satisfied: false }
  }

  const value = typeof indicatorData === 'number' ? indicatorData : indicatorData.value

  // 交叉类操作符需要特殊处理
  if (condition.threshold === 'cross') {
    return evaluateCrossCondition(condition.operator, indicatorData, marketData)
  }

  const threshold = condition.threshold as number

  switch (condition.operator) {
    case '>':
      return { satisfied: value > threshold, value }
    case '<':
      return { satisfied: value < threshold, value }
    case '>=':
      return { satisfied: value >= threshold, value }
    case '<=':
      return { satisfied: value <= threshold, value }
    case '=':
      return { satisfied: Math.abs(value - threshold) < 0.001, value }
    default:
      return { satisfied: false, value }
  }
}

/**
 * 评估交叉类条件
 */
function evaluateCrossCondition(
  operator: ConditionOperator,
  indicatorData: number | { value: number; signal?: number },
  _marketData: MarketDataSnapshot
): FactorEvaluation {
  // 交叉类条件需要前一根K线的数据来判断
  // 这里简化处理，实际实现需要访问历史数据
  if (typeof indicatorData !== 'object' || !indicatorData.signal) {
    return { satisfied: false }
  }

  const { value, signal } = indicatorData

  switch (operator) {
    case 'CROSS_UP':
      // 金叉: 快线从下方穿越慢线
      return { satisfied: value > signal, value }
    case 'CROSS_DOWN':
      // 死叉: 快线从上方穿越慢线
      return { satisfied: value < signal, value }
    case 'BREAKOUT':
      // 向上突破
      return { satisfied: value > signal, value }
    case 'BREAKDOWN':
      // 向下突破
      return { satisfied: value < signal, value }
    default:
      return { satisfied: false }
  }
}

// =============================================================================
// Score Calculation
// =============================================================================

/**
 * 计算多因子综合评分
 *
 * @param factors - 因子条件列表
 * @param marketData - 市场数据快照
 * @param threshold - 触发阈值 (默认 70)
 * @returns 综合评分结果
 */
export function calculateScore(
  factors: FactorCondition[],
  marketData: MarketDataSnapshot,
  threshold: number = 70
): CompositeScore {
  const enabledFactors = factors.filter((f) => f.enabled && f.weight > 0)

  if (enabledFactors.length === 0) {
    return {
      totalScore: 0,
      triggered: false,
      threshold,
      factorScores: [],
      timestamp: Date.now(),
    }
  }

  // 计算总权重
  const totalWeight = enabledFactors.reduce((sum, f) => sum + f.weight, 0)

  // 评估每个因子
  const factorScores: FactorScore[] = []
  let weightedSum = 0

  for (const factor of enabledFactors) {
    const evaluation = evaluateFactor(factor, marketData)
    const signal = evaluation.satisfied ? 1 : 0
    const contribution = (signal * factor.weight / totalWeight) * 100

    weightedSum += signal * factor.weight

    factorScores.push({
      factorId: factor.id,
      type: factor.type,
      signal,
      weight: factor.weight,
      contribution,
      value: evaluation.value,
    })
  }

  // 计算综合评分 (0-100)
  const totalScore = totalWeight > 0 ? (weightedSum / totalWeight) * 100 : 0

  return {
    totalScore: Math.round(totalScore * 100) / 100,
    triggered: totalScore >= threshold,
    threshold,
    factorScores,
    timestamp: Date.now(),
  }
}

/**
 * 评估条件组 (支持嵌套的 AND/OR 逻辑)
 *
 * @param group - 条件组
 * @param marketData - 市场数据快照
 * @returns 是否满足条件组
 */
export function evaluateConditionGroup(
  group: ConditionGroup,
  marketData: MarketDataSnapshot
): boolean {
  if (group.children.length === 0) {
    return true
  }

  const results: boolean[] = []

  for (const child of group.children) {
    if ('logic' in child && 'children' in child) {
      // 递归评估嵌套组
      results.push(evaluateConditionGroup(child as ConditionGroup, marketData))
    } else {
      // 评估单个条件
      const condition = child as FactorCondition
      if (!condition.enabled) continue

      const evaluation = evaluateFactor(condition, marketData)
      results.push(evaluation.satisfied)
    }
  }

  if (results.length === 0) {
    return true
  }

  // 根据逻辑关系计算结果
  if (group.logic === 'AND') {
    return results.every((r) => r === true)
  } else {
    return results.some((r) => r === true)
  }
}

/**
 * 获取各因子对评分的贡献度排名
 */
export function getRankedContributions(
  factorScores: FactorScore[]
): FactorScore[] {
  return [...factorScores].sort((a, b) => b.contribution - a.contribution)
}

/**
 * 生成评分变化描述
 */
export function describeScoreChange(
  currentScore: number,
  previousScore: number
): {
  direction: 'up' | 'down' | 'stable'
  change: number
  description: string
} {
  const change = currentScore - previousScore

  if (Math.abs(change) < 0.5) {
    return { direction: 'stable', change: 0, description: '评分稳定' }
  }

  if (change > 0) {
    return {
      direction: 'up',
      change,
      description: `评分上升 ${change.toFixed(1)} 分`,
    }
  }

  return {
    direction: 'down',
    change: Math.abs(change),
    description: `评分下降 ${Math.abs(change).toFixed(1)} 分`,
  }
}

/**
 * 创建模拟市场数据 (用于测试和预览)
 */
export function createMockMarketData(): MarketDataSnapshot {
  return {
    timestamp: Date.now(),
    open: 100,
    high: 105,
    low: 98,
    close: 103,
    volume: 1000000,
    indicators: {
      ma: 101,
      ema: 102,
      macd: { value: 0.5, signal: 0.3 },
      adx: 25,
      rsi: 55,
      kdj: { value: 60, signal: 55 },
      cci: 50,
      williams: -40,
      boll: { value: 103, signal: 100 }, // value = price, signal = middle band
      atr: 2.5,
      obv: 50000,
      vol_ma: 800000,
    },
  }
}
