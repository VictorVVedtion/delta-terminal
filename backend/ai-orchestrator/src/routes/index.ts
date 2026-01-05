/**
 * 路由入口
 */

import type { FastifyInstance } from 'fastify'

import { chatRoutes } from './chat.js'
import { conversationRoutes } from './conversations.js'
import { perpTrackingRoutes } from './perp-tracking.js'
import { statusRoutes } from './status.js'
import { whaleTrackingRoutes } from './whale-tracking.js'

export async function registerRoutes(fastify: FastifyInstance) {
  fastify.register(
    async (app) => {
      await app.register(chatRoutes)
      await app.register(statusRoutes)
      await app.register(conversationRoutes)
    },
    { prefix: '/api/ai' }
  )

  // EPIC-010: 鲸鱼追踪 API
  fastify.register(whaleTrackingRoutes, { prefix: '/api/whale-tracking' })

  // EPIC-010 扩展: 永续合约追踪 API
  fastify.register(perpTrackingRoutes, { prefix: '/api/perp-tracking' })

  // 根路由健康检查
  fastify.get('/', async () => ({
    service: 'ai-orchestrator',
    version: '0.1.0',
    status: 'running',
  }))
}
