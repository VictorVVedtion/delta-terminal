'use client'

/**
 * FactorContributionChart - S07 因子贡献度分析图表
 *
 * 可视化展示各因子对策略收益的贡献度
 */

import React, { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { TrendingUp, TrendingDown, Lightbulb } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type {
  FactorContribution,
  ContributionReport,
  FactorType,
} from '@delta/common-types'

// =============================================================================
// Types
// =============================================================================

interface FactorContributionChartProps {
  report: ContributionReport
  className?: string
}

interface ContributionBarProps {
  contribution: FactorContribution
  maxContribution: number
}

// =============================================================================
// Helper Functions
// =============================================================================

function getFactorTypeName(type: FactorType): string {
  const names: Record<FactorType, string> = {
    MA: '均线',
    EMA: '指数均线',
    MACD: 'MACD',
    ADX: 'ADX',
    RSI: 'RSI',
    KDJ: 'KDJ',
    CCI: 'CCI',
    WILLIAMS: '威廉',
    BOLL: '布林带',
    ATR: 'ATR',
    OBV: 'OBV',
    VOL_MA: '量均线',
    PRICE_BREAKOUT: '价格突破',
    KEY_LEVEL: '关键价位',
    TIME_RANGE: '时间范围',
    TIME_PERIODIC: '周期时间',
  }
  return names[type] || type
}

function getAccuracyColor(accuracy: number): string {
  if (accuracy >= 70) return 'text-green-400'
  if (accuracy >= 50) return 'text-amber-400'
  return 'text-red-400'
}

function getRankBadgeColor(rank: number): string {
  if (rank === 1) return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
  if (rank === 2) return 'bg-zinc-400/20 text-zinc-300 border-zinc-400/30'
  if (rank === 3) return 'bg-orange-600/20 text-orange-400 border-orange-600/30'
  return 'bg-zinc-600/20 text-zinc-400 border-zinc-600/30'
}

// =============================================================================
// ContributionBar Component
// =============================================================================

function ContributionBar({ contribution, maxContribution }: ContributionBarProps) {
  const barWidth = (contribution.totalContribution / maxContribution) * 100
  const isPositive = contribution.profitContribution >= 0

  return (
    <div className="space-y-1">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={getRankBadgeColor(contribution.rank)}
          >
            #{contribution.rank}
          </Badge>
          <span className="text-sm font-medium text-zinc-300">
            {getFactorTypeName(contribution.factorType)}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className={getAccuracyColor(contribution.accuracy)}>
            准确率 {contribution.accuracy.toFixed(1)}%
          </span>
          <span className="text-zinc-500">
            {contribution.signalCount} 次信号
          </span>
        </div>
      </div>

      {/* Bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-6 bg-zinc-800 rounded-md overflow-hidden">
          <div
            className={cn(
              'h-full transition-all duration-500 rounded-md',
              isPositive ? 'bg-gradient-to-r from-cyan-500/60 to-cyan-400/80' : 'bg-gradient-to-r from-red-500/60 to-red-400/80'
            )}
            style={{ width: `${barWidth}%` }}
          />
        </div>
        <div className="w-20 text-right">
          <span className={cn(
            'text-sm font-medium',
            isPositive ? 'text-cyan-400' : 'text-red-400'
          )}>
            {isPositive ? '+' : ''}{contribution.profitContribution.toFixed(1)}%
          </span>
        </div>
      </div>
    </div>
  )
}

// =============================================================================
// PieChart Component (Simple CSS-based)
// =============================================================================

interface PieChartProps {
  data: { type: FactorType; value: number; color: string }[]
}

function SimplePieChart({ data }: PieChartProps) {
  // Calculate gradient stops for conic gradient
  const total = data.reduce((sum, d) => sum + d.value, 0)
  let currentAngle = 0

  const gradientStops = data.map((d) => {
    const start = currentAngle
    const percentage = (d.value / total) * 100
    currentAngle += percentage
    return `${d.color} ${start}% ${currentAngle}%`
  })

  const conicGradient = `conic-gradient(${gradientStops.join(', ')})`

  return (
    <div className="flex items-center gap-4">
      {/* Pie */}
      <div
        className="w-32 h-32 rounded-full"
        style={{ background: conicGradient }}
      />

      {/* Legend */}
      <div className="space-y-1">
        {data.map((d) => (
          <div key={d.type} className="flex items-center gap-2">
            <div
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: d.color }}
            />
            <span className="text-xs text-zinc-400">
              {getFactorTypeName(d.type)}
            </span>
            <span className="text-xs text-zinc-500">
              ({((d.value / total) * 100).toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// =============================================================================
// FactorContributionChart Component
// =============================================================================

export function FactorContributionChart({
  report,
  className,
}: FactorContributionChartProps) {
  // Sort contributions by total contribution
  const sortedContributions = useMemo(() => {
    return [...report.contributions].sort((a, b) => b.totalContribution - a.totalContribution)
  }, [report.contributions])

  // Max contribution for bar scaling
  const maxContribution = useMemo(() => {
    return Math.max(...sortedContributions.map((c) => c.totalContribution), 1)
  }, [sortedContributions])

  // Pie chart data
  const pieData = useMemo(() => {
    const colors = [
      '#0EA5E9', // cyan
      '#8B5CF6', // purple
      '#F59E0B', // amber
      '#10B981', // green
      '#EC4899', // pink
      '#06B6D4', // teal
      '#F97316', // orange
      '#6366F1', // indigo
    ]

    return sortedContributions.slice(0, 8).map((c, i) => ({
      type: c.factorType,
      value: c.totalContribution,
      color: colors[i % colors.length],
    }))
  }, [sortedContributions])

  // Find best and worst performers
  const bestPerformer = sortedContributions[0]
  const worstPerformer = sortedContributions[sortedContributions.length - 1]

  return (
    <div className={cn('p-4 rounded-lg bg-zinc-950/50 border border-zinc-800', className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-medium text-zinc-300">因子贡献度分析</h3>
          <p className="text-xs text-zinc-500 mt-1">分析周期: {report.period}</p>
        </div>
      </div>

      {/* Performance Summary */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        {/* Best Performer */}
        <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="w-4 h-4 text-green-400" />
            <span className="text-xs text-green-400">最佳表现</span>
          </div>
          <div className="text-sm font-medium text-zinc-200">
            {getFactorTypeName(report.bestPerformer)}
          </div>
          {bestPerformer && (
            <div className="text-xs text-zinc-400 mt-1">
              贡献 {bestPerformer.totalContribution.toFixed(1)}% · 准确率 {bestPerformer.accuracy.toFixed(1)}%
            </div>
          )}
        </div>

        {/* Worst Performer */}
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
          <div className="flex items-center gap-2 mb-1">
            <TrendingDown className="w-4 h-4 text-red-400" />
            <span className="text-xs text-red-400">待优化</span>
          </div>
          <div className="text-sm font-medium text-zinc-200">
            {getFactorTypeName(report.worstPerformer)}
          </div>
          {worstPerformer && (
            <div className="text-xs text-zinc-400 mt-1">
              贡献 {worstPerformer.totalContribution.toFixed(1)}% · 准确率 {worstPerformer.accuracy.toFixed(1)}%
            </div>
          )}
        </div>
      </div>

      {/* Pie Chart */}
      <div className="mb-6 p-4 rounded-lg bg-zinc-900/50">
        <h4 className="text-xs font-medium text-zinc-500 mb-3">贡献度分布</h4>
        <SimplePieChart data={pieData} />
      </div>

      {/* Contribution Bars */}
      <div className="space-y-4 mb-6">
        <h4 className="text-xs font-medium text-zinc-500">贡献度排名</h4>
        {sortedContributions.map((contribution) => (
          <ContributionBar
            key={contribution.factorType}
            contribution={contribution}
            maxContribution={maxContribution}
          />
        ))}
      </div>

      {/* Recommendations */}
      {report.recommendations.length > 0 && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <div className="flex items-center gap-2 mb-2">
            <Lightbulb className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-medium text-amber-400">优化建议</span>
          </div>
          <ul className="space-y-1">
            {report.recommendations.map((rec, i) => (
              <li key={i} className="text-xs text-zinc-400">
                • {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Empty state */}
      {sortedContributions.length === 0 && (
        <div className="text-center py-8 text-zinc-500">
          <p className="text-sm">暂无贡献度数据</p>
          <p className="text-xs mt-1">需要先进行回测才能生成分析报告</p>
        </div>
      )}
    </div>
  )
}

// =============================================================================
// Mock Data Generator (for testing)
// =============================================================================

export function createMockContributionReport(): ContributionReport {
  const contributions: FactorContribution[] = [
    { factorType: 'RSI', totalContribution: 28.5, accuracy: 72.3, signalCount: 45, profitContribution: 12.5, rank: 1 },
    { factorType: 'MACD', totalContribution: 22.3, accuracy: 68.1, signalCount: 38, profitContribution: 8.2, rank: 2 },
    { factorType: 'BOLL', totalContribution: 18.7, accuracy: 65.4, signalCount: 52, profitContribution: 6.1, rank: 3 },
    { factorType: 'MA', totalContribution: 15.2, accuracy: 58.9, signalCount: 61, profitContribution: 3.8, rank: 4 },
    { factorType: 'KDJ', totalContribution: 10.1, accuracy: 52.3, signalCount: 33, profitContribution: -1.2, rank: 5 },
    { factorType: 'VOL_MA', totalContribution: 5.2, accuracy: 45.6, signalCount: 28, profitContribution: -2.5, rank: 6 },
  ]

  return {
    strategyId: 'mock-strategy-1',
    period: '2025-10-01 ~ 2025-12-31',
    contributions,
    bestPerformer: 'RSI',
    worstPerformer: 'VOL_MA',
    recommendations: [
      '建议降低 VOL_MA 的权重，其准确率较低',
      '可考虑提高 RSI 和 MACD 的权重，表现稳定',
      'KDJ 信号频率较低，可适当放宽阈值',
    ],
  }
}

export default FactorContributionChart
