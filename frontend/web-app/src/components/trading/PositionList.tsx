'use client'

/**
 * PositionList - 永续合约仓位列表
 *
 * 显示所有持仓的列表，支持排序、筛选和批量操作
 */

import { useMemo, useState } from 'react'
import { ArrowUpDown, Filter, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

import { PositionCard } from './PositionCard'
import type { PerpetualPosition } from '@/types/perpetual'
import { formatMoney, formatPercent } from '@/types/perpetual'

// =============================================================================
// Types
// =============================================================================

type SortField = 'pnl' | 'size' | 'risk' | 'time'
type SortDirection = 'asc' | 'desc'
type FilterType = 'all' | 'long' | 'short' | 'profit' | 'loss' | 'danger'

interface PositionListProps {
  positions: PerpetualPosition[]
  onClosePosition?: (positionId: string) => void
  onAdjustLeverage?: (positionId: string) => void
  onSetTpSl?: (positionId: string) => void
  className?: string
  compact?: boolean
}

// =============================================================================
// Helper Functions
// =============================================================================

function sortPositions(
  positions: PerpetualPosition[],
  field: SortField,
  direction: SortDirection
): PerpetualPosition[] {
  return [...positions].sort((a, b) => {
    let comparison = 0

    switch (field) {
      case 'pnl':
        comparison = a.unrealizedPnl - b.unrealizedPnl
        break
      case 'size':
        comparison = a.notionalValue - b.notionalValue
        break
      case 'risk':
        // 按距离爆仓的百分比排序（越危险越靠前）
        const aRisk = a.liquidationPrice
          ? Math.abs((a.markPrice - a.liquidationPrice) / a.markPrice)
          : 1
        const bRisk = b.liquidationPrice
          ? Math.abs((b.markPrice - b.liquidationPrice) / b.markPrice)
          : 1
        comparison = aRisk - bRisk
        break
      case 'time':
        comparison = a.openedAt - b.openedAt
        break
    }

    return direction === 'asc' ? comparison : -comparison
  })
}

function filterPositions(
  positions: PerpetualPosition[],
  filter: FilterType
): PerpetualPosition[] {
  switch (filter) {
    case 'long':
      return positions.filter((p) => p.side === 'long')
    case 'short':
      return positions.filter((p) => p.side === 'short')
    case 'profit':
      return positions.filter((p) => p.unrealizedPnl > 0)
    case 'loss':
      return positions.filter((p) => p.unrealizedPnl < 0)
    case 'danger':
      return positions.filter((p) => {
        if (!p.liquidationPrice) return false
        const distance = Math.abs(
          ((p.markPrice - p.liquidationPrice) / p.markPrice) * 100
        )
        return distance < 10
      })
    default:
      return positions
  }
}

// =============================================================================
// Sub Components
// =============================================================================

function SummaryBar({ positions }: { positions: PerpetualPosition[] }) {
  const summary = useMemo(() => {
    const totalPnl = positions.reduce((sum, p) => sum + p.unrealizedPnl, 0)
    const totalValue = positions.reduce((sum, p) => sum + p.notionalValue, 0)
    const longCount = positions.filter((p) => p.side === 'long').length
    const shortCount = positions.filter((p) => p.side === 'short').length
    const dangerCount = positions.filter((p) => {
      if (!p.liquidationPrice) return false
      const distance = Math.abs(
        ((p.markPrice - p.liquidationPrice) / p.markPrice) * 100
      )
      return distance < 10
    }).length

    return { totalPnl, totalValue, longCount, shortCount, dangerCount }
  }, [positions])

  const pnlTrend = summary.totalPnl > 0 ? 'up' : summary.totalPnl < 0 ? 'down' : 'neutral'

  return (
    <div className="flex flex-wrap items-center gap-4 text-sm">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">总持仓价值:</span>
        <span className="font-medium">{formatMoney(summary.totalValue)}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">总盈亏:</span>
        <span
          className={cn(
            'font-medium flex items-center gap-1',
            pnlTrend === 'up' && 'text-green-600',
            pnlTrend === 'down' && 'text-red-600'
          )}
        >
          {pnlTrend === 'up' && <TrendingUp className="h-4 w-4" />}
          {pnlTrend === 'down' && <TrendingDown className="h-4 w-4" />}
          {formatMoney(summary.totalPnl)}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="bg-green-50 text-green-700">
          多 {summary.longCount}
        </Badge>
        <Badge variant="outline" className="bg-red-50 text-red-700">
          空 {summary.shortCount}
        </Badge>
        {summary.dangerCount > 0 && (
          <Badge variant="destructive" className="animate-pulse">
            <AlertTriangle className="h-3 w-3 mr-1" />
            高风险 {summary.dangerCount}
          </Badge>
        )}
      </div>
    </div>
  )
}

function EmptyState({ filter }: { filter: FilterType }) {
  const messages: Record<FilterType, string> = {
    all: '暂无持仓',
    long: '暂无多头仓位',
    short: '暂无空头仓位',
    profit: '暂无盈利仓位',
    loss: '暂无亏损仓位',
    danger: '暂无高风险仓位',
  }

  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="rounded-full bg-muted p-4">
        <Filter className="h-8 w-8 text-muted-foreground" />
      </div>
      <p className="mt-4 text-lg font-medium">{messages[filter]}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        {filter === 'all' ? '开始交易以建立仓位' : '尝试更改筛选条件'}
      </p>
    </div>
  )
}

