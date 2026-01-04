/**
 * Auth Service - JWT 解析与用户认证
 * 提供统一的 JWT 验证和用户身份提取
 */

import type { FastifyRequest } from 'fastify'
import jwt from 'jsonwebtoken'

const JWT_SECRET =
  process.env.JWT_SECRET || 'dev-jwt-secret-change-this-in-production-minimum-32-chars'

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('❌ JWT_SECRET 未配置，生产环境必须设置此变量')
  process.exit(1)
}

export interface JwtPayload {
  userId: string
  walletAddress: string
  role: string
  type: 'access' | 'refresh'
  iat: number
  exp: number
}

export interface UserContext {
  userId: string
  walletAddress?: string
  role?: string
  authenticated: boolean
}

export function extractUserContext(request: FastifyRequest): UserContext {
  const authHeader = request.headers.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    request.log.debug('No JWT token provided, using anonymous user')
    return { userId: 'anonymous_user', authenticated: false }
  }

  const token = authHeader.replace('Bearer ', '')

  try {
    const payload = jwt.verify(token, JWT_SECRET) as JwtPayload

    if (payload.type !== 'access') {
      request.log.warn('Invalid token type, expected access token')
      return { userId: 'anonymous_user', authenticated: false }
    }

    request.log.debug(
      { userId: payload.userId, walletAddress: payload.walletAddress },
      'User authenticated'
    )

    return {
      userId: payload.userId,
      walletAddress: payload.walletAddress,
      role: payload.role,
      authenticated: true,
    }
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      request.log.debug('JWT token expired')
    } else if (error instanceof jwt.JsonWebTokenError) {
      request.log.debug({ error: (error as Error).message }, 'JWT verification failed')
    }
    return { userId: 'anonymous_user', authenticated: false }
  }
}

export function getUserId(request: FastifyRequest): string {
  return extractUserContext(request).userId
}

export function isAuthenticated(request: FastifyRequest): boolean {
  return extractUserContext(request).authenticated
}

export function authPreHandler(requireAuth = false) {
  return async (request: FastifyRequest, reply: any) => {
    const context = extractUserContext(request)
    ;(request as any).userContext = context

    if (requireAuth && !context.authenticated) {
      return reply.status(401).send({
        success: false,
        error: 'Authentication required',
        code: 'UNAUTHORIZED',
      })
    }
  }
}

export function getUserContext(request: FastifyRequest): UserContext {
  return (request as any).userContext || extractUserContext(request)
}
