/**
 * Hyperliquid Platform Adapter
 *
 * EPIC-010 扩展：Hyperliquid 永续合约 API 集成
 *
 * API 文档: https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api
 */

import { BasePerpAdapter, registerPerpAdapter } from './platform-adapter.js'
import type {
  PerpPlatform,
  PerpPosition,
  PerpTrade,
  LiquidationEvent,
  FundingRate,
  TopTrader,
  PerpAccountSummary,
} from './types.js'
import { PLATFORM_INFO } from './types.js'

// =============================================================================
// Hyperliquid API Types
// =============================================================================

interface HyperliquidClearinghouseState {
  marginSummary: {
    accountValue: string
    totalNtlPos: string
    totalRawUsd: string
    totalMarginUsed: string
    withdrawable: string
  }
  assetPositions: Array<{
    position: {
      coin: string
      szi: string           // Size (signed, negative = short)
      leverage: {
        type: string
        value: number
      }
      entryPx: string
      positionValue: string
      unrealizedPnl: string
      returnOnEquity: string
      liquidationPx: string | null
      marginUsed: string
      maxLeverage: number
    }
  }>
}

interface HyperliquidFill {
  coin: string
  px: string
  sz: string
  side: 'A' | 'B'          // A = buy, B = sell
  time: number
  startPosition: string
  dir: string
  closedPnl: string
  hash: string
  oid: number
  crossed: boolean
  fee: string
  tid: number
  liquidation?: boolean
}

interface HyperliquidMeta {
  universe: Array<{
    name: string
    szDecimals: number
    maxLeverage: number
  }>
}

interface HyperliquidFundingHistory {
  coin: string
  fundingRate: string
  premium: string
  time: number
}

// =============================================================================
// Hyperliquid Adapter
// =============================================================================

export class HyperliquidAdapter extends BasePerpAdapter {
  readonly platform: PerpPlatform = 'hyperliquid'

  private readonly API_BASE = PLATFORM_INFO.hyperliquid.apiBase

  constructor() {
    super()
    this.initialized = true // Hyperliquid 公开 API，无需 key
  }

  // ---------------------------------------------------------------------------
  // API Request Helper
  // ---------------------------------------------------------------------------

