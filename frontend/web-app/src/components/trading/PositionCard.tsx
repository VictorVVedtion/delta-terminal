'use client'

/**
 * PositionCard - 永续合约仓位卡片
 *
 * 显示单个仓位的详细信息：入场价、标记价、爆仓价、杠杆、未实现盈亏等
 * 参考 Hyperliquid 仓位显示设计
 */

import { useMemo } from 'react'
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ChevronRight,
  X,
  Settings2,
  Target,
} from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

import type { PerpetualPosition } from '@/types/perpetual'
import { formatMoney, formatPercent, formatQuantity } from '@/types/perpetual'

// =============================================================================
// Types
// =============================================================================

interface PositionCardProps {
  position: PerpetualPosition
  onClose?: (positionId: string) => void
  onAdjustLeverage?: (positionId: string) => void
  onSetTpSl?: (positionId: string) => void
  className?: string
  compact?: boolean
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * 计算距离爆仓的百分比
 */
function calculateLiquidationDistance(
  markPrice: number,
  liquidationPrice: number | null,
  side: 'long' | 'short'
): { percent: number; severity: 'safe' | 'warning' | 'danger' | 'critical' } | null {
  if (!liquidationPrice) return null

  const diff = side === 'long' ? markPrice - liquidationPrice : liquidationPrice - markPrice
  const percent = (diff / markPrice) * 100

  let severity: 'safe' | 'warning' | 'danger' | 'critical' = 'safe'
  if (percent < 2) severity = 'critical'
  else if (percent < 5) severity = 'danger'
  else if (percent < 10) severity = 'warning'

  return { percent, severity }
}

// =============================================================================
// Sub Components
// =============================================================================

function SideBadge({ side }: { side: 'long' | 'short' }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'font-semibold',
        side === 'long'
          ? 'border-green-500 bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-400'
          : 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400'
      )}
    >
      {side === 'long' ? '多' : '空'}
    </Badge>
  )
}

function MarginBadge({ mode }: { mode: 'cross' | 'isolated' }) {
  return (
    <Badge variant="secondary" className="text-xs">
      {mode === 'cross' ? '全仓' : '逐仓'}
    </Badge>
  )
}

function LeverageBadge({ leverage }: { leverage: number }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'font-mono',
        leverage >= 50 && 'border-orange-500 text-orange-600',
        leverage >= 100 && 'border-red-500 text-red-600'
      )}
    >
      {leverage}x
    </Badge>
  )
}

// =============================================================================
// Main Component
// =============================================================================

