'use client'

import React, { useState } from 'react'
import { cn } from '@/lib/utils'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { Button } from '@/components/ui/button'
import type { HealthScoreHistoryItem } from './types'

interface HealthScoreTrendProps {
  history: HealthScoreHistoryItem[]
  className?: string
  warningThreshold?: number
}

type TimeRange = '7d' | '30d' | '90d'

export function HealthScoreTrend({
  history,
  className,
  warningThreshold = 60,
}: HealthScoreTrendProps) {
  const [timeRange, setTimeRange] = useState<TimeRange>('30d')

  const filteredData = React.useMemo(() => {
    const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - days)

    return history
      .filter((item) => new Date(item.date) >= cutoff)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  }, [history, timeRange])

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-zinc-400">健康评分趋势</h4>
        <div className="flex gap-1">
          {(['7d', '30d', '90d'] as TimeRange[]).map((range) => (
            <Button
              key={range}
              variant={timeRange === range ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setTimeRange(range)}
              className="h-7 px-2 text-xs"
            >
              {range === '7d' ? '7天' : range === '30d' ? '30天' : '90天'}
            </Button>
          ))}
        </div>
      </div>

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={filteredData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
            <XAxis
              dataKey="date"
              tick={{ fill: '#a1a1aa', fontSize: 10 }}
              tickFormatter={(value) => {
                const date = new Date(value)
                return `${date.getMonth() + 1}/${date.getDate()}`
              }}
            />
            <YAxis domain={[0, 100]} tick={{ fill: '#a1a1aa', fontSize: 10 }} tickCount={6} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#18181b',
                border: '1px solid #3f3f46',
                borderRadius: '8px',
              }}
              labelStyle={{ color: '#a1a1aa' }}
              formatter={(value: number) => [`${value} 分`, '健康评分']}
              labelFormatter={(label) => {
                const date = new Date(label)
                return date.toLocaleDateString('zh-CN')
              }}
            />
            <ReferenceLine
              y={warningThreshold}
              stroke="#ef4444"
              strokeDasharray="5 5"
              label={{
                value: '警告线',
                fill: '#ef4444',
                fontSize: 10,
                position: 'right',
              }}
            />
            <Line
              type="monotone"
              dataKey="overallScore"
              stroke="#10b981"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: '#10b981' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export default HealthScoreTrend
