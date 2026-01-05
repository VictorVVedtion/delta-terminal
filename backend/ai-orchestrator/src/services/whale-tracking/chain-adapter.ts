/**
 * Chain Adapter Interface
 *
 * EPIC-010: 统一的链适配器接口
 */

import type {
  ChainType,
  TokenInfo,
  WalletActivity,
  WhaleWallet,
} from './types.js'

// =============================================================================
// Chain Adapter Interface
// =============================================================================

export interface ChainAdapter {
  readonly chain: ChainType
  isReady(): boolean
  getTopHolders(token: string, limit?: number): Promise<WhaleWallet[]>
  getWalletInfo(address: string): Promise<WhaleWallet>
  getWalletActivities(address: string, limit?: number): Promise<WalletActivity[]>
  subscribeToWallet(
    address: string,
    callback: (activity: WalletActivity) => void
  ): () => void
  isExchangeAddress(address: string): Promise<boolean>
  getExchangeName(address: string): string | undefined
  getTokenInfo(token: string): Promise<TokenInfo>
  resolveTokenAddress(symbol: string): Promise<string | undefined>
  formatAddress(address: string): string
  getExplorerUrl(address: string): string
  getTxExplorerUrl(txHash: string): string
}

// =============================================================================
// Base Adapter
// =============================================================================

export abstract class BaseChainAdapter implements ChainAdapter {
  abstract readonly chain: ChainType
  protected initialized = false

  isReady(): boolean {
    return this.initialized
  }

  abstract getTopHolders(token: string, limit?: number): Promise<WhaleWallet[]>
  abstract getWalletInfo(address: string): Promise<WhaleWallet>
  abstract getWalletActivities(address: string, limit?: number): Promise<WalletActivity[]>
  abstract subscribeToWallet(
    address: string,
    callback: (activity: WalletActivity) => void
  ): () => void
  abstract isExchangeAddress(address: string): Promise<boolean>
  abstract getExchangeName(address: string): string | undefined
  abstract getTokenInfo(token: string): Promise<TokenInfo>
  abstract resolveTokenAddress(symbol: string): Promise<string | undefined>

  formatAddress(address: string): string {
    if (address.length <= 12) return address
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  abstract getExplorerUrl(address: string): string
  abstract getTxExplorerUrl(txHash: string): string
}

// =============================================================================
// Adapter Registry
// =============================================================================

export type AdapterFactory = () => ChainAdapter

const adapterFactories = new Map<ChainType, AdapterFactory>()
const adapterInstances = new Map<ChainType, ChainAdapter>()

export function registerAdapter(chain: ChainType, factory: AdapterFactory): void {
  adapterFactories.set(chain, factory)
}

export function getAdapter(chain: ChainType): ChainAdapter {
  let adapter = adapterInstances.get(chain)
  if (!adapter) {
    const factory = adapterFactories.get(chain)
    if (!factory) {
      throw new Error(`No adapter registered for chain: ${chain}`)
    }
    adapter = factory()
    adapterInstances.set(chain, adapter)
  }
  return adapter
}

export function hasAdapter(chain: ChainType): boolean {
  return adapterFactories.has(chain)
}

export function getRegisteredChains(): ChainType[] {
  return Array.from(adapterFactories.keys())
}
