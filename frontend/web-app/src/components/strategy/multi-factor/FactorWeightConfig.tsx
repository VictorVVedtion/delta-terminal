'use client'

/**
 * FactorWeightConfig - S07 因子权重配置组件
 *
 * 配置各因子的权重，支持预设模板和自动归一化
 */

import React, { useMemo, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { Lock, Unlock, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type {
  FactorCondition,
  FactorType,
  WeightTemplate,
  WeightTemplateId,
  WEIGHT_TEMPLATES,
} from '@delta/common-types'

// =============================================================================
// Types
// =============================================================================

interface FactorWeightConfigProps {
  factors: FactorCondition[]
  onWeightChange: (factorId: string, weight: number) => void
  onLockToggle?: (factorId: string) => void
  onTemplateApply?: (templateId: WeightTemplateId) => void
  currentTemplateId?: WeightTemplateId
  className?: string
}

interface FactorWeightRowProps {
  factor: FactorCondition
  normalizedWeight: number
  onWeightChange: (weight: number) => void
  onLockToggle?: () => void
}

// =============================================================================
// Weight Templates (inline for component independence)
// =============================================================================

const TEMPLATES: WeightTemplate[] = [
  {
    id: 'trend',
    name: '趋势型',
    description: '适合单边趋势行情，侧重趋势指标',
    weights: {
      MA: 25,
      EMA: 15,
      MACD: 20,
      ADX: 10,
      RSI: 10,
      BOLL: 10,
      VOL_MA: 10,
    },
  },
  {
    id: 'momentum',
    name: '动量型',
    description: '适合震荡行情，侧重超买超卖信号',
    weights: {
      RSI: 25,
      KDJ: 20,
      CCI: 15,
      MA: 10,
      MACD: 10,
      BOLL: 10,
      VOL_MA: 10,
    },
  },
  {
    id: 'balanced',
    name: '均衡型',
    description: '各指标权重相等，适合通用场景',
    weights: {},
  },
  {
    id: 'volatility',
    name: '波动型',
    description: '侧重波动率指标，适合突破策略',
    weights: {
      BOLL: 30,
      ATR: 20,
      PRICE_BREAKOUT: 20,
      MA: 15,
      VOL_MA: 15,
    },
  },
]

// =============================================================================
// Helper Functions
// =============================================================================

function getFactorTypeName(type: FactorType): string {
  const names: Record<FactorType, string> = {
    MA: '均线',
    EMA: '指数均线',
    MACD: 'MACD',
    ADX: 'ADX',
    RSI: 'RSI',
    KDJ: 'KDJ',
    CCI: 'CCI',
    WILLIAMS: '威廉',
    BOLL: '布林带',
    ATR: 'ATR',
    OBV: 'OBV',
    VOL_MA: '量均线',
    PRICE_BREAKOUT: '价格突破',
    KEY_LEVEL: '关键价位',
    TIME_RANGE: '时间范围',
    TIME_PERIODIC: '周期时间',
  }
  return names[type] || type
}

function getFactorCategory(type: FactorType): string {
  const categories: Record<FactorType, string> = {
    MA: '趋势',
    EMA: '趋势',
    MACD: '趋势',
    ADX: '趋势',
    RSI: '动量',
    KDJ: '动量',
    CCI: '动量',
    WILLIAMS: '动量',
    BOLL: '波动',
    ATR: '波动',
    OBV: '成交量',
    VOL_MA: '成交量',
    PRICE_BREAKOUT: '形态',
    KEY_LEVEL: '形态',
    TIME_RANGE: '时间',
    TIME_PERIODIC: '时间',
  }
  return categories[type] || '其他'
}

function getCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    趋势: 'bg-blue-500/20 text-blue-400',
    动量: 'bg-purple-500/20 text-purple-400',
    波动: 'bg-orange-500/20 text-orange-400',
    成交量: 'bg-green-500/20 text-green-400',
    形态: 'bg-pink-500/20 text-pink-400',
    时间: 'bg-cyan-500/20 text-cyan-400',
  }
  return colors[category] || 'bg-zinc-500/20 text-zinc-400'
}

// =============================================================================
// FactorWeightRow Component
// =============================================================================

