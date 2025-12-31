'use client'

/**
 * Perpetual API Service - 永续合约 API 服务
 *
 * 封装永续合约账户和仓位的 API 调用
 * 包含后端数据到前端类型的转换
 */

import { apiClient, ApiResponse } from './api-client'
import type {
  PerpetualAccount,
  PerpetualPosition,
  PerpetualExchange,
  RiskLevel,
  SetTpSlRequest,
} from '@/types/perpetual'

// =============================================================================
// Backend API Response Types (from strategy-service)
// =============================================================================

interface BackendAccount {
  id: string
  userId: string
  exchange: string
  walletAddress: string | null
  totalEquity: string
  availableBalance: string
  withdrawable: string
  crossAccountValue: string
  crossMarginUsed: string
  crossNotionalPosition: string
  crossMaintenanceMargin: string
  marginRatio: string
  riskLevel: string
  totalUnrealizedPnl: string
  dailyRealizedPnl: string
  totalRealizedPnl: string
  createdAt: string
  updatedAt: string
  positions?: BackendPosition[]
}

interface BackendPosition {
  id: string
  accountId: string
  strategyId: string | null
  coin: string
  symbol: string
  side: string
  size: string
  notionalValue: string
  entryPrice: string
  markPrice: string
  liquidationPrice: string | null
  leverage: number
  maxLeverage: number
  marginMode: string
  leverageRawUsd: string | null
  marginUsed: string
  initialMargin: string
  maintenanceMargin: string
  unrealizedPnl: string
  unrealizedPnlPercent: string
  returnOnEquity: string
  cumFundingAllTime: string
  cumFundingSinceChange: string
  cumFundingSinceOpen: string
  takeProfitPrice: string | null
  stopLossPrice: string | null
  openedAt: string
  updatedAt: string
}

interface BackendApiResponse<T> {
  success: boolean
  data: T
  error?: string
}

// =============================================================================
// Data Transformation
// =============================================================================

/**
 * Convert backend position to frontend format
 */
function transformPosition(pos: BackendPosition): PerpetualPosition {
  return {
    id: pos.id,
    accountId: pos.accountId,
    coin: pos.coin,
    symbol: pos.symbol,
    side: pos.side as 'long' | 'short',
    size: parseFloat(pos.size),
    notionalValue: parseFloat(pos.notionalValue),
    entryPrice: parseFloat(pos.entryPrice),
    markPrice: parseFloat(pos.markPrice),
    liquidationPrice: pos.liquidationPrice ? parseFloat(pos.liquidationPrice) : null,
    leverage: {
      type: pos.marginMode as 'cross' | 'isolated',
      value: pos.leverage,
      rawUsd: pos.leverageRawUsd ? parseFloat(pos.leverageRawUsd) : undefined,
    },
    maxLeverage: pos.maxLeverage,
    marginUsed: parseFloat(pos.marginUsed),
    initialMargin: parseFloat(pos.initialMargin),
    maintenanceMargin: parseFloat(pos.maintenanceMargin),
    unrealizedPnl: parseFloat(pos.unrealizedPnl),
    unrealizedPnlPercent: parseFloat(pos.unrealizedPnlPercent),
    returnOnEquity: parseFloat(pos.returnOnEquity),
    cumulativeFunding: {
      allTime: parseFloat(pos.cumFundingAllTime),
      sinceChange: parseFloat(pos.cumFundingSinceChange),
      sinceOpen: parseFloat(pos.cumFundingSinceOpen),
    },
    takeProfitPrice: pos.takeProfitPrice ? parseFloat(pos.takeProfitPrice) : null,
    stopLossPrice: pos.stopLossPrice ? parseFloat(pos.stopLossPrice) : null,
    openedAt: new Date(pos.openedAt).getTime(),
    updatedAt: new Date(pos.updatedAt).getTime(),
  }
}

/**
 * Convert backend account to frontend format
 */
function transformAccount(acc: BackendAccount, positions: PerpetualPosition[] = []): PerpetualAccount {
  const totalEquity = parseFloat(acc.totalEquity)
  const totalMarginUsed = parseFloat(acc.crossMarginUsed)
  const totalNotionalPosition = parseFloat(acc.crossNotionalPosition)
  const totalRawUsd = parseFloat(acc.crossMaintenanceMargin)

  return {
    id: acc.id,
    userId: acc.userId,
    exchangeAccountId: acc.id, // Use account id as exchange account id
    exchange: acc.exchange as PerpetualExchange,
    walletAddress: acc.walletAddress || undefined,
    totalEquity,
    availableBalance: parseFloat(acc.availableBalance),
    withdrawable: parseFloat(acc.withdrawable),
    crossMarginSummary: {
      accountValue: parseFloat(acc.crossAccountValue) || totalEquity,
      totalMarginUsed,
      totalNotionalPosition,
      totalRawUsd,
    },
    marginSummary: {
      accountValue: totalEquity,
      totalMarginUsed,
      totalNotionalPosition,
      totalRawUsd,
    },
    crossMaintenanceMarginUsed: totalRawUsd,
    marginRatio: parseFloat(acc.marginRatio),
    riskLevel: acc.riskLevel as RiskLevel,
    totalUnrealizedPnl: parseFloat(acc.totalUnrealizedPnl),
    dailyRealizedPnl: parseFloat(acc.dailyRealizedPnl),
    totalRealizedPnl: parseFloat(acc.totalRealizedPnl),
    positions,
    updatedAt: new Date(acc.updatedAt).getTime(),
  }
}

