'use client'

/**
 * ConditionTree - S07 条件树可视化组件
 *
 * 可视化展示多因子策略的条件组合，支持 AND/OR 逻辑嵌套
 */

import React, { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { ChevronDown, ChevronRight, Plus, Trash2, GripVertical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type {
  ConditionGroup,
  FactorCondition,
  isConditionGroup,
  FactorType,
  ConditionOperator,
} from '@delta/common-types'

// =============================================================================
// Types
// =============================================================================

interface ConditionTreeProps {
  rootCondition: ConditionGroup
  onConditionClick?: (condition: FactorCondition) => void
  onGroupClick?: (group: ConditionGroup) => void
  onAddCondition?: (parentGroupId: string) => void
  onAddGroup?: (parentGroupId: string) => void
  onRemove?: (id: string) => void
  onToggleCollapse?: (groupId: string) => void
  onToggleLogic?: (groupId: string) => void
  readOnly?: boolean
  className?: string
}

interface ConditionNodeProps {
  condition: FactorCondition
  onClick?: () => void
  onRemove?: () => void
  readOnly?: boolean
}

interface GroupNodeProps {
  group: ConditionGroup
  depth: number
  onConditionClick?: (condition: FactorCondition) => void
  onGroupClick?: (group: ConditionGroup) => void
  onAddCondition?: (parentGroupId: string) => void
  onAddGroup?: (parentGroupId: string) => void
  onRemove?: (id: string) => void
  onToggleCollapse?: (groupId: string) => void
  onToggleLogic?: (groupId: string) => void
  readOnly?: boolean
}

// =============================================================================
// Helper Functions
// =============================================================================

/** 获取因子类型显示名称 */
function getFactorTypeName(type: FactorType): string {
  const names: Record<FactorType, string> = {
    MA: '均线',
    EMA: '指数均线',
    MACD: 'MACD',
    ADX: 'ADX',
    RSI: 'RSI',
    KDJ: 'KDJ',
    CCI: 'CCI',
    WILLIAMS: '威廉指标',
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

/** 获取操作符显示符号 */
function getOperatorSymbol(operator: ConditionOperator): string {
  const symbols: Record<ConditionOperator, string> = {
    '>': '>',
    '<': '<',
    '=': '=',
    '>=': '>=',
    '<=': '<=',
    CROSS_UP: '金叉',
    CROSS_DOWN: '死叉',
    BREAKOUT: '突破',
    BREAKDOWN: '跌破',
  }
  return symbols[operator] || operator
}

/** 格式化阈值显示 */
function formatThreshold(threshold: number | 'cross'): string {
  if (threshold === 'cross') return ''
  return String(threshold)
}

// =============================================================================
// ConditionNode Component
// =============================================================================

function ConditionNode({ condition, onClick, onRemove, readOnly }: ConditionNodeProps) {
  const operatorSymbol = getOperatorSymbol(condition.operator)
  const thresholdStr = formatThreshold(condition.threshold)

  return (
    <div
      className={cn(
        'group flex items-center gap-2 p-3 rounded-lg border transition-all',
        'bg-zinc-900/50 border-zinc-700',
        !readOnly && 'hover:border-zinc-500 cursor-pointer',
        !condition.enabled && 'opacity-50'
      )}
      onClick={onClick}
    >
      {/* Drag handle */}
      {!readOnly && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity cursor-grab">
          <GripVertical className="w-4 h-4 text-zinc-500" />
        </div>
      )}

      {/* Factor info */}
      <div className="flex-1 flex items-center gap-2">
        <Badge variant="outline" className="bg-zinc-800 text-zinc-300 border-zinc-600">
          {getFactorTypeName(condition.type)}
        </Badge>
        <span className="text-sm text-zinc-400">
          {operatorSymbol} {thresholdStr}
        </span>
        {condition.weight > 0 && (
          <span className="text-xs text-zinc-500">
            (权重: {condition.weight}%)
          </span>
        )}
      </div>

      {/* Remove button */}
      {!readOnly && onRemove && (
        <Button
          variant="ghost"
          size="icon"
          className="opacity-0 group-hover:opacity-100 h-6 w-6 text-zinc-500 hover:text-red-400"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      )}
    </div>
  )
}

// =============================================================================
// GroupNode Component (Recursive)
// =============================================================================

function GroupNode({
  group,
  depth,
  onConditionClick,
  onGroupClick,
  onAddCondition,
  onAddGroup,
  onRemove,
  onToggleCollapse,
  onToggleLogic,
  readOnly,
}: GroupNodeProps) {
  const isCollapsed = group.collapsed ?? false
  const isAnd = group.logic === 'AND'

  // Max depth check
  if (depth > 3) {
    return (
      <div className="text-sm text-zinc-500 italic">
        最大嵌套深度已达上限
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {/* Group header */}
      <div className="flex items-center gap-2">
        {/* Collapse toggle */}
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={() => onToggleCollapse?.(group.id)}
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </Button>

        {/* Logic toggle */}
        <Button
          variant="outline"
          size="sm"
          className={cn(
            'px-3 py-1 h-7 text-xs font-medium',
            isAnd
              ? 'border-cyan-500/50 text-cyan-400 hover:bg-cyan-500/10'
              : 'border-amber-500/50 text-amber-400 hover:bg-amber-500/10'
          )}
          onClick={() => onToggleLogic?.(group.id)}
          disabled={readOnly}
        >
          {isAnd ? 'AND' : 'OR'}
        </Button>

        {/* Add buttons */}
        {!readOnly && (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-zinc-400 hover:text-zinc-200"
              onClick={() => onAddCondition?.(group.id)}
            >
              <Plus className="w-3 h-3 mr-1" />
              条件
            </Button>
            {depth < 3 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-zinc-400 hover:text-zinc-200"
                onClick={() => onAddGroup?.(group.id)}
              >
                <Plus className="w-3 h-3 mr-1" />
                条件组
              </Button>
            )}
          </>
        )}

        {/* Remove group */}
        {!readOnly && depth > 0 && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-zinc-500 hover:text-red-400 ml-auto"
            onClick={() => onRemove?.(group.id)}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>

      {/* Children */}
      {!isCollapsed && group.children.length > 0 && (
        <div
          className={cn(
            'ml-4 pl-4 space-y-2',
            'border-l-2',
            isAnd ? 'border-cyan-500/30' : 'border-amber-500/30'
          )}
        >
          {group.children.map((child, index) => {
            // Type guard to check if it's a group or condition
            const isGroup = 'logic' in child && 'children' in child

            if (isGroup) {
              return (
                <GroupNode
                  key={child.id}
                  group={child as ConditionGroup}
                  depth={depth + 1}
                  onConditionClick={onConditionClick}
                  onGroupClick={onGroupClick}
                  onAddCondition={onAddCondition}
                  onAddGroup={onAddGroup}
                  onRemove={onRemove}
                  onToggleCollapse={onToggleCollapse}
                  onToggleLogic={onToggleLogic}
                  readOnly={readOnly}
                />
              )
            }

            return (
              <ConditionNode
                key={child.id}
                condition={child as FactorCondition}
                onClick={() => onConditionClick?.(child as FactorCondition)}
                onRemove={() => onRemove?.(child.id)}
                readOnly={readOnly}
              />
            )
          })}
        </div>
      )}

      {/* Empty state */}
      {!isCollapsed && group.children.length === 0 && (
        <div className="ml-4 pl-4 border-l-2 border-zinc-700">
          <div className="text-sm text-zinc-500 italic py-2">
            暂无条件，点击上方按钮添加
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================================================
// ConditionTree Component
// =============================================================================

export function ConditionTree({
  rootCondition,
  onConditionClick,
  onGroupClick,
  onAddCondition,
  onAddGroup,
  onRemove,
  onToggleCollapse,
  onToggleLogic,
  readOnly = false,
  className,
}: ConditionTreeProps) {
  // Count total conditions
  const conditionCount = useMemo(() => {
    let count = 0
    function countConditions(group: ConditionGroup) {
      for (const child of group.children) {
        if ('logic' in child && 'children' in child) {
          countConditions(child as ConditionGroup)
        } else {
          count++
        }
      }
    }
    countConditions(rootCondition)
    return count
  }, [rootCondition])

  return (
    <div className={cn('p-4 rounded-lg bg-zinc-950/50 border border-zinc-800', className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-zinc-300">条件配置</h3>
        <span className="text-xs text-zinc-500">
          共 {conditionCount} 个条件
        </span>
      </div>

      {/* Tree */}
      <GroupNode
        group={rootCondition}
        depth={0}
        onConditionClick={onConditionClick}
        onGroupClick={onGroupClick}
        onAddCondition={onAddCondition}
        onAddGroup={onAddGroup}
        onRemove={onRemove}
        onToggleCollapse={onToggleCollapse}
        onToggleLogic={onToggleLogic}
        readOnly={readOnly}
      />
    </div>
  )
}

export default ConditionTree