export function PositionCard({
  position,
  onClose,
  onAdjustLeverage,
  onSetTpSl,
  className,
  compact = false,
}: PositionCardProps) {
  // 计算派生数据
  const derivedData = useMemo(() => {
    const pnlTrend: 'up' | 'down' | 'neutral' =
      position.unrealizedPnl > 0 ? 'up' : position.unrealizedPnl < 0 ? 'down' : 'neutral'

    const liquidationInfo = calculateLiquidationDistance(
      position.markPrice,
      position.liquidationPrice,
      position.side
    )

    return {
      pnlTrend,
      liquidationInfo,
    }
  }, [position])

  if (compact) {
    // 紧凑模式 - 用于列表显示
    return (
      <Card className={cn('hover:shadow-md transition-shadow', className)}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            {/* 左侧：币种和方向 */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg">{position.coin}</span>
                <SideBadge side={position.side} />
                <LeverageBadge leverage={position.leverage.value} />
              </div>
            </div>

            {/* 中间：持仓信息 */}
            <div className="flex items-center gap-6 text-sm">
              <div>
                <p className="text-muted-foreground">数量</p>
                <p className="font-medium">{formatQuantity(position.size)} {position.coin}</p>
              </div>
              <div>
                <p className="text-muted-foreground">入场价</p>
                <p className="font-medium">{formatMoney(position.entryPrice)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">标记价</p>
                <p className="font-medium">{formatMoney(position.markPrice)}</p>
              </div>
            </div>

            {/* 右侧：盈亏 */}
            <div className="text-right">
              <p
                className={cn(
                  'font-semibold text-lg',
                  derivedData.pnlTrend === 'up' && 'text-green-600',
                  derivedData.pnlTrend === 'down' && 'text-red-600'
                )}
              >
                {formatMoney(position.unrealizedPnl)}
              </p>
              <p
                className={cn(
                  'text-sm',
                  derivedData.pnlTrend === 'up' && 'text-green-600',
                  derivedData.pnlTrend === 'down' && 'text-red-600'
                )}
              >
                {formatPercent(position.returnOnEquity)} ROE
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  // 完整模式 - 详细信息
  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardContent className="p-0">
        {/* Header */}
        <div className="flex items-center justify-between border-b p-4">
          <div className="flex items-center gap-3">
            <span className="text-xl font-bold">{position.coin}</span>
            <SideBadge side={position.side} />
            <MarginBadge mode={position.leverage.type} />
            <LeverageBadge leverage={position.leverage.value} />
          </div>
          <div className="flex items-center gap-2">
            {onSetTpSl && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSetTpSl(position.id)}
                className="h-8"
              >
                <Target className="h-4 w-4 mr-1" />
                止盈止损
              </Button>
            )}
            {onAdjustLeverage && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onAdjustLeverage(position.id)}
                className="h-8"
              >
                <Settings2 className="h-4 w-4 mr-1" />
                调整杠杆
              </Button>
            )}
            {onClose && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => onClose(position.id)}
                className="h-8"
              >
                <X className="h-4 w-4 mr-1" />
                平仓
              </Button>
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-2 gap-6 p-4 md:grid-cols-4">
          {/* 持仓数量 */}
          <div>
            <p className="text-sm text-muted-foreground">持仓数量</p>
            <p className="text-lg font-semibold">
              {formatQuantity(position.size)} {position.coin}
            </p>
            <p className="text-sm text-muted-foreground">
              ≈ {formatMoney(position.notionalValue)}
            </p>
          </div>

          {/* 入场价 */}
          <div>
            <p className="text-sm text-muted-foreground">入场价</p>
            <p className="text-lg font-semibold">{formatMoney(position.entryPrice)}</p>
          </div>

          {/* 标记价 */}
          <div>
            <p className="text-sm text-muted-foreground">标记价</p>
            <p className="text-lg font-semibold">{formatMoney(position.markPrice)}</p>
          </div>

          {/* 爆仓价 */}
          <div>
            <p className="text-sm text-muted-foreground">爆仓价</p>
            <div className="flex items-center gap-2">
              <p
                className={cn(
                  'text-lg font-semibold',
                  derivedData.liquidationInfo?.severity === 'warning' && 'text-yellow-600',
                  derivedData.liquidationInfo?.severity === 'danger' && 'text-orange-600',
                  derivedData.liquidationInfo?.severity === 'critical' && 'text-red-600 animate-pulse'
                )}
              >
                {position.liquidationPrice
                  ? formatMoney(position.liquidationPrice)
                  : '—'}
              </p>
              {derivedData.liquidationInfo && derivedData.liquidationInfo.severity !== 'safe' && (
                <AlertTriangle
                  className={cn(
                    'h-4 w-4',
                    derivedData.liquidationInfo.severity === 'warning' && 'text-yellow-600',
                    derivedData.liquidationInfo.severity === 'danger' && 'text-orange-600',
                    derivedData.liquidationInfo.severity === 'critical' && 'text-red-600'
                  )}
                />
              )}
            </div>
            {derivedData.liquidationInfo && (
              <p
                className={cn(
                  'text-sm',
                  derivedData.liquidationInfo.severity === 'safe' && 'text-muted-foreground',
                  derivedData.liquidationInfo.severity === 'warning' && 'text-yellow-600',
                  derivedData.liquidationInfo.severity === 'danger' && 'text-orange-600',
                  derivedData.liquidationInfo.severity === 'critical' && 'text-red-600'
                )}
              >
                距离 {derivedData.liquidationInfo.percent.toFixed(1)}%
              </p>
            )}
          </div>
        </div>

        {/* PnL Section */}
        <div className="border-t bg-muted/30 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">未实现盈亏</p>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'text-2xl font-bold',
                    derivedData.pnlTrend === 'up' && 'text-green-600',
                    derivedData.pnlTrend === 'down' && 'text-red-600'
                  )}
                >
                  {formatMoney(position.unrealizedPnl)}
                </span>
                {derivedData.pnlTrend !== 'neutral' && (
                  derivedData.pnlTrend === 'up' ? (
                    <TrendingUp className="h-5 w-5 text-green-600" />
                  ) : (
                    <TrendingDown className="h-5 w-5 text-red-600" />
                  )
                )}
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">收益率 (ROE)</p>
              <p
                className={cn(
                  'text-xl font-semibold',
                  derivedData.pnlTrend === 'up' && 'text-green-600',
                  derivedData.pnlTrend === 'down' && 'text-red-600'
                )}
              >
                {formatPercent(position.returnOnEquity)}
              </p>
            </div>
          </div>
        </div>

        {/* TP/SL Info */}
        {(position.takeProfitPrice || position.stopLossPrice) && (
          <div className="border-t p-4">
            <div className="flex items-center gap-6 text-sm">
              {position.takeProfitPrice && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">止盈:</span>
                  <span className="font-medium text-green-600">
                    {formatMoney(position.takeProfitPrice)}
                  </span>
                </div>
              )}
              {position.stopLossPrice && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">止损:</span>
                  <span className="font-medium text-red-600">
                    {formatMoney(position.stopLossPrice)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Margin Info */}
        <div className="border-t p-4 text-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span>保证金: {formatMoney(position.marginUsed)}</span>
            <span>维持保证金: {formatMoney(position.maintenanceMargin)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default PositionCard
