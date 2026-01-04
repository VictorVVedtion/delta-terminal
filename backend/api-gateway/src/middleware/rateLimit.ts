import { FastifyInstance, FastifyRequest } from 'fastify';
import fastifyRateLimit from '@fastify/rate-limit';
import { config } from '../config/index.js';
import { registerPlugin } from '../utils/register.js';

export async function registerRateLimit(app: FastifyInstance): Promise<void> {
  await registerPlugin(app)(fastifyRateLimit, {
    max: config.rateLimit.max,
    timeWindow: config.rateLimit.timeWindow,
    cache: 10000,
    allowList: ['127.0.0.1'],
    redis: undefined,
    skipOnError: true,
    keyGenerator: (request: FastifyRequest) => request.ip,
    errorResponseBuilder: (_request: FastifyRequest, context: { ttl: number }) => ({
      statusCode: 429,
      error: 'Too Many Requests',
      message: `请求过于频繁,请在 ${Math.ceil(context.ttl / 1000)} 秒后重试`,
      retryAfter: context.ttl,
    }),
    addHeaders: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true,
    },
  });

  app.log.info(
    {
      max: config.rateLimit.max,
      timeWindow: `${config.rateLimit.timeWindow}ms`,
    },
    '限流中间件已注册'
  );
}

/**
 * 为特定路由设置自定义限流
 */
export const createCustomRateLimit = (max: number, timeWindow: number) => {
  return {
    config: {
      rateLimit: {
        max,
        timeWindow,
      },
    },
  };
};
