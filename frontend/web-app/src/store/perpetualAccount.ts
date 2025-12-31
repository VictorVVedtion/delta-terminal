/**
 * Perpetual Account Store - 永续合约账户状态管理
 *
 * 管理永续合约账户、仓位、保证金的状态
 * 基于 Hyperliquid 模型设计
 */

import { create } from 'zustand'
import { devtools, subscribeWithSelector } from 'zustand/middleware'

import type {
  PerpetualAccount,
  PerpetualExchange,
  PerpetualPosition,
  RiskLevel,
} from '@/types/perpetual'
import {
  MAINTENANCE_MARGIN_RATES,
  RISK_LEVEL_THRESHOLDS,
} from '@/types/perpetual'
import { perpetualApi } from '@/lib/api-perpetual'

// =============================================================================
// Constants
// =============================================================================

/** 默认账户模板 (未来用于初始化空账户) */
export const DEFAULT_ACCOUNT: Omit<PerpetualAccount, 'id' | 'userId' | 'exchangeAccountId' | 'exchange'> = {
  totalEquity: 0,
  availableBalance: 0,
  withdrawable: 0,
  crossMarginSummary: {
    accountValue: 0,
    totalMarginUsed: 0,
    totalNotionalPosition: 0,
    totalRawUsd: 0,
  },
  marginSummary: {
    accountValue: 0,
    totalMarginUsed: 0,
    totalNotionalPosition: 0,
    totalRawUsd: 0,
  },
  crossMaintenanceMarginUsed: 0,
  marginRatio: 999,
  riskLevel: 'safe' as RiskLevel,
  totalUnrealizedPnl: 0,
  dailyRealizedPnl: 0,
  totalRealizedPnl: 0,
  positions: [],
  updatedAt: Date.now(),
}

// =============================================================================
// Types
// =============================================================================

export interface PerpetualAccountState {
  /** 当前账户 */
  account: PerpetualAccount | null
  /** 当前交易所 */
  currentExchange: PerpetualExchange
  /** 是否正在加载 */
  isLoading: boolean
  /** 错误信息 */
  error: string | null
  /** WebSocket 连接状态 */
  wsConnected: boolean
  /** 价格缓存 (用于实时计算) */
  priceCache: Record<string, number>
}

export interface PerpetualAccountActions {
  // 账户管理
  /** 设置账户数据 */
  setAccount: (account: PerpetualAccount) => void
  /** 清除账户 */
  clearAccount: () => void
  /** 设置加载状态 */
  setLoading: (loading: boolean) => void
  /** 设置错误 */
  setError: (error: string | null) => void
  /** 设置 WebSocket 连接状态 */
  setWsConnected: (connected: boolean) => void

  // API 操作
  /** 从 API 获取账户 (按交易所) */
  fetchAccount: (exchange: PerpetualExchange) => Promise<void>
  /** 刷新账户数据 */
  refreshAccount: () => Promise<void>
  /** 创建账户 */
  createAccount: (exchange: PerpetualExchange, walletAddress?: string) => Promise<void>
  /** 从 API 关闭仓位 */
  closePositionApi: (positionId: string) => Promise<void>
  /** 从 API 设置止盈止损 */
  setTpSlApi: (positionId: string, tp: number | null, sl: number | null) => Promise<void>

  // 持仓管理
  /** 更新单个持仓 */
  updatePosition: (position: PerpetualPosition) => void
  /** 删除持仓 */
  removePosition: (positionId: string) => void
  /** 更新持仓价格 (用于计算未实现盈亏) */
  updatePositionMarkPrice: (coin: string, markPrice: number) => void
  /** 批量更新价格 */
  updatePrices: (prices: Record<string, number>) => void

  // 计算
  /** 重新计算账户风险等级 */
  recalculateRiskLevel: () => void
  /** 计算所有持仓的未实现盈亏 */
  recalculateAllPnl: () => void