// =============================================================================
// API Configuration
// =============================================================================

const STRATEGY_SERVICE_URL = process.env.NEXT_PUBLIC_STRATEGY_SERVICE_URL || 'http://localhost:3002'
const API_PREFIX = '/api/v1/perpetual'

/**
 * Development JWT token for testing
 * Generated with secret: dev-jwt-secret-change-this-in-production-minimum-32-chars
 * Payload: { id: 'test-user-1', email: 'test@example.com' }
 */
const DEV_JWT_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InRlc3QtdXNlci0xIiwiZW1haWwiOiJ0ZXN0QGV4YW1wbGUuY29tIiwiaWF0IjoxNzM1NTUwMDAwLCJleHAiOjE4OTMzMTYwMDB9.G-Jgs4RmSMWKpQbOfPOFbo8ZXUWUjfH6B4wsjx0kxco'

/**
 * Get auth headers with JWT token
 */
function getAuthHeaders(): Record<string, string> {
  // In production, get token from auth context/store
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null

  // Use stored token or fallback to dev token in development
  const authToken = token || (process.env.NODE_ENV === 'development' ? DEV_JWT_TOKEN : null)

  return authToken ? { Authorization: `Bearer ${authToken}` } : {}
}

// =============================================================================
// Perpetual API Service
// =============================================================================

