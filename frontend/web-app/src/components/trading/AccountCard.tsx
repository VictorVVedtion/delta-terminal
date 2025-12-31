'use client'

/**
 * AccountCard - 永续合约账户概览卡片
 *
 * 显示账户总权益、可用余额、保证金率、未实现盈亏等关键指标
 * 参考 Hyperliquid 账户页面设计
 */

import { useMemo } from 'react'
import { TrendingUp, TrendingDown, AlertTriangle, Shield, Wallet } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import type { PerpetualAccount, RiskLevel } from '@/types/perpetual'
import {
  RISK_LEVEL_CONFIGS,
  formatMoney,
  formatPercent,
} from '@/types/perpetual'

// =============================================================================
// Types
// =============================================================================

interface AccountCardProps {
  account: PerpetualAccount | null
  isLoading?: boolean
  className?: string
}

interface StatItemProps {
  label: string
  value: string
  subValue?: string
  trend?: 'up' | 'down' | 'neutral'
  highlight?: boolean
}

// =============================================================================
// Sub Components
// =============================================================================

function StatItem({ label, value, subValue, trend, highlight }: StatItemProps) {
  return (
    <div className="space-y-1">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="flex items-baseline gap-2">
        <span
          className={cn(
            'text-lg font-semibold',
            highlight && trend === 'up' && 'text-green-600',
            highlight && trend === 'down' && 'text-red-600'
          )}
        >
          {value}
        </span>
        {subValue && (
          <span
            className={cn(
              'text-sm',
              trend === 'up' && 'text-green-600',
              trend === 'down' && 'text-red-600',
              trend === 'neutral' && 'text-muted-foreground'
            )}
          >
            {subValue}
          </span>
        )}
      </div>
    </div>
  )
}

function RiskBadge({ level }: { level: RiskLevel }) {
  const config = RISK_LEVEL_CONFIGS[level]

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium',
        config.bgColor,
        config.color,
        'border',
        config.borderColor
      )}
    >
      {level === 'safe' && <Shield className="h-3.5 w-3.5" />}
      {level === 'warning' && <AlertTriangle className="h-3.5 w-3.5" />}
      {level === 'danger' && <AlertTriangle className="h-3.5 w-3.5" />}
      {level === 'liquidation' && <AlertTriangle className="h-3.5 w-3.5 animate-pulse" />}
      {config.label}
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="h-6 w-32 animate-pulse rounded bg-muted" />
          <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="h-12 w-48 animate-pulse rounded bg-muted" />
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-4 w-20 animate-pulse rounded bg-muted" />
              <div className="h-6 w-28 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12">
        <Wallet className="h-12 w-12 text-muted-foreground/50" />
        <h3 className="mt-4 text-lg font-medium">未连接账户</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          请先连接您的交易所账户以查看账户信息
        </p>
      </CardContent>
    </Card>
  )
}

// =============================================================================
// Main Component
// =============================================================================

export function AccountCard({ account, isLoading, className }: AccountCardProps) {
  // 计算派生数据
  const stats = useMemo(() => {
    if (!account) return null

    const usedMarginPercent =
      account.totalEquity > 0
        ? (account.marginSummary.totalMarginUsed / account.totalEquity) * 100
        : 0

    const availablePercent =
      account.totalEquity > 0 ? (account.availableBalance / account.totalEquity) * 100 : 0

    const pnlTrend: 'up' | 'down' | 'neutral' =
      account.totalUnrealizedPnl > 0 ? 'up' : account.totalUnrealizedPnl < 0 ? 'down' : 'neutral'

    const dailyPnlTrend: 'up' | 'down' | 'neutral' =
      account.dailyRealizedPnl > 0 ? 'up' : account.dailyRealizedPnl < 0 ? 'down' : 'neutral'

    return {
      usedMarginPercent,
      availablePercent,
      pnlTrend,
      dailyPnlTrend,
    }
  }, [account])

  if (isLoading) {
    return <LoadingSkeleton />
  }

  if (!account) {
    return <EmptyState />
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Wallet className="h-5 w-5" />
            账户概览
          </CardTitle>
          <RiskBadge level={account.riskLevel} />
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* 总权益 - 大号显示 */}
        <div>
          <p className="text-sm text-muted-foreground">总权益</p>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold">{formatMoney(account.totalEquity)}</span>
            {account.dailyRealizedPnl !== 0 && (
              <span
                className={cn(
                  'flex items-center gap-1 text-sm',
                  stats?.dailyPnlTrend === 'up' && 'text-green-600',
                  stats?.dailyPnlTrend === 'down' && 'text-red-600'
                )}
              >
                {stats?.dailyPnlTrend === 'up' ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )}
                {formatMoney(Math.abs(account.dailyRealizedPnl))} 今日
              </span>
            )}
          </div>
        </div>

        {/* 关键指标网格 */}
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          <StatItem
            label="可用余额"
            value={formatMoney(account.availableBalance)}
            subValue={`(${stats?.availablePercent.toFixed(1)}%)`}
            trend="neutral"
          />
          <StatItem
            label="已用保证金"
            value={formatMoney(account.marginSummary.totalMarginUsed)}
            subValue={`(${stats?.usedMarginPercent.toFixed(1)}%)`}
            trend="neutral"
          />
          <StatItem
            label="保证金率"
            value={`${account.marginRatio.toFixed(1)}%`}
            trend={account.riskLevel === 'safe' ? 'up' : 'down'}
            highlight
          />
          <StatItem
            label="未实现盈亏"
            value={formatMoney(account.totalUnrealizedPnl)}
            subValue={
              account.marginSummary.totalRawUsd > 0
                ? formatPercent(
                    (account.totalUnrealizedPnl / account.marginSummary.totalRawUsd) * 100
                  )
                : undefined
            }
            trend={stats?.pnlTrend}
            highlight
          />
        </div>

        {/* 保证金率安全提示 */}
        {account.riskLevel !== 'safe' && (
          <div
            className={cn(
              'rounded-lg border p-4',
              RISK_LEVEL_CONFIGS[account.riskLevel].bgColor,
              RISK_LEVEL_CONFIGS[account.riskLevel].borderColor
            )}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className={cn(
                  'h-5 w-5 mt-0.5',
                  RISK_LEVEL_CONFIGS[account.riskLevel].color
                )}
              />
              <div className="space-y-1">
                <p
                  className={cn(
                    'font-medium',
                    RISK_LEVEL_CONFIGS[account.riskLevel].color
                  )}
                >
                  保证金率预警
                </p>
                <p className="text-sm text-muted-foreground">
                  当前保证金率 {account.marginRatio.toFixed(1)}%，
                  {account.riskLevel === 'warning' && '接近警戒线，请注意风险控制'}
                  {account.riskLevel === 'danger' && '已处于危险区域，建议及时减仓或追加保证金'}
                  {account.riskLevel === 'liquidation' && '即将触发强制平仓，请立即处理！'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 持仓数量摘要 */}
        <div className="flex items-center justify-between border-t pt-4 text-sm">
          <span className="text-muted-foreground">当前持仓</span>
          <span className="font-medium">{account.positions.length} 个仓位</span>
        </div>
      </CardContent>
    </Card>
  )
}

export default AccountCard
