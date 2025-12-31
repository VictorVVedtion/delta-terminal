'use client'

import {
  Activity,
  Archive,
  Bot,
  Grid,
  Heart,
  MoreHorizontal,
  Pause,
  Play,
  Trash2,
  TrendingUp,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import React, { Suspense, useEffect, useState } from 'react'

import { TermTooltip } from '@/components/common/TermTooltip'
import { HealthScoreBadge, HealthScoreSummary } from '@/components/health'
import { A2UILayout } from '@/components/layout/A2UILayout'
import { ArchivedStrategyView, RecycleBinPage } from '@/components/strategy'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { apiClient } from '@/lib/api'
import { cn } from '@/lib/utils'
import { type Agent, useAgentStore } from '@/store/agent'
import { useHealthScoreStore } from '@/store/healthScore'
import { useStrategyLifecycleStore, useStrategyLifecycleHydration } from '@/store/strategyLifecycle'
import { generateMockHealthScore, generateMockTrendData, type StrategyHealthScore } from '@/types/health-score'

/**
 * Strategies Page - 策略概览页面
 *
 * 支持三个标签页：
 * - active: 活跃策略列表
 * - archived: 已归档策略
 * - deleted: 回收站
 */

// 策略类型图标映射
const strategyIcons: Record<string, React.ReactNode> = {
  grid: <Grid className="h-5 w-5" />,
  dca: <TrendingUp className="h-5 w-5" />,
  momentum: <Activity className="h-5 w-5" />,
  rsi: <Zap className="h-5 w-5" />,
}

function StrategiesContent() {
  const searchParams = useSearchParams()
  const tab = searchParams.get('tab') || 'active'

  const { agents, updateAgent, removeAgent } = useAgentStore()
  const { getArchivedStrategies, getDeletedStrategies } = useStrategyLifecycleStore()
  const { scores, setScore, setTrend, getAllScores } = useHealthScoreStore()

  // Hydrate store on mount
  const hydrated = useStrategyLifecycleHydration()

  // Get strategies (only after hydration to avoid mismatch)
  const archivedStrategies = hydrated ? getArchivedStrategies() : []
  const deletedStrategies = hydrated ? getDeletedStrategies() : []

  // Initialize health scores for agents - try real API first, fallback to mock
  useEffect(() => {
    const fetchHealthScores = async () => {
      // 过滤出还没有健康评分的 agent
      const agentsNeedingScores = agents.filter((agent) => !scores[agent.id])
      if (agentsNeedingScores.length === 0) return

      try {
        // 尝试从后端 API 批量获取健康评分
        const strategyIds = agentsNeedingScores.map((a) => a.id)
        const apiScores = await apiClient.getHealthScores(strategyIds)

        // 设置从 API 获取的评分
        for (const agent of agentsNeedingScores) {
          if (apiScores[agent.id]) {
            // 使用 API 返回的真实数据，补充策略名称
            const score: StrategyHealthScore = {
              ...apiScores[agent.id],
              strategyName: agent.name,
            }
            setScore(agent.id, score)

            // 获取趋势数据
            try {
              const trendData = await apiClient.getHealthScoreTrend(agent.id, 30)
              setTrend(agent.id, {
                strategyId: agent.id,
                period: '30d',
                history: trendData.history,
                averageScore: trendData.history.reduce((sum, h) => sum + h.overallScore, 0) / (trendData.history.length || 1),
                maxScore: Math.max(...trendData.history.map((h) => h.overallScore), 0),
                minScore: Math.min(...trendData.history.map((h) => h.overallScore), 100),
              })
            } catch {
              // 趋势数据获取失败，使用 mock
              setTrend(agent.id, generateMockTrendData(agent.id, '30d'))
            }
          } else {
            // API 没有返回该策略的数据，使用 mock
            const score = generateMockHealthScore(agent.id, agent.name)
            setScore(agent.id, score)
            setTrend(agent.id, generateMockTrendData(agent.id, '30d'))
          }
        }
      } catch {
        // API 调用失败，回退到 mock 数据
        console.warn('[HealthScore] API unavailable, using mock data')
        for (const agent of agentsNeedingScores) {
          const score = generateMockHealthScore(agent.id, agent.name)
          setScore(agent.id, score)
          setTrend(agent.id, generateMockTrendData(agent.id, '30d'))
        }
      }
    }

    fetchHealthScores()
  }, [agents, scores, setScore, setTrend])

  // Delete dialog state
  const [agentToDelete, setAgentToDelete] = useState<Agent | null>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  const handleToggleStatus = (agent: Agent) => {
    const newStatus = agent.status === 'live' || agent.status === 'paper' ? 'paused' : 'paper'
    updateAgent(agent.id, { status: newStatus })
  }

  const handleDeleteClick = (agent: Agent) => {
    // 运行中的策略不能删除
    if (agent.status === 'live' || agent.status === 'paper') {
      return
    }
    setAgentToDelete(agent)
    setShowDeleteDialog(true)
  }

  const handleConfirmDelete = () => {
    if (agentToDelete) {
      removeAgent(agentToDelete.id)
      setAgentToDelete(null)
      setShowDeleteDialog(false)
    }
  }

  return (
    <A2UILayout>
      <div className="flex-1 overflow-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto space-y-4 sm:space-y-6">
          {/* 页面标题 */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold truncate">策略管理</h1>
              <p className="text-sm text-muted-foreground line-clamp-2">
                管理您的交易策略，查看运行状态和历史表现
              </p>
            </div>
            <Link href="/chat" className="shrink-0">
              <Button className="gap-2 w-full sm:w-auto">
                <Bot className="h-4 w-4" />
                AI 创建策略
              </Button>
            </Link>
          </div>

          {/* 标签页切换 */}
          <Tabs defaultValue={tab} className="w-full">
            <TabsList className="grid w-full max-w-md grid-cols-3">
              <TabsTrigger value="active" className="gap-1.5">
                <Bot className="h-3.5 w-3.5" />
                活跃 ({agents.length})
              </TabsTrigger>
              <TabsTrigger value="archived" className="gap-1.5">
                <Archive className="h-3.5 w-3.5" />
                归档 ({archivedStrategies.length})
              </TabsTrigger>
              <TabsTrigger value="deleted" className="gap-1.5">
                <Trash2 className="h-3.5 w-3.5" />
                回收站 ({deletedStrategies.length})
              </TabsTrigger>
            </TabsList>

            {/* 活跃策略 */}
            <TabsContent value="active" className="space-y-6 mt-6">
              {/* 健康评分汇总 */}
              {agents.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <Heart className="h-5 w-5 text-red-500" />
                      <CardTitle className="text-lg">策略健康概览</CardTitle>
                    </div>
                    <CardDescription>
                      实时监控您所有策略的健康状态
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <HealthScoreSummary scores={getAllScores()} />
                  </CardContent>
                </Card>
              )}

              {/* 策略类型说明 */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">策略类型说明</CardTitle>
                  <CardDescription>
                    不同策略适合不同的市场环境，点击了解更多
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                      <TermTooltip term="grid" showIcon>
                        <span className="font-medium">网格策略</span>
                      </TermTooltip>
                      <p className="text-xs text-muted-foreground">
                        适合震荡行情，自动低买高卖
                      </p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                      <TermTooltip term="dca" showIcon>
                        <span className="font-medium">DCA 定投</span>
                      </TermTooltip>
                      <p className="text-xs text-muted-foreground">
                        定期定额投资，分散风险
                      </p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                      <TermTooltip term="rsi" showIcon>
                        <span className="font-medium">RSI 策略</span>
                      </TermTooltip>
                      <p className="text-xs text-muted-foreground">
                        基于超买超卖指标交易
                      </p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                      <TermTooltip term="momentum" showIcon>
                        <span className="font-medium">动量策略</span>
                      </TermTooltip>
                      <p className="text-xs text-muted-foreground">
                        追随趋势，强者恒强
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 策略列表 */}
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">
                  我的策略 ({agents.length})
                </h2>

                {agents.length === 0 ? (
                  <Card className="border-dashed">
                    <CardContent className="py-12 text-center">
                      <Bot className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <h3 className="font-medium mb-2">还没有策略</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        使用 AI 助手快速创建您的第一个交易策略
                      </p>
                      <Link href="/chat">
                        <Button>开始创建</Button>
                      </Link>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                    {agents.map((agent) => {
                      const isRunning = agent.status === 'live' || agent.status === 'paper'
                      const healthScore = scores[agent.id]
                      return (
                        <Card key={agent.id} className="hover:border-primary/50 transition-colors">
                          <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {strategyIcons[agent.name.toLowerCase()] || <Bot className="h-5 w-5" />}
                                <CardTitle className="text-base">{agent.name}</CardTitle>
                              </div>
                              <div className="flex items-center gap-2">
                                {/* 健康评分徽章 */}
                                {healthScore && (
                                  <HealthScoreBadge
                                    score={healthScore.overallScore}
                                    showLabel={false}
                                  />
                                )}
                                <Badge
                                  variant={isRunning ? 'success' : agent.status === 'shadow' ? 'secondary' : 'outline'}
                                  className="text-xs"
                                >
                                  {agent.status === 'live' ? '实盘' : agent.status === 'paper' ? '模拟' : agent.status === 'shadow' ? '观望' : agent.status === 'paused' ? '暂停' : '已停止'}
                                </Badge>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => handleToggleStatus(agent)}>
                                      {isRunning ? (
                                        <>
                                          <Pause className="h-4 w-4 mr-2" />
                                          暂停
                                        </>
                                      ) : (
                                        <>
                                          <Play className="h-4 w-4 mr-2" />
                                          启动
                                        </>
                                      )}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      onClick={() => handleDeleteClick(agent)}
                                      disabled={isRunning}
                                      className={cn(
                                        'text-destructive focus:text-destructive',
                                        isRunning && 'opacity-50 cursor-not-allowed'
                                      )}
                                    >
                                      <Trash2 className="h-4 w-4 mr-2" />
                                      删除
                                      {isRunning && <span className="ml-2 text-xs">（需先停止）</span>}
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>
                            <CardDescription>{agent.symbol}</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="grid grid-cols-3 gap-2 text-sm">
                              <div>
                                <div className="text-muted-foreground text-xs">盈亏</div>
                                <div className={cn(
                                  'font-medium',
                                  agent.pnl >= 0 ? 'text-green-500' : 'text-red-500'
                                )}>
                                  {agent.pnl >= 0 ? '+' : ''}{agent.pnl.toFixed(2)}
                                </div>
                              </div>
                              <div>
                                <div className="text-muted-foreground text-xs">
                                  <TermTooltip term="winRate" showIcon={false}>胜率</TermTooltip>
                                </div>
                                <div className="font-medium">{(agent.winRate * 100).toFixed(1)}%</div>
                              </div>
                              <div>
                                <div className="text-muted-foreground text-xs">交易次数</div>
                                <div className="font-medium">{agent.trades}</div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* 归档策略 */}
            <TabsContent value="archived" className="mt-6">
              <ArchivedStrategyView />
            </TabsContent>

            {/* 回收站 */}
            <TabsContent value="deleted" className="mt-6">
              <RecycleBinPage />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Agent 删除确认对话框 */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              确认删除策略
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4">
                {agentToDelete && (
                  <div className="rounded-lg border bg-muted/50 p-3">
                    <span className="font-medium text-foreground">{agentToDelete.name}</span>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {agentToDelete.symbol}
                    </p>
                  </div>
                )}
                <p>删除后，策略配置将被永久移除。历史交易记录会保留用于统计分析。</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive hover:bg-destructive/90"
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </A2UILayout>
  )
}

export default function StrategiesPage() {
  return (
    <Suspense fallback={
      <A2UILayout>
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-pulse text-muted-foreground">加载中...</div>
        </div>
      </A2UILayout>
    }>
      <StrategiesContent />
    </Suspense>
  )
}
