/**
 * Health Score Routes - S74 策略健康评分 API
 *
 * @route GET /api/v1/health-scores/:strategyId - 获取单个策略健康评分
 * @route GET /api/v1/health-scores - 批量获取健康评分
 * @route GET /api/v1/health-scores/:strategyId/trend - 获取评分趋势
 * @route POST /api/v1/health-scores/:strategyId/refresh - 强制刷新评分
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import {
  getHealthScore,
  getHealthScores,
  getHealthScoreTrend,
  calculateHealthScore,
  saveHealthScore,
} from '../services/health-score.service.js'

// 请求参数验证
const strategyIdParamSchema = z.object({
  strategyId: z.string().uuid(),
})

const batchQuerySchema = z.object({
  strategyIds: z.string().transform((s) => s.split(',')),
})

const trendQuerySchema = z.object({
  days: z.coerce.number().min(1).max(365).default(30),
})

export async function healthScoreRoutes(fastify: FastifyInstance) {
  /**
   * 获取单个策略健康评分
   * GET /api/v1/health-scores/:strategyId
   */
  fastify.get(
    '/:strategyId',
    {
      schema: {
        description: '获取策略健康评分',
        tags: ['health-score'],
        params: {
          type: 'object',
          properties: {
            strategyId: { type: 'string', format: 'uuid' },
          },
          required: ['strategyId'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'object',
                properties: {
                  strategyId: { type: 'string' },
                  overallScore: { type: 'number' },
                  level: { type: 'string', enum: ['healthy', 'normal', 'warning', 'danger'] },
                  trend: { type: 'string', enum: ['up', 'down', 'stable'] },
                  trendValue: { type: 'number' },
                  dimensions: { type: 'object' },
                },
              },
            },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { strategyId } = strategyIdParamSchema.parse(request.params)
        const score = await getHealthScore(strategyId)

        return reply.send({
          success: true,
          data: {
            strategyId,
            ...score,
          },
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to get health score')
        return reply.status(500).send({
          success: false,
          error: 'Failed to get health score',
        })
      }
    }
  )

  /**
   * 批量获取健康评分
   * GET /api/v1/health-scores?strategyIds=id1,id2,id3
   */
  fastify.get(
    '/',
    {
      schema: {
        description: '批量获取策略健康评分',
        tags: ['health-score'],
        querystring: {
          type: 'object',
          properties: {
            strategyIds: { type: 'string', description: '逗号分隔的策略ID' },
          },
          required: ['strategyIds'],
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { strategyIds } = batchQuerySchema.parse(request.query)
        const scores = await getHealthScores(strategyIds)

        return reply.send({
          success: true,
          data: scores,
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to get batch health scores')
        return reply.status(500).send({
          success: false,
          error: 'Failed to get health scores',
        })
      }
    }
  )

  /**
   * 获取健康评分趋势
   * GET /api/v1/health-scores/:strategyId/trend?days=30
   */
  fastify.get(
    '/:strategyId/trend',
    {
      schema: {
        description: '获取策略健康评分历史趋势',
        tags: ['health-score'],
        params: {
          type: 'object',
          properties: {
            strategyId: { type: 'string', format: 'uuid' },
          },
          required: ['strategyId'],
        },
        querystring: {
          type: 'object',
          properties: {
            days: { type: 'number', default: 30, minimum: 1, maximum: 365 },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { strategyId } = strategyIdParamSchema.parse(request.params)
        const { days } = trendQuerySchema.parse(request.query)
        const trend = await getHealthScoreTrend(strategyId, days)

        return reply.send({
          success: true,
          data: {
            strategyId,
            period: `${days}d`,
            history: trend,
          },
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to get health score trend')
        return reply.status(500).send({
          success: false,
          error: 'Failed to get health score trend',
        })
      }
    }
  )

  /**
   * 强制刷新健康评分
   * POST /api/v1/health-scores/:strategyId/refresh
   */
  fastify.post(
    '/:strategyId/refresh',
    {
      schema: {
        description: '强制刷新策略健康评分',
        tags: ['health-score'],
        params: {
          type: 'object',
          properties: {
            strategyId: { type: 'string', format: 'uuid' },
          },
          required: ['strategyId'],
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { strategyId } = strategyIdParamSchema.parse(request.params)

        // 强制重新计算
        const result = await calculateHealthScore(strategyId)
        await saveHealthScore(strategyId, result)

        return reply.send({
          success: true,
          data: {
            strategyId,
            ...result,
            refreshedAt: new Date().toISOString(),
          },
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to refresh health score')
        return reply.status(500).send({
          success: false,
          error: 'Failed to refresh health score',
        })
      }
    }
  )
}

export default healthScoreRoutes
