/**
 * Performance Alert Routes - S76 策略性能预警 API
 *
 * @route GET /api/v1/alerts - 获取预警列表
 * @route GET /api/v1/alerts/:strategyId - 获取策略预警
 * @route GET /api/v1/alerts/:strategyId/detect - 检测性能衰退
 * @route POST /api/v1/alerts/:alertId/acknowledge - 确认预警
 * @route POST /api/v1/alerts/:alertId/resolve - 解决预警
 * @route GET /api/v1/alerts/config - 获取预警配置
 * @route PUT /api/v1/alerts/config - 更新预警配置
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import {
  detectPerformanceDecay,
  generateDiagnosticReport,
  getPerformanceAlerts,
  acknowledgeAlert,
  resolveAlert,
  getSensitivityConfig,
  updateSensitivityConfig,
  batchDetectPerformanceDecay,
  type SensitivityLevel,
  type AlertStatus,
  type DecaySeverity,
} from '../services/performance-monitor.service.js'

// 请求参数验证
const strategyIdParamSchema = z.object({
  strategyId: z.string().uuid(),
})

const alertIdParamSchema = z.object({
  alertId: z.string().uuid(),
})

const alertQuerySchema = z.object({
  status: z.enum(['pending', 'acknowledged', 'resolved', 'ignored']).optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  limit: z.coerce.number().min(1).max(100).default(50),
  offset: z.coerce.number().min(0).default(0),
})

const detectQuerySchema = z.object({
  sensitivity: z.enum(['low', 'medium', 'high']).default('medium'),
})

const configBodySchema = z.object({
  strategyId: z.string().uuid().optional(),
  sensitivity: z.enum(['low', 'medium', 'high']),
  channels: z.object({
    app: z.boolean(),
    email: z.boolean(),
    telegram: z.boolean().optional(),
  }),
})

export async function performanceAlertRoutes(fastify: FastifyInstance) {
  /**
   * 获取策略预警列表
   * GET /api/v1/alerts/:strategyId
   */
  fastify.get(
    '/:strategyId',
    {
      schema: {
        description: '获取策略性能预警列表',
        tags: ['performance-alert'],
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
            status: { type: 'string', enum: ['pending', 'acknowledged', 'resolved', 'ignored'] },
            severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
            limit: { type: 'number', default: 50, minimum: 1, maximum: 100 },
            offset: { type: 'number', default: 0, minimum: 0 },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    strategyId: { type: 'string' },
                    alertType: { type: 'string' },
                    severity: { type: 'string' },
                    status: { type: 'string' },
                    metrics: { type: 'object' },
                    diagnosis: { type: 'object' },
                    createdAt: { type: 'string' },
                  },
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
        const query = alertQuerySchema.parse(request.query)

        const alerts = await getPerformanceAlerts(strategyId, {
          status: query.status as AlertStatus,
          severity: query.severity as DecaySeverity,
          limit: query.limit,
          offset: query.offset,
        })

        return reply.send({
          success: true,
          data: alerts,
          pagination: {
            limit: query.limit,
            offset: query.offset,
            total: alerts.length,
          },
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to get performance alerts')
        return reply.status(500).send({
          success: false,
          error: 'Failed to get performance alerts',
        })
      }
    }
  )

  /**
   * 检测策略性能衰退
   * GET /api/v1/alerts/:strategyId/detect
   */
  fastify.get(
    '/:strategyId/detect',
    {
      schema: {
        description: '检测策略性能衰退',
        tags: ['performance-alert'],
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
            sensitivity: { type: 'string', enum: ['low', 'medium', 'high'], default: 'medium' },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { strategyId } = strategyIdParamSchema.parse(request.params)
        const { sensitivity } = detectQuerySchema.parse(request.query)

        const detection = await detectPerformanceDecay(strategyId, sensitivity as SensitivityLevel)
        const diagnosis = await generateDiagnosticReport(strategyId, detection.results)

        return reply.send({
          success: true,
          data: {
            strategyId,
            hasDecay: detection.hasDecay,
            overallSeverity: detection.overallSeverity,
            results: detection.results,
            diagnosis,
          },
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to detect performance decay')
        return reply.status(500).send({
          success: false,
          error: 'Failed to detect performance decay',
        })
      }
    }
  )

  /**
   * 确认预警
   * POST /api/v1/alerts/:alertId/acknowledge
   */
  fastify.post(
    '/:alertId/acknowledge',
    {
      schema: {
        description: '确认性能预警',
        tags: ['performance-alert'],
        params: {
          type: 'object',
          properties: {
            alertId: { type: 'string', format: 'uuid' },
          },
          required: ['alertId'],
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { alertId } = alertIdParamSchema.parse(request.params)
        await acknowledgeAlert(alertId)

        return reply.send({
          success: true,
          message: '预警已确认',
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to acknowledge alert')
        return reply.status(500).send({
          success: false,
          error: 'Failed to acknowledge alert',
        })
      }
    }
  )

  /**
   * 解决预警
   * POST /api/v1/alerts/:alertId/resolve
   */
  fastify.post(
    '/:alertId/resolve',
    {
      schema: {
        description: '标记预警已解决',
        tags: ['performance-alert'],
        params: {
          type: 'object',
          properties: {
            alertId: { type: 'string', format: 'uuid' },
          },
          required: ['alertId'],
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { alertId } = alertIdParamSchema.parse(request.params)
        await resolveAlert(alertId)

        return reply.send({
          success: true,
          message: '预警已解决',
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to resolve alert')
        return reply.status(500).send({
          success: false,
          error: 'Failed to resolve alert',
        })
      }
    }
  )

  /**
   * 获取预警配置
   * GET /api/v1/alerts/config
   */
  fastify.get(
    '/config',
    {
      schema: {
        description: '获取预警灵敏度配置',
        tags: ['performance-alert'],
        querystring: {
          type: 'object',
          properties: {
            strategyId: { type: 'string', format: 'uuid' },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        // 从认证中间件获取用户 ID (简化处理)
        const userId = (request as any).user?.id || 'default-user'
        const { strategyId } = request.query as { strategyId?: string }

        const config = await getSensitivityConfig(userId, strategyId)

        return reply.send({
          success: true,
          data: config,
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to get alert config')
        return reply.status(500).send({
          success: false,
          error: 'Failed to get alert config',
        })
      }
    }
  )

  /**
   * 更新预警配置
   * PUT /api/v1/alerts/config
   */
  fastify.put(
    '/config',
    {
      schema: {
        description: '更新预警灵敏度配置',
        tags: ['performance-alert'],
        body: {
          type: 'object',
          properties: {
            strategyId: { type: 'string', format: 'uuid' },
            sensitivity: { type: 'string', enum: ['low', 'medium', 'high'] },
            channels: {
              type: 'object',
              properties: {
                app: { type: 'boolean' },
                email: { type: 'boolean' },
                telegram: { type: 'boolean' },
              },
            },
          },
          required: ['sensitivity', 'channels'],
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const userId = (request as any).user?.id || 'default-user'
        const body = configBodySchema.parse(request.body)

        await updateSensitivityConfig(userId, {
          strategyId: body.strategyId,
          sensitivity: body.sensitivity,
          channels: body.channels,
        })

        return reply.send({
          success: true,
          message: '配置已更新',
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to update alert config')
        return reply.status(500).send({
          success: false,
          error: 'Failed to update alert config',
        })
      }
    }
  )

  /**
   * 批量检测所有活跃策略 (内部 API / 定时任务触发)
   * POST /api/v1/alerts/batch-detect
   */
  fastify.post(
    '/batch-detect',
    async (_request: FastifyRequest, reply: FastifyReply) => {
      try {
        const result = await batchDetectPerformanceDecay()

        return reply.send({
          success: true,
          data: result,
        })
      } catch (error) {
        fastify.log.error(error, 'Failed to batch detect performance decay')
        return reply.status(500).send({
          success: false,
          error: 'Failed to batch detect performance decay',
        })
      }
    }
  )
}

export default performanceAlertRoutes
