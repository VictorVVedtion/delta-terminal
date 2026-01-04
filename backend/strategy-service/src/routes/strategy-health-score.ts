import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { HealthScoreService } from '../services/health-score/index.js';

const strategyIdParamSchema = z.object({
  id: z.string().uuid(),
});

const historyQuerySchema = z.object({
  days: z.coerce.number().min(1).max(365).default(30),
});

export async function strategyHealthScoreRoutes(fastify: FastifyInstance, prisma: PrismaClient) {
  const healthScoreService = new HealthScoreService(prisma);

  fastify.get(
    '/strategies/:id/health-score',
    {
      schema: {
        tags: ['strategies', 'health-score'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
          },
          required: ['id'],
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
                  dimensions: { type: 'object' },
                  suggestions: { type: 'array', items: { type: 'string' } },
                  calculatedAt: { type: 'string' },
                },
              },
            },
          },
          404: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              error: { type: 'string' },
            },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = strategyIdParamSchema.parse(request.params);

        const strategy = await prisma.strategy.findUnique({
          where: { id },
          select: { id: true },
        });

        if (!strategy) {
          return reply.status(404).send({
            success: false,
            error: 'Strategy not found',
          });
        }

        let healthScore = await healthScoreService.getCachedHealthScore(id);

        if (!healthScore) {
          healthScore = await healthScoreService.calculateHealthScore(id);
        }

        return reply.send({
          success: true,
          data: healthScore,
        });
      } catch (error) {
        fastify.log.error(error, 'Failed to get health score');
        return reply.status(500).send({
          success: false,
          error: 'Failed to get health score',
        });
      }
    }
  );

  fastify.get(
    '/strategies/:id/health-score/history',
    {
      schema: {
        tags: ['strategies', 'health-score'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
          },
          required: ['id'],
        },
        querystring: {
          type: 'object',
          properties: {
            days: { type: 'number', default: 30, minimum: 1, maximum: 365 },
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
                    strategyId: { type: 'string' },
                    overallScore: { type: 'number' },
                    dimensions: { type: 'object' },
                    suggestions: { type: 'array' },
                    calculatedAt: { type: 'string' },
                  },
                },
              },
            },
          },
          404: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              error: { type: 'string' },
            },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = strategyIdParamSchema.parse(request.params);
        const { days } = historyQuerySchema.parse(request.query);

        const strategy = await prisma.strategy.findUnique({
          where: { id },
          select: { id: true },
        });

        if (!strategy) {
          return reply.status(404).send({
            success: false,
            error: 'Strategy not found',
          });
        }

        const history = await healthScoreService.getHealthScoreHistory(id, days);

        return reply.send({
          success: true,
          data: history,
        });
      } catch (error) {
        fastify.log.error(error, 'Failed to get health score history');
        return reply.status(500).send({
          success: false,
          error: 'Failed to get health score history',
        });
      }
    }
  );

  fastify.post(
    '/strategies/:id/health-score/refresh',
    {
      schema: {
        tags: ['strategies', 'health-score'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
          },
          required: ['id'],
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { id } = strategyIdParamSchema.parse(request.params);

        const strategy = await prisma.strategy.findUnique({
          where: { id },
          select: { id: true },
        });

        if (!strategy) {
          return reply.status(404).send({
            success: false,
            error: 'Strategy not found',
          });
        }

        const healthScore = await healthScoreService.calculateHealthScore(id);

        return reply.send({
          success: true,
          data: {
            ...healthScore,
            refreshedAt: new Date().toISOString(),
          },
        });
      } catch (error) {
        fastify.log.error(error, 'Failed to refresh health score');
        return reply.status(500).send({
          success: false,
          error: 'Failed to refresh health score',
        });
      }
    }
  );
}

export default strategyHealthScoreRoutes;
