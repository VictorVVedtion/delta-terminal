import { FastifyInstance } from 'fastify';
import { StrategyService } from '../services/strategy.service.js';
import { z } from 'zod';
import type { AuthenticatedRequest, CreateStrategyRequest, ListStrategiesQuery, UpdateStrategyRequest } from '../types/strategy.js';

const createStrategySchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  type: z.enum(['SPOT', 'FUTURES', 'GRID', 'DCA', 'ARBITRAGE', 'CUSTOM']),
  exchange: z.string(),
  symbol: z.string(),
  initialCapital: z.number().positive(),
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'EXTREME']).optional(),
  config: z.record(z.unknown()),
  templateId: z.string().uuid().optional(),
  autoStart: z.boolean().optional(),
});

const listStrategiesQuerySchema = z.object({
  page: z.coerce.number().optional(),
  pageSize: z.coerce.number().optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'PAUSED', 'STOPPED', 'ARCHIVED', 'ERROR']).optional(),
  type: z.enum(['SPOT', 'FUTURES', 'GRID', 'DCA', 'ARBITRAGE', 'CUSTOM']).optional(),
  exchange: z.string().optional(),
  symbol: z.string().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'profitRate', 'totalTrades']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export async function strategyRoutes(fastify: FastifyInstance, service: StrategyService) {
  fastify.post('/strategies', async (request, _reply) => {
    const { user } = request as AuthenticatedRequest;
    const data = createStrategySchema.parse(request.body) as CreateStrategyRequest;
    const strategy = await service.createStrategy(user.id, data);
    return { success: true, data: strategy };
  });

  fastify.get('/strategies', async (request, _reply) => {
    const { user } = request as AuthenticatedRequest;
    const query = listStrategiesQuerySchema.parse(request.query) as ListStrategiesQuery;
    const result = await service.getUserStrategies(user.id, query);
    return { success: true, ...result };
  });

  fastify.get('/strategies/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const strategy = await service.getStrategy(id);
    if (!strategy) {
      return reply.code(404).send({ success: false, error: 'Strategy not found' });
    }
    return { success: true, data: strategy };
  });

  fastify.put('/strategies/:id', async (request, _reply) => {
    const { id } = request.params as { id: string };
    const data = request.body as UpdateStrategyRequest;
    const strategy = await service.updateStrategy(id, data);
    return { success: true, data: strategy };
  });

  fastify.delete('/strategies/:id', async (request, _reply) => {
    const { id } = request.params as { id: string };
    await service.deleteStrategy(id);
    return { success: true };
  });

  fastify.post('/strategies/:id/start', async (request, _reply) => {
    const { id } = request.params as { id: string };
    const strategy = await service.startStrategy(id);
    return { success: true, data: strategy };
  });

  fastify.post('/strategies/:id/pause', async (request, _reply) => {
    const { id } = request.params as { id: string };
    const strategy = await service.pauseStrategy(id);
    return { success: true, data: strategy };
  });

  fastify.post('/strategies/:id/stop', async (request, _reply) => {
    const { id } = request.params as { id: string };
    const strategy = await service.stopStrategy(id);
    return { success: true, data: strategy };
  });

  fastify.post('/strategies/:id/share', async (request, _reply) => {
    const { id } = request.params as { id: string };
    const strategy = await service.shareStrategy(id);
    return { success: true, data: { shareCode: strategy.shareCode } };
  });
}
