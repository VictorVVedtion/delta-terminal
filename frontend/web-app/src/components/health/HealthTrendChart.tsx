'use client'

import React, { useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import {
  getHealthConfig,
  HEALTH_LEVEL_CONFIG,
  type HealthScoreHistory,
  type HealthScoreTrend,
} from '@/types/health-score'

// =============================================================================
// Types
// =============================================================================

export interface HealthTrendChartProps {
  /** 趋势数据 */
  trend: HealthScoreTrend
  /** 图表高度 */
  height?: number
  /** 是否显示时间范围切换 */
  showPeriodSelector?: boolean
  /** 时间范围变化回调 */
  onPeriodChange?: (period: '7d' | '30d' | '90d') => void
  /** 告警阈值 (显示参考线) */
  alertThreshold?: number
  /** 自定义类名 */
  className?: string
}

// =============================================================================
// Helpers
// =============================================================================

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('zh-CN', {
    month: 'short',
    day: 'numeric',
  })
}

function formatFullDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

// =============================================================================
// Custom Tooltip
// =============================================================================

interface TooltipProps {
  active?: boolean
  payload?: Array<{
    value: number
    payload: HealthScoreHistory
  }>
}

function CustomTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null

  const data = payload[0].payload
  const config = getHealthConfig(data.overallScore)

  return (
    <div className="rounded-lg border bg-background p-3 shadow-lg">
      <p className="mb-2 text-xs text-muted-foreground">
        {formatFullDate(data.timestamp)}
      </p>
      <div className="flex items-center gap-2">
        <span className="text-sm">健康评分:</span>
        <span
          className="text-lg font-bold"
          style={{ color: config.color }}
        >
          {data.overallScore}
        </span>
        <Badge
          variant="outline"
          className="text-xs"
          style={{
            borderColor: config.color,
            color: config.color,
          }}
        >
          {config.label}
        </Badge>
      </div>
      {data.event && (
        <div className="mt-2 rounded bg-muted/50 p-2 text-xs">
          <span className="text-muted-foreground">事件: </span>
          <span>{data.event.description}</span>
        </div>
      )}
    </div>
  )
}

// =============================================================================
// Component
// =============================================================================

export function HealthTrendChart({
  trend,
  height = 200,
  showPeriodSelector = true,
  onPeriodChange,
  alertThreshold = 60,
  className,
}: HealthTrendChartProps) {
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>(trend.period)

  const handlePeriodChange = (newPeriod: '7d' | '30d' | '90d') => {
    setPeriod(newPeriod)
    onPeriodChange?.(newPeriod)
  }

  // Transform data for chart
  const chartData = trend.history.map((h) => ({
    ...h,
    date: formatDate(h.timestamp),
  }))

  // Calculate stats
  const currentScore = trend.history[trend.history.length - 1]?.overallScore ?? 0
  const firstScore = trend.history[0]?.overallScore ?? 0
  const change = currentScore - firstScore
  const changePercent = firstScore > 0 ? ((change / firstScore) * 100).toFixed(1) : '0'

  return (
    <div className={cn('w-full space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h4 className="text-sm font-medium">健康趋势</h4>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>
              平均: <span className="font-medium text-foreground">{trend.averageScore}</span>
            </span>
            <span>
              最高: <span className="font-medium text-green-500">{trend.maxScore}</span>
            </span>
            <span>
              最低: <span className="font-medium text-red-500">{trend.minScore}</span>
            </span>
          </div>
        </div>

        {/* Period Selector */}
        {showPeriodSelector && (
          <Tabs value={period} onValueChange={(v) => handlePeriodChange(v as '7d' | '30d' | '90d')}>
            <TabsList className="h-8">
              <TabsTrigger value="7d" className="text-xs px-2 h-6">
                7天
              </TabsTrigger>
              <TabsTrigger value="30d" className="text-xs px-2 h-6">
                30天
              </TabsTrigger>
              <TabsTrigger value="90d" className="text-xs px-2 h-6">
                90天
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
          <defs>
            <linearGradient id="healthGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="hsl(var(--muted-foreground))"
            strokeOpacity={0.1}
            vertical={false}
          />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={{
              fill: 'hsl(var(--muted-foreground))',
              fontSize: 10,
            }}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={[0, 100]}
            axisLine={false}
            tickLine={false}
            tick={{
              fill: 'hsl(var(--muted-foreground))',
              fontSize: 10,
            }}
            width={30}
          />
          {/* Alert threshold reference line */}
          <ReferenceLine
            y={alertThreshold}
            stroke="#f97316"
            strokeDasharray="5 5"
            strokeOpacity={0.5}
          />
          {/* Health zone reference lines */}
          <ReferenceLine y={80} stroke="#22c55e" strokeOpacity={0.2} />
          <ReferenceLine y={60} stroke="#eab308" strokeOpacity={0.2} />
          <ReferenceLine y={40} stroke="#f97316" strokeOpacity={0.2} />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="overallScore"
            stroke="#3b82f6"
            strokeWidth={2}
            fill="url(#healthGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>

      {/* Change Summary */}
      <div className="flex items-center justify-center gap-2 text-sm">
        <span className="text-muted-foreground">期间变化:</span>
        <span
          className={cn(
            'font-medium',
            change > 0 ? 'text-green-500' : change < 0 ? 'text-red-500' : 'text-muted-foreground'
          )}
        >
          {change > 0 ? '+' : ''}
          {change} ({changePercent}%)
        </span>
      </div>
    </div>
  )
}

// =============================================================================
// Mini Trend Sparkline (for list views)
// =============================================================================

export interface HealthSparklineProps {
  /** 评分历史 (最近7天) */
  history: number[]
  /** 宽度 */
  width?: number
  /** 高度 */
  height?: number
  /** 自定义类名 */
  className?: string
}

export function HealthSparkline({
  history,
  width = 60,
  height = 24,
  className,
}: HealthSparklineProps) {
  const data = history.map((score, index) => ({ index, score }))
  const lastScore = history[history.length - 1] ?? 0
  const firstScore = history[0] ?? 0
  const isUp = lastScore >= firstScore

  return (
    <div className={cn('inline-flex items-center gap-1', className)}>
      <ResponsiveContainer width={width} height={height}>
        <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <Line
            type="monotone"
            dataKey="score"
            stroke={isUp ? '#22c55e' : '#ef4444'}
            strokeWidth={1.5}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
