/**
 * Health Score Store - 策略健康评分状态管理
 * S74: 策略健康评分系统
 */

import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

import {
  calculateOverallScore,
  calculateTrend,
  DEFAULT_HEALTH_ALERT_CONFIG,
  getHealthLevel,
  HEALTH_DIMENSIONS,
  type DimensionScore,
  type HealthAlert,
  type HealthAlertConfig,
  type HealthDimension,
  type HealthScoreHistory,
  type HealthScoreTrend,
  type StrategyHealthScore,
} from '@/types/health-score'

// =============================================================================
// Types
// =============================================================================

interface HealthScoreState {
  /** 策略健康评分数据 (key: strategyId) */
  scores: Record<string, StrategyHealthScore>
  /** 健康评分历史趋势 (key: strategyId) */
  trends: Record<string, HealthScoreTrend>
  /** 告警配置 (全局) */
  alertConfig: HealthAlertConfig
  /** 告警列表 */
  alerts: HealthAlert[]
  /** 是否正在加载 */
  loading: boolean
  /** 错误信息 */
  error: string | null

  // Actions
  setScore: (strategyId: string, score: StrategyHealthScore) => void
  setScores: (scores: StrategyHealthScore[]) => void
  updateDimensionScore: (strategyId: string, dimension: HealthDimension, score: number) => void
  setTrend: (strategyId: string, trend: HealthScoreTrend) => void
  setAlertConfig: (config: Partial<HealthAlertConfig>) => void
  addAlert: (alert: HealthAlert) => void
  markAlertRead: (alertId: string) => void
  markAlertResolved: (alertId: string) => void
  clearAlerts: () => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  refreshScore: (strategyId: string) => void

  // Selectors
  getScore: (strategyId: string) => StrategyHealthScore | undefined
  getTrend: (strategyId: string) => HealthScoreTrend | undefined
  getUnreadAlertCount: () => number
  getAllScores: () => StrategyHealthScore[]
}

// =============================================================================
// Mock Data Generator (for development)
// =============================================================================

