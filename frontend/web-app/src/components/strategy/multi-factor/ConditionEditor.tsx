'use client'

/**
 * ConditionEditor - S07 条件编辑器组件
 *
 * 编辑单个因子条件的参数、操作符和阈值
 */

import React, { useState, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { X, Check, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import type {
  FactorCondition,
  FactorType,
  FactorParams,
  ConditionOperator,
  FactorMetadata,
  FACTOR_METADATA,
} from '@delta/common-types'

// =============================================================================
// Types
// =============================================================================

interface ConditionEditorProps {
  condition?: FactorCondition
  onSave: (condition: FactorCondition) => void
  onCancel: () => void
  className?: string
}

// =============================================================================
// Factor Metadata (inline for component independence)
// =============================================================================

const FACTOR_OPTIONS: { type: FactorType; name: string; category: string }[] = [
  // 趋势指标
  { type: 'MA', name: '移动平均线 (MA)', category: '趋势指标' },
  { type: 'EMA', name: '指数均线 (EMA)', category: '趋势指标' },
  { type: 'MACD', name: 'MACD', category: '趋势指标' },
  { type: 'ADX', name: '平均趋向指数 (ADX)', category: '趋势指标' },
  // 动量指标
  { type: 'RSI', name: '相对强弱 (RSI)', category: '动量指标' },
  { type: 'KDJ', name: 'KDJ 随机指标', category: '动量指标' },
  { type: 'CCI', name: '商品通道 (CCI)', category: '动量指标' },
  { type: 'WILLIAMS', name: '威廉指标', category: '动量指标' },
  // 波动指标
  { type: 'BOLL', name: '布林带', category: '波动指标' },
  { type: 'ATR', name: '真实波幅 (ATR)', category: '波动指标' },
  // 成交量
  { type: 'OBV', name: '能量潮 (OBV)', category: '成交量' },
  { type: 'VOL_MA', name: '成交量均线', category: '成交量' },
  // 价格形态
  { type: 'PRICE_BREAKOUT', name: '价格突破', category: '价格形态' },
  { type: 'KEY_LEVEL', name: '关键价位', category: '价格形态' },
  // 时间条件
  { type: 'TIME_RANGE', name: '时间范围', category: '时间条件' },
  { type: 'TIME_PERIODIC', name: '周期时间', category: '时间条件' },
]

const OPERATOR_OPTIONS: { value: ConditionOperator; label: string; description: string }[] = [
  { value: '>', label: '大于 (>)', description: '指标值大于阈值' },
  { value: '<', label: '小于 (<)', description: '指标值小于阈值' },
  { value: '>=', label: '大于等于 (>=)', description: '指标值大于或等于阈值' },
  { value: '<=', label: '小于等于 (<=)', description: '指标值小于或等于阈值' },
  { value: '=', label: '等于 (=)', description: '指标值等于阈值' },
  { value: 'CROSS_UP', label: '金叉', description: '指标向上穿越' },
  { value: 'CROSS_DOWN', label: '死叉', description: '指标向下穿越' },
  { value: 'BREAKOUT', label: '向上突破', description: '价格向上突破' },
  { value: 'BREAKDOWN', label: '向下突破', description: '价格向下突破' },
]

// Default params for each factor type
const DEFAULT_PARAMS: Record<FactorType, FactorParams> = {
  MA: { period: 20, source: 'close' },
  EMA: { period: 20, source: 'close' },
  MACD: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
  ADX: { period: 14 },
  RSI: { period: 14 },
  KDJ: { kPeriod: 9, dPeriod: 3, jPeriod: 3 },
  CCI: { period: 20 },
  WILLIAMS: { period: 14 },
  BOLL: { period: 20, stdDev: 2 },
  ATR: { period: 14 },
  OBV: {},
  VOL_MA: { period: 20 },
  PRICE_BREAKOUT: { lookbackPeriod: 20, direction: 'high' },
  KEY_LEVEL: { price: 0, direction: 'cross' },
  TIME_RANGE: { startHour: 9, startMinute: 0, endHour: 17, endMinute: 0, timezone: 'UTC' },
  TIME_PERIODIC: { type: 'weekly', days: [1, 2, 3, 4, 5] },
} as const

// =============================================================================
// Helper Components
// =============================================================================

interface ParamFieldProps {
  label: string
  value: number | string
  onChange: (value: number | string) => void
  type?: 'number' | 'text' | 'select'
  options?: { value: string; label: string }[]
  min?: number
  max?: number
  step?: number
  description?: string
}

function ParamField({
  label,
  value,
  onChange,
  type = 'number',
  options,
  min,
  max,
  step = 1,
  description,
}: ParamFieldProps) {
  if (type === 'select' && options) {
    return (
      <div className="space-y-2">
        <Label className="text-xs text-zinc-400">{label}</Label>
        <Select value={String(value)} onValueChange={onChange}>
          <SelectTrigger className="h-9 bg-zinc-900 border-zinc-700">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1">
        <Label className="text-xs text-zinc-400">{label}</Label>
        {description && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="w-3 h-3 text-zinc-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-xs">{description}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      <Input
        type={type}
        value={value}
        onChange={(e) => onChange(type === 'number' ? Number(e.target.value) : e.target.value)}
        min={min}
        max={max}
        step={step}
        className="h-9 bg-zinc-900 border-zinc-700"
      />
    </div>
  )
}

// =============================================================================
// Factor Params Editor
// =============================================================================

interface FactorParamsEditorProps {
  type: FactorType
  params: FactorParams
  onChange: (params: FactorParams) => void
}

function FactorParamsEditor({ type, params, onChange }: FactorParamsEditorProps) {
  const updateParam = (key: string, value: number | string) => {
    onChange({ ...params, [key]: value })
  }

  switch (type) {
    case 'MA':
    case 'EMA':
      return (
        <div className="grid grid-cols-2 gap-3">
          <ParamField
            label="周期"
            value={(params as any).period || 20}
            onChange={(v) => updateParam('period', v)}
            min={5}
            max={200}
          />
          <ParamField
            label="数据源"
            value={(params as any).source || 'close'}
            onChange={(v) => updateParam('source', v)}
            type="select"
            options={[
              { value: 'close', label: '收盘价' },
              { value: 'open', label: '开盘价' },
              { value: 'high', label: '最高价' },
              { value: 'low', label: '最低价' },
            ]}
          />
        </div>
      )

    case 'MACD':
      return (
        <div className="grid grid-cols-3 gap-3">
          <ParamField
            label="快线周期"
            value={(params as any).fastPeriod || 12}
            onChange={(v) => updateParam('fastPeriod', v)}
            min={5}
            max={50}
          />
          <ParamField
            label="慢线周期"
            value={(params as any).slowPeriod || 26}
            onChange={(v) => updateParam('slowPeriod', v)}
            min={10}
            max={100}
          />
          <ParamField
            label="信号线周期"
            value={(params as any).signalPeriod || 9}
            onChange={(v) => updateParam('signalPeriod', v)}
            min={3}
            max={20}
          />
        </div>
      )

    case 'RSI':
    case 'ADX':
    case 'CCI':
    case 'WILLIAMS':
    case 'ATR':
    case 'VOL_MA':
      return (
        <div className="w-1/2">
          <ParamField
            label="周期"
            value={(params as any).period || 14}
            onChange={(v) => updateParam('period', v)}
            min={5}
            max={100}
          />
        </div>
      )

    case 'KDJ':
      return (
        <div className="grid grid-cols-3 gap-3">
          <ParamField
            label="K 周期"
            value={(params as any).kPeriod || 9}
            onChange={(v) => updateParam('kPeriod', v)}
            min={5}
            max={30}
          />
          <ParamField
            label="D 周期"
            value={(params as any).dPeriod || 3}
            onChange={(v) => updateParam('dPeriod', v)}
            min={2}
            max={10}
          />
          <ParamField
            label="J 周期"
            value={(params as any).jPeriod || 3}
            onChange={(v) => updateParam('jPeriod', v)}
            min={2}
            max={10}
          />
        </div>
      )

    case 'BOLL':
      return (
        <div className="grid grid-cols-2 gap-3">
          <ParamField
            label="周期"
            value={(params as any).period || 20}
            onChange={(v) => updateParam('period', v)}
            min={10}
            max={50}
          />
          <ParamField
            label="标准差倍数"
            value={(params as any).stdDev || 2}
            onChange={(v) => updateParam('stdDev', v)}
            min={1}
            max={4}
            step={0.5}
          />
        </div>
      )

    case 'PRICE_BREAKOUT':
      return (
        <div className="grid grid-cols-2 gap-3">
          <ParamField
            label="回看周期"
            value={(params as any).lookbackPeriod || 20}
            onChange={(v) => updateParam('lookbackPeriod', v)}
            min={5}
            max={100}
          />
          <ParamField
            label="突破方向"
            value={(params as any).direction || 'high'}
            onChange={(v) => updateParam('direction', v)}
            type="select"
            options={[
              { value: 'high', label: '突破高点' },
              { value: 'low', label: '突破低点' },
              { value: 'both', label: '双向' },
            ]}
          />
        </div>
      )

    case 'KEY_LEVEL':
      return (
        <div className="grid grid-cols-2 gap-3">
          <ParamField
            label="关键价位"
            value={(params as any).price || 0}
            onChange={(v) => updateParam('price', v)}
            min={0}
            step={0.01}
          />
          <ParamField
            label="触发条件"
            value={(params as any).direction || 'cross'}
            onChange={(v) => updateParam('direction', v)}
            type="select"
            options={[
              { value: 'above', label: '价格在上方' },
              { value: 'below', label: '价格在下方' },
              { value: 'cross', label: '穿越价位' },
            ]}
          />
        </div>
      )

    case 'OBV':
      return (
        <p className="text-sm text-zinc-500 italic">OBV 无需额外参数配置</p>
      )

    default:
      return null
  }
}

// =============================================================================
// ConditionEditor Component
// =============================================================================

export function ConditionEditor({
  condition,
  onSave,
  onCancel,
  className,
}: ConditionEditorProps) {
  const isEditing = !!condition

  // Form state
  const [factorType, setFactorType] = useState<FactorType>(condition?.type || 'RSI')
  const [params, setParams] = useState<FactorParams>(
    condition?.params || DEFAULT_PARAMS[factorType]
  )
  const [operator, setOperator] = useState<ConditionOperator>(condition?.operator || '>')
  const [threshold, setThreshold] = useState<number | 'cross'>(condition?.threshold || 70)
  const [weight, setWeight] = useState(condition?.weight || 10)
  const [enabled, setEnabled] = useState(condition?.enabled ?? true)

  // Handle factor type change
  const handleTypeChange = (type: FactorType) => {
    setFactorType(type)
    setParams(DEFAULT_PARAMS[type])
    // Reset threshold based on factor type
    if (type === 'RSI') setThreshold(70)
    else if (type === 'CCI') setThreshold(100)
    else if (type === 'MACD' || type === 'MA' || type === 'EMA') {
      setOperator('CROSS_UP')
      setThreshold('cross')
    } else setThreshold(0)
  }

  // Is cross operator
  const isCrossOperator = ['CROSS_UP', 'CROSS_DOWN', 'BREAKOUT', 'BREAKDOWN'].includes(operator)

  // Handle save
  const handleSave = () => {
    const newCondition: FactorCondition = {
      id: condition?.id || `condition-${Date.now()}`,
      type: factorType,
      params,
      operator,
      threshold: isCrossOperator ? 'cross' : threshold,
      weight,
      enabled,
    }
    onSave(newCondition)
  }

  // Group factor options by category
  const groupedFactors = useMemo(() => {
    const groups: Record<string, typeof FACTOR_OPTIONS> = {}
    for (const factor of FACTOR_OPTIONS) {
      if (!groups[factor.category]) {
        groups[factor.category] = []
      }
      groups[factor.category].push(factor)
    }
    return groups
  }, [])

  return (
    <div className={cn('p-4 rounded-lg bg-zinc-950 border border-zinc-800', className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-zinc-300">
          {isEditing ? '编辑条件' : '添加条件'}
        </h3>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onCancel}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Form */}
      <div className="space-y-4">
        {/* Factor Type */}
        <div className="space-y-2">
          <Label className="text-xs text-zinc-400">指标类型</Label>
          <Select value={factorType} onValueChange={(v) => handleTypeChange(v as FactorType)}>
            <SelectTrigger className="h-9 bg-zinc-900 border-zinc-700">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(groupedFactors).map(([category, factors]) => (
                <div key={category}>
                  <div className="px-2 py-1.5 text-xs font-semibold text-zinc-500">
                    {category}
                  </div>
                  {factors.map((factor) => (
                    <SelectItem key={factor.type} value={factor.type}>
                      {factor.name}
                    </SelectItem>
                  ))}
                </div>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Factor Params */}
        <div className="space-y-2">
          <Label className="text-xs text-zinc-400">指标参数</Label>
          <FactorParamsEditor type={factorType} params={params} onChange={setParams} />
        </div>

        {/* Operator */}
        <div className="space-y-2">
          <Label className="text-xs text-zinc-400">触发条件</Label>
          <Select value={operator} onValueChange={(v) => setOperator(v as ConditionOperator)}>
            <SelectTrigger className="h-9 bg-zinc-900 border-zinc-700">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPERATOR_OPTIONS.map((op) => (
                <SelectItem key={op.value} value={op.value}>
                  <div>
                    <span>{op.label}</span>
                    <span className="ml-2 text-xs text-zinc-500">{op.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Threshold (only for non-cross operators) */}
        {!isCrossOperator && (
          <div className="space-y-2">
            <Label className="text-xs text-zinc-400">阈值</Label>
            <Input
              type="number"
              value={typeof threshold === 'number' ? threshold : 0}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="h-9 bg-zinc-900 border-zinc-700"
            />
          </div>
        )}

        {/* Weight */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-zinc-400">权重</Label>
            <span className="text-xs text-zinc-500">{weight}%</span>
          </div>
          <Slider
            value={[weight]}
            onValueChange={([v]) => setWeight(v)}
            min={0}
            max={100}
            step={5}
            className="py-2"
          />
        </div>

        {/* Enabled */}
        <div className="flex items-center justify-between">
          <Label className="text-xs text-zinc-400">启用此条件</Label>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 mt-6 pt-4 border-t border-zinc-800">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          取消
        </Button>
        <Button size="sm" onClick={handleSave}>
          <Check className="w-4 h-4 mr-1" />
          保存
        </Button>
      </div>
    </div>
  )
}

export default ConditionEditor
