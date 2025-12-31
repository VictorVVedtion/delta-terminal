import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import httpProxy from 'http-proxy';
import type { ServerResponse, IncomingMessage } from 'http';
import { config } from '../config/index.js';
import { authenticateJWT } from '../middleware/auth.js';
import type { AuthenticatedRequest, JWTPayload } from '../types/index.js';

/**
 * 创建 HTTP 代理实例
 */
const proxy = httpProxy.createProxyServer({
  changeOrigin: true,
  xfwd: true,
});

/**
 * 代理错误处理
 */
proxy.on('error', (err, req, res) => {
  console.error('代理错误:', err);

  // 类型守卫：确保 res 是 ServerResponse
  const response = res as ServerResponse;
  if ('headersSent' in response && !response.headersSent) {
    response.writeHead(502, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({
      statusCode: 502,
      error: 'Bad Gateway',
      message: '上游服务不可用',
      timestamp: new Date().toISOString(),
    }));
  }
});

/**
 * 注入用户上下文到请求头
 * 将认证后的用户信息传递给下游服务
 */
function injectUserContext(req: IncomingMessage, user?: JWTPayload): void {
  if (user) {
    req.headers['x-user-id'] = user.userId;
    req.headers['x-user-email'] = user.email;
    req.headers['x-user-role'] = user.role;
  }
  // 移除敏感的 Authorization 头部（可选，根据安全需求）
  // delete req.headers['authorization'];
}

/**
 * 代理配置选项
 */
interface ProxyRequestOptions {
  /** 是否注入用户上下文 */
  injectUser?: boolean;
}

/**
 * 通用代理处理函数
 */
async function proxyRequest(
  request: FastifyRequest,
  reply: FastifyReply,
  target: string,
  pathPrefix: string,
  options: ProxyRequestOptions = {}
) {
  try {
    // 移除路径前缀
    const targetPath = request.url.replace(pathPrefix, '');

    // 设置代理目标
    const proxyTarget = `${target}${targetPath}`;

    request.log.info({
      from: request.url,
      to: proxyTarget,
    }, '代理请求');

    // 注入用户上下文
    if (options.injectUser) {
      const authRequest = request as AuthenticatedRequest;
      if (authRequest.user) {
        injectUserContext(request.raw, authRequest.user);
        request.log.debug({ userId: authRequest.user.userId }, '已注入用户上下文');
      }
    }

    // 使用原生 HTTP 响应对象进行代理
    proxy.web(
      request.raw,
      reply.raw,
      {
        target,
        changeOrigin: true,
      },
      (err) => {
        if (err) {
          request.log.error({ error: err }, '代理失败');

          if (!reply.sent) {
            reply.code(502).send({
              statusCode: 502,
              error: 'Bad Gateway',
              message: '服务暂时不可用',
              timestamp: new Date().toISOString(),
            });
          }
        }
      }
    );

    // 告诉 Fastify 我们已经处理了响应
    reply.hijack();
  } catch (error) {
    request.log.error({ error }, '代理异常');

    if (!reply.sent) {
      return reply.code(500).send({
        statusCode: 500,
        error: 'Internal Server Error',
        message: '内部服务器错误',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

/**
 * 代理路由配置
 */
export async function proxyRoutes(app: FastifyInstance): Promise<void> {
  /**
   * 认证服务代理
   * 路径: /api/auth/*
   * 不需要 JWT 认证(登录注册接口)
   */
  app.all('/api/auth/*', async (request, reply) => {
    await proxyRequest(
      request,
      reply,
      config.services.auth.url,
      '/api/auth'
    );
  });

  /**
   * 用户服务代理
   * 路径: /api/users/*
   * 需要 JWT 认证
   */
  app.all(
    '/api/users/*',
    {
      preHandler: authenticateJWT,
      schema: {
        tags: ['User'],
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      await proxyRequest(
        request,
        reply,
        config.services.user.url,
        '/api/users',
        { injectUser: true }
      );
    }
  );

  /**
   * 策略服务代理
   * 路径: /api/strategies/*
   * 需要 JWT 认证
   */
  app.all(
    '/api/strategies/*',
    {
      preHandler: authenticateJWT,
      schema: {
        tags: ['Strategy'],
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      await proxyRequest(
        request,
        reply,
        config.services.strategy.url,
        '/api/strategies',
        { injectUser: true }
      );
    }
  );

  /**
   * 交易引擎代理
   * 路径: /api/trading/*
   * 需要 JWT 认证
   */
  app.all(
    '/api/trading/*',
    {
      preHandler: authenticateJWT,
      schema: {
        tags: ['Trading'],
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      await proxyRequest(
        request,
        reply,
        config.services.trading.url,
        '/api/trading',
        { injectUser: true }
      );
    }
  );

  /**
   * 数据管道代理
   * 路径: /api/data/*
   * 需要 JWT 认证
   */
  app.all(
    '/api/data/*',
    {
      preHandler: authenticateJWT,
      schema: {
        tags: ['Data'],
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      await proxyRequest(
        request,
        reply,
        config.services.data.url,
        '/api/data',
        { injectUser: true }
      );
    }
  );

  /**
   * Spirit 服务代理
   * 路径: /api/spirit/*
   * 需要 JWT 认证
   * 提供 AI 驱动的交易信号分析和事件流
   */
  app.all(
    '/api/spirit/*',
    {
      preHandler: authenticateJWT,
      schema: {
        tags: ['Spirit'],
        security: [{ bearerAuth: [] }],
        description: 'Spirit AI 服务 - 实时信号分析与事件推送',
      },
    },
    async (request, reply) => {
      await proxyRequest(
        request,
        reply,
        config.services.spirit.url,
        '/api/spirit',
        { injectUser: true }
      );
    }
  );

  /**
   * 健康评分服务代理 (S74)
   * 路径: /api/health-scores/*
   * 需要 JWT 认证
   * 提供策略健康评分计算和查询
   */
  app.all(
    '/api/health-scores/*',
    {
      preHandler: authenticateJWT,
      schema: {
        tags: ['HealthScore'],
        security: [{ bearerAuth: [] }],
        description: '策略健康评分服务 - 五维度健康评分计算',
      },
    },
    async (request, reply) => {
      await proxyRequest(
        request,
        reply,
        config.services.strategy.url,
        '/api',
        { injectUser: true }
      );
    }
  );

  /**
   * 健康评分服务代理 (根路径)
   * 路径: /api/health-scores
   * 用于批量查询
   */
  app.all(
    '/api/health-scores',
    {
      preHandler: authenticateJWT,
      schema: {
        tags: ['HealthScore'],
        security: [{ bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      await proxyRequest(
        request,
        reply,
        config.services.strategy.url,
        '/api',
        { injectUser: true }
      );
    }
  );

  app.log.info('代理路由已注册');
}
