import { FastifyInstance } from 'fastify';
import { TemplateService } from '../services/template.service.js';
import { z } from 'zod';
import type { AuthenticatedRequest, CreateTemplateRequest, ListTemplatesQuery } from '../types/strategy.js';

const createTemplateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  category: z.string(),
  type: z.enum(['SPOT', 'FUTURES', 'GRID', 'DCA', 'ARBITRAGE', 'CUSTOM']),
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'EXTREME']).optional(),
  config: z.record(z.unknown()),
  tags: z.array(z.string()).optional(),
  isPublic: z.boolean().optional(),
});

const listTemplatesQuerySchema = z.object({
  page: z.coerce.number().optional(),
  pageSize: z.coerce.number().optional(),
  category: z.string().optional(),
  type: z.enum(['SPOT', 'FUTURES', 'GRID', 'DCA', 'ARBITRAGE', 'CUSTOM']).optional(),
  isOfficial: z.coerce.boolean().optional(),
  tags: z.array(z.string()).optional(),
  sortBy: z.enum(['createdAt', 'usageCount', 'rating']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export async function templateRoutes(fastify: FastifyInstance, service: TemplateService) {
  fastify.post('/templates', async (request, _reply) => {
    const { user } = request as AuthenticatedRequest;
    const data = createTemplateSchema.parse(request.body) as CreateTemplateRequest;
    const template = await service.createTemplate(user.id, data);
    return { success: true, data: template };
  });

  fastify.get('/templates', async (request, _reply) => {
    const query = listTemplatesQuerySchema.parse(request.query) as ListTemplatesQuery;
    const result = await service.listTemplates(query);
    return { success: true, ...result };
  });

  fastify.get('/templates/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const template = await service.getTemplate(id);
    if (!template) {
      return reply.code(404).send({ success: false, error: 'Template not found' });
    }
    return { success: true, data: template };
  });

  fastify.delete('/templates/:id', async (request, _reply) => {
    const { id } = request.params as { id: string };
    await service.deleteTemplate(id);
    return { success: true };
  });
}