// =============================================================================
// Main Component
// =============================================================================

export function PositionList({
  positions,
  onClosePosition,
  onAdjustLeverage,
  onSetTpSl,
  className,
  compact = false,
}: PositionListProps) {
  const [sortField, setSortField] = useState<SortField>('pnl')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
  const [filter, setFilter] = useState<FilterType>('all')

  // 处理排序和筛选
  const displayedPositions = useMemo(() => {
    const filtered = filterPositions(positions, filter)
    return sortPositions(filtered, sortField, sortDirection)
  }, [positions, filter, sortField, sortDirection])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection('desc')
    }
  }

  const filterLabels: Record<FilterType, string> = {
    all: '全部',
    long: '多头',
    short: '空头',
    profit: '盈利',
    loss: '亏损',
    danger: '高风险',
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <CardTitle className="text-lg">
            当前持仓 ({positions.length})
          </CardTitle>

          <div className="flex items-center gap-2">
            {/* 筛选下拉 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Filter className="h-4 w-4 mr-2" />
                  {filterLabels[filter]}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>筛选条件</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(Object.keys(filterLabels) as FilterType[]).map((key) => (
                  <DropdownMenuItem key={key} onClick={() => setFilter(key)}>
                    {filterLabels[key]}
                    {key === filter && ' ✓'}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* 排序下拉 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <ArrowUpDown className="h-4 w-4 mr-2" />
                  排序
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>排序方式</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleSort('pnl')}>
                  按盈亏 {sortField === 'pnl' && (sortDirection === 'desc' ? '↓' : '↑')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSort('size')}>
                  按仓位大小 {sortField === 'size' && (sortDirection === 'desc' ? '↓' : '↑')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSort('risk')}>
                  按风险程度 {sortField === 'risk' && (sortDirection === 'desc' ? '↓' : '↑')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSort('time')}>
                  按开仓时间 {sortField === 'time' && (sortDirection === 'desc' ? '↓' : '↑')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Summary Bar */}
        {positions.length > 0 && <SummaryBar positions={positions} />}
      </CardHeader>

      <CardContent className="space-y-4">
        {displayedPositions.length === 0 ? (
          <EmptyState filter={filter} />
        ) : (
          displayedPositions.map((position) => (
            <PositionCard
              key={position.id}
              position={position}
              onClose={onClosePosition}
              onAdjustLeverage={onAdjustLeverage}
              onSetTpSl={onSetTpSl}
              compact={compact}
            />
          ))
        )}
      </CardContent>
    </Card>
  )
}

export default PositionList
