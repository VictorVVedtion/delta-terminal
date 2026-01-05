/**
 * Whale Tracking Service
 *
 * EPIC-010: 鲸鱼追踪核心服务
 */

// Import adapters
import './solana-adapter.js'

import { getAdapter, getRegisteredChains, hasAdapter } from './chain-adapter.js'
import type {
  CacheConfig,
  ChainType,
  GetTopHoldersRequest,
  GetTopHoldersResponse,
  GetWalletActivitiesRequest,
  GetWalletActivitiesResponse,
  GetWalletInfoRequest,
  GetWalletInfoResponse,
  TokenInfo,
  TrackingConfig,
  WalletActivity,
  WhaleAlert,
  WhaleAlertType,
} from './types.js'
import { TOKEN_CHAIN_MAP } from './types.js'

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
// Service
// =============================================================================

export class WhaleTrackingService {
  private cache = new SimpleCache()
  private cacheConfig: CacheConfig
  private activeSubscriptions = new Map<string, () => void>()
  private trackingConfigs = new Map<string, TrackingConfig>()
  private alertCallbacks = new Set<(alert: WhaleAlert) => void>()

  constructor(cacheConfig?: Partial<CacheConfig>) {
    this.cacheConfig = {
      walletInfoTtl: cacheConfig?.walletInfoTtl ?? 5 * 60 * 1000,
      topHoldersTtl: cacheConfig?.topHoldersTtl ?? 15 * 60 * 1000,
      activitiesTtl: cacheConfig?.activitiesTtl ?? 60 * 1000,
      exchangeAddressesTtl: cacheConfig?.exchangeAddressesTtl ?? 24 * 60 * 60 * 1000,
      staleWhileRevalidate: cacheConfig?.staleWhileRevalidate ?? true,
    }

    setInterval(() => this.cache.cleanup(), 60 * 1000)
    console.log('[WhaleTrackingService] Initialized with chains:', getRegisteredChains())
  }

  // Chain detection
  detectChain(symbol: string, address?: string): ChainType {
    const upper = symbol.toUpperCase()
    if (TOKEN_CHAIN_MAP[upper]) return TOKEN_CHAIN_MAP[upper]

    if (address) {
      if (address.startsWith('0x') && address.length === 42) return 'ethereum'
      if (address.length >= 32 && address.length <= 44 && !address.startsWith('0x')) return 'solana'
      if (address.startsWith('bc1') || address.startsWith('1') || address.startsWith('3'))
        return 'bitcoin'
    }

    return 'solana'
  }

  isChainSupported(chain: ChainType): boolean {
    return hasAdapter(chain)
  }

  getSupportedChains(): ChainType[] {
    return getRegisteredChains()
  }

  // Top Holders
  async getTopHolders(request: GetTopHoldersRequest): Promise<GetTopHoldersResponse> {
    const { chain, token, limit = 10 } = request
    const cacheKey = `topHolders:${chain}:${token}:${limit}`

    const cached = this.cache.get<GetTopHoldersResponse>(cacheKey)
    if (cached) return cached

    const adapter = getAdapter(chain)
    const holders = await adapter.getTopHolders(token, limit)

    const response: GetTopHoldersResponse = {
      chain,
      token,
      holders,
      updatedAt: new Date().toISOString(),
    }

    this.cache.set(cacheKey, response, this.cacheConfig.topHoldersTtl)
    return response
  }

  // Wallet Info
  async getWalletInfo(request: GetWalletInfoRequest): Promise<GetWalletInfoResponse> {
    const { chain, address } = request
    const cacheKey = `walletInfo:${chain}:${address}`

    const cached = this.cache.get<GetWalletInfoResponse>(cacheKey)
    if (cached) return cached

    const adapter = getAdapter(chain)
    const wallet = await adapter.getWalletInfo(address)

    const response: GetWalletInfoResponse = {
      wallet,
      updatedAt: new Date().toISOString(),
    }

    this.cache.set(cacheKey, response, this.cacheConfig.walletInfoTtl)
    return response
  }

  // Wallet Activities
  async getWalletActivities(
    request: GetWalletActivitiesRequest
  ): Promise<GetWalletActivitiesResponse> {
    const { chain, address, limit = 20 } = request
    const cacheKey = `activities:${chain}:${address}:${limit}`

    const cached = this.cache.get<GetWalletActivitiesResponse>(cacheKey)
    if (cached) return cached

    const adapter = getAdapter(chain)
    const activities = await adapter.getWalletActivities(address, limit)

    const response: GetWalletActivitiesResponse = {
      activities,
      hasMore: activities.length >= limit,
      updatedAt: new Date().toISOString(),
    }

    this.cache.set(cacheKey, response, this.cacheConfig.activitiesTtl)
    return response
  }