function FactorWeightRow({
  factor,
  normalizedWeight,
  onWeightChange,
  onLockToggle,
}: FactorWeightRowProps) {
  const category = getFactorCategory(factor.type)
  const isLocked = factor.locked ?? false

  return (
    <div
      className={cn(
        'group flex items-center gap-3 rounded-lg p-3',
        'border border-zinc-800 bg-zinc-900/50',
        !factor.enabled && 'opacity-50'
      )}
    >
      {/* Factor info */}
      <div className="flex min-w-[140px] items-center gap-2">
        <Badge className={cn('text-xs', getCategoryColor(category))}>{category}</Badge>
        <span className="text-sm text-zinc-300">{getFactorTypeName(factor.type)}</span>
      </div>

      {/* Weight slider */}
      <div className="flex flex-1 items-center gap-3">
        <Slider
          value={factor.weight}
          onChange={onWeightChange}
          min={0}
          max={100}
          step={5}
          disabled={isLocked || !factor.enabled}
          className="flex-1"
          showValue={false}
        />
        <div className="w-20 text-right">
          <span className="text-sm font-medium text-zinc-300">{factor.weight}%</span>
          <span className="ml-1 text-xs text-zinc-500">({normalizedWeight.toFixed(1)}%)</span>
        </div>
      </div>

      {/* Lock toggle */}
      {onLockToggle && (
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'h-7 w-7',
            isLocked ? 'text-amber-400' : 'text-zinc-500 opacity-0 group-hover:opacity-100'
          )}
          onClick={onLockToggle}
          disabled={!factor.enabled}
        >
          {isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
        </Button>
      )}
    </div>
  )
}

// =============================================================================
// FactorWeightConfig Component
// =============================================================================

export function FactorWeightConfig({
  factors,
  onWeightChange,
  onLockToggle,
  onTemplateApply,
  currentTemplateId,
  className,
}: FactorWeightConfigProps) {
  // Calculate normalized weights (total = 100%)
  const { normalizedWeights, totalWeight, unlockedTotal } = useMemo(() => {
    const enabledFactors = factors.filter((f) => f.enabled && f.weight > 0)
    const total = enabledFactors.reduce((sum, f) => sum + f.weight, 0)

    // Calculate locked weight total
    const lockedTotal = enabledFactors.filter((f) => f.locked).reduce((sum, f) => sum + f.weight, 0)

    const unlocked = total - lockedTotal

    // Normalize weights
    const normalized = new Map<string, number>()
    for (const factor of enabledFactors) {
      normalized.set(factor.id, total > 0 ? (factor.weight / total) * 100 : 0)
    }

    return {
      normalizedWeights: normalized,
      totalWeight: total,
      unlockedTotal: unlocked,
    }
  }, [factors])

  // Handle weight change with auto-normalization
  const handleWeightChange = useCallback(
    (factorId: string, newWeight: number) => {
      onWeightChange(factorId, newWeight)
    },
    [onWeightChange]
  )

  // Group factors by category
  const groupedFactors = useMemo(() => {
    const groups: Record<string, FactorCondition[]> = {}
    for (const factor of factors) {
      const category = getFactorCategory(factor.type)
      if (!groups[category]) {
        groups[category] = []
      }
      groups[category].push(factor)
    }
    return groups
  }, [factors])

  // Is custom mode (no template or modified from template)
  const isCustom = !currentTemplateId

  return (
    <div className={cn('rounded-lg border border-zinc-800 bg-zinc-950/50 p-4', className)}>
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium text-zinc-300">因子权重配置</h3>
          <p className="mt-1 text-xs text-zinc-500">权重总和: {totalWeight}% (自动归一化为 100%)</p>
        </div>

        {/* Template selector */}
        {onTemplateApply && (
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <Select
              value={currentTemplateId || 'custom'}
              onValueChange={(v) => {
                if (v !== 'custom') {
                  onTemplateApply(v as WeightTemplateId)
                }
              }}
            >
              <SelectTrigger className="h-8 w-[140px] border-zinc-700 bg-zinc-900 text-xs">
                <SelectValue placeholder="选择模板" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="custom">
                  <span className="text-zinc-400">自定义</span>
                </SelectItem>
                {TEMPLATES.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    <div>
                      <span>{template.name}</span>
                      <span className="ml-2 text-xs text-zinc-500">{template.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Weight rows by category */}
      <div className="space-y-4">
        {Object.entries(groupedFactors).map(([category, categoryFactors]) => (
          <div key={category}>
            <div className="mb-2 text-xs font-medium text-zinc-500">{category}</div>
            <div className="space-y-2">
              {categoryFactors.map((factor) => (
                <FactorWeightRow
                  key={factor.id}
                  factor={factor}
                  normalizedWeight={normalizedWeights.get(factor.id) || 0}
                  onWeightChange={(weight) => handleWeightChange(factor.id, weight)}
                  onLockToggle={onLockToggle ? () => onLockToggle(factor.id) : undefined}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Empty state */}
      {factors.length === 0 && (
        <div className="py-8 text-center text-zinc-500">
          <p className="text-sm">暂无因子条件</p>
          <p className="mt-1 text-xs">请先在条件树中添加因子条件</p>
        </div>
      )}

      {/* Summary */}
      {factors.length > 0 && (
        <div className="mt-4 border-t border-zinc-800 pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-500">
              已启用 {factors.filter((f) => f.enabled).length} / {factors.length} 个因子
            </span>
            <span
              className={cn(
                'font-medium',
                totalWeight === 100 ? 'text-green-400' : 'text-amber-400'
              )}
            >
              {totalWeight === 100 ? '权重已平衡' : `权重总和: ${totalWeight}%`}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

export default FactorWeightConfig
