'use client'

import {
  Brain,
  Link2,
  Settings,
} from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import React, { Suspense, useEffect, useState } from 'react'

import { AIConfigPanel } from '@/components/ai/AIConfigPanel'
import {
  AddExchangeModal,
  ExchangeConnectionCard,
} from '@/components/exchange'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { notify } from '@/lib/notification'
import {
  CEX_EXCHANGES,
  type ExchangeAccount,
  type ExchangeType,
  PERP_DEX_EXCHANGES,
  useExchangeStore,
} from '@/store/exchange'

// =============================================================================
// Exchange Settings Section
// =============================================================================

function ExchangeSettingsSection() {
  const {
    accounts,
    removeAccount,
    syncBalance,
  } = useExchangeStore()

  const [modalState, setModalState] = React.useState<{
    isOpen: boolean
    exchangeType: ExchangeType
    editAccount?: ExchangeAccount
  }>({
    isOpen: false,
    exchangeType: 'binance',
  })

  const [loadingAccountId, setLoadingAccountId] = React.useState<string | null>(null)

  // Get account for each exchange
  const getAccountForExchange = (exchangeType: ExchangeType) => {
    return accounts.find((a) => a.exchange === exchangeType)
  }

  // Handle connect
  const handleConnect = (exchangeType: ExchangeType) => {
    setModalState({
      isOpen: true,
      exchangeType,
    })
  }

  // Handle edit
  const handleEdit = (account: ExchangeAccount) => {
    setModalState({
      isOpen: true,
      exchangeType: account.exchange,
      editAccount: account,
    })
  }

  // Handle disconnect
  const handleDisconnect = (account: ExchangeAccount) => {
    if (confirm(`确定要断开 ${account.name} 吗？`)) {
      removeAccount(account.id)
      notify('info', '账户已断开', {
        description: `${account.name} 已从列表中移除`,
        source: 'ExchangeSettings',
      })
    }
  }

  // Handle refresh
  const handleRefresh = async (account: ExchangeAccount) => {
    setLoadingAccountId(account.id)
    await syncBalance(account.id)
    setLoadingAccountId(null)
    notify('success', '余额已同步', {
      source: 'ExchangeSettings',
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">交易所账户</h3>
          <p className="text-sm text-muted-foreground">
            连接您的交易所账户以启用自动交易
          </p>
        </div>
      </div>

      {/* CEX Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs font-medium text-muted-foreground px-2">
            CEX 中心化交易所
          </span>
          <div className="h-px flex-1 bg-border" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {CEX_EXCHANGES.map((exchange) => {
            const account = getAccountForExchange(exchange.id)
            return (
              <ExchangeConnectionCard
                key={exchange.id}
                exchangeType={exchange.id}
                {...(account && { account })}
                onConnect={() => { handleConnect(exchange.id); }}
                onEdit={handleEdit}
                onDisconnect={handleDisconnect}
                onRefresh={handleRefresh}
                isLoading={loadingAccountId === account?.id}
              />
            )
          })}
        </div>
      </div>

      {/* Perp-DEX Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs font-medium text-muted-foreground px-2">
            Perp-DEX 去中心化永续合约
          </span>
          <div className="h-px flex-1 bg-border" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PERP_DEX_EXCHANGES.map((exchange) => {
            const account = getAccountForExchange(exchange.id)
            return (
              <ExchangeConnectionCard
                key={exchange.id}
                exchangeType={exchange.id}
                {...(account && { account })}
                onConnect={() => { handleConnect(exchange.id); }}
                onEdit={handleEdit}
                onDisconnect={handleDisconnect}
                onRefresh={handleRefresh}
                isLoading={loadingAccountId === account?.id}
              />
            )
          })}
        </div>
      </div>

      {/* Add Exchange Modal */}
      <AddExchangeModal
        isOpen={modalState.isOpen}
        onClose={() => { setModalState({ ...modalState, isOpen: false }); }}
        exchangeType={modalState.exchangeType}
        {...(modalState.editAccount && { editAccount: modalState.editAccount })}
      />
    </div>
  )
}


// =============================================================================
// Settings Page
// =============================================================================

// 有效的 tab 值 (MVP: 仅保留 exchanges 和 ai)
const VALID_TABS = ['exchanges', 'ai']

function SettingsContent() {
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab')

  // 从 URL 参数获取初始 tab，如果无效则默认为 exchanges
  const initialTab = tabParam && VALID_TABS.includes(tabParam) ? tabParam : 'exchanges'
  const [activeTab, setActiveTab] = useState(initialTab)

  // 当 URL 参数变化时更新 activeTab
  useEffect(() => {
    if (tabParam && VALID_TABS.includes(tabParam)) {
      setActiveTab(tabParam)
    }
  }, [tabParam])

  return (
    <MainLayout>
      <div className="container max-w-4xl py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Settings className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">设置</h1>
            <p className="text-muted-foreground">管理您的账户和应用偏好</p>
          </div>
        </div>

        {/* Tabs - MVP: 仅保留交易所和 AI 配置 */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="exchanges" className="gap-1.5">
              <Link2 className="h-4 w-4 shrink-0" />
              <span>交易所连接</span>
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-1.5">
              <Brain className="h-4 w-4 shrink-0" />
              <span>AI 配置</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="exchanges">
            <ExchangeSettingsSection />
          </TabsContent>

          <TabsContent value="ai">
            <Card>
              <CardContent className="p-0">
                <AIConfigPanel className="min-h-[500px]" />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  )
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen">加载中...</div>}>
      <SettingsContent />
    </Suspense>
  )
}
