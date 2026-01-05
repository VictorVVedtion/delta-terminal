/**
 * Perpetual Platform Adapter Interface
 *
 * EPIC-010 扩展：统一的永续合约平台适配器接口
 */

import type {
  PerpPlatform,
  PerpPosition,
  PerpTrade,
  LiquidationEvent,
  FundingRate,
  TopTrader,
  PerpAccountSummary,
} from './types.js'

// =============================================================================
// Platform Adapter Interface
// =============================================================================

export interface PerpPlatformAdapter {
  readonly platform: PerpPlatform

  /** Check if adapter is ready */
  isReady(): boolean

  /**
   * Get account positions
   */
  getPositions(address: string): Promise<PerpPosition[]>

  /**
   * Get account summary
   */
  getAccountSummary(address: string): Promise<PerpAccountSummary>

  /**
   * Get trade history
   */
  getTrades(address: string, limit?: number): Promise<PerpTrade[]>

  /**
   * Get liquidation history
   */
  getLiquidations(address: string): Promise<LiquidationEvent[]>

  /**
   * Get funding rates
   */
  getFundingRates(symbols?: string[]): Promise<FundingRate[]>

  /**
   * Get top traders (if supported)
   */
  getTopTraders?(symbol?: string, limit?: number): Promise<TopTrader[]>

  /**
   * Subscribe to position updates (if supported)
   */
  subscribePositions?(
    address: string,
    callback: (position: PerpPosition) => void
  ): () => void

  /**
   * Format address for display
   */
  formatAddress(address: string): string

  /**
   * Get explorer URL for address
   */
  getExplorerUrl(address: string): string
}

// =============================================================================
// Base Adapter
// =============================================================================

export abstract class BasePerpAdapter implements PerpPlatformAdapter {
  abstract readonly platform: PerpPlatform
  protected initialized = false

  isReady(): boolean {
    return this.initialized
  }

  abstract getPositions(address: string): Promise<PerpPosition[]>
  abstract getAccountSummary(address: string): Promise<PerpAccountSummary>
  abstract getTrades(address: string, limit?: number): Promise<PerpTrade[]>
  abstract getLiquidations(address: string): Promise<LiquidationEvent[]>
  abstract getFundingRates(symbols?: string[]): Promise<FundingRate[]>

  formatAddress(address: string): string {
    if (address.length <= 12) return address
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  abstract getExplorerUrl(address: string): string
}

// =============================================================================
// Adapter Registry
// =============================================================================

export type AdapterFactory = () => PerpPlatformAdapter

const adapterFactories = new Map<PerpPlatform, AdapterFactory>()
const adapterInstances = new Map<PerpPlatform, PerpPlatformAdapter>()

export function registerPerpAdapter(platform: PerpPlatform, factory: AdapterFactory): void {
  adapterFactories.set(platform, factory)
}

export function getPerpAdapter(platform: PerpPlatform): PerpPlatformAdapter {
  let adapter = adapterInstances.get(platform)
  if (!adapter) {
    const factory = adapterFactories.get(platform)
    if (!factory) {
      throw new Error(`No adapter registered for platform: ${platform}`)
    }
    adapter = factory()
    adapterInstances.set(platform, adapter)
  }
  return adapter
}

export function hasPerpAdapter(platform: PerpPlatform): boolean {
  return adapterFactories.has(platform)
}

export function getRegisteredPerpPlatforms(): PerpPlatform[] {
  return Array.from(adapterFactories.keys())
}