function generateMockDimensionScores(): DimensionScore[] {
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

function generateMockHealthScore(strategyId: string, strategyName: string): StrategyHealthScore {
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

function generateMockTrendData(strategyId: string, period: '7d' | '30d' | '90d'): HealthScoreTrend {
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

// =============================================================================
// Store
// =============================================================================

export const useHealthScoreStore = create<HealthScoreState>()(
  devtools(
    persist(
      (set, get) => ({
        scores: {},
        trends: {},
        alertConfig: DEFAULT_HEALTH_ALERT_CONFIG,
        alerts: [],
        loading: false,
        error: null,

        setScore: (strategyId, score) => {
          set(
            (state) => ({
              scores: { ...state.scores, [strategyId]: score },
            }),
            false,
            'healthScore/setScore'
          )

          // Check for alerts
          const { alertConfig, addAlert } = get()
          if (alertConfig.enabled && score.overallScore < alertConfig.threshold) {
            const affectedDimensions = score.dimensions
              .filter((d) => d.score < 60)
              .map((d) => d.dimension)

            addAlert({
              id: `alert-${Date.now()}`,
              strategyId: score.strategyId,
              strategyName: score.strategyName,
              score: score.overallScore,
              threshold: alertConfig.threshold,
              reason: `健康评分低于阈值 (${score.overallScore} < ${alertConfig.threshold})`,
              affectedDimensions,
              severity:
                score.overallScore < 40
                  ? 'high'
                  : score.overallScore < 50
                    ? 'medium'
                    : 'low',
              triggeredAt: Date.now(),
              read: false,
              resolved: false,
            })
          }
        },

        setScores: (scores) => {
          const scoresMap: Record<string, StrategyHealthScore> = {}
          scores.forEach((score) => {
            scoresMap[score.strategyId] = score
          })
          set({ scores: scoresMap }, false, 'healthScore/setScores')
        },

        updateDimensionScore: (strategyId, dimension, score) => {
          set(
            (state) => {
              const currentScore = state.scores[strategyId]
              if (!currentScore) return state

              const updatedDimensions = currentScore.dimensions.map((d) =>
                d.dimension === dimension ? { ...d, score } : d
              )
              const newOverallScore = calculateOverallScore(updatedDimensions)

              return {
                scores: {
                  ...state.scores,
                  [strategyId]: {
                    ...currentScore,
                    dimensions: updatedDimensions,
                    overallScore: newOverallScore,
                    level: getHealthLevel(newOverallScore),
                    updatedAt: Date.now(),
                  },
                },
              }
            },
            false,
            'healthScore/updateDimensionScore'
          )
        },

        setTrend: (strategyId, trend) => {
          set(
            (state) => ({
              trends: { ...state.trends, [strategyId]: trend },
            }),
            false,
            'healthScore/setTrend'
          )
        },

        setAlertConfig: (config) => {
          set(
            (state) => ({
              alertConfig: { ...state.alertConfig, ...config },
            }),
            false,
            'healthScore/setAlertConfig'
          )
        },

        addAlert: (alert) => {
          set(
            (state) => ({
              alerts: [alert, ...state.alerts].slice(0, 100), // Keep last 100 alerts
            }),
            false,
            'healthScore/addAlert'
          )
        },

        markAlertRead: (alertId) => {
          set(
            (state) => ({
              alerts: state.alerts.map((a) =>
                a.id === alertId ? { ...a, read: true } : a
              ),
            }),
            false,
            'healthScore/markAlertRead'
          )
        },

        markAlertResolved: (alertId) => {
          set(
            (state) => ({
              alerts: state.alerts.map((a) =>
                a.id === alertId ? { ...a, resolved: true } : a
              ),
            }),
            false,
            'healthScore/markAlertResolved'
          )
        },

        clearAlerts: () => {
          set({ alerts: [] }, false, 'healthScore/clearAlerts')
        },

        setLoading: (loading) => {
          set({ loading }, false, 'healthScore/setLoading')
        },

        setError: (error) => {
          set({ error }, false, 'healthScore/setError')
        },

        refreshScore: (strategyId) => {
          // In production, this would call an API
          // For now, generate mock data
          const currentScore = get().scores[strategyId]
          if (currentScore) {
            const newScore = generateMockHealthScore(strategyId, currentScore.strategyName)
            get().setScore(strategyId, newScore)
          }
        },

        // Selectors
        getScore: (strategyId) => {
          return get().scores[strategyId]
        },

        getTrend: (strategyId) => {
          return get().trends[strategyId]
        },

        getUnreadAlertCount: () => {
          return get().alerts.filter((a) => !a.read).length
        },

        getAllScores: () => {
          return Object.values(get().scores)
        },
      }),
      {
        name: 'delta-health-score',
        partialize: (state) => ({
          alertConfig: state.alertConfig,
          // Don't persist scores and trends, they should be fetched fresh
        }),
      }
    ),
    { name: 'HealthScoreStore' }
  )
)

// =============================================================================
// Hooks
// =============================================================================

/**
 * Hook to initialize health scores for strategies
 * Call this when the strategies page loads
 */
export function useInitHealthScores(strategies: Array<{ id: string; name: string }>) {
  const { scores, setScore, setTrend } = useHealthScoreStore()

  // Initialize scores for strategies that don't have one
  strategies.forEach((strategy) => {
    if (!scores[strategy.id]) {
      const score = generateMockHealthScore(strategy.id, strategy.name)
      setScore(strategy.id, score)
      setTrend(strategy.id, generateMockTrendData(strategy.id, '30d'))
    }
  })
}

// =============================================================================
// Selectors
// =============================================================================

export const selectHealthScore = (strategyId: string) => (state: HealthScoreState) =>
  state.scores[strategyId]

export const selectHealthTrend = (strategyId: string) => (state: HealthScoreState) =>
  state.trends[strategyId]

export const selectAlertConfig = (state: HealthScoreState) => state.alertConfig

export const selectUnreadAlerts = (state: HealthScoreState) =>
  state.alerts.filter((a) => !a.read)

export const selectAllScores = (state: HealthScoreState) => Object.values(state.scores)
