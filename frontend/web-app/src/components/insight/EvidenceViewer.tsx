'use client'

import React, { useMemo } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { cn } from '@/lib/utils'
import type { ChartData, ComparisonData, InsightEvidence } from '@/types/insight'

interface EvidenceViewerProps {
  evidence: InsightEvidence
  className?: string
  compact?: boolean
}

const CHART_COLORS = {
  candle: {
    up: '#22c55e',
    down: '#ef4444',
  },
  signal: {
    buy: '#22c55e',
    sell: '#ef4444',
    close: '#f59e0b',
  },
  comparison: {
    original: '#6366f1',
    modified: '#22c55e',
    baseline: '#71717a',
  },
}

export function EvidenceViewer({ evidence, className, compact = false }: EvidenceViewerProps) {
  const hasChart = !!evidence.chart
  const hasComparison = !!evidence.comparison

  if (!hasChart && !hasComparison) {
    return null
  }

  const height = compact ? 150 : 200

  return (
    <div className={cn('space-y-4', className)}>
      {hasChart && <ChartEvidence data={evidence.chart!} height={height} compact={compact} />}
      {hasComparison && (
        <ComparisonEvidence data={evidence.comparison!} height={height} compact={compact} />
      )}
    </div>
  )
}

interface ChartEvidenceProps {
  data: ChartData
  height: number
  compact: boolean
}

function ChartEvidence({ data, height, compact }: ChartEvidenceProps) {
  const chartData = useMemo(() => {
    return data.candles.map((candle) => ({
      time: candle.timestamp,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
      color: candle.close >= candle.open ? CHART_COLORS.candle.up : CHART_COLORS.candle.down,
    }))
  }, [data.candles])

  const signals = useMemo(() => {
    if (!data.signals) return []
    return data.signals.map((s) => ({
      time: s.timestamp,
      type: s.type,
      price: s.price,
      label: s.label,
    }))
  }, [data.signals])

  const signalsByTime = useMemo(() => {
    const map = new Map<number, { type: string; price: number }>()
    signals.forEach((s) => map.set(s.time, { type: s.type, price: s.price }))
    return map
  }, [signals])

  const mergedData = useMemo(() => {
    return chartData.map((c) => {
      const signal = signalsByTime.get(c.time)
      return {
        ...c,
        signal: signal?.type,
        signalPrice: signal?.price,
      }
    })
  }, [chartData, signalsByTime])

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
  }

  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium">
          {data.symbol} · {data.timeframe}
        </span>
        {signals.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="flex items-center gap-1">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: CHART_COLORS.signal.buy }}
              />
              买入
            </span>
            <span className="flex items-center gap-1">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: CHART_COLORS.signal.sell }}
              />
              卖出
            </span>
          </div>
        )}
      </div>

      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={mergedData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
          <defs>
            <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          {!compact && (
            <XAxis
              dataKey="time"
              tickFormatter={formatTime}
              tick={{ fontSize: 10, fill: '#71717a' }}
              axisLine={{ stroke: '#27272a' }}
              tickLine={false}
            />
          )}
          <YAxis
            domain={['auto', 'auto']}
            tick={{ fontSize: 10, fill: '#71717a' }}
            axisLine={{ stroke: '#27272a' }}
            tickLine={false}
            width={compact ? 40 : 60}
            tickFormatter={(v) => v.toLocaleString()}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#18181b',
              border: '1px solid #27272a',
              borderRadius: '8px',
              fontSize: '12px',
            }}
            labelFormatter={formatTime}
            formatter={(value: number) => [value.toFixed(2), '']}
          />
          <Area
            type="monotone"
            dataKey="close"
            stroke="#6366f1"
            fill="url(#priceGradient)"
            strokeWidth={2}
            dot={(props) => {
              const { cx, cy, payload } = props
              if (!payload.signal) return <React.Fragment key={cx} />
              const color =
                payload.signal === 'buy'
                  ? CHART_COLORS.signal.buy
                  : payload.signal === 'sell'
                    ? CHART_COLORS.signal.sell
                    : CHART_COLORS.signal.close
              return (
                <circle
                  key={cx}
                  cx={cx}
                  cy={cy}
                  r={4}
                  fill={color}
                  stroke="#0a0a0a"
                  strokeWidth={2}
                />
              )
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

interface ComparisonEvidenceProps {
  data: ComparisonData
  height: number
  compact: boolean
}

function ComparisonEvidence({ data, height, compact }: ComparisonEvidenceProps) {
  const chartData = useMemo(() => {
    const allTimestamps = new Set<number>()
    data.original.forEach((p) => allTimestamps.add(p.timestamp))
    data.modified.forEach((p) => allTimestamps.add(p.timestamp))
    data.baseline?.forEach((p) => allTimestamps.add(p.timestamp))

    const sortedTimes = Array.from(allTimestamps).sort((a, b) => a - b)

    const originalMap = new Map(data.original.map((p) => [p.timestamp, p.value]))
    const modifiedMap = new Map(data.modified.map((p) => [p.timestamp, p.value]))
    const baselineMap = data.baseline
      ? new Map(data.baseline.map((p) => [p.timestamp, p.value]))
      : null

    return sortedTimes.map((t) => ({
      time: t,
      original: originalMap.get(t),
      modified: modifiedMap.get(t),
      baseline: baselineMap?.get(t),
    }))
  }, [data])

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
  }

  const lastOriginal = data.original[data.original.length - 1]?.value ?? 0
  const lastModified = data.modified[data.modified.length - 1]?.value ?? 0
  const improvement = lastOriginal !== 0 ? ((lastModified - lastOriginal) / lastOriginal) * 100 : 0

  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium">策略对比</span>
        <span
          className={cn(
            'text-xs font-medium',
            improvement >= 0 ? 'text-green-500' : 'text-red-500'
          )}
        >
          {improvement >= 0 ? '+' : ''}
          {improvement.toFixed(1)}%
        </span>
      </div>

      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          {!compact && (
            <XAxis
              dataKey="time"
              tickFormatter={formatTime}
              tick={{ fontSize: 10, fill: '#71717a' }}
              axisLine={{ stroke: '#27272a' }}
              tickLine={false}
            />
          )}
          <YAxis
            domain={['auto', 'auto']}
            tick={{ fontSize: 10, fill: '#71717a' }}
            axisLine={{ stroke: '#27272a' }}
            tickLine={false}
            width={compact ? 40 : 60}
            tickFormatter={(v) => `$${v.toLocaleString()}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#18181b',
              border: '1px solid #27272a',
              borderRadius: '8px',
              fontSize: '12px',
            }}
            labelFormatter={formatTime}
            formatter={(value: number, name: string) => [
              `$${value.toFixed(2)}`,
              name === 'original' ? '原策略' : name === 'modified' ? '优化后' : '基准',
            ]}
          />
          <Legend
            verticalAlign="top"
            height={24}
            formatter={(value) =>
              value === 'original' ? '原策略' : value === 'modified' ? '优化后' : '基准'
            }
            wrapperStyle={{ fontSize: '12px' }}
          />
          {data.baseline && (
            <Line
              type="monotone"
              dataKey="baseline"
              stroke={CHART_COLORS.comparison.baseline}
              strokeWidth={1}
              strokeDasharray="4 4"
              dot={false}
            />
          )}
          <Line
            type="monotone"
            dataKey="original"
            stroke={CHART_COLORS.comparison.original}
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="modified"
            stroke={CHART_COLORS.comparison.modified}
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default EvidenceViewer
