'use client'

/**
 * Perpetual Futures Trading Page - 永续合约交易页面
 *
 * 展示永续合约账户概览和仓位列表
 * 连接真实 API 获取账户和仓位数据
 */

import { useEffect, useState, useCallback } from 'react'
import { RefreshCw, Plus, AlertCircle } from 'lucide-react'

import { MainLayout } from '@/components/layout/MainLayout'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AccountCard, PositionList } from '@/components/trading'
import { usePerpetualAccountStore } from '@/store/perpetualAccount'
import type { PerpetualExchange } from '@/types/perpetual'

// =============================================================================
// Constants
// =============================================================================

const DEFAULT_EXCHANGE: PerpetualExchange = 'hyperliquid'

// =============================================================================
// Main Component
// =============================================================================

export default function PerpetualPage() {
  const {
    account,
    isLoading,
    error,
    currentExchange,
    fetchAccount,
    refreshAccount,
    createAccount,
    closePositionApi,
    // setTpSlApi, // TODO: Use when TP/SL modal is implemented
    setError,
  } = usePerpetualAccountStore()

  const [isCreating, setIsCreating] = useState(false)

  // Fetch account on mount
  useEffect(() => {
    fetchAccount(DEFAULT_EXCHANGE)
  }, [fetchAccount])

  // Refresh handler
  const handleRefresh = useCallback(async () => {
    await refreshAccount()
  }, [refreshAccount])

  // Create account handler
  const handleCreateAccount = useCallback(async () => {
    setIsCreating(true)
    try {
      await createAccount(currentExchange)
    } finally {
      setIsCreating(false)
    }
  }, [createAccount, currentExchange])

  // Position action handlers
  const handleClosePosition = useCallback(async (positionId: string) => {
    await closePositionApi(positionId)
  }, [closePositionApi])

  const handleAdjustLeverage = useCallback((positionId: string) => {
    // TODO: Implement leverage adjustment modal
    console.log('Adjust leverage:', positionId)
  }, [])

  const handleSetTpSl = useCallback(async (positionId: string) => {
    // TODO: Implement TP/SL modal
    // For now, just log it
    console.log('Set TP/SL:', positionId)
    // Example: await setTpSlApi(positionId, 100000, 90000)
  }, [])

  // Clear error
  const handleClearError = useCallback(() => {
    setError(null)
  }, [setError])

  // No account state - show create button
  const showCreateAccount = !isLoading && !account && !error

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">永续合约</h1>
            <p className="text-muted-foreground mt-1">
              实时查看账户状态和仓位信息
            </p>
          </div>
          <div className="flex items-center gap-2">
            {account && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isLoading}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                刷新
              </Button>
            )}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              <span>{error}</span>
              <Button variant="ghost" size="sm" onClick={handleClearError}>
                关闭
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* No Account State */}
        {showCreateAccount && (
          <div className="flex flex-col items-center justify-center py-16 space-y-4">
            <div className="text-center space-y-2">
              <h2 className="text-xl font-semibold">尚未创建交易账户</h2>
              <p className="text-muted-foreground">
                创建 {currentExchange.toUpperCase()} 账户以开始永续合约交易
              </p>
            </div>
            <Button onClick={handleCreateAccount} disabled={isCreating}>
              {isCreating ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  创建中...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  创建账户
                </>
              )}
            </Button>
          </div>
        )}

        {/* Account Overview */}
        {(account || isLoading) && (
          <AccountCard account={account} isLoading={isLoading} />
        )}

        {/* Position List */}
        {account && account.positions.length > 0 && (
          <PositionList
            positions={account.positions}
            onClosePosition={handleClosePosition}
            onAdjustLeverage={handleAdjustLeverage}
            onSetTpSl={handleSetTpSl}
          />
        )}

        {/* Empty Positions State */}
        {account && account.positions.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-muted-foreground">暂无持仓</p>
            <p className="text-sm text-muted-foreground mt-1">
              开仓后将在此处显示仓位信息
            </p>
          </div>
        )}
      </div>
    </MainLayout>
  )
}
