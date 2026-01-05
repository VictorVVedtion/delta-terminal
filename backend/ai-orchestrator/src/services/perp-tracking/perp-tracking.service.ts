/**
 * Perpetual Tracking Service
 *
 * EPIC-010 扩展：永续合约平台追踪服务
 */

// Import adapters
import './hyperliquid-adapter.js'

import { getPerpAdapter, getRegisteredPerpPlatforms, hasPerpAdapter } from './platform-adapter.js'
import type {
  FundingRate,
  LiquidationEvent,
  PerpAccountSummary,
  PerpAlert,
  PerpAlertType,
  PerpPlatform,
  PerpPosition,
  PerpTrade,
  TopTrader,
} from './types.js'

// =============================================================================
// Cache
// =============================================================================

interface CacheEntry<T> {
  data: T
  timestamp: number
  ttl: number
}

class SimpleCache {
  private cache = new Map<string, CacheEntry<unknown>>()

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  set<T>(key: string, data: T, ttl: number): void {
    this.cache.set(key, { data, timestamp: Date.now(), ttl })
  }

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  get<T>(key: string): T | undefined {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined
    if (!entry) return undefined
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key)
      return undefined
    }
    return entry.data
  }

  clear(): void {
    this.cache.clear()
  }

  cleanup(): void {
    const now = Date.now()
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key)
      }
    }
  }
}

// =============================================================================
// Tracking Config
// =============================================================================

interface PerpTrackingConfig {
  address: string
  platforms: PerpPlatform[]
  enabledAlerts: PerpAlertType[]
  largePositionThreshold: number // USD
  userId: string
  createdAt: string
  isActive: boolean
}

// =============================================================================
// Service
// =============================================================================

export class PerpTrackingService {
  private cache = new SimpleCache()
  private trackingConfigs = new Map<string, PerpTrackingConfig>()
  private alertCallbacks = new Set<(alert: PerpAlert) => void>()

  private readonly POSITIONS_TTL = 30 * 1000 // 30 seconds
  private readonly TRADES_TTL = 60 * 1000 // 1 minute
  private readonly FUNDING_TTL = 5 * 60 * 1000 // 5 minutes

  constructor() {
    setInterval(() => this.cache.cleanup(), 60 * 1000)
    console.log('[PerpTrackingService] Initialized with platforms:', getRegisteredPerpPlatforms())
  }

  // ---------------------------------------------------------------------------
  // Platform Management
  // ---------------------------------------------------------------------------

  isPlatformSupported(platform: PerpPlatform): boolean {
    return hasPerpAdapter(platform)
  }

  getSupportedPlatforms(): PerpPlatform[] {
    return getRegisteredPerpPlatforms()
  }

  // ---------------------------------------------------------------------------
  // Positions
  // ---------------------------------------------------------------------------

  async getPositions(platform: PerpPlatform, address: string): Promise<PerpPosition[]> {
    const cacheKey = `positions:${platform}:${address}`

    const cached = this.cache.get<PerpPosition[]>(cacheKey)
    if (cached) return cached

    const adapter = getPerpAdapter(platform)
    const positions = await adapter.getPositions(address)

    this.cache.set(cacheKey, positions, this.POSITIONS_TTL)
    return positions
  }

  async getAllPositions(address: string): Promise<PerpPosition[]> {
    const platforms = getRegisteredPerpPlatforms()

    const results = await Promise.allSettled(platforms.map((p) => this.getPositions(p, address)))

    return results
      .filter((r): r is PromiseFulfilledResult<PerpPosition[]> => r.status === 'fulfilled')
      .flatMap((r) => r.value)
  }

  // ---------------------------------------------------------------------------
  // Account Summary
  // ---------------------------------------------------------------------------

  async getAccountSummary(platform: PerpPlatform, address: string): Promise<PerpAccountSummary> {
    const cacheKey = `summary:${platform}:${address}`

    const cached = this.cache.get<PerpAccountSummary>(cacheKey)
    if (cached) return cached

    const adapter = getPerpAdapter(platform)
    const summary = await adapter.getAccountSummary(address)

    this.cache.set(cacheKey, summary, this.POSITIONS_TTL)
    return summary
  }

  // ---------------------------------------------------------------------------
  // Trades
  // ---------------------------------------------------------------------------

  async getTrades(platform: PerpPlatform, address: string, limit = 50): Promise<PerpTrade[]> {
    const cacheKey = `trades:${platform}:${address}:${limit}`

    const cached = this.cache.get<PerpTrade[]>(cacheKey)
    if (cached) return cached

    const adapter = getPerpAdapter(platform)
    const trades = await adapter.getTrades(address, limit)

    this.cache.set(cacheKey, trades, this.TRADES_TTL)
    return trades
  }

