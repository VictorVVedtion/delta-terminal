/**
 * Health Score Types - Unit Tests
 * S74: 策略健康评分系统
 */

import { describe, expect, it } from 'vitest'

import {
  calculateOverallScore,
  calculateTrend,
  formatScore,
  formatTrend,
  generateMockDimensionScores,
  generateMockHealthScore,
  generateMockTrendData,
  getHealthConfig,
  getHealthLevel,
  HEALTH_DIMENSIONS,
  HEALTH_LEVEL_CONFIG,
  type DimensionScore,
  type HealthDimension,
} from '../health-score'

describe('health-score types', () => {
  describe('getHealthLevel', () => {
    it('应该返回 healthy 级别 (80-100)', () => {
      expect(getHealthLevel(80)).toBe('healthy')
      expect(getHealthLevel(90)).toBe('healthy')
      expect(getHealthLevel(100)).toBe('healthy')
    })

    it('应该返回 normal 级别 (60-79)', () => {
      expect(getHealthLevel(60)).toBe('normal')
      expect(getHealthLevel(70)).toBe('normal')
      expect(getHealthLevel(79)).toBe('normal')
    })

    it('应该返回 warning 级别 (40-59)', () => {
      expect(getHealthLevel(40)).toBe('warning')
      expect(getHealthLevel(50)).toBe('warning')
      expect(getHealthLevel(59)).toBe('warning')
    })

    it('应该返回 danger 级别 (0-39)', () => {
      expect(getHealthLevel(0)).toBe('danger')
      expect(getHealthLevel(20)).toBe('danger')
      expect(getHealthLevel(39)).toBe('danger')
    })
  })

  describe('getHealthConfig', () => {
    it('应该返回正确的配置', () => {
      const healthyConfig = getHealthConfig(85)
      expect(healthyConfig.label).toBe('健康')
      expect(healthyConfig.color).toBe('#22c55e')

      const dangerConfig = getHealthConfig(30)
      expect(dangerConfig.label).toBe('危险')
      expect(dangerConfig.color).toBe('#ef4444')
    })
  })

  describe('HEALTH_DIMENSIONS', () => {
    it('应该有 5 个维度', () => {
      expect(HEALTH_DIMENSIONS).toHaveLength(5)
    })

    it('权重总和应该等于 1', () => {
      const totalWeight = HEALTH_DIMENSIONS.reduce((sum, dim) => sum + dim.weight, 0)
      expect(totalWeight).toBe(1)
    })

    it('应该包含所有必要的维度', () => {
      const keys = HEALTH_DIMENSIONS.map((d) => d.key)
      expect(keys).toContain('profitability')
      expect(keys).toContain('riskControl')
      expect(keys).toContain('stability')
      expect(keys).toContain('executionQuality')
      expect(keys).toContain('marketAdaptability')
    })

    it('每个维度应该有指标', () => {
      HEALTH_DIMENSIONS.forEach((dim) => {
        expect(dim.indicators.length).toBeGreaterThan(0)
      })
    })
  })

  describe('calculateOverallScore', () => {
    it('应该根据权重计算综合评分', () => {
      const dimensions: DimensionScore[] = [
        { dimension: 'profitability', score: 80, trend: 'stable', trendValue: 0, indicators: [] },
        { dimension: 'riskControl', score: 80, trend: 'stable', trendValue: 0, indicators: [] },
        { dimension: 'stability', score: 80, trend: 'stable', trendValue: 0, indicators: [] },
        { dimension: 'executionQuality', score: 80, trend: 'stable', trendValue: 0, indicators: [] },
        { dimension: 'marketAdaptability', score: 80, trend: 'stable', trendValue: 0, indicators: [] },
      ]

      // 所有维度都是 80 分，综合评分也应该是 80
      expect(calculateOverallScore(dimensions)).toBe(80)
    })

    it('应该正确应用不同权重', () => {
      const dimensions: DimensionScore[] = [
        { dimension: 'profitability', score: 100, trend: 'stable', trendValue: 0, indicators: [] }, // 30%
        { dimension: 'riskControl', score: 100, trend: 'stable', trendValue: 0, indicators: [] }, // 25%
        { dimension: 'stability', score: 0, trend: 'stable', trendValue: 0, indicators: [] }, // 20%
        { dimension: 'executionQuality', score: 0, trend: 'stable', trendValue: 0, indicators: [] }, // 15%
        { dimension: 'marketAdaptability', score: 0, trend: 'stable', trendValue: 0, indicators: [] }, // 10%
      ]

      // 100*0.3 + 100*0.25 + 0 + 0 + 0 = 55
      expect(calculateOverallScore(dimensions)).toBe(55)
    })

    it('空数组应该返回 0', () => {
      expect(calculateOverallScore([])).toBe(0)
    })
  })

  describe('calculateTrend', () => {
    it('应该检测上升趋势', () => {
      const result = calculateTrend(80, 70)
      expect(result.trend).toBe('up')
      expect(result.value).toBe(10)
    })

    it('应该检测下降趋势', () => {
      const result = calculateTrend(60, 70)
      expect(result.trend).toBe('down')
      expect(result.value).toBe(-10)
    })

    it('应该检测稳定趋势 (±2 分内)', () => {
      const result1 = calculateTrend(80, 79)
      expect(result1.trend).toBe('stable')

      const result2 = calculateTrend(80, 81)
      expect(result2.trend).toBe('stable')

      const result3 = calculateTrend(80, 80)
      expect(result3.trend).toBe('stable')
    })
  })

  describe('formatScore', () => {
    it('应该格式化评分为整数字符串', () => {
      expect(formatScore(85.7)).toBe('86')
      expect(formatScore(75.3)).toBe('75')
      expect(formatScore(100)).toBe('100')
    })
  })

  describe('formatTrend', () => {
    it('应该格式化上升趋势', () => {
      expect(formatTrend('up', 5.2)).toBe('↑ +5.2')
    })

    it('应该格式化下降趋势', () => {
      expect(formatTrend('down', -3.8)).toBe('↓ -3.8')
    })

    it('应该格式化稳定趋势', () => {
      expect(formatTrend('stable', 0)).toBe('→ 0')
    })
  })

  describe('HEALTH_LEVEL_CONFIG', () => {
    it('应该有 4 个级别', () => {
      expect(Object.keys(HEALTH_LEVEL_CONFIG)).toHaveLength(4)
    })

    it('每个级别应该有正确的分数范围', () => {
      expect(HEALTH_LEVEL_CONFIG.healthy.min).toBe(80)
      expect(HEALTH_LEVEL_CONFIG.healthy.max).toBe(100)

      expect(HEALTH_LEVEL_CONFIG.normal.min).toBe(60)
      expect(HEALTH_LEVEL_CONFIG.normal.max).toBe(79)

      expect(HEALTH_LEVEL_CONFIG.warning.min).toBe(40)
      expect(HEALTH_LEVEL_CONFIG.warning.max).toBe(59)

      expect(HEALTH_LEVEL_CONFIG.danger.min).toBe(0)
      expect(HEALTH_LEVEL_CONFIG.danger.max).toBe(39)
    })
  })
})

