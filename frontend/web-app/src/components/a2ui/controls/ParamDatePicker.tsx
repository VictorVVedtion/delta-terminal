'use client'

import React, { useCallback, useMemo } from 'react'

import { cn } from '@/lib/utils'
import type { InsightParam } from '@/types/insight'

export interface ParamDatePickerProps {
  param: InsightParam
  value: string
  onChange: (value: string) => void
  error?: string | undefined
  warning?: string | undefined
  disabled?: boolean | undefined
  className?: string | undefined
}

export function ParamDatePicker({
  param,
  value,
  onChange,
  error,
  warning,
  disabled = false,
  className,
}: ParamDatePickerProps) {
  const { minDate, maxDate, showTime = false } = param.config

  const hasError = !!error
  const hasWarning = !!warning && !hasError

  const inputType = showTime ? 'datetime-local' : 'date'

  const formattedValue = useMemo(() => {
    if (!value) return ''
    try {
      const date = new Date(value)
      if (isNaN(date.getTime())) return ''
      if (showTime) {
        return date.toISOString().slice(0, 16)
      }
      return date.toISOString().slice(0, 10)
    } catch {
      return ''
    }
  }, [value, showTime])

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value
      if (!newValue) {
        onChange('')
        return
      }
      try {
        const date = new Date(newValue)
        if (!isNaN(date.getTime())) {
          onChange(date.toISOString())
        }
      } catch {
        onChange(newValue)
      }
    },
    [onChange]
  )

  const formattedMinDate = useMemo(() => {
    if (!minDate) return undefined
    try {
      const date = new Date(minDate)
      if (isNaN(date.getTime())) return undefined
      return showTime ? date.toISOString().slice(0, 16) : date.toISOString().slice(0, 10)
    } catch {
      return undefined
    }
  }, [minDate, showTime])

  const formattedMaxDate = useMemo(() => {
    if (!maxDate) return undefined
    try {
      const date = new Date(maxDate)
      if (isNaN(date.getTime())) return undefined
      return showTime ? date.toISOString().slice(0, 16) : date.toISOString().slice(0, 10)
    } catch {
      return undefined
    }
  }, [maxDate, showTime])

  const displayValue = useMemo(() => {
    if (!value) return ''
    try {
      const date = new Date(value)
      if (isNaN(date.getTime())) return ''
      if (showTime) {
        return date.toLocaleString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      }
      return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
    } catch {
      return ''
    }
  }, [value, showTime])

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-foreground">{param.label}</label>
        {param.description && (
          <span className="text-xs text-muted-foreground">{param.description}</span>
        )}
      </div>

      <div className="relative">
        <input
          type={inputType}
          value={formattedValue}
          onChange={handleChange}
          min={formattedMinDate}
          max={formattedMaxDate}
          disabled={disabled}
          className={cn(
            'h-10 w-full rounded-md border bg-background px-3 text-sm',
            'focus:outline-none focus:ring-2 focus:ring-ring',
            hasError && 'border-red-500 focus:ring-red-500',
            hasWarning && 'border-yellow-500 focus:ring-yellow-500',
            disabled && 'cursor-not-allowed opacity-50'
          )}
        />
      </div>

      {displayValue && <p className="text-xs text-muted-foreground">{displayValue}</p>}

      {(error || warning) && (
        <p className={cn('text-xs', error ? 'text-red-500' : 'text-yellow-600')}>
          {error || warning}
        </p>
      )}

      {typeof param.old_value === 'string' && param.old_value !== value && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>原值:</span>
          <span className="line-through">
            {(() => {
              try {
                const date = new Date(param.old_value)
                if (isNaN(date.getTime())) return param.old_value
                return date.toLocaleDateString('zh-CN')
              } catch {
                return param.old_value
              }
            })()}
          </span>
        </div>
      )}
    </div>
  )
}

export default ParamDatePicker
