'use client'

import React, { useCallback, useRef } from 'react'

import { cn } from '@/lib/utils'
import type { InsightParam, RangeValue } from '@/types/insight'

export interface ParamRangeSliderProps {
  param: InsightParam
  value: RangeValue
  onChange: (value: RangeValue) => void
  error?: string | undefined
  warning?: string | undefined
  disabled?: boolean | undefined
  showInput?: boolean | undefined
  showMarkers?: boolean | undefined
  className?: string | undefined
}

export function ParamRangeSlider({
  param,
  value,
  onChange,
  error,
  warning,
  disabled = false,
  showInput = true,
  showMarkers = true,
  className,
}: ParamRangeSliderProps) {
  const {
    min = 0,
    max = 100,
    step = 1,
    unit = '',
    precision = 2,
    rangeLabels = ['Min', 'Max'],
  } = param.config

  const trackRef = useRef<HTMLDivElement>(null)

  const minPercent = ((value.min - min) / (max - min)) * 100
  const maxPercent = ((value.max - min) / (max - min)) * 100

  const hasError = !!error
  const hasWarning = !!warning && !hasError

  const clamp = useCallback((val: number) => Math.min(max, Math.max(min, val)), [min, max])

  const handleMinChange = useCallback(
    (newMin: number) => {
      const clamped = clamp(newMin)
      if (clamped <= value.max) {
        onChange({ min: clamped, max: value.max })
      }
    },
    [clamp, value.max, onChange]
  )

  const handleMaxChange = useCallback(
    (newMax: number) => {
      const clamped = clamp(newMax)
      if (clamped >= value.min) {
        onChange({ min: value.min, max: clamped })
      }
    },
    [clamp, value.min, onChange]
  )

  const formatValue = (val: number) =>
    precision !== undefined ? val.toFixed(precision) : val.toString()

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-foreground">{param.label}</label>
        {param.description && (
          <span className="text-xs text-muted-foreground">{param.description}</span>
        )}
      </div>

      <div className="relative flex h-8 items-center" ref={trackRef}>
        <div
          className={cn(
            'absolute left-0 right-0 h-2 rounded-full',
            hasError ? 'bg-red-100 dark:bg-red-950' : 'bg-muted'
          )}
        />

        <div
          className={cn(
            'absolute h-2 rounded-full transition-all duration-100',
            hasError ? 'bg-red-500' : hasWarning ? 'bg-yellow-500' : 'bg-primary',
            disabled && 'opacity-50'
          )}
          style={{
            left: `${minPercent}%`,
            width: `${maxPercent - minPercent}%`,
          }}
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value.min}
          onChange={(e) => handleMinChange(parseFloat(e.target.value))}
          disabled={disabled}
          className="absolute inset-0 z-10 h-8 w-full cursor-pointer opacity-0"
          style={{ touchAction: 'none' }}
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value.max}
          onChange={(e) => handleMaxChange(parseFloat(e.target.value))}
          disabled={disabled}
          className="absolute inset-0 z-20 h-8 w-full cursor-pointer opacity-0"
          style={{ touchAction: 'none' }}
        />

        <div
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2',
            'z-30 h-5 w-5 rounded-full border-2 shadow-md',
            'transition-all duration-100',
            hasError
              ? 'border-red-600 bg-red-500'
              : hasWarning
                ? 'border-yellow-600 bg-yellow-500'
                : 'border-primary-foreground bg-primary',
            disabled && 'opacity-50'
          )}
          style={{ left: `${minPercent}%` }}
        />

        <div
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2',
            'z-30 h-5 w-5 rounded-full border-2 shadow-md',
            'transition-all duration-100',
            hasError
              ? 'border-red-600 bg-red-500'
              : hasWarning
                ? 'border-yellow-600 bg-yellow-500'
                : 'border-primary-foreground bg-primary',
            disabled && 'opacity-50'
          )}
          style={{ left: `${maxPercent}%` }}
        />
      </div>

      {showInput && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1">
            <span className="w-8 text-xs text-muted-foreground">{rangeLabels[0]}</span>
            <input
              type="number"
              min={min}
              max={value.max}
              step={step}
              value={formatValue(value.min)}
              onChange={(e) => handleMinChange(parseFloat(e.target.value))}
              disabled={disabled}
              className={cn(
                'h-8 w-20 rounded-md border bg-background px-2 text-right text-sm',
                'focus:outline-none focus:ring-2 focus:ring-ring',
                hasError && 'border-red-500 focus:ring-red-500',
                hasWarning && 'border-yellow-500 focus:ring-yellow-500',
                disabled && 'cursor-not-allowed opacity-50'
              )}
            />
            {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
          </div>

          <span className="text-muted-foreground">-</span>

          <div className="flex items-center gap-1">
            <span className="w-8 text-xs text-muted-foreground">{rangeLabels[1]}</span>
            <input
              type="number"
              min={value.min}
              max={max}
              step={step}
              value={formatValue(value.max)}
              onChange={(e) => handleMaxChange(parseFloat(e.target.value))}
              disabled={disabled}
              className={cn(
                'h-8 w-20 rounded-md border bg-background px-2 text-right text-sm',
                'focus:outline-none focus:ring-2 focus:ring-ring',
                hasError && 'border-red-500 focus:ring-red-500',
                hasWarning && 'border-yellow-500 focus:ring-yellow-500',
                disabled && 'cursor-not-allowed opacity-50'
              )}
            />
            {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
          </div>
        </div>
      )}

      {showMarkers && (
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>
            {min}
            {unit}
          </span>
          <span>
            {max}
            {unit}
          </span>
        </div>
      )}

      {(error || warning) && (
        <p className={cn('text-xs', error ? 'text-red-500' : 'text-yellow-600')}>
          {error || warning}
        </p>
      )}
    </div>
  )
}

export default ParamRangeSlider
