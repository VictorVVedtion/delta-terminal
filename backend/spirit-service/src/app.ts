/**
 * Spirit Service - Fastify 应用配置
 */
import Fastify, { type FastifyServerOptions } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import websocket from '@fastify/websocket';
import { config } from './config/index.js';
import { spiritRoutes } from './routes/spirit.js';
import { SpiritDaemon } from './services/daemon.js';

/**
 * 创建 Fastify 应用实例
 */
export async function createApp() {
  // 构建 logger 配置
  const loggerOptions: FastifyServerOptions['logger'] = config.service.nodeEnv === 'development'
    ? {
        level: config.log.level,
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss',
            ignore: 'pid,hostname',
          },
        },
      }
    : {
        level: config.log.level,
      };

  const app = Fastify({
    logger: loggerOptions,
  });

  // 安全中间件
  await app.register(helmet as any, {
    contentSecurityPolicy: false,
  });

  // CORS
  await app.register(cors as any, {
    origin: config.cors.origin,
    credentials: config.cors.credentials,
  });

  // WebSocket 支持
  await app.register(websocket as any);

  // 创建 Spirit Daemon
  const daemon = new SpiritDaemon(app.log);

  // 注册路由
  await spiritRoutes(app, daemon);

  // 健康检查
  app.get('/health', async () => ({
    status: 'healthy',
    service: 'spirit-service',
    timestamp: new Date().toISOString(),
  }));

  app.get('/ready', async () => {
    const status = await daemon.getStatus();
    return {
      ready: status.running,
      service: 'spirit-service',
      timestamp: new Date().toISOString(),
    };
  });

  // 启动时初始化 Daemon
  app.addHook('onReady', async () => {
    await daemon.start();
  });

  // 关闭时清理
  app.addHook('onClose', async () => {
    await daemon.shutdown();
  });

  return app;
}