  // 选择器
  /** 获取指定币种的持仓 */
  getPositionByCoin: (coin: string) => PerpetualPosition | undefined
  /** 获取所有多头仓位 */
  getLongPositions: () => PerpetualPosition[]
  /** 获取所有空头仓位 */
  getShortPositions: () => PerpetualPosition[]
  /** 获取高风险仓位 (距离爆仓 < 10%) */
  getDangerousPositions: () => PerpetualPosition[]
}

export type PerpetualAccountStore = PerpetualAccountState & PerpetualAccountActions

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * 计算未实现盈亏
 */
function calculateUnrealizedPnl(
  side: 'long' | 'short',
  entryPrice: number,
  markPrice: number,
  size: number,
  leverage: number
): { pnl: number; pnlPercent: number; roe: number } {
  let pnl = 0
  if (side === 'long') {
    pnl = (markPrice - entryPrice) * size
  } else {
    pnl = (entryPrice - markPrice) * size
  }

  const positionValue = entryPrice * size
  const pnlPercent = positionValue > 0 ? (pnl / positionValue) * 100 : 0

  const initialMargin = positionValue / leverage
  const roe = initialMargin > 0 ? (pnl / initialMargin) * 100 : 0

  return { pnl, pnlPercent, roe }
}

/**
 * 计算爆仓价格
 */
function calculateLiquidationPrice(
  side: 'long' | 'short',
  entryPrice: number,
  leverage: number,
  maintenanceRate: number
): number {
  if (side === 'long') {
    // Long: liqPrice = entryPrice * (1 - 1/leverage + maintenanceRate)
    return entryPrice * (1 - 1 / leverage + maintenanceRate)
  } else {
    // Short: liqPrice = entryPrice * (1 + 1/leverage - maintenanceRate)
    return entryPrice * (1 + 1 / leverage - maintenanceRate)
  }
}

/**
 * 计算风险等级
 */
function calculateRiskLevel(marginRatio: number): RiskLevel {
  if (marginRatio >= RISK_LEVEL_THRESHOLDS.SAFE) {
    return 'safe'
  } else if (marginRatio >= RISK_LEVEL_THRESHOLDS.WARNING) {
    return 'warning'
  } else if (marginRatio >= RISK_LEVEL_THRESHOLDS.DANGER) {
    return 'danger'
  } else {
    return 'liquidation'
  }
}

/**
 * 获取维持保证金率
 */
function getMaintenanceMarginRate(coin: string): number {
  return MAINTENANCE_MARGIN_RATES[coin] ?? MAINTENANCE_MARGIN_RATES.DEFAULT
}


// =============================================================================
// Initial State
// =============================================================================

const initialState: PerpetualAccountState = {
  account: null,
  currentExchange: 'hyperliquid',
  isLoading: false,
  error: null,
  wsConnected: false,
  priceCache: {},
}

// =============================================================================
// Store Implementation
// =============================================================================

