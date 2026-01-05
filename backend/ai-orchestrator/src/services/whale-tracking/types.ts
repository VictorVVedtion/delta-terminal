/**
 * Whale Tracking Types
 *
 * EPIC-010: 多链鲸鱼追踪类型定义
 */

// =============================================================================
// Chain Types
// =============================================================================

export type ChainType =
  | 'solana'
  | 'ethereum'
  | 'bsc'
  | 'arbitrum'
  | 'base'
  | 'bitcoin'
  | 'polygon'
  | 'optimism'
  | 'avalanche'

// =============================================================================
// Wallet & Holdings
// =============================================================================

export interface TokenHolding {
  symbol: string
  mintAddress?: string
  contractAddress?: string
  amount: number
  usdValue: number
  percentOfSupply: number
  costBasis?: number
}

export interface WhaleWallet {
  chain: ChainType
  address: string
  label?: string
  rank?: number
  holdings: TokenHolding[]
  totalUsdValue: number
  behaviorScore: number
  tags: string[]
  lastActiveAt?: string
}

// =============================================================================
// Activity Types
// =============================================================================

export type ActivityType =
  | 'transfer'
  | 'swap'
  | 'stake'
  | 'unstake'
  | 'bridge'
  | 'mint'
  | 'burn'
  | 'nft_purchase'
  | 'nft_sale'

export interface WalletActivity {
  chain: ChainType
  txHash: string
  timestamp: string
  type: ActivityType
  from: string
  to: string
  token: string
  tokenMint?: string
  amount: number
  usdValue: number
  isExchangeRelated: boolean
  exchangeName?: string
  fee?: number
  feeUsd?: number
}

// =============================================================================
// Token Info
// =============================================================================

export interface TokenInfo {
  chain: ChainType
  symbol: string
  name: string
  mintAddress?: string
  contractAddress?: string
  decimals: number
  totalSupply: number
  circulatingSupply?: number
  price: number
  priceChange24h: number
  volume24h: number
  marketCap: number
  holders?: number
  logoUrl?: string
}

// =============================================================================
// Alert Types
// =============================================================================

export type WhaleAlertType =
  | 'large_transfer_out'
  | 'transfer_to_exchange'
  | 'transfer_from_exchange'
  | 'any_activity'
  | 'position_change'
  | 'new_token_acquired'

export interface WhaleAlert {
  id: string
  chain: ChainType
  walletAddress: string
  walletLabel?: string
  alertType: WhaleAlertType
  activity: WalletActivity
  triggeredAt: string
  metadata?: Record<string, unknown>
}

// =============================================================================
// Tracking Configuration
// =============================================================================

export interface TrackingConfig {
  walletAddress: string
  chain: ChainType
  enabledAlerts: WhaleAlertType[]
  largeTransferThreshold: number
  userId: string
  createdAt: string
  isActive: boolean
}

// =============================================================================
// API Types
// =============================================================================

export interface GetTopHoldersRequest {
  chain: ChainType
  token: string
  limit?: number
}

export interface GetTopHoldersResponse {
  chain: ChainType
  token: string
  holders: WhaleWallet[]
  totalHolders?: number
  updatedAt: string
}

export interface GetWalletInfoRequest {
  chain: ChainType
  address: string
}

export interface GetWalletInfoResponse {
  wallet: WhaleWallet
  updatedAt: string
}

export interface GetWalletActivitiesRequest {
  chain: ChainType
  address: string
  limit?: number
  offset?: number
}

export interface GetWalletActivitiesResponse {
  activities: WalletActivity[]
  hasMore: boolean
  updatedAt: string
}

// =============================================================================
// Cache Config
// =============================================================================

export interface CacheConfig {
  walletInfoTtl: number
  topHoldersTtl: number
  activitiesTtl: number
  exchangeAddressesTtl: number
  staleWhileRevalidate: boolean
}

export const DEFAULT_CACHE_CONFIG: CacheConfig = {
  walletInfoTtl: 5 * 60 * 1000,
  topHoldersTtl: 15 * 60 * 1000,
  activitiesTtl: 60 * 1000,
  exchangeAddressesTtl: 24 * 60 * 60 * 1000,
  staleWhileRevalidate: true,
}

// =============================================================================
// Known Exchanges
// =============================================================================

export const KNOWN_EXCHANGES: Record<ChainType, Record<string, string>> = {
  solana: {
    '5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9': 'Binance',
    'AC5RDfQFmDS1deWZos921JfqscXdByf8BKHs5ACWjtW2': 'Binance',
    'H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS': 'Coinbase',
    '5VCwKtCXgCJ6kit5FybXjvriW3xELsFDhYrPSqtJNmcD': 'OKX',
    '2AQdpHJ2JpcEgPiATUXjQxA8QmafFegfQwSLWSprPicm': 'Kraken',
  },
  ethereum: {
    '0x28C6c06298d514Db089934071355E5743bf21d60': 'Binance',
    '0x21a31Ee1afC51d94C2eFcCAa2092aD1028285549': 'Binance',
    '0xA9D1e08C7793af67e9d92fe308d5697FB81d3E43': 'Coinbase',
    '0x6cC5F688a315f3dC28A7781717a9A798a59fDA7b': 'OKX',
  },
  bsc: {
    '0x8894E0a0c962CB723c1976a4421c95949bE2D4E3': 'Binance',
  },
  arbitrum: {},
  base: {},
  bitcoin: {},
  polygon: {},
  optimism: {},
  avalanche: {},
}

// =============================================================================
// Token to Chain Mapping
// =============================================================================

export const TOKEN_CHAIN_MAP: Record<string, ChainType> = {
  SOL: 'solana',
  TRUMP: 'solana',
  WIF: 'solana',
  BONK: 'solana',
  JUP: 'solana',
  RAY: 'solana',
  ORCA: 'solana',
  ETH: 'ethereum',
  PEPE: 'ethereum',
  SHIB: 'ethereum',
  UNI: 'ethereum',
  BNB: 'bsc',
  CAKE: 'bsc',
  USDT: 'ethereum',
  USDC: 'ethereum',
}

// =============================================================================
// Explorer URLs
// =============================================================================

export const EXPLORER_URLS: Record<ChainType, string> = {
  solana: 'https://solscan.io',
  ethereum: 'https://etherscan.io',
  bsc: 'https://bscscan.com',
  arbitrum: 'https://arbiscan.io',
  base: 'https://basescan.org',
  bitcoin: 'https://blockchair.com/bitcoin',
  polygon: 'https://polygonscan.com',
  optimism: 'https://optimistic.etherscan.io',
  avalanche: 'https://snowtrace.io',
}
