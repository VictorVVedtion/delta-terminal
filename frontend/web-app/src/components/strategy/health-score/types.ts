/**
 * S74 Strategy Health Score Types
 */

export interface DimensionScore {
  score: number // 0-100
  weight: number // 0-1
  metrics: Record<string, number>
}

export interface StrategyHealthScore {
  strategyId: string
  overallScore: number // 0-100
  trend?: 'up' | 'down' | 'stable'
  trendValue?: number
  dimensions: {
    profitability: DimensionScore
    riskControl: DimensionScore
    stability: DimensionScore
    executionQuality: DimensionScore
    marketAdaptability: DimensionScore
  }
  suggestions: HealthSuggestion[]
  calculatedAt: Date | string
}

export interface HealthSuggestion {
  dimension: string
  priority: 'high' | 'medium' | 'low'
  title: string
  description: string
  expectedImprovement: string
}

export interface HealthScoreHistoryItem {
  date: string
  overallScore: number
  profitability: number
  riskControl: number
  stability: number
  executionQuality: number
  marketAdaptability: number
}

// Dimension name mappings
export const DIMENSION_NAMES: Record<keyof StrategyHealthScore['dimensions'], string> = {
  profitability: '盈利能力',
  riskControl: '风险控制',
  stability: '策略稳定性',
  executionQuality: '执行质量',
  marketAdaptability: '市场适应性',
}

// Dimension weights
export const DIMENSION_WEIGHTS: Record<keyof StrategyHealthScore['dimensions'], number> = {
  profitability: 0.3,
  riskControl: 0.25,
  stability: 0.2,
  executionQuality: 0.15,
  marketAdaptability: 0.1,
}

// Score color thresholds
export function getScoreColor(score: number): string {
  if (score >= 80) return 'text-emerald-500'
  if (score >= 60) return 'text-yellow-500'
  if (score >= 40) return 'text-orange-500'
  return 'text-red-500'
}

export function getScoreBgColor(score: number): string {
  if (score >= 80) return 'bg-emerald-500'
  if (score >= 60) return 'bg-yellow-500'
  if (score >= 40) return 'bg-orange-500'
  return 'bg-red-500'
}

export function getScoreLabel(score: number): string {
  if (score >= 80) return '健康'
  if (score >= 60) return '一般'
  if (score >= 40) return '警告'
  return '危险'
}