  // ---------------------------------------------------------------------------
  // Liquidations
  // ---------------------------------------------------------------------------

  async getLiquidations(platform: PerpPlatform, address: string): Promise<LiquidationEvent[]> {
    const cacheKey = `liquidations:${platform}:${address}`

    const cached = this.cache.get<LiquidationEvent[]>(cacheKey)
    if (cached) return cached

    const adapter = getPerpAdapter(platform)
    const liquidations = await adapter.getLiquidations(address)

    this.cache.set(cacheKey, liquidations, this.TRADES_TTL)
    return liquidations
  }

  // ---------------------------------------------------------------------------
  // Funding Rates
  // ---------------------------------------------------------------------------

  async getFundingRates(platform: PerpPlatform, symbols?: string[]): Promise<FundingRate[]> {
    const cacheKey = `funding:${platform}:${symbols?.join(',') || 'all'}`

    const cached = this.cache.get<FundingRate[]>(cacheKey)
    if (cached) return cached

    const adapter = getPerpAdapter(platform)
    const rates = await adapter.getFundingRates(symbols)

    this.cache.set(cacheKey, rates, this.FUNDING_TTL)
    return rates
  }

  // ---------------------------------------------------------------------------
  // Top Traders
  // ---------------------------------------------------------------------------

  async getTopTraders(platform: PerpPlatform, symbol?: string, limit = 20): Promise<TopTrader[]> {
    const adapter = getPerpAdapter(platform)
    if (!adapter.getTopTraders) {
      return []
    }
    return adapter.getTopTraders(symbol, limit)
  }

  // ---------------------------------------------------------------------------
  // Tracking Management
  // ---------------------------------------------------------------------------

  startTracking(config: PerpTrackingConfig): void {
    const key = config.address
    this.trackingConfigs.set(key, {
      ...config,
      isActive: true,
      createdAt: new Date().toISOString(),
    })
    console.log(`[PerpTrackingService] Started tracking ${config.address}`)
  }

  stopTracking(address: string): void {
    const config = this.trackingConfigs.get(address)
    if (config) {
      config.isActive = false
    }
    console.log(`[PerpTrackingService] Stopped tracking ${address}`)
  }

  getActiveTrackings(): PerpTrackingConfig[] {
    return Array.from(this.trackingConfigs.values()).filter((c) => c.isActive)
  }

  // ---------------------------------------------------------------------------
  // Alert Management
  // ---------------------------------------------------------------------------

  onAlert(callback: (alert: PerpAlert) => void): () => void {
    this.alertCallbacks.add(callback)
    return () => this.alertCallbacks.delete(callback)
  }

  private emitAlert(alert: PerpAlert): void {
    for (const cb of this.alertCallbacks) {
      try {
        cb(alert)
      } catch (e) {
        console.error('[PerpTrackingService] Alert callback error:', e)
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Aggregate View
  // ---------------------------------------------------------------------------

  async getAggregatedView(address: string): Promise<{
    positions: PerpPosition[]
    totalNotional: number
    netExposure: 'long' | 'short' | 'neutral'
    totalUnrealizedPnl: number
    platforms: PerpPlatform[]
  }> {
    const positions = await this.getAllPositions(address)

    let longNotional = 0
    let shortNotional = 0
    let totalPnl = 0

    for (const pos of positions) {
      if (pos.side === 'long') {
        longNotional += pos.notionalValue
      } else {
        shortNotional += pos.notionalValue
      }
      totalPnl += pos.unrealizedPnl
    }

    const netExposure =
      longNotional > shortNotional * 1.1
        ? 'long'
        : shortNotional > longNotional * 1.1
          ? 'short'
          : 'neutral'

    return {
      positions,
      totalNotional: longNotional + shortNotional,
      netExposure,
      totalUnrealizedPnl: totalPnl,
      platforms: [...new Set(positions.map((p) => p.platform))],
    }
  }

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------

  formatAddress(platform: PerpPlatform, address: string): string {
    return getPerpAdapter(platform).formatAddress(address)
  }

  getExplorerUrl(platform: PerpPlatform, address: string): string {
    return getPerpAdapter(platform).getExplorerUrl(address)
  }

  clearCache(): void {
    this.cache.clear()
  }

  shutdown(): void {
    this.alertCallbacks.clear()
    this.cache.clear()
  }
}

// =============================================================================
// Singleton
// =============================================================================

let instance: PerpTrackingService | null = null

export function getPerpTrackingService(): PerpTrackingService {
  if (!instance) instance = new PerpTrackingService()
  return instance
}

export function resetPerpTrackingService(): void {
  if (instance) {
    instance.shutdown()
    instance = null
  }
}

export default PerpTrackingService
