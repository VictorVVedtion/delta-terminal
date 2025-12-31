'use client'

import React from 'react'
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'

import { cn } from '@/lib/utils'
import {
  HEALTH_DIMENSIONS,
  type DimensionScore,
  type HealthDimension,
} from '@/types/health-score'

// =============================================================================
// Types
// =============================================================================

export interface HealthRadarChartProps {
  /** 维度评分数据 */
  dimensions: DimensionScore[]
  /** 图表高度 */
  height?: number
  /** 是否显示图例 */
  showLegend?: boolean
  /** 自定义类名 */
  className?: string
}

export interface MultiStrategyRadarChartProps {
  /** 多策略数据 */
  strategies: Array<{
    id: string
    name: string
    color: string
    dimensions: DimensionScore[]
  }>
  /** 图表高度 */
  height?: number
  /** 自定义类名 */
  className?: string
}

// =============================================================================
// Helpers
// =============================================================================

function transformDataForChart(dimensions: DimensionScore[]) {
  return HEALTH_DIMENSIONS.map((dim) => {
    const score = dimensions.find((d) => d.dimension === dim.key)
    return {
      dimension: dim.label,
      score: score?.score ?? 0,
      fullMark: 100,
    }
  })
}

function getDimensionLabel(key: HealthDimension): string {
  return HEALTH_DIMENSIONS.find((d) => d.key === key)?.label ?? key
}

// =============================================================================
// Custom Tooltip
// =============================================================================

interface TooltipProps {
  active?: boolean
  payload?: Array<{
    value: number
    payload: {
      dimension: string
      score: number
    }
  }>
}

function CustomTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null

  const data = payload[0]
  return (
    <div className="rounded-lg border bg-background p-2 shadow-lg">
      <p className="text-sm font-medium">{data.payload.dimension}</p>
      <p className="text-sm text-muted-foreground">
        评分: <span className="font-bold text-foreground">{data.value}</span>
      </p>
    </div>
  )
}

// =============================================================================
// Single Strategy Radar Chart
// =============================================================================

export function HealthRadarChart({
  dimensions,
  height = 250,
  showLegend = true,
  className,
}: HealthRadarChartProps) {
  const data = transformDataForChart(dimensions)

  return (
    <div className={cn('w-full', className)}>
      <ResponsiveContainer width="100%" height={height}>
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
          <PolarGrid
            stroke="hsl(var(--muted-foreground))"
            strokeOpacity={0.2}
          />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{
              fill: 'hsl(var(--muted-foreground))',
              fontSize: 11,
            }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={{
              fill: 'hsl(var(--muted-foreground))',
              fontSize: 10,
            }}
            tickCount={5}
          />
          <Radar
            name="健康评分"
            dataKey="score"
            stroke="#3b82f6"
            fill="#3b82f6"
            fillOpacity={0.3}
            strokeWidth={2}
          />
          <Tooltip content={<CustomTooltip />} />
        </RadarChart>
      </ResponsiveContainer>

      {/* Legend */}
      {showLegend && (
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          {HEALTH_DIMENSIONS.map((dim) => {
            const score = dimensions.find((d) => d.dimension === dim.key)
            return (
              <div
                key={dim.key}
                className="flex items-center gap-1.5 text-xs"
              >
                <div
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: dim.color }}
                />
                <span className="text-muted-foreground">{dim.label}</span>
                <span className="font-medium">{score?.score ?? '-'}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// =============================================================================
// Multi-Strategy Comparison Radar Chart
// =============================================================================

export function MultiStrategyRadarChart({
  strategies,
  height = 300,
  className,
}: MultiStrategyRadarChartProps) {
  // Transform data for multi-strategy comparison
  const data = HEALTH_DIMENSIONS.map((dim) => {
    const point: Record<string, string | number> = {
      dimension: dim.label,
      fullMark: 100,
    }
    strategies.forEach((strategy) => {
      const score = strategy.dimensions.find((d) => d.dimension === dim.key)
      point[strategy.id] = score?.score ?? 0
    })
    return point
  })

  return (
    <div className={cn('w-full', className)}>
      <ResponsiveContainer width="100%" height={height}>
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
          <PolarGrid
            stroke="hsl(var(--muted-foreground))"
            strokeOpacity={0.2}
          />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{
              fill: 'hsl(var(--muted-foreground))',
              fontSize: 11,
            }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={{
              fill: 'hsl(var(--muted-foreground))',
              fontSize: 10,
            }}
            tickCount={5}
          />
          {strategies.map((strategy) => (
            <Radar
              key={strategy.id}
              name={strategy.name}
              dataKey={strategy.id}
              stroke={strategy.color}
              fill={strategy.color}
              fillOpacity={0.15}
              strokeWidth={2}
            />
          ))}
          <Tooltip />
        </RadarChart>
      </ResponsiveContainer>

      {/* Strategy Legend */}
      <div className="mt-4 flex flex-wrap justify-center gap-4">
        {strategies.map((strategy) => (
          <div
            key={strategy.id}
            className="flex items-center gap-2 text-sm"
          >
            <div
              className="h-3 w-3 rounded-sm"
              style={{ backgroundColor: strategy.color }}
            />
            <span>{strategy.name}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// =============================================================================
// Dimension Score List (for detail view)
// =============================================================================

export interface DimensionScoreListProps {
  dimensions: DimensionScore[]
  className?: string
}

export function DimensionScoreList({ dimensions, className }: DimensionScoreListProps) {
  return (
    <div className={cn('space-y-3', className)}>
      {HEALTH_DIMENSIONS.map((dim) => {
        const score = dimensions.find((d) => d.dimension === dim.key)
        if (!score) return null

        return (
          <div key={dim.key} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <div
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: dim.color }}
                />
                <span className="font-medium">{dim.label}</span>
                <span className="text-xs text-muted-foreground">
                  ({(dim.weight * 100).toFixed(0)}%)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">{score.score}</span>
                {score.trend !== 'stable' && (
                  <span
                    className={cn(
                      'text-xs',
                      score.trend === 'up' ? 'text-green-500' : 'text-red-500'
                    )}
                  >
                    {score.trend === 'up' ? '+' : ''}
                    {score.trendValue.toFixed(1)}
                  </span>
                )}
              </div>
            </div>
            {/* Progress bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${score.score}%`,
                  backgroundColor: dim.color,
                }}
              />
            </div>
            {/* Indicators */}
            <div className="flex flex-wrap gap-2">
              {score.indicators.map((ind, idx) => (
                <span
                  key={idx}
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs',
                    ind.status === 'good' && 'bg-green-500/10 text-green-600',
                    ind.status === 'normal' && 'bg-yellow-500/10 text-yellow-600',
                    ind.status === 'poor' && 'bg-red-500/10 text-red-600'
                  )}
                >
                  {ind.name}
                </span>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