describe('mock data generators', () => {
  describe('generateMockDimensionScores', () => {
    it('应该生成 5 个维度的评分', () => {
      const scores = generateMockDimensionScores()
      expect(scores).toHaveLength(5)
    })

    it('每个维度评分应该在 60-100 之间', () => {
      const scores = generateMockDimensionScores()
      scores.forEach((s) => {
        expect(s.score).toBeGreaterThanOrEqual(60)
        expect(s.score).toBeLessThanOrEqual(100)
      })
    })

    it('应该包含趋势信息', () => {
      const scores = generateMockDimensionScores()
      scores.forEach((s) => {
        expect(['up', 'down', 'stable']).toContain(s.trend)
        expect(typeof s.trendValue).toBe('number')
      })
    })

    it('应该包含指标信息', () => {
      const scores = generateMockDimensionScores()
      scores.forEach((s) => {
        expect(s.indicators.length).toBeGreaterThan(0)
        s.indicators.forEach((ind) => {
          expect(ind).toHaveProperty('name')
          expect(ind).toHaveProperty('score')
          expect(['good', 'normal', 'poor']).toContain(ind.status)
        })
      })
    })
  })

  describe('generateMockHealthScore', () => {
    it('应该生成完整的健康评分数据', () => {
      const score = generateMockHealthScore('test-id', 'Test Strategy')

      expect(score.strategyId).toBe('test-id')
      expect(score.strategyName).toBe('Test Strategy')
      expect(score.overallScore).toBeGreaterThanOrEqual(0)
      expect(score.overallScore).toBeLessThanOrEqual(100)
      expect(['healthy', 'normal', 'warning', 'danger']).toContain(score.level)
      expect(['up', 'down', 'stable']).toContain(score.trend)
      expect(score.dimensions).toHaveLength(5)
      expect(score.updatedAt).toBeLessThanOrEqual(Date.now())
      expect(score.nextUpdateAt).toBeGreaterThan(Date.now())
    })
  })

  describe('generateMockTrendData', () => {
    it('应该生成 7 天趋势数据', () => {
      const trend = generateMockTrendData('test-id', '7d')

      expect(trend.strategyId).toBe('test-id')
      expect(trend.period).toBe('7d')
      expect(trend.history).toHaveLength(7)
    })

    it('应该生成 30 天趋势数据', () => {
      const trend = generateMockTrendData('test-id', '30d')

      expect(trend.period).toBe('30d')
      expect(trend.history).toHaveLength(30)
    })

    it('应该生成 90 天趋势数据', () => {
      const trend = generateMockTrendData('test-id', '90d')

      expect(trend.period).toBe('90d')
      expect(trend.history).toHaveLength(90)
    })

    it('应该包含正确的统计数据', () => {
      const trend = generateMockTrendData('test-id', '7d')

      expect(trend.averageScore).toBeGreaterThanOrEqual(30)
      expect(trend.averageScore).toBeLessThanOrEqual(100)
      expect(trend.maxScore).toBeGreaterThanOrEqual(trend.minScore)
      expect(trend.maxScore).toBeGreaterThanOrEqual(trend.averageScore)
    })

    it('历史记录应该按时间顺序排列', () => {
      const trend = generateMockTrendData('test-id', '7d')

      for (let i = 1; i < trend.history.length; i++) {
        expect(trend.history[i].timestamp).toBeGreaterThan(trend.history[i - 1].timestamp)
      }
    })
  })
})
