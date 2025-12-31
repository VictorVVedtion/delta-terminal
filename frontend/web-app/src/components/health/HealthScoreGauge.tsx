'use client'

import { RefreshCw, TrendingDown, TrendingUp } from 'lucide-react'
import React from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  formatScore,
  formatTrend,
  getHealthConfig,
  type HealthLevel,
} from '@/types/health-score'

// =============================================================================
// Types
// =============================================================================

export interface HealthScoreGaugeProps {
  /** 健康评分 (0-100) */
  score: number
  /** 趋势方向 */
  trend?: 'up' | 'down' | 'stable'
  /** 趋势变化值 */
  trendValue?: number
  /** 组件尺寸 */
  size?: 'sm' | 'md' | 'lg'
  /** 是否显示趋势 */
  showTrend?: boolean
  /** 是否显示刷新按钮 */
  showRefresh?: boolean
  /** 刷新回调 */
  onRefresh?: () => void
  /** 是否正在加载 */
  loading?: boolean
  /** 自定义类名 */
  className?: string
}

// =============================================================================
// Size Configuration
// =============================================================================

const SIZE_CONFIG = {
  sm: {
    width: 80,
    height: 80,
    strokeWidth: 6,
    fontSize: 'text-xl',
    labelSize: 'text-xs',
    trendSize: 'text-xs',
  },
  md: {
    width: 120,
    height: 120,
    strokeWidth: 8,
    fontSize: 'text-3xl',
    labelSize: 'text-sm',
    trendSize: 'text-sm',
  },
  lg: {
    width: 160,
    height: 160,
    strokeWidth: 10,
    fontSize: 'text-4xl',
    labelSize: 'text-base',
    trendSize: 'text-base',
  },
}

// =============================================================================
// Component
// =============================================================================

export function HealthScoreGauge({
  score,
  trend = 'stable',
  trendValue = 0,
  size = 'md',
  showTrend = true,
  showRefresh = false,
  onRefresh,
  loading = false,
  className,
}: HealthScoreGaugeProps) {
  const config = SIZE_CONFIG[size]
  const healthConfig = getHealthConfig(score)

  // Calculate SVG parameters
  const center = config.width / 2
  const radius = center - config.strokeWidth
  const circumference = 2 * Math.PI * radius
  const progress = (score / 100) * circumference
  const rotation = -90 // Start from top

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      {/* Gauge */}
      <div className="relative">
        <svg
          width={config.width}
          height={config.height}
          className="transform"
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          {/* Background circle */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={config.strokeWidth}
            className="text-muted/20"
          />
          {/* Progress circle */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={healthConfig.color}
            strokeWidth={config.strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference - progress}
            className="transition-all duration-500 ease-out"
          />
        </svg>

        {/* Score display */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={cn(config.fontSize, 'font-bold transition-colors')}
            style={{ color: healthConfig.color }}
          >
            {formatScore(score)}
          </span>
          <span className={cn(config.labelSize, 'text-muted-foreground')}>
            {healthConfig.label}
          </span>
        </div>

        {/* Refresh button */}
        {showRefresh && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute -top-1 -right-1 h-6 w-6"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
          </Button>
        )}
      </div>

      {/* Trend indicator */}
      {showTrend && (
        <div
          className={cn(
            'flex items-center gap-1',
            config.trendSize,
            trend === 'up' && 'text-green-500',
            trend === 'down' && 'text-red-500',
            trend === 'stable' && 'text-muted-foreground'
          )}
        >
          {trend === 'up' && <TrendingUp className="h-3 w-3" />}
          {trend === 'down' && <TrendingDown className="h-3 w-3" />}
          <span>{formatTrend(trend, trendValue)}</span>
          <span className="text-muted-foreground">vs 上周</span>
        </div>
      )}
    </div>
  )
}

// =============================================================================
// Mini Score Badge (for list views)
// =============================================================================

export interface HealthScoreBadgeProps {
  score: number
  showLabel?: boolean
  className?: string
}

export function HealthScoreBadge({
  score,
  showLabel = true,
  className,
}: HealthScoreBadgeProps) {
  const config = getHealthConfig(score)

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5',
        'text-xs font-medium',
        className
      )}
      style={{
        backgroundColor: `${config.color}20`,
        color: config.color,
      }}
    >
      <span className="font-bold">{formatScore(score)}</span>
      {showLabel && <span>{config.label}</span>}
    </div>
  )
}

// =============================================================================
// Health Level Indicator (colored dot)
// =============================================================================

export interface HealthLevelIndicatorProps {
  level: HealthLevel
  showPulse?: boolean
  size?: 'sm' | 'md'
  className?: string
}

export function HealthLevelIndicator({
  level,
  showPulse = false,
  size = 'md',
  className,
}: HealthLevelIndicatorProps) {
  const sizeClass = size === 'sm' ? 'h-2 w-2' : 'h-3 w-3'

  return (
    <span className={cn('relative inline-flex', className)}>
      <span
        className={cn(
          'rounded-full',
          sizeClass,
          level === 'healthy' && 'bg-green-500',
          level === 'normal' && 'bg-yellow-500',
          level === 'warning' && 'bg-orange-500',
          level === 'danger' && 'bg-red-500'
        )}
      />
      {showPulse && (level === 'warning' || level === 'danger') && (
        <span
          className={cn(
            'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75',
            level === 'warning' && 'bg-orange-400',
            level === 'danger' && 'bg-red-400'
          )}
        />
      )}
    </span>
  )
}
