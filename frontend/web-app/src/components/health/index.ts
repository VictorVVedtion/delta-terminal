/**
 * Health Components Index
 *
 * @module S74 策略健康评分
 * @module S76 性能衰退预警
 */

// Legacy components (S76 性能衰退预警)
export type { DecayWarningBannerProps } from './DecayWarningBanner'
export { DecayWarningBanner } from './DecayWarningBanner'
export type { DimensionBarProps } from './DimensionBar'
export { DimensionBar } from './DimensionBar'
export type { HealthScoreRingProps } from './HealthScoreRing'
export { HealthScoreRing } from './HealthScoreRing'
export type { StrategyHealthCardProps } from './StrategyHealthCard'
export { StrategyHealthCard } from './StrategyHealthCard'

// S74 策略健康评分 - Gauge & Indicators
export {
  HealthScoreGauge,
  HealthScoreBadge,
  HealthLevelIndicator,
  type HealthScoreGaugeProps,
  type HealthScoreBadgeProps,
  type HealthLevelIndicatorProps,
} from './HealthScoreGauge'

// S74 策略健康评分 - Radar Chart
export {
  HealthRadarChart,
  MultiStrategyRadarChart,
  DimensionScoreList,
  type HealthRadarChartProps,
  type MultiStrategyRadarChartProps,
  type DimensionScoreListProps,
} from './HealthRadarChart'

// S74 策略健康评分 - Trend Chart
export {
  HealthTrendChart,
  HealthSparkline,
  type HealthTrendChartProps,
  type HealthSparklineProps,
} from './HealthTrendChart'

// S74 策略健康评分 - Cards
export {
  HealthScoreCard,
  MiniHealthScoreCard,
  HealthScoreSummary,
  type HealthScoreCardProps,
  type MiniHealthScoreCardProps,
  type HealthScoreSummaryProps,
} from './HealthScoreCard'
