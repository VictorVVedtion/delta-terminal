/**
 * Whale Tracking API Routes
 *
 * EPIC-010: 鲸鱼追踪 REST API
 */

import type { FastifyInstance } from 'fastify'

import {
  type ChainType,
  getWhaleTrackingService,
  type TrackingConfig,
  type WhaleAlertType,
} from '../services/whale-tracking/index.js'

// Request types
interface TopHoldersQuery {
  chain: ChainType
  token: string
  limit?: string
}

interface WalletQuery {
  chain: ChainType
  address: string
}

interface ActivitiesQuery extends WalletQuery {
  limit?: string
  offset?: string
}

interface TokenQuery {
  chain: ChainType
  token: string
}

interface StartTrackingBody {
  chain: ChainType
  walletAddress: string
  enabledAlerts: WhaleAlertType[]
  largeTransferThreshold?: number
  userId: string
}

interface StopTrackingBody {
  chain: ChainType
  walletAddress: string
}

interface DetectChainQuery {
  symbol: string
  address?: string
}

export async function whaleTrackingRoutes(fastify: FastifyInstance): Promise<void> {
  const service = getWhaleTrackingService()

  // Health
  fastify.get('/health', async () => ({
    status: 'ok',
    supportedChains: service.getSupportedChains(),
    activeTrackings: service.getActiveTrackings().length,
  }))

  // Chains
  fastify.get('/chains', async () => ({
    chains: service.getSupportedChains(),
  }))

  // Detect chain
  fastify.get<{ Querystring: DetectChainQuery }>('/detect-chain', async (request, reply) => {
    const { symbol, address } = request.query
    if (!symbol) return reply.status(400).send({ error: 'symbol required' })

    return {
      chain: service.detectChain(symbol, address),
      isSupported: service.isChainSupported(service.detectChain(symbol, address)),
    }
  })

  // Top holders
  fastify.get<{ Querystring: TopHoldersQuery }>('/top-holders', async (request, reply) => {
    const { chain, token, limit } = request.query
    if (!chain || !token) return reply.status(400).send({ error: 'chain and token required' })
    if (!service.isChainSupported(chain))
      return reply.status(400).send({ error: `Chain ${chain} not supported` })

    try {
      return await service.getTopHolders({
        chain,
        token,
        limit: limit ? parseInt(limit, 10) : undefined,
      })
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get top holders' })
    }
  })

  // Wallet info
  fastify.get<{ Querystring: WalletQuery }>('/wallet', async (request, reply) => {
    const { chain, address } = request.query
    if (!chain || !address) return reply.status(400).send({ error: 'chain and address required' })
    if (!service.isChainSupported(chain))
      return reply.status(400).send({ error: `Chain ${chain} not supported` })

    try {
      return await service.getWalletInfo({ chain, address })
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get wallet info' })
    }
  })

  // Activities
  fastify.get<{ Querystring: ActivitiesQuery }>('/activities', async (request, reply) => {
    const { chain, address, limit, offset } = request.query
    if (!chain || !address) return reply.status(400).send({ error: 'chain and address required' })
    if (!service.isChainSupported(chain))
      return reply.status(400).send({ error: `Chain ${chain} not supported` })

    try {
      return await service.getWalletActivities({
        chain,
        address,
        limit: limit ? parseInt(limit, 10) : undefined,
        offset: offset ? parseInt(offset, 10) : undefined,
      })
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get activities' })
    }
  })

  // Token info
  fastify.get<{ Querystring: TokenQuery }>('/token', async (request, reply) => {
    const { chain, token } = request.query
    if (!chain || !token) return reply.status(400).send({ error: 'chain and token required' })
    if (!service.isChainSupported(chain))
      return reply.status(400).send({ error: `Chain ${chain} not supported` })

    try {
      return await service.getTokenInfo(chain, token)
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get token info' })
    }
  })

  // Start tracking
  fastify.post<{ Body: StartTrackingBody }>('/track', async (request, reply) => {
    const { chain, walletAddress, enabledAlerts, largeTransferThreshold, userId } = request.body
    if (!chain || !walletAddress || !enabledAlerts || !userId) {
      return reply
        .status(400)
        .send({ error: 'chain, walletAddress, enabledAlerts, userId required' })
    }
    if (!service.isChainSupported(chain))
      return reply.status(400).send({ error: `Chain ${chain} not supported` })

    try {
      const config: TrackingConfig = {
        chain,
        walletAddress,
        enabledAlerts,
        largeTransferThreshold: largeTransferThreshold || 10000,
        userId,
        createdAt: new Date().toISOString(),
        isActive: true,
      }

      service.startTracking(config)
      return { success: true, message: 'Tracking started', config }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to start tracking' })
    }
  })

  // Stop tracking
  fastify.delete<{ Body: StopTrackingBody }>('/track', async (request, reply) => {
    const { chain, walletAddress } = request.body
    if (!chain || !walletAddress)
      return reply.status(400).send({ error: 'chain and walletAddress required' })

    try {
      service.stopTracking(chain, walletAddress)
      return { success: true, message: 'Tracking stopped' }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to stop tracking' })
    }
  })

  // List trackings
  fastify.get('/trackings', async () => ({
    trackings: service.getActiveTrackings(),
  }))

  // Exchange check
  fastify.get<{ Querystring: WalletQuery }>('/exchange-check', async (request) => {
    const { chain, address } = request.query
    return {
      isExchange: await service.isExchangeAddress(chain, address),
      exchangeName: service.getExchangeName(chain, address),
    }
  })

  // Explorer URL
  fastify.get<{ Querystring: WalletQuery }>('/explorer-url', async (request) => {
    const { chain, address } = request.query
    return { url: service.getExplorerUrl(chain, address) }
  })

  // Clear cache (admin)
  fastify.post('/clear-cache', async () => {
    service.clearCache()
    return { success: true, message: 'Cache cleared' }
  })
}

export default whaleTrackingRoutes
