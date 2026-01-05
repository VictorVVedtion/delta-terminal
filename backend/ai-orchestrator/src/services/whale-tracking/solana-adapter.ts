/**
 * Solana Chain Adapter
 *
 * EPIC-010: Solana 链适配器 (Solscan + Helius)
 */

import { BaseChainAdapter, registerAdapter } from './chain-adapter.js'
import type { ActivityType, ChainType, TokenInfo, WalletActivity, WhaleWallet } from './types.js'
import { EXPLORER_URLS, KNOWN_EXCHANGES } from './types.js'

// =============================================================================
// Token Mints
// =============================================================================

const TOKEN_MINTS: Record<string, string> = {
  SOL: 'So11111111111111111111111111111111111111112',
  TRUMP: '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN',
  WIF: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  BONK: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  JUP: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  RAY: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
}

// =============================================================================
// Solana Adapter
// =============================================================================

export class SolanaAdapter extends BaseChainAdapter {
  readonly chain: ChainType = 'solana'

  private solscanApiKey: string
  private heliusApiKey: string

  private readonly SOLSCAN_API = 'https://pro-api.solscan.io/v2.0'
  private readonly HELIUS_API = 'https://api.helius.xyz/v0'

  constructor() {
    super()
    this.solscanApiKey = process.env.SOLSCAN_API_KEY || ''
    this.heliusApiKey = process.env.HELIUS_API_KEY || ''
    this.initialized = !!(this.solscanApiKey || this.heliusApiKey)
  }

  async resolveTokenAddress(symbol: string): Promise<string | undefined> {
    const upper = symbol.toUpperCase()
    if (TOKEN_MINTS[upper]) return TOKEN_MINTS[upper]
    if (symbol.length >= 32 && symbol.length <= 44) return symbol
    return undefined
  }

  async getTopHolders(token: string, limit = 10): Promise<WhaleWallet[]> {
    const mint = (await this.resolveTokenAddress(token)) || token

    if (!this.solscanApiKey) {
      console.warn('[SolanaAdapter] Solscan API key required')
      return []
    }

    try {
      const res = await fetch(
        `${this.SOLSCAN_API}/token/holders?token=${mint}&page=1&page_size=${limit}`,
        { headers: { token: this.solscanApiKey } }
      )

      if (!res.ok) throw new Error(`Solscan error: ${res.status}`)

      const data = (await res.json()) as {
        data?: { address: string; amount: number; decimals: number; rank: number }[]
      }

      if (!data.data) return []

      return data.data.map((h, i) => ({
        chain: 'solana' as ChainType,
        address: h.address,
        label: this.getExchangeName(h.address),
        rank: h.rank || i + 1,
        holdings: [
          {
            symbol: token.toUpperCase(),
            mintAddress: mint,
            amount: h.amount / Math.pow(10, h.decimals),
            usdValue: 0,
            percentOfSupply: 0,
          },
        ],
        totalUsdValue: 0,
        behaviorScore: this.getExchangeName(h.address) ? 30 : 70,
        tags: this.getExchangeName(h.address) ? ['交易所'] : [],
      }))
    } catch (e) {
      console.error('[SolanaAdapter] getTopHolders error:', e)
      return []
    }
  }

  async getWalletInfo(address: string): Promise<WhaleWallet> {
    if (!this.heliusApiKey) {
      throw new Error('Helius API key required')
    }

    const res = await fetch(
      `${this.HELIUS_API}/addresses/${address}/balances?api-key=${this.heliusApiKey}`
    )

    if (!res.ok) throw new Error(`Helius error: ${res.status}`)

    const data = (await res.json()) as {
      nativeBalance?: number
      tokens?: { mint: string; amount: number; decimals: number }[]
    }

    const holdings: WhaleWallet['holdings'] = []

    if (data.nativeBalance) {
      holdings.push({
        symbol: 'SOL',
        mintAddress: TOKEN_MINTS.SOL,
        amount: data.nativeBalance / 1e9,
        usdValue: 0,
        percentOfSupply: 0,
      })
    }

    if (data.tokens) {
      for (const t of data.tokens.slice(0, 20)) {
        holdings.push({
          symbol: 'TOKEN',
          mintAddress: t.mint,
          amount: t.amount / Math.pow(10, t.decimals),
          usdValue: 0,
          percentOfSupply: 0,
        })
      }
    }

    return {
      chain: 'solana',
      address,
      label: this.getExchangeName(address),
      holdings,
      totalUsdValue: 0,
      behaviorScore: this.getExchangeName(address) ? 30 : 70,
      tags: this.getExchangeName(address) ? ['交易所'] : [],
    }
  }

  async getWalletActivities(address: string, limit = 20): Promise<WalletActivity[]> {
    if (!this.heliusApiKey) return []

    try {
      const res = await fetch(
        `${this.HELIUS_API}/addresses/${address}/transactions?api-key=${this.heliusApiKey}&limit=${limit}`
      )

      if (!res.ok) return []

      const data = (await res.json()) as {
        signature: string
        timestamp: number
        type: string
        tokenTransfers?: {
          fromUserAccount?: string
          toUserAccount?: string
          mint: string
          tokenAmount: number
        }[]
      }[]

      const activities: WalletActivity[] = []

      for (const tx of data) {
        if (tx.tokenTransfers?.length) {
          for (const t of tx.tokenTransfers) {
            const isIn = t.toUserAccount === address
            const counterparty = isIn ? t.fromUserAccount || '' : t.toUserAccount || ''

            activities.push({
              chain: 'solana',
              txHash: tx.signature,
              timestamp: new Date(tx.timestamp * 1000).toISOString(),
              type: this.parseType(tx.type),
              from: isIn ? counterparty : address,
              to: isIn ? address : counterparty,
              token: 'TOKEN',
              tokenMint: t.mint,
              amount: t.tokenAmount,
              usdValue: 0,
              isExchangeRelated: !!this.getExchangeName(counterparty),
              exchangeName: this.getExchangeName(counterparty),
            })
          }
        }
      }

      return activities.slice(0, limit)
    } catch {
      return []
    }
  }

  private parseType(t: string): ActivityType {
    const map: Record<string, ActivityType> = {
      TRANSFER: 'transfer',
      SWAP: 'swap',
      STAKE: 'stake',
      UNSTAKE: 'unstake',
    }
    return map[t] || 'transfer'
  }

  subscribeToWallet(address: string, _callback: (activity: WalletActivity) => void): () => void {
    // WebSocket implementation would go here
    console.log(`[SolanaAdapter] Would subscribe to ${this.formatAddress(address)}`)
    return () => {}
  }

  async isExchangeAddress(address: string): Promise<boolean> {
    return !!KNOWN_EXCHANGES.solana[address]
  }

  getExchangeName(address: string): string | undefined {
    return KNOWN_EXCHANGES.solana[address]
  }

  async getTokenInfo(token: string): Promise<TokenInfo> {
    const mint = (await this.resolveTokenAddress(token)) || token
    return {
      chain: 'solana',
      symbol: token.toUpperCase(),
      name: token,
      mintAddress: mint,
      decimals: 9,
      totalSupply: 0,
      price: 0,
      priceChange24h: 0,
      volume24h: 0,
      marketCap: 0,
    }
  }

  getExplorerUrl(address: string): string {
    return `${EXPLORER_URLS.solana}/account/${address}`
  }

  getTxExplorerUrl(txHash: string): string {
    return `${EXPLORER_URLS.solana}/tx/${txHash}`
  }
}

// Register adapter
registerAdapter('solana', () => new SolanaAdapter())

export default SolanaAdapter
