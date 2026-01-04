/**
 * 路由入口
 */

import type { FastifyInstance } from 'fastify'
import { chatRoutes } from './chat.js'
import { statusRoutes } from './status.js'
import { conversationRoutes } from './conversations.js'

export async function registerRoutes(fastify: FastifyInstance) {
  fastify.register(
    async (app) => {
      await app.register(chatRoutes)
      await app.register(statusRoutes)
      await app.register(conversationRoutes)
    },
    { prefix: '/api/ai' }
  )

  // 根路由健康检查
  fastify.get('/', async () => ({
    service: 'ai-orchestrator',
    version: '0.1.0',
    status: 'running',
  }))
}
