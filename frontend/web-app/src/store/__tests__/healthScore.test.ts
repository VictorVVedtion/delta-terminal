/**
 * Health Score Store - Unit Tests
 * S74: 策略健康评分系统
 */

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { generateMockHealthScore, generateMockTrendData } from '@/types/health-score'

import { useHealthScoreStore } from '../healthScore'

describe('healthScore store', () => {
  beforeEach(() => {
    // Reset store before each test
    const { result } = renderHook(() => useHealthScoreStore())
    act(() => {
      result.current.setScores([])
      result.current.clearAlerts()
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('setScore', () => {
    it('应该设置策略健康评分', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const mockScore = generateMockHealthScore('strategy-1', 'Test Strategy')

      act(() => {
        result.current.setScore('strategy-1', mockScore)
      })

      expect(result.current.scores['strategy-1']).toEqual(mockScore)
    })

    it('应该覆盖已有的评分', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const score1 = generateMockHealthScore('strategy-1', 'Test Strategy')
      const score2 = generateMockHealthScore('strategy-1', 'Updated Strategy')

      act(() => {
        result.current.setScore('strategy-1', score1)
        result.current.setScore('strategy-1', score2)
      })

      expect(result.current.scores['strategy-1'].strategyName).toBe('Updated Strategy')
    })
  })

  describe('setScores', () => {
    it('应该批量设置多个策略的健康评分', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const scores = [
        generateMockHealthScore('strategy-1', 'Strategy 1'),
        generateMockHealthScore('strategy-2', 'Strategy 2'),
        generateMockHealthScore('strategy-3', 'Strategy 3'),
      ]

      act(() => {
        result.current.setScores(scores)
      })

      expect(Object.keys(result.current.scores)).toHaveLength(3)
      expect(result.current.scores['strategy-1']).toBeDefined()
      expect(result.current.scores['strategy-2']).toBeDefined()
      expect(result.current.scores['strategy-3']).toBeDefined()
    })
  })

  describe('updateDimensionScore', () => {
    it('应该更新单个维度的评分', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const mockScore = generateMockHealthScore('strategy-1', 'Test Strategy')

      act(() => {
        result.current.setScore('strategy-1', mockScore)
        result.current.updateDimensionScore('strategy-1', 'profitability', 95)
      })

      const updatedScore = result.current.scores['strategy-1']
      const profitDim = updatedScore.dimensions.find((d) => d.dimension === 'profitability')
      expect(profitDim?.score).toBe(95)
    })

    it('应该重新计算综合评分', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const mockScore = generateMockHealthScore('strategy-1', 'Test Strategy')
      const originalOverall = mockScore.overallScore

      act(() => {
        result.current.setScore('strategy-1', mockScore)
        // 大幅提高盈利能力分数 (30% 权重)
        result.current.updateDimensionScore('strategy-1', 'profitability', 100)
      })

      // 综合评分应该变化
      expect(result.current.scores['strategy-1'].overallScore).not.toBe(originalOverall)
    })

    it('对不存在的策略不应该有影响', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      act(() => {
        result.current.updateDimensionScore('non-existent', 'profitability', 90)
      })

      expect(result.current.scores['non-existent']).toBeUndefined()
    })
  })

  describe('setTrend', () => {
    it('应该设置策略的趋势数据', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const trendData = generateMockTrendData('strategy-1', '30d')

      act(() => {
        result.current.setTrend('strategy-1', trendData)
      })

      expect(result.current.trends['strategy-1']).toEqual(trendData)
    })
  })

  describe('alert management', () => {
    it('当评分低于阈值时应该自动创建告警', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      // 确保告警启用
      act(() => {
        result.current.setAlertConfig({ enabled: true, threshold: 60 })
      })

      // 创建一个低分策略
      const lowScore = {
        ...generateMockHealthScore('strategy-1', 'Low Score Strategy'),
        overallScore: 45,
        level: 'warning' as const,
      }

      act(() => {
        result.current.setScore('strategy-1', lowScore)
      })

      expect(result.current.alerts.length).toBeGreaterThan(0)
      expect(result.current.alerts[0].strategyId).toBe('strategy-1')
    })

    it('应该标记告警为已读', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      act(() => {
        result.current.addAlert({
          id: 'alert-1',
          strategyId: 'strategy-1',
          strategyName: 'Test',
          score: 50,
          threshold: 60,
          reason: 'Test reason',
          affectedDimensions: ['profitability'],
          severity: 'medium',
          triggeredAt: Date.now(),
          read: false,
          resolved: false,
        })
      })

      expect(result.current.alerts[0].read).toBe(false)

      act(() => {
        result.current.markAlertRead('alert-1')
      })

      expect(result.current.alerts[0].read).toBe(true)
    })

    it('应该标记告警为已解决', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      act(() => {
        result.current.addAlert({
          id: 'alert-1',
          strategyId: 'strategy-1',
          strategyName: 'Test',
          score: 50,
          threshold: 60,
          reason: 'Test reason',
          affectedDimensions: ['profitability'],
          severity: 'medium',
          triggeredAt: Date.now(),
          read: false,
          resolved: false,
        })
      })

      act(() => {
        result.current.markAlertResolved('alert-1')
      })

      expect(result.current.alerts[0].resolved).toBe(true)
    })

    it('应该清除所有告警', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      act(() => {
        result.current.addAlert({
          id: 'alert-1',
          strategyId: 'strategy-1',
          strategyName: 'Test 1',
          score: 50,
          threshold: 60,
          reason: 'Test reason',
          affectedDimensions: ['profitability'],
          severity: 'medium',
          triggeredAt: Date.now(),
          read: false,
          resolved: false,
        })
        result.current.addAlert({
          id: 'alert-2',
          strategyId: 'strategy-2',
          strategyName: 'Test 2',
          score: 40,
          threshold: 60,
          reason: 'Test reason',
          affectedDimensions: ['riskControl'],
          severity: 'high',
          triggeredAt: Date.now(),
          read: false,
          resolved: false,
        })
      })

      expect(result.current.alerts.length).toBe(2)

      act(() => {
        result.current.clearAlerts()
      })

      expect(result.current.alerts.length).toBe(0)
    })
  })

  describe('setAlertConfig', () => {
    it('应该更新告警配置', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      act(() => {
        result.current.setAlertConfig({
          enabled: false,
          threshold: 50,
        })
      })

      expect(result.current.alertConfig.enabled).toBe(false)
      expect(result.current.alertConfig.threshold).toBe(50)
    })

    it('应该保留未修改的配置项', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const originalChannels = result.current.alertConfig.channels

      act(() => {
        result.current.setAlertConfig({ threshold: 70 })
      })

      expect(result.current.alertConfig.channels).toEqual(originalChannels)
    })
  })

  describe('selectors', () => {
    it('getScore 应该返回指定策略的评分', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const mockScore = generateMockHealthScore('strategy-1', 'Test Strategy')

      act(() => {
        result.current.setScore('strategy-1', mockScore)
      })

      expect(result.current.getScore('strategy-1')).toEqual(mockScore)
      expect(result.current.getScore('non-existent')).toBeUndefined()
    })

    it('getTrend 应该返回指定策略的趋势', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const trendData = generateMockTrendData('strategy-1', '30d')

      act(() => {
        result.current.setTrend('strategy-1', trendData)
      })

      expect(result.current.getTrend('strategy-1')).toEqual(trendData)
      expect(result.current.getTrend('non-existent')).toBeUndefined()
    })

    it('getUnreadAlertCount 应该返回未读告警数量', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      act(() => {
        result.current.addAlert({
          id: 'alert-1',
          strategyId: 'strategy-1',
          strategyName: 'Test 1',
          score: 50,
          threshold: 60,
          reason: 'Test reason',
          affectedDimensions: ['profitability'],
          severity: 'medium',
          triggeredAt: Date.now(),
          read: false,
          resolved: false,
        })
        result.current.addAlert({
          id: 'alert-2',
          strategyId: 'strategy-2',
          strategyName: 'Test 2',
          score: 40,
          threshold: 60,
          reason: 'Test reason',
          affectedDimensions: ['riskControl'],
          severity: 'high',
          triggeredAt: Date.now(),
          read: true, // 已读
          resolved: false,
        })
      })

      expect(result.current.getUnreadAlertCount()).toBe(1)
    })

    it('getAllScores 应该返回所有评分', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const scores = [
        generateMockHealthScore('strategy-1', 'Strategy 1'),
        generateMockHealthScore('strategy-2', 'Strategy 2'),
      ]

      act(() => {
        result.current.setScores(scores)
      })

      const allScores = result.current.getAllScores()
      expect(allScores).toHaveLength(2)
    })
  })

  describe('loading and error states', () => {
    it('应该设置加载状态', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      expect(result.current.loading).toBe(false)

      act(() => {
        result.current.setLoading(true)
      })

      expect(result.current.loading).toBe(true)

      act(() => {
        result.current.setLoading(false)
      })

      expect(result.current.loading).toBe(false)
    })

    it('应该设置错误状态', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      expect(result.current.error).toBeNull()

      act(() => {
        result.current.setError('Something went wrong')
      })

      expect(result.current.error).toBe('Something went wrong')

      act(() => {
        result.current.setError(null)
      })

      expect(result.current.error).toBeNull()
    })
  })

  describe('refreshScore', () => {
    it('应该刷新已有策略的评分', () => {
      const { result } = renderHook(() => useHealthScoreStore())
      const originalScore = generateMockHealthScore('strategy-1', 'Test Strategy')

      act(() => {
        result.current.setScore('strategy-1', originalScore)
      })

      const originalUpdatedAt = result.current.scores['strategy-1'].updatedAt

      act(() => {
        result.current.refreshScore('strategy-1')
      })

      // 刷新后策略名称应该保持不变
      expect(result.current.scores['strategy-1'].strategyName).toBe('Test Strategy')
      // 策略 ID 应该保持不变
      expect(result.current.scores['strategy-1'].strategyId).toBe('strategy-1')
      // 应该有新的评分数据 (updatedAt 可能相同因为执行太快)
      expect(result.current.scores['strategy-1'].updatedAt).toBeGreaterThanOrEqual(originalUpdatedAt)
    })

    it('对不存在的策略不应该有影响', () => {
      const { result } = renderHook(() => useHealthScoreStore())

      act(() => {
        result.current.refreshScore('non-existent')
      })

      expect(result.current.scores['non-existent']).toBeUndefined()
    })
  })
})