  private async post<T>(type: string, payload: Record<string, unknown> = {}): Promise<T> {
    const response = await fetch(`${this.API_BASE}/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, ...payload }),
    })

    if (!response.ok) {
      throw new Error(`Hyperliquid API error: ${response.status}`)
    }

    return response.json() as Promise<T>
  }

  // ---------------------------------------------------------------------------
  // Positions
  // ---------------------------------------------------------------------------

  async getPositions(address: string): Promise<PerpPosition[]> {
    try {
      const data = await this.post<HyperliquidClearinghouseState>('clearinghouseState', {
        user: address,
      })

      return data.assetPositions
        .filter(ap => parseFloat(ap.position.szi) !== 0)
        .map(ap => this.parsePosition(address, ap.position))
    } catch (error) {
      console.error('[HyperliquidAdapter] getPositions error:', error)
      return []
    }
  }

  private parsePosition(
    address: string,
    pos: HyperliquidClearinghouseState['assetPositions'][0]['position']
  ): PerpPosition {
    const size = parseFloat(pos.szi)
    const side: 'long' | 'short' = size >= 0 ? 'long' : 'short'

    return {
      platform: 'hyperliquid',
      address,
      symbol: pos.coin,
      side,
      size: Math.abs(size),
      notionalValue: parseFloat(pos.positionValue),
      entryPrice: parseFloat(pos.entryPx),
      markPrice: 0, // Would need separate API call
      liquidationPrice: pos.liquidationPx ? parseFloat(pos.liquidationPx) : undefined,
      unrealizedPnl: parseFloat(pos.unrealizedPnl),
      leverage: pos.leverage.value,
      margin: parseFloat(pos.marginUsed),
      marginType: pos.leverage.type === 'cross' ? 'cross' : 'isolated',
      updatedAt: new Date().toISOString(),
    }
  }

  // ---------------------------------------------------------------------------
  // Account Summary
  // ---------------------------------------------------------------------------

  async getAccountSummary(address: string): Promise<PerpAccountSummary> {
    try {
      const data = await this.post<HyperliquidClearinghouseState>('clearinghouseState', {
        user: address,
      })

      const summary = data.marginSummary

      return {
        platform: 'hyperliquid',
        address,
        equity: parseFloat(summary.accountValue),
        totalMargin: parseFloat(summary.totalMarginUsed),
        availableMargin: parseFloat(summary.withdrawable),
        unrealizedPnl: data.assetPositions.reduce(
          (sum, ap) => sum + parseFloat(ap.position.unrealizedPnl),
          0
        ),
        realizedPnl: 0, // Would need separate calculation
        totalPositionValue: parseFloat(summary.totalNtlPos),
        leverage: parseFloat(summary.totalNtlPos) / parseFloat(summary.accountValue),
        marginRatio: parseFloat(summary.totalMarginUsed) / parseFloat(summary.accountValue),
        updatedAt: new Date().toISOString(),
      }
    } catch (error) {
      console.error('[HyperliquidAdapter] getAccountSummary error:', error)
      throw error
    }
  }

  // ---------------------------------------------------------------------------
  // Trades
  // ---------------------------------------------------------------------------

  async getTrades(address: string, limit = 100): Promise<PerpTrade[]> {
    try {
      const data = await this.post<HyperliquidFill[]>('userFills', {
        user: address,
      })

      return data.slice(0, limit).map(fill => this.parseTrade(address, fill))
    } catch (error) {
      console.error('[HyperliquidAdapter] getTrades error:', error)
      return []
    }
  }

  private parseTrade(address: string, fill: HyperliquidFill): PerpTrade {
    return {
      platform: 'hyperliquid',
      address,
      txHash: fill.hash,
      tradeId: fill.tid.toString(),
      symbol: fill.coin,
      side: fill.side === 'A' ? 'buy' : 'sell',
      type: fill.liquidation ? 'liquidation' : (fill.crossed ? 'market' : 'limit'),
      size: parseFloat(fill.sz),
      price: parseFloat(fill.px),
      fee: parseFloat(fill.fee),
      realizedPnl: parseFloat(fill.closedPnl),
      timestamp: new Date(fill.time).toISOString(),
    }
  }

  // ---------------------------------------------------------------------------
  // Liquidations
  // ---------------------------------------------------------------------------

  async getLiquidations(address: string): Promise<LiquidationEvent[]> {
    try {
      const trades = await this.getTrades(address, 500)

      return trades
        .filter(t => t.type === 'liquidation')
        .map(t => ({
          platform: 'hyperliquid' as PerpPlatform,
          address,
          symbol: t.symbol,
          side: t.side === 'sell' ? 'long' : 'short' as 'long' | 'short',
          size: t.size,
          price: t.price,
          lossAmount: Math.abs(t.realizedPnl || 0),
          timestamp: t.timestamp,
        }))
    } catch (error) {
      console.error('[HyperliquidAdapter] getLiquidations error:', error)
      return []
    }
  }

  // ---------------------------------------------------------------------------
  // Funding Rates
  // ---------------------------------------------------------------------------

  async getFundingRates(symbols?: string[]): Promise<FundingRate[]> {
    try {
      // Get meta for universe
      const meta = await this.post<HyperliquidMeta>('meta')

      // Get funding history for each symbol
      const rates: FundingRate[] = []

      for (const asset of meta.universe) {
        if (symbols && !symbols.includes(asset.name)) continue

        try {
          const history = await this.post<HyperliquidFundingHistory[]>('fundingHistory', {
            coin: asset.name,
            startTime: Date.now() - 3600000, // Last hour
          })

          if (history.length > 0) {
            const latest = history[history.length - 1]
            rates.push({
              platform: 'hyperliquid',
              symbol: asset.name,
              rate: parseFloat(latest.fundingRate),
              nextFundingTime: new Date(latest.time + 3600000).toISOString(), // +1 hour
            })
          }
        } catch {
          // Skip if funding history not available
        }
      }

      return rates
    } catch (error) {
      console.error('[HyperliquidAdapter] getFundingRates error:', error)
      return []
    }
  }

  // ---------------------------------------------------------------------------
  // Top Traders (Leaderboard)
  // ---------------------------------------------------------------------------

  async getTopTraders(symbol?: string, limit = 20): Promise<TopTrader[]> {
    try {
      // Hyperliquid leaderboard API
      const response = await fetch(`${this.API_BASE}/info`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'leaderboard',
          timeframe: 'day', // or 'week', 'month', 'allTime'
        }),
      })

      if (!response.ok) return []

      const data = await response.json() as Array<{
        user: string
        pnl: string
        volume: string
        nTrades: number
      }>

      return data.slice(0, limit).map((entry, index) => ({
        platform: 'hyperliquid' as PerpPlatform,
        address: entry.user,
        rank: index + 1,
        symbol,
        pnl: parseFloat(entry.pnl),
        volume: parseFloat(entry.volume),
      }))
    } catch (error) {
      console.error('[HyperliquidAdapter] getTopTraders error:', error)
      return []
    }
  }

  // ---------------------------------------------------------------------------
  // WebSocket Subscription (Optional)
  // ---------------------------------------------------------------------------

  subscribePositions(
    address: string,
    callback: (position: PerpPosition) => void
  ): () => void {
    // Hyperliquid WebSocket: wss://api.hyperliquid.xyz/ws
    console.log(`[HyperliquidAdapter] Would subscribe to positions for ${this.formatAddress(address)}`)

    // TODO: Implement WebSocket subscription
    // const ws = new WebSocket('wss://api.hyperliquid.xyz/ws')
    // ws.onopen = () => {
    //   ws.send(JSON.stringify({
    //     method: 'subscribe',
    //     subscription: { type: 'userEvents', user: address }
    //   }))
    // }

    return () => {
      // Cleanup
    }
  }

  // ---------------------------------------------------------------------------
  // Explorer
  // ---------------------------------------------------------------------------

  getExplorerUrl(address: string): string {
    return `${PLATFORM_INFO.hyperliquid.explorerUrl}/#/account/${address}`
  }
}

// =============================================================================
// Register Adapter
// =============================================================================

registerPerpAdapter('hyperliquid', () => new HyperliquidAdapter())

export default HyperliquidAdapter
