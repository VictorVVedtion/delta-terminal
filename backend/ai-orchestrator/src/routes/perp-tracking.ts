/**
 * Perpetual Tracking API Routes
 *
 * EPIC-010 扩展：永续合约追踪 REST API
 */

import type { FastifyInstance } from 'fastify'

import {
  getPerpTrackingService,
  type PerpAlertType,
  type PerpPlatform,
} from '../services/perp-tracking/index.js'

// Request types
interface PlatformQuery {
  platform: PerpPlatform
}

interface AddressQuery extends PlatformQuery {
  address: string
}

interface TradesQuery extends AddressQuery {
  limit?: string
}

interface FundingQuery extends PlatformQuery {
  symbols?: string
}

interface TopTradersQuery extends PlatformQuery {
  symbol?: string
  limit?: string
}

interface StartTrackingBody {
  address: string
  platforms: PerpPlatform[]
  enabledAlerts: PerpAlertType[]
  largePositionThreshold?: number
  userId: string
}

export async function perpTrackingRoutes(fastify: FastifyInstance): Promise<void> {
  const service = getPerpTrackingService()

  // Health
  fastify.get('/health', async () => ({
    status: 'ok',
    supportedPlatforms: service.getSupportedPlatforms(),
    activeTrackings: service.getActiveTrackings().length,
  }))

  // Platforms
  fastify.get('/platforms', async () => ({
    platforms: service.getSupportedPlatforms(),
  }))

  // Positions (single platform)
  fastify.get<{ Querystring: AddressQuery }>('/positions', async (request, reply) => {
    const { platform, address } = request.query
    if (!platform || !address)
      return reply.status(400).send({ error: 'platform and address required' })
    if (!service.isPlatformSupported(platform))
      return reply.status(400).send({ error: `Platform ${platform} not supported` })

    try {
      const positions = await service.getPositions(platform, address)
      return { platform, address, positions, updatedAt: new Date().toISOString() }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get positions' })
    }
  })

  // All positions (all platforms)
  fastify.get<{ Querystring: { address: string } }>('/positions/all', async (request, reply) => {
    const { address } = request.query
    if (!address) return reply.status(400).send({ error: 'address required' })

    try {
      const positions = await service.getAllPositions(address)
      return {
        address,
        positions,
        platforms: service.getSupportedPlatforms(),
        updatedAt: new Date().toISOString(),
      }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get positions' })
    }
  })

  // Account summary
  fastify.get<{ Querystring: AddressQuery }>('/summary', async (request, reply) => {
    const { platform, address } = request.query
    if (!platform || !address)
      return reply.status(400).send({ error: 'platform and address required' })
    if (!service.isPlatformSupported(platform))
      return reply.status(400).send({ error: `Platform ${platform} not supported` })

    try {
      const summary = await service.getAccountSummary(platform, address)
      return summary
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get account summary' })
    }
  })

  // Trades
  fastify.get<{ Querystring: TradesQuery }>('/trades', async (request, reply) => {
    const { platform, address, limit } = request.query
    if (!platform || !address)
      return reply.status(400).send({ error: 'platform and address required' })
    if (!service.isPlatformSupported(platform))
      return reply.status(400).send({ error: `Platform ${platform} not supported` })

    try {
      const trades = await service.getTrades(
        platform,
        address,
        limit ? parseInt(limit, 10) : undefined
      )
      return { platform, address, trades, updatedAt: new Date().toISOString() }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get trades' })
    }
  })

  // Liquidations
  fastify.get<{ Querystring: AddressQuery }>('/liquidations', async (request, reply) => {
    const { platform, address } = request.query
    if (!platform || !address)
      return reply.status(400).send({ error: 'platform and address required' })
    if (!service.isPlatformSupported(platform))
      return reply.status(400).send({ error: `Platform ${platform} not supported` })

    try {
      const liquidations = await service.getLiquidations(platform, address)
      return { platform, address, liquidations, updatedAt: new Date().toISOString() }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get liquidations' })
    }
  })

  // Funding rates
  fastify.get<{ Querystring: FundingQuery }>('/funding-rates', async (request, reply) => {
    const { platform, symbols } = request.query
    if (!platform) return reply.status(400).send({ error: 'platform required' })
    if (!service.isPlatformSupported(platform))
      return reply.status(400).send({ error: `Platform ${platform} not supported` })

    try {
      const symbolList = symbols ? symbols.split(',') : undefined
      const rates = await service.getFundingRates(platform, symbolList)
      return { platform, rates, updatedAt: new Date().toISOString() }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get funding rates' })
    }
  })

  // Top traders
  fastify.get<{ Querystring: TopTradersQuery }>('/top-traders', async (request, reply) => {
    const { platform, symbol, limit } = request.query
    if (!platform) return reply.status(400).send({ error: 'platform required' })
    if (!service.isPlatformSupported(platform))
      return reply.status(400).send({ error: `Platform ${platform} not supported` })

    try {
      const traders = await service.getTopTraders(
        platform,
        symbol,
        limit ? parseInt(limit, 10) : undefined
      )
      return { platform, traders, updatedAt: new Date().toISOString() }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get top traders' })
    }
  })

  // Aggregated view
  fastify.get<{ Querystring: { address: string } }>('/aggregated', async (request, reply) => {
    const { address } = request.query
    if (!address) return reply.status(400).send({ error: 'address required' })

    try {
      const view = await service.getAggregatedView(address)
      return { ...view, updatedAt: new Date().toISOString() }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to get aggregated view' })
    }
  })

  // Start tracking
  fastify.post<{ Body: StartTrackingBody }>('/track', async (request, reply) => {
    const { address, platforms, enabledAlerts, largePositionThreshold, userId } = request.body
    if (!address || !platforms || !enabledAlerts || !userId) {
      return reply.status(400).send({ error: 'address, platforms, enabledAlerts, userId required' })
    }

    try {
      service.startTracking({
        address,
        platforms,
        enabledAlerts,
        largePositionThreshold: largePositionThreshold || 100000,
        userId,
        createdAt: new Date().toISOString(),
        isActive: true,
      })
      return { success: true, message: 'Tracking started' }
    } catch (e) {
      fastify.log.error(e)
      return reply.status(500).send({ error: 'Failed to start tracking' })
    }
  })

  // Stop tracking
  fastify.delete<{ Body: { address: string } }>('/track', async (request, reply) => {
    const { address } = request.body
    if (!address) return reply.status(400).send({ error: 'address required' })

    service.stopTracking(address)
    return { success: true, message: 'Tracking stopped' }
  })

  // List trackings
  fastify.get('/trackings', async () => ({
    trackings: service.getActiveTrackings(),
  }))

  // Explorer URL
  fastify.get<{ Querystring: AddressQuery }>('/explorer-url', async (request) => {
    const { platform, address } = request.query
    return { url: service.getExplorerUrl(platform, address) }
  })

  // Clear cache
  fastify.post('/clear-cache', async () => {
    service.clearCache()
    return { success: true, message: 'Cache cleared' }
  })
}

export default perpTrackingRoutes
