'use client'

import { AlertTriangle, ChevronDown, ChevronUp, RefreshCw, Settings } from 'lucide-react'
import React, { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { useHealthScoreStore } from '@/store/healthScore'
import {
  formatTrend,
  getHealthConfig,
  type HealthScoreTrend,
  type StrategyHealthScore,
} from '@/types/health-score'

import { HealthScoreGauge, HealthScoreBadge } from './HealthScoreGauge'
import { DimensionScoreList, HealthRadarChart } from './HealthRadarChart'
import { HealthTrendChart } from './HealthTrendChart'

// =============================================================================
// Types
// =============================================================================

export interface HealthScoreCardProps {
  /** 策略健康评分数据 */
  score: StrategyHealthScore
  /** 趋势数据 (可选，用于显示趋势图) */
  trend?: HealthScoreTrend
  /** 是否默认展开详情 */
  defaultExpanded?: boolean
  /** 是否紧凑模式 */
  compact?: boolean
  /** 刷新回调 */
  onRefresh?: () => void
  /** 设置回调 */
  onSettings?: () => void
  /** 自定义类名 */
  className?: string
}

// =============================================================================
// Component
// =============================================================================

export function HealthScoreCard({
  score,
  trend,
  defaultExpanded = false,
  compact = false,
  onRefresh,
  onSettings,
  className,
}: HealthScoreCardProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)
  const [loading, setLoading] = useState(false)
  const { refreshScore } = useHealthScoreStore()

  const healthConfig = getHealthConfig(score.overallScore)

  const handleRefresh = async () => {
    setLoading(true)
    try {
      if (onRefresh) {
        await onRefresh()
      } else {
        refreshScore(score.strategyId)
      }
    } finally {
      setTimeout(() => setLoading(false), 500)
    }
  }

  // Compact mode: just show badge
  if (compact) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <HealthScoreBadge score={score.overallScore} />
        {score.trend !== 'stable' && (
          <span
            className={cn(
              'text-xs',
              score.trend === 'up' ? 'text-green-500' : 'text-red-500'
            )}
          >
            {formatTrend(score.trend, score.trendValue)}
          </span>
        )}
      </div>
    )
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              策略健康评分
              {score.level === 'danger' && (
                <AlertTriangle className="h-4 w-4 text-red-500" />
              )}
            </CardTitle>
            <CardDescription className="text-xs">
              {score.strategyName}
            </CardDescription>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={handleRefresh}
              disabled={loading}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            </Button>
            {onSettings && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={onSettings}
              >
                <Settings className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Main Score Display */}
        <div className="flex items-center justify-center">
          <HealthScoreGauge
            score={score.overallScore}
            trend={score.trend}
            trendValue={score.trendValue}
            size="lg"
            showRefresh={false}
          />
        </div>

        {/* Radar Chart */}
        <HealthRadarChart
          dimensions={score.dimensions}
          height={200}
          showLegend={false}
        />

        {/* Expandable Details */}
        <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between h-8">
              <span className="text-sm">查看详情</span>
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>

          <CollapsibleContent className="space-y-4 pt-4">
            <Separator />

            {/* Dimension Details */}
            <div>
              <h4 className="text-sm font-medium mb-3">维度评分</h4>
              <DimensionScoreList dimensions={score.dimensions} />
            </div>

            {/* Trend Chart */}
            {trend && (
              <>
                <Separator />
                <HealthTrendChart
                  trend={trend}
                  height={150}
                  showPeriodSelector={true}
                />
              </>
            )}

            {/* Last Update Info */}
            <div className="text-xs text-muted-foreground text-center">
              上次更新: {new Date(score.updatedAt).toLocaleString('zh-CN')}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}

// =============================================================================
// Mini Health Score Card (for sidebar/list)
// =============================================================================

export interface MiniHealthScoreCardProps {
  score: StrategyHealthScore
  onClick?: () => void
  className?: string
}

export function MiniHealthScoreCard({
  score,
  onClick,
  className,
}: MiniHealthScoreCardProps) {
  const healthConfig = getHealthConfig(score.overallScore)

  return (
    <div
      className={cn(
        'flex items-center justify-between p-3 rounded-lg border',
        'hover:bg-muted/50 transition-colors cursor-pointer',
        className
      )}
      onClick={onClick}
    >
      <div className="flex items-center gap-3">
        <HealthScoreGauge
          score={score.overallScore}
          size="sm"
          showTrend={false}
        />
        <div>
          <p className="text-sm font-medium">{score.strategyName}</p>
          <p className="text-xs text-muted-foreground">
            {formatTrend(score.trend, score.trendValue)} vs 上周
          </p>
        </div>
      </div>
      <Badge
        variant="outline"
        style={{
          borderColor: healthConfig.color,
          color: healthConfig.color,
        }}
      >
        {healthConfig.label}
      </Badge>
    </div>
  )
}

// =============================================================================
// Health Score Summary (for dashboard)
// =============================================================================

export interface HealthScoreSummaryProps {
  scores: StrategyHealthScore[]
  className?: string
}

export function HealthScoreSummary({ scores, className }: HealthScoreSummaryProps) {
  const healthyCount = scores.filter((s) => s.level === 'healthy').length
  const normalCount = scores.filter((s) => s.level === 'normal').length
  const warningCount = scores.filter((s) => s.level === 'warning').length
  const dangerCount = scores.filter((s) => s.level === 'danger').length

  const avgScore = scores.length > 0
    ? Math.round(scores.reduce((sum, s) => sum + s.overallScore, 0) / scores.length)
    : 0

  return (
    <div className={cn('space-y-4', className)}>
      <div className="text-center">
        <p className="text-sm text-muted-foreground">平均健康评分</p>
        <p className="text-4xl font-bold" style={{ color: getHealthConfig(avgScore).color }}>
          {avgScore}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="p-2 rounded-lg bg-green-500/10">
          <p className="text-lg font-bold text-green-500">{healthyCount}</p>
          <p className="text-xs text-muted-foreground">健康</p>
        </div>
        <div className="p-2 rounded-lg bg-yellow-500/10">
          <p className="text-lg font-bold text-yellow-500">{normalCount}</p>
          <p className="text-xs text-muted-foreground">一般</p>
        </div>
        <div className="p-2 rounded-lg bg-orange-500/10">
          <p className="text-lg font-bold text-orange-500">{warningCount}</p>
          <p className="text-xs text-muted-foreground">警告</p>
        </div>
        <div className="p-2 rounded-lg bg-red-500/10">
          <p className="text-lg font-bold text-red-500">{dangerCount}</p>
          <p className="text-xs text-muted-foreground">危险</p>
        </div>
      </div>
    </div>
  )
}
