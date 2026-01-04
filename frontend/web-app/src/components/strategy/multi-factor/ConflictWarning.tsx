'use client'

/**
 * ConflictWarning - S07 条件冲突警告组件
 *
 * 显示检测到的条件冲突及修复建议
 */

import React from 'react'
import { cn } from '@/lib/utils'
import { AlertTriangle, XCircle, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import type { Conflict, ConflictType, FactorType } from '@delta/common-types'

// =============================================================================
// Types
// =============================================================================

interface ConflictWarningProps {
  conflicts: Conflict[]
  onDismiss?: () => void
  className?: string
}

interface ConflictItemProps {
  conflict: Conflict
}

// =============================================================================
// Helper Functions
// =============================================================================

function getConflictIcon(type: ConflictType) {
  switch (type) {
    case 'contradiction':
      return <XCircle className="w-4 h-4 text-red-400" />
    case 'mutual_exclusion':
      return <AlertTriangle className="w-4 h-4 text-amber-400" />
    case 'redundancy':
      return <AlertCircle className="w-4 h-4 text-blue-400" />
    default:
      return <AlertCircle className="w-4 h-4 text-zinc-400" />
  }
}

function getConflictTypeName(type: ConflictType): string {
  switch (type) {
    case 'contradiction':
      return '矛盾'
    case 'mutual_exclusion':
      return '互斥'
    case 'redundancy':
      return '冗余'
    default:
      return type
  }
}

function getConflictTypeColor(type: ConflictType): string {
  switch (type) {
    case 'contradiction':
      return 'bg-red-500/20 text-red-400 border-red-500/30'
    case 'mutual_exclusion':
      return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
    case 'redundancy':
      return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
    default:
      return 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30'
  }
}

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

// =============================================================================
// ConflictItem Component
// =============================================================================

function ConflictItem({ conflict }: ConflictItemProps) {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="p-3 rounded-lg bg-zinc-900/50 border border-zinc-800">
        <CollapsibleTrigger asChild>
          <div className="flex items-start gap-3 cursor-pointer">
            {getConflictIcon(conflict.type)}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="outline" className={getConflictTypeColor(conflict.type)}>
                  {getConflictTypeName(conflict.type)}
                </Badge>
                <span className="text-xs text-zinc-500">
                  涉及 {conflict.factors.length} 个因子
                </span>
              </div>
              <p className="text-sm text-zinc-300">{conflict.message}</p>
            </div>
            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0">
              {isOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </Button>
          </div>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="mt-3 pt-3 border-t border-zinc-800 space-y-2">
            {/* Involved factors */}
            <div>
              <span className="text-xs text-zinc-500">涉及因子:</span>
              <div className="flex flex-wrap gap-1 mt-1">
                {conflict.factors.map((factor) => (
                  <Badge key={factor.id} variant="secondary" className="text-xs">
                    {getFactorTypeName(factor.type)}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Suggestion */}
            {conflict.suggestion && (
              <div className="p-2 rounded bg-zinc-800/50">
                <span className="text-xs text-zinc-500">建议:</span>
                <p className="text-xs text-zinc-300 mt-1">{conflict.suggestion}</p>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

// =============================================================================
// ConflictWarning Component
// =============================================================================

export function ConflictWarning({
  conflicts,
  onDismiss,
  className,
}: ConflictWarningProps) {
  if (conflicts.length === 0) {
    return null
  }

  // Count by type
  const contradictions = conflicts.filter((c) => c.type === 'contradiction').length
  const mutualExclusions = conflicts.filter((c) => c.type === 'mutual_exclusion').length
  const redundancies = conflicts.filter((c) => c.type === 'redundancy').length
  const hasCritical = contradictions > 0 || mutualExclusions > 0

  return (
    <div
      className={cn(
        'p-4 rounded-lg border',
        hasCritical
          ? 'bg-red-500/5 border-red-500/30'
          : 'bg-amber-500/5 border-amber-500/30',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle
            className={cn('w-5 h-5', hasCritical ? 'text-red-400' : 'text-amber-400')}
          />
          <h3 className="text-sm font-medium text-zinc-200">
            检测到 {conflicts.length} 个条件冲突
          </h3>
        </div>
        {onDismiss && (
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            忽略
          </Button>
        )}
      </div>

      {/* Summary */}
      <div className="flex items-center gap-3 mb-4 text-xs text-zinc-400">
        {contradictions > 0 && (
          <span className="text-red-400">{contradictions} 个矛盾</span>
        )}
        {mutualExclusions > 0 && (
          <span className="text-amber-400">{mutualExclusions} 个互斥</span>
        )}
        {redundancies > 0 && (
          <span className="text-blue-400">{redundancies} 个冗余</span>
        )}
      </div>

      {/* Warning message */}
      {hasCritical && (
        <div className="p-2 mb-4 rounded bg-red-500/10 border border-red-500/20">
          <p className="text-xs text-red-300">
            存在严重冲突！当前条件组合可能永远无法触发信号，请修正后再保存策略。
          </p>
        </div>
      )}

      {/* Conflict list */}
      <div className="space-y-2">
        {conflicts.map((conflict, index) => (
          <ConflictItem key={index} conflict={conflict} />
        ))}
      </div>
    </div>
  )
}

export default ConflictWarning
