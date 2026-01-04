'use client'

import React from 'react'
import { cn } from '@/lib/utils'
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer } from 'recharts'
import { StrategyHealthScore, DIMENSION_NAMES, getScoreColor } from './types'

interface HealthScoreRadarProps {
  dimensions: StrategyHealthScore['dimensions']
  className?: string
}

export function HealthScoreRadar({ dimensions, className }: HealthScoreRadarProps) {
  const data = Object.entries(dimensions).map(([key, value]) => ({
    dimension: DIMENSION_NAMES[key as keyof typeof DIMENSION_NAMES],
    score: value.score,
    fullMark: 100,
  }))

  return (
    <div className={cn('h-64 w-full', className)}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} cx="50%" cy="50%" outerRadius="70%">
          <PolarGrid stroke="#3f3f46" />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{ fill: '#a1a1aa', fontSize: 11 }}
            tickLine={false}
          />
          <Radar
            name="评分"
            dataKey="score"
            stroke="#10b981"
            fill="#10b981"
            fillOpacity={0.3}
            strokeWidth={2}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default HealthScoreRadar
