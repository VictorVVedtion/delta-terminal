'use client'

/**
 * StrategyHealthCard - S74 主健康评分卡片组件
 *
 * 显示策略综合健康评分、趋势、五维度明细
 */

import React from 'react'
import { cn } from '@/lib/utils'
import { RefreshCw, TrendingUp, TrendingDown, Minus, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  StrategyHealthScore,
  DIMENSION_NAMES,
  getScoreColor,
  getScoreBgColor,
  getScoreLabel,
} from './types'
import { HealthScoreRadar } from './HealthScoreRadar'
import { HealthSuggestions } from './HealthSuggestions'

interface StrategyHealthCardProps {
  healthScore: StrategyHealthScore | null
  isLoading?: boolean
  onRefresh?: () => void
  className?: string
  compact?: boolean
}

export function StrategyHealthCard({
  healthScore,
  isLoading = false,
  onRefresh,
  className,
  compact = false,
}: StrategyHealthCardProps) {
  if (isLoading) {
    return (
      <div className={cn('rounded-lg bg-zinc-900 p-6', className)}>
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-32 rounded bg-zinc-800" />
          <div className="mx-auto h-20 w-20 rounded-full bg-zinc-800" />
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-4 rounded bg-zinc-800" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (!healthScore) {
    return (
      <div className={cn('rounded-lg bg-zinc-900 p-6', className)}>
        <div className="flex flex-col items-center justify-center py-8 text-zinc-500">
          <AlertCircle className="mb-2 h-12 w-12" />
          <p>暂无健康评分数据</p>
          {onRefresh && (
            <Button variant="ghost" size="sm" onClick={onRefresh} className="mt-4">
              <RefreshCw className="mr-2 h-4 w-4" />
              计算评分
            </Button>
          )}
        </div>
      </div>
    )
  }

  const TrendIcon =
    healthScore.trend === 'up' ? TrendingUp : healthScore.trend === 'down' ? TrendingDown : Minus

  const trendColor =
    healthScore.trend === 'up'
      ? 'text-emerald-500'
      : healthScore.trend === 'down'
        ? 'text-red-500'
        : 'text-zinc-500'

  return (
    <div className={cn('rounded-lg bg-zinc-900', className)}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
        <h3 className="text-lg font-semibold text-zinc-100">策略健康报告</h3>
        {onRefresh && (
          <Button variant="ghost" size="sm" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />
          </Button>
        )}
      </div>

      <div className="p-6">
        {/* Overall Score */}
        <div className="mb-6 text-center">
          <div className="relative inline-flex items-center justify-center">
            <svg className="h-32 w-32 -rotate-90">
              <circle
                cx="64"
                cy="64"
                r="56"
                stroke="currentColor"
                strokeWidth="12"
                fill="none"
                className="text-zinc-800"
              />
              <circle
                cx="64"
                cy="64"
                r="56"
                stroke="currentColor"
                strokeWidth="12"
                fill="none"
                strokeDasharray={`${(healthScore.overallScore / 100) * 352} 352`}
                strokeLinecap="round"
                className={getScoreColor(healthScore.overallScore)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={cn('text-3xl font-bold', getScoreColor(healthScore.overallScore))}>
                {healthScore.overallScore}
              </span>
              <span className="text-xs text-zinc-500">/ 100</span>
            </div>
          </div>

          {/* Trend indicator */}
          <div className="mt-2 flex items-center justify-center gap-1">
            <TrendIcon className={cn('h-4 w-4', trendColor)} />
            <span className={cn('text-sm', trendColor)}>
              {healthScore.trend === 'up' && '+'}
              {healthScore.trendValue ?? 0} vs 上周
            </span>
          </div>

          <div
            className={cn(
              'mt-2 inline-block rounded-full px-3 py-1 text-xs font-medium',
              getScoreBgColor(healthScore.overallScore),
              'text-white'
            )}
          >
            {getScoreLabel(healthScore.overallScore)}
          </div>
        </div>

        {compact ? (
          // Compact mode: just show dimension bars
          <DimensionBars dimensions={healthScore.dimensions} />
        ) : (
          // Full mode: radar chart + dimension bars
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Radar Chart */}
            <div className="flex items-center justify-center">
              <HealthScoreRadar dimensions={healthScore.dimensions} className="w-full max-w-xs" />
            </div>

            {/* Dimension Breakdown */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-zinc-400">维度明细</h4>
              <DimensionBars dimensions={healthScore.dimensions} />
            </div>
          </div>
        )}

        {/* Suggestions */}
        {healthScore.suggestions.length > 0 && (
          <div className="mt-6 border-t border-zinc-800 pt-6">
            <HealthSuggestions suggestions={healthScore.suggestions} />
          </div>
        )}
      </div>
    </div>
  )
}

function DimensionBars({ dimensions }: { dimensions: StrategyHealthScore['dimensions'] }) {
  const entries = Object.entries(dimensions) as [
    keyof typeof DIMENSION_NAMES,
    (typeof dimensions)[keyof typeof dimensions],
  ][]

  return (
    <div className="space-y-3">
      {entries.map(([key, value]) => (
        <div key={key} className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span className="text-zinc-400">{DIMENSION_NAMES[key]}</span>
            <span className={cn('font-medium', getScoreColor(value.score))}>
              {value.score}
              <span className="ml-1 text-zinc-600">({(value.weight * 100).toFixed(0)}%)</span>
            </span>
          </div>
          <Progress value={value.score} className="h-2" />
        </div>
      ))}
    </div>
  )
}

export default StrategyHealthCard