  // Token Info
  async getTokenInfo(chain: ChainType, token: string): Promise<TokenInfo> {
    const cacheKey = `tokenInfo:${chain}:${token}`

    const cached = this.cache.get<TokenInfo>(cacheKey)
    if (cached) return cached

    const adapter = getAdapter(chain)
    const tokenInfo = await adapter.getTokenInfo(token)

    this.cache.set(cacheKey, tokenInfo, this.cacheConfig.walletInfoTtl)
    return tokenInfo
  }

  // Tracking Management
  startTracking(config: TrackingConfig): void {
    const key = `${config.chain}:${config.walletAddress}`
    this.stopTracking(config.chain, config.walletAddress)

    this.trackingConfigs.set(key, {
      ...config,
      isActive: true,
      createdAt: new Date().toISOString(),
    })

    const adapter = getAdapter(config.chain)
    const unsubscribe = adapter.subscribeToWallet(config.walletAddress, (activity) =>
      this.handleActivity(config, activity)
    )

    this.activeSubscriptions.set(key, unsubscribe)
    console.log(
      `[WhaleTrackingService] Started tracking ${adapter.formatAddress(config.walletAddress)}`
    )
  }

  stopTracking(chain: ChainType, walletAddress: string): void {
    const key = `${chain}:${walletAddress}`
    const unsub = this.activeSubscriptions.get(key)
    if (unsub) {
      unsub()
      this.activeSubscriptions.delete(key)
    }
    const config = this.trackingConfigs.get(key)
    if (config) config.isActive = false
  }

  getActiveTrackings(): TrackingConfig[] {
    return Array.from(this.trackingConfigs.values()).filter((c) => c.isActive)
  }

  // Alert Management
  onAlert(callback: (alert: WhaleAlert) => void): () => void {
    this.alertCallbacks.add(callback)
    return () => this.alertCallbacks.delete(callback)
  }

  private handleActivity(config: TrackingConfig, activity: WalletActivity): void {
    const alerts = this.checkAlerts(config, activity)

    for (const alertType of alerts) {
      const alert: WhaleAlert = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        chain: config.chain,
        walletAddress: config.walletAddress,
        alertType,
        activity,
        triggeredAt: new Date().toISOString(),
      }

      for (const cb of this.alertCallbacks) {
        try {
          cb(alert)
        } catch (e) {
          console.error(e)
        }
      }
    }
  }

  private checkAlerts(config: TrackingConfig, activity: WalletActivity): WhaleAlertType[] {
    const triggered: WhaleAlertType[] = []

    for (const type of config.enabledAlerts) {
      if (type === 'any_activity') {
        triggered.push('any_activity')
      } else if (
        type === 'large_transfer_out' &&
        activity.from === config.walletAddress &&
        activity.usdValue >= config.largeTransferThreshold
      ) {
        triggered.push('large_transfer_out')
      } else if (
        type === 'transfer_to_exchange' &&
        activity.from === config.walletAddress &&
        activity.isExchangeRelated
      ) {
        triggered.push('transfer_to_exchange')
      } else if (
        type === 'transfer_from_exchange' &&
        activity.to === config.walletAddress &&
        activity.isExchangeRelated
      ) {
        triggered.push('transfer_from_exchange')
      }
    }

    return triggered
  }

  // Utilities
  async isExchangeAddress(chain: ChainType, address: string): Promise<boolean> {
    return getAdapter(chain).isExchangeAddress(address)
  }

  getExchangeName(chain: ChainType, address: string): string | undefined {
    return getAdapter(chain).getExchangeName(address)
  }

  formatAddress(chain: ChainType, address: string): string {
    return getAdapter(chain).formatAddress(address)
  }

  getExplorerUrl(chain: ChainType, address: string): string {
    return getAdapter(chain).getExplorerUrl(address)
  }

  clearCache(): void {
    this.cache.clear()
  }

  shutdown(): void {
    for (const unsub of this.activeSubscriptions.values()) unsub()
    this.activeSubscriptions.clear()
    this.alertCallbacks.clear()
    this.cache.clear()
  }
}

// Singleton
let instance: WhaleTrackingService | null = null

export function getWhaleTrackingService(): WhaleTrackingService {
  if (!instance) instance = new WhaleTrackingService()
  return instance
}

export function resetWhaleTrackingService(): void {
  if (instance) {
    instance.shutdown()
    instance = null
  }
}

export default WhaleTrackingService
