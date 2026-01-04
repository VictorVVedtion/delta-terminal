'use client'

import React from 'react'
import { cn } from '@/lib/utils'
import { AlertTriangle, Lightbulb, Info } from 'lucide-react'
import type { HealthSuggestion } from './types'

interface HealthSuggestionsProps {
  suggestions: HealthSuggestion[]
  className?: string
}

const priorityConfig = {
  high: {
    icon: AlertTriangle,
    color: 'text-red-500',
    bg: 'bg-red-500/10',
    border: 'border-red-500/20',
  },
  medium: {
    icon: Lightbulb,
    color: 'text-yellow-500',
    bg: 'bg-yellow-500/10',
    border: 'border-yellow-500/20',
  },
  low: {
    icon: Info,
    color: 'text-blue-500',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/20',
  },
}

export function HealthSuggestions({ suggestions, className }: HealthSuggestionsProps) {
  if (suggestions.length === 0) return null

  return (
    <div className={cn('space-y-3', className)}>
      <h4 className="text-sm font-medium text-zinc-400">改进建议</h4>
      <div className="space-y-2">
        {suggestions.map((suggestion, index) => {
          const config = priorityConfig[suggestion.priority]
          const Icon = config.icon

          return (
            <div
              key={index}
              className={cn(
                'flex items-start gap-3 rounded-lg border p-3',
                config.bg,
                config.border
              )}
            >
              <Icon className={cn('mt-0.5 h-5 w-5 flex-shrink-0', config.color)} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-200">{suggestion.title}</p>
                <p className="mt-1 text-xs text-zinc-400">{suggestion.description}</p>
                {suggestion.expectedImprovement && (
                  <p className="mt-1 text-xs text-emerald-500">
                    预期改进: {suggestion.expectedImprovement}
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default HealthSuggestions