export const usePerpetualAccountStore = create<PerpetualAccountStore>()(
  devtools(
    subscribeWithSelector((set, get) => ({
      // Initial state
      ...initialState,

      // ===== 账户管理 =====

      setAccount: (account) => {
        set({ account, isLoading: false, error: null })
      },

      clearAccount: () => {
        set({ account: null, priceCache: {} })
      },

      setLoading: (isLoading) => {
        set({ isLoading })
      },

      setError: (error) => {
        set({ error, isLoading: false })
      },

      setWsConnected: (wsConnected) => {
        set({ wsConnected })
      },

      // ===== API 操作 =====

      fetchAccount: async (exchange) => {
        set({ isLoading: true, error: null, currentExchange: exchange })

        const response = await perpetualApi.getAccountByExchange(exchange)

        if (!response.success) {
          set({
            isLoading: false,
            error: response.error?.message || 'Failed to fetch account',
          })
          return
        }

        set({
          account: response.data,
          isLoading: false,
          error: null,
        })
      },

      refreshAccount: async () => {
        const { currentExchange } = get()
        await get().fetchAccount(currentExchange)
      },

      createAccount: async (exchange, walletAddress) => {
        set({ isLoading: true, error: null })

        const response = await perpetualApi.createAccount(exchange, walletAddress)

        if (!response.success) {
          set({
            isLoading: false,
            error: response.error?.message || 'Failed to create account',
          })
          return
        }

        set({
          account: response.data,
          currentExchange: exchange,
          isLoading: false,
          error: null,
        })
      },

      closePositionApi: async (positionId) => {
        const response = await perpetualApi.closePosition(positionId)

        if (!response.success) {
          set({ error: response.error?.message || 'Failed to close position' })
          return
        }

        // Remove position from local state
        get().removePosition(positionId)
      },

      setTpSlApi: async (positionId, tp, sl) => {
        const response = await perpetualApi.setTpSl({
          positionId,
          takeProfitPrice: tp,
          stopLossPrice: sl,
        })

        if (!response.success) {
          set({ error: response.error?.message || 'Failed to set TP/SL' })
          return
        }

        // Update position in local state
        if (response.data) {
          get().updatePosition(response.data)
        }
      },

      // ===== 持仓管理 =====

      updatePosition: (position) => {
        set((state) => {
          if (!state.account) return state

          const existingIndex = state.account.positions.findIndex((p) => p.id === position.id)
          let newPositions: PerpetualPosition[]

          if (existingIndex >= 0) {
            newPositions = [...state.account.positions]
            newPositions[existingIndex] = position
          } else {
            newPositions = [...state.account.positions, position]
          }

          // 重新计算账户总未实现盈亏
          const totalUnrealizedPnl = newPositions.reduce((sum, p) => sum + p.unrealizedPnl, 0)

          return {
            account: {
              ...state.account,
              positions: newPositions,
              totalUnrealizedPnl,
              totalEquity: state.account.marginSummary.totalRawUsd + totalUnrealizedPnl,
              updatedAt: Date.now(),
            },
          }
        })

        // 重新计算风险等级
        get().recalculateRiskLevel()
      },

      removePosition: (positionId) => {
        set((state) => {
          if (!state.account) return state

          const newPositions = state.account.positions.filter((p) => p.id !== positionId)
          const totalUnrealizedPnl = newPositions.reduce((sum, p) => sum + p.unrealizedPnl, 0)

          return {
            account: {
              ...state.account,
              positions: newPositions,
              totalUnrealizedPnl,
              totalEquity: state.account.marginSummary.totalRawUsd + totalUnrealizedPnl,
              updatedAt: Date.now(),
            },
          }
        })

        get().recalculateRiskLevel()
      },

      updatePositionMarkPrice: (coin, markPrice) => {
        set((state) => {
          // 更新价格缓存
          const newPriceCache = { ...state.priceCache, [coin]: markPrice }

          if (!state.account) {
            return { priceCache: newPriceCache }
          }

          // 更新对应币种的所有持仓
          const newPositions = state.account.positions.map((pos) => {
            if (pos.coin !== coin) return pos

            const { pnl, pnlPercent, roe } = calculateUnrealizedPnl(
              pos.side,
              pos.entryPrice,
              markPrice,
              pos.size,
              pos.leverage.value
            )

            const maintenanceRate = getMaintenanceMarginRate(coin)
            const liquidationPrice = calculateLiquidationPrice(
              pos.side,
              pos.entryPrice,
              pos.leverage.value,
              maintenanceRate
            )

            return {
              ...pos,
              markPrice,
              unrealizedPnl: pnl,
              unrealizedPnlPercent: pnlPercent,
              returnOnEquity: roe,
              notionalValue: markPrice * pos.size,
              liquidationPrice,
              updatedAt: Date.now(),
            }
          })

          const totalUnrealizedPnl = newPositions.reduce((sum, p) => sum + p.unrealizedPnl, 0)

          return {
            priceCache: newPriceCache,
            account: {
              ...state.account,
              positions: newPositions,
              totalUnrealizedPnl,
              totalEquity: state.account.marginSummary.totalRawUsd + totalUnrealizedPnl,
              updatedAt: Date.now(),
            },
          }
        })

        get().recalculateRiskLevel()
      },

      updatePrices: (prices) => {
        Object.entries(prices).forEach(([coin, price]) => {
          get().updatePositionMarkPrice(coin, price)
        })
      },

      // ===== 计算 =====

      recalculateRiskLevel: () => {
        set((state) => {
          if (!state.account) return state

          const { totalEquity } = state.account
          const totalMaintenanceMargin = state.account.positions.reduce(
            (sum, p) => sum + p.maintenanceMargin,
            0
          )

          const marginRatio =
            totalMaintenanceMargin > 0 ? (totalEquity / totalMaintenanceMargin) * 100 : 999

          const riskLevel = calculateRiskLevel(marginRatio)

          return {
            account: {
              ...state.account,
              marginRatio,
              riskLevel,
            },
          }
        })
      },

      recalculateAllPnl: () => {
        const { account, priceCache } = get()
        if (!account) return

        account.positions.forEach((pos) => {
          const markPrice = priceCache[pos.coin]
          if (markPrice) {
            get().updatePositionMarkPrice(pos.coin, markPrice)
          }
        })
      },

      // ===== 选择器 =====

      getPositionByCoin: (coin) => {
        const { account } = get()
        return account?.positions.find((p) => p.coin === coin)
      },

      getLongPositions: () => {
        const { account } = get()
        return account?.positions.filter((p) => p.side === 'long') ?? []
      },

      getShortPositions: () => {
        const { account } = get()
        return account?.positions.filter((p) => p.side === 'short') ?? []
      },

      getDangerousPositions: () => {
        const { account, priceCache } = get()
        if (!account) return []

        return account.positions.filter((pos) => {
          if (!pos.liquidationPrice) return false
          const markPrice = priceCache[pos.coin] ?? pos.markPrice

          // 计算距离爆仓的百分比
          const distancePercent = Math.abs(
            ((markPrice - pos.liquidationPrice) / markPrice) * 100
          )

          return distancePercent < 10 // 距离爆仓 < 10%
        })
      },
    })),
    {
      name: 'perpetual-account-store',
    }
  )
)

