/**
 * Perpetual Platform Tracking Types
 *
 * EPIC-010 扩展：永续合约平台数据类型
 */

// =============================================================================
// Platform Types
// =============================================================================

export type PerpPlatform =
  | 'hyperliquid'
  | 'dydx'
  | 'gmx'
  | 'binance_futures'
  | 'bybit'
  | 'okx'

// =============================================================================
// Position Types
// =============================================================================

export interface PerpPosition {
  platform: PerpPlatform
  address: string
  symbol: string           // "BTC", "ETH"
  side: 'long' | 'short'
  size: number             // 合约数量
  notionalValue: number    // 名义价值 (USD)
  entryPrice: number
  markPrice: number
  liquidationPrice?: number
  unrealizedPnl: number
  leverage: number
  margin: number
  marginType: 'cross' | 'isolated'
  updatedAt: string
}

// =============================================================================
// Trade Types
// =============================================================================

export interface PerpTrade {
  platform: PerpPlatform
  address: string
  txHash?: string
  tradeId: string
  symbol: string
  side: 'buy' | 'sell'
  type: 'market' | 'limit' | 'liquidation'
  size: number
  price: number
  fee: number
  realizedPnl?: number
  timestamp: string
}

// =============================================================================
// Liquidation Types
// =============================================================================

export interface LiquidationEvent {
  platform: PerpPlatform
  address: string
  symbol: string
  side: 'long' | 'short'
  size: number
  price: number
  lossAmount: number
  timestamp: string
}

// =============================================================================
// Funding Rate Types
// =============================================================================

export interface FundingRate {
  platform: PerpPlatform
  symbol: string
  rate: number              // 如 0.0001 = 0.01%
  nextFundingTime: string
  predictedRate?: number
}

// =============================================================================
// Top Trader Types
// =============================================================================

export interface TopTrader {
  platform: PerpPlatform
  address: string
  label?: string
  rank: number
  symbol?: string
  pnl: number
  volume: number
  winRate?: number
  avgLeverage?: number
}

// =============================================================================
// Account Summary
// =============================================================================

export interface PerpAccountSummary {
  platform: PerpPlatform
  address: string
  equity: number            // 账户权益
  totalMargin: number       // 已用保证金
  availableMargin: number   // 可用保证金
  unrealizedPnl: number
  realizedPnl: number
  totalPositionValue: number
  leverage: number
  marginRatio: number
  updatedAt: string
}

// =============================================================================
// API Request/Response Types
// =============================================================================

export interface GetPositionsRequest {
  platform: PerpPlatform
  address: string
}

export interface GetPositionsResponse {
  platform: PerpPlatform
  address: string
  positions: PerpPosition[]
  summary?: PerpAccountSummary
  updatedAt: string
}

export interface GetTradesRequest {
  platform: PerpPlatform
  address: string
  symbol?: string
  limit?: number
}

export interface GetTradesResponse {
  platform: PerpPlatform
  address: string
  trades: PerpTrade[]
  hasMore: boolean
  updatedAt: string
}

export interface GetFundingRatesRequest {
  platform: PerpPlatform
  symbols?: string[]
}

export interface GetFundingRatesResponse {
  platform: PerpPlatform
  rates: FundingRate[]
  updatedAt: string
}

// =============================================================================
// Alert Types
// =============================================================================

export type PerpAlertType =
  | 'large_position_opened'
  | 'large_position_closed'
  | 'position_liquidated'
  | 'leverage_increased'
  | 'position_flipped'
  | 'pnl_milestone'

export interface PerpAlert {
  id: string
  platform: PerpPlatform
  address: string
  alertType: PerpAlertType
  position?: PerpPosition
  trade?: PerpTrade
  liquidation?: LiquidationEvent
  triggeredAt: string
  metadata?: Record<string, unknown>
}

// =============================================================================
// Platform Info
// =============================================================================

export const PLATFORM_INFO: Record<PerpPlatform, {
  name: string
  chain: string
  type: 'dex' | 'cex'
  explorerUrl: string
  apiBase: string
}> = {
  hyperliquid: {
    name: 'Hyperliquid',
    chain: 'Arbitrum',
    type: 'dex',
    explorerUrl: 'https://app.hyperliquid.xyz',
    apiBase: 'https://api.hyperliquid.xyz',
  },
  dydx: {
    name: 'dYdX',
    chain: 'dYdX Chain',
    type: 'dex',
    explorerUrl: 'https://trade.dydx.exchange',
    apiBase: 'https://indexer.dydx.trade/v4',
  },
  gmx: {
    name: 'GMX',
    chain: 'Arbitrum',
    type: 'dex',
    explorerUrl: 'https://app.gmx.io',
    apiBase: 'https://api.thegraph.com/subgraphs/name/gmx-io/gmx-stats',
  },
  binance_futures: {
    name: 'Binance Futures',
    chain: 'N/A',
    type: 'cex',
    explorerUrl: 'https://www.binance.com/futures',
    apiBase: 'https://fapi.binance.com',
  },
  bybit: {
    name: 'Bybit',
    chain: 'N/A',
    type: 'cex',
    explorerUrl: 'https://www.bybit.com',
    apiBase: 'https://api.bybit.com',
  },
  okx: {
    name: 'OKX',
    chain: 'N/A',
    type: 'cex',
    explorerUrl: 'https://www.okx.com',
    apiBase: 'https://www.okx.com/api/v5',
  },
}