export const perpetualApi = {
  // ===========================================================================
  // Account Operations
  // ===========================================================================

  /**
   * Get all user accounts
   */
  async getAccounts(): Promise<ApiResponse<PerpetualAccount[]>> {
    const response = await apiClient.get<BackendApiResponse<BackendAccount[]>>(
      `${API_PREFIX}/accounts`,
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    if (!response.success || !response.data?.data) {
      return { success: false, error: response.error }
    }

    // Transform each account
    const accounts = await Promise.all(
      response.data.data.map(async (acc) => {
        // Fetch positions for each account
        const positionsResponse = await this.getAccountPositions(acc.id)
        const positions = positionsResponse.success && positionsResponse.data
          ? positionsResponse.data
          : []
        return transformAccount(acc, positions)
      })
    )

    return { success: true, data: accounts }
  },

  /**
   * Get account by exchange
   */
  async getAccountByExchange(exchange: PerpetualExchange): Promise<ApiResponse<PerpetualAccount | null>> {
    const response = await apiClient.get<BackendApiResponse<BackendAccount>>(
      `${API_PREFIX}/accounts/${exchange}`,
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
        showErrorToast: false, // 404 is expected if no account
      }
    )

    if (!response.success) {
      // 404 means no account, return null
      if (response.error?.status === 404) {
        return { success: true, data: null }
      }
      return { success: false, error: response.error }
    }

    if (!response.data?.data) {
      return { success: true, data: null }
    }

    // Fetch positions for this account
    const positionsResponse = await this.getAccountPositions(response.data.data.id)
    const positions = positionsResponse.success && positionsResponse.data
      ? positionsResponse.data
      : []

    return {
      success: true,
      data: transformAccount(response.data.data, positions),
    }
  },

  /**
   * Create a new account
   */
  async createAccount(
    exchange: PerpetualExchange,
    walletAddress?: string
  ): Promise<ApiResponse<PerpetualAccount>> {
    const response = await apiClient.post<BackendApiResponse<BackendAccount>>(
      `${API_PREFIX}/accounts`,
      { exchange, walletAddress },
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    if (!response.success || !response.data?.data) {
      return { success: false, error: response.error }
    }

    return {
      success: true,
      data: transformAccount(response.data.data, []),
    }
  },

  /**
   * Update account
   */
  async updateAccount(
    accountId: string,
    data: Partial<{
      totalEquity: number
      availableBalance: number
      withdrawable: number
      marginRatio: number
      riskLevel: RiskLevel
      totalUnrealizedPnl: number
    }>
  ): Promise<ApiResponse<PerpetualAccount>> {
    const response = await apiClient.put<BackendApiResponse<BackendAccount>>(
      `${API_PREFIX}/accounts/${accountId}`,
      data,
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    if (!response.success || !response.data?.data) {
      return { success: false, error: response.error }
    }

    return {
      success: true,
      data: transformAccount(response.data.data, []),
    }
  },

  // ===========================================================================
  // Position Operations
  // ===========================================================================

  /**
   * Get all positions for an account
   */
  async getAccountPositions(accountId: string): Promise<ApiResponse<PerpetualPosition[]>> {
    const response = await apiClient.get<BackendApiResponse<BackendPosition[]>>(
      `${API_PREFIX}/accounts/${accountId}/positions`,
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    if (!response.success || !response.data?.data) {
      return { success: false, error: response.error }
    }

    return {
      success: true,
      data: response.data.data.map(transformPosition),
    }
  },

  /**
   * Get a single position
   */
  async getPosition(positionId: string): Promise<ApiResponse<PerpetualPosition | null>> {
    const response = await apiClient.get<BackendApiResponse<BackendPosition>>(
      `${API_PREFIX}/positions/${positionId}`,
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
        showErrorToast: false,
      }
    )

    if (!response.success) {
      if (response.error?.status === 404) {
        return { success: true, data: null }
      }
      return { success: false, error: response.error }
    }

    if (!response.data?.data) {
      return { success: true, data: null }
    }

    return {
      success: true,
      data: transformPosition(response.data.data),
    }
  },

  /**
   * Create or update a position
   */
  async upsertPosition(data: {
    accountId: string
    coin: string
    symbol: string
    side: 'long' | 'short'
    size: number
    notionalValue: number
    entryPrice: number
    markPrice: number
    leverage: number
    liquidationPrice?: number
    takeProfitPrice?: number
    stopLossPrice?: number
  }): Promise<ApiResponse<PerpetualPosition>> {
    const response = await apiClient.post<BackendApiResponse<BackendPosition>>(
      `${API_PREFIX}/positions`,
      data,
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    if (!response.success || !response.data?.data) {
      return { success: false, error: response.error }
    }

    return {
      success: true,
      data: transformPosition(response.data.data),
    }
  },

  /**
   * Update position mark price (triggers PnL recalculation)
   */
  async updateMarkPrice(
    positionId: string,
    markPrice: number
  ): Promise<ApiResponse<PerpetualPosition>> {
    const response = await apiClient.put<BackendApiResponse<BackendPosition>>(
      `${API_PREFIX}/positions/${positionId}/mark-price`,
      { markPrice },
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    if (!response.success || !response.data?.data) {
      return { success: false, error: response.error }
    }

    return {
      success: true,
      data: transformPosition(response.data.data),
    }
  },

  /**
   * Set take profit and stop loss
   */
  async setTpSl(request: SetTpSlRequest): Promise<ApiResponse<PerpetualPosition>> {
    const response = await apiClient.put<BackendApiResponse<BackendPosition>>(
      `${API_PREFIX}/positions/${request.positionId}/tp-sl`,
      {
        takeProfitPrice: request.takeProfitPrice,
        stopLossPrice: request.stopLossPrice,
      },
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    if (!response.success || !response.data?.data) {
      return { success: false, error: response.error }
    }

    return {
      success: true,
      data: transformPosition(response.data.data),
    }
  },

  /**
   * Close a position
   */
  async closePosition(positionId: string): Promise<ApiResponse<void>> {
    const response = await apiClient.delete<BackendApiResponse<void>>(
      `${API_PREFIX}/positions/${positionId}`,
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    return { success: response.success, error: response.error }
  },

  /**
   * Batch update prices for all positions in an account
   */
  async batchUpdatePrices(
    accountId: string,
    prices: Record<string, number>
  ): Promise<ApiResponse<PerpetualPosition[]>> {
    const response = await apiClient.post<BackendApiResponse<BackendPosition[]>>(
      `${API_PREFIX}/accounts/${accountId}/prices`,
      { prices },
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    if (!response.success || !response.data?.data) {
      return { success: false, error: response.error }
    }

    return {
      success: true,
      data: response.data.data.map(transformPosition),
    }
  },

  /**
   * Get dangerous positions (near liquidation)
   */
  async getDangerousPositions(accountId: string): Promise<ApiResponse<PerpetualPosition[]>> {
    const response = await apiClient.get<BackendApiResponse<BackendPosition[]>>(
      `${API_PREFIX}/accounts/${accountId}/dangerous-positions`,
      {
        baseUrl: STRATEGY_SERVICE_URL,
        headers: getAuthHeaders(),
      }
    )

    if (!response.success || !response.data?.data) {
      return { success: false, error: response.error }
    }

    return {
      success: true,
      data: response.data.data.map(transformPosition),
    }
  },
}

export default perpetualApi