// =============================================================================
// Selectors (for external use)
// =============================================================================

/**
 * 选择账户
 */
export const selectAccount = (state: PerpetualAccountStore) => state.account

/**
 * 选择所有持仓
 */
export const selectPositions = (state: PerpetualAccountStore) => state.account?.positions ?? []

/**
 * 选择加载状态
 */
export const selectIsLoading = (state: PerpetualAccountStore) => state.isLoading

/**
 * 选择错误
 */
export const selectError = (state: PerpetualAccountStore) => state.error

/**
 * 选择 WebSocket 连接状态
 */
export const selectWsConnected = (state: PerpetualAccountStore) => state.wsConnected

/**
 * 选择当前交易所
 */
export const selectCurrentExchange = (state: PerpetualAccountStore) => state.currentExchange

/**
 * 选择风险等级
 */
export const selectRiskLevel = (state: PerpetualAccountStore) => state.account?.riskLevel ?? 'safe'

/**
 * 选择保证金率
 */
export const selectMarginRatio = (state: PerpetualAccountStore) => state.account?.marginRatio ?? 0

/**
 * 选择总未实现盈亏
 */
export const selectTotalUnrealizedPnl = (state: PerpetualAccountStore) =>
  state.account?.totalUnrealizedPnl ?? 0

/**
 * 选择可用余额
 */
export const selectAvailableBalance = (state: PerpetualAccountStore) =>
  state.account?.availableBalance ?? 0

/**
 * 选择总权益
 */
export const selectTotalEquity = (state: PerpetualAccountStore) => state.account?.totalEquity ?? 0

export default usePerpetualAccountStore
