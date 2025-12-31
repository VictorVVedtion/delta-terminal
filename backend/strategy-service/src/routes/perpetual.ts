/**
 * Perpetual Routes - 永续合约账户与仓位 API
 *
 * 提供永续合约账户管理、仓位查询、实时更新等功能
 */

import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { PerpetualService } from '../services/perpetual.service.js';

// =============================================================================
// Validation Schemas
// =============================================================================

const createAccountSchema = z.object({
  exchange: z.enum(['hyperliquid', 'binance', 'okx', 'bybit', 'bitget']),
  walletAddress: z.string().optional(),
});

const updateAccountSchema = z.object({
  totalEquity: z.number().optional(),
  availableBalance: z.number().optional(),
  withdrawable: z.number().optional(),
  crossAccountValue: z.number().optional(),
  crossMarginUsed: z.number().optional(),
  crossNotionalPosition: z.number().optional(),
  crossMaintenanceMargin: z.number().optional(),
  marginRatio: z.number().optional(),
  riskLevel: z.enum(['safe', 'warning', 'danger', 'liquidation']).optional(),
  totalUnrealizedPnl: z.number().optional(),
  dailyRealizedPnl: z.number().optional(),
  totalRealizedPnl: z.number().optional(),
});

const createPositionSchema = z.object({
  accountId: z.string().uuid(),
  strategyId: z.string().uuid().optional(),
  coin: z.string().min(1).max(20),
  symbol: z.string().min(1).max(50),
  side: z.enum(['long', 'short']),
  size: z.number().positive(),
  notionalValue: z.number().positive(),
  entryPrice: z.number().positive(),
  markPrice: z.number().positive(),
  liquidationPrice: z.number().positive().optional(),
  leverage: z.number().min(1).max(125),
  maxLeverage: z.number().min(1).max(125).optional(),
  marginMode: z.enum(['cross', 'isolated']).optional(),
  leverageRawUsd: z.number().optional(),
  marginUsed: z.number().optional(),
  initialMargin: z.number().optional(),
  maintenanceMargin: z.number().optional(),
  unrealizedPnl: z.number().optional(),
  unrealizedPnlPercent: z.number().optional(),
  returnOnEquity: z.number().optional(),
  takeProfitPrice: z.number().positive().optional(),
  stopLossPrice: z.number().positive().optional(),
});

const updatePositionSchema = z.object({
  markPrice: z.number().positive().optional(),
  liquidationPrice: z.number().positive().nullable().optional(),
  size: z.number().positive().optional(),
  notionalValue: z.number().positive().optional(),
  leverage: z.number().min(1).max(125).optional(),
  marginMode: z.enum(['cross', 'isolated']).optional(),
  marginUsed: z.number().optional(),
  unrealizedPnl: z.number().optional(),
  unrealizedPnlPercent: z.number().optional(),
  returnOnEquity: z.number().optional(),
  takeProfitPrice: z.number().positive().nullable().optional(),
  stopLossPrice: z.number().positive().nullable().optional(),
});

const setTpSlSchema = z.object({
  takeProfitPrice: z.number().positive().nullable(),
  stopLossPrice: z.number().positive().nullable(),
});

const batchUpdatePricesSchema = z.object({
  prices: z.record(z.string(), z.number().positive()),
});

// =============================================================================
// Routes
// =============================================================================

export async function perpetualRoutes(fastify: FastifyInstance, service: PerpetualService) {
  // =========================================================================
  // Account Routes
  // =========================================================================

  /**
   * 获取用户所有永续合约账户
   * GET /perpetual/accounts
   */
  fastify.get('/perpetual/accounts', async (request) => {
    const userId = (request as any).user.id;
    const accounts = await service.getUserAccounts(userId);
    return { success: true, data: accounts };
  });

  /**
   * 获取指定交易所账户
   * GET /perpetual/accounts/:exchange
   */
  fastify.get('/perpetual/accounts/:exchange', async (request, reply) => {
    const userId = (request as any).user.id;
    const { exchange } = request.params as { exchange: string };

    // 验证交易所
    const validExchanges = ['hyperliquid', 'binance', 'okx', 'bybit', 'bitget'];
    if (!validExchanges.includes(exchange)) {
      return reply.code(400).send({ success: false, error: 'Invalid exchange' });
    }

    const account = await service.getAccountByExchange(userId, exchange as any);
    if (!account) {
      return reply.code(404).send({ success: false, error: 'Account not found' });
    }

    return { success: true, data: account };
  });

  /**
   * 创建永续合约账户
   * POST /perpetual/accounts
   */
  fastify.post('/perpetual/accounts', async (request, reply) => {
    const userId = (request as any).user.id;
    const data = createAccountSchema.parse(request.body);

    // 检查是否已存在
    const existing = await service.getAccountByExchange(userId, data.exchange as any);
    if (existing) {
      return reply.code(409).send({ success: false, error: 'Account already exists for this exchange' });
    }

    const account = await service.createAccount({
      userId,
      exchange: data.exchange as any,
      walletAddress: data.walletAddress,
    });

    return { success: true, data: account };
  });

  /**
   * 更新账户状态
   * PUT /perpetual/accounts/:id
   */
  fastify.put('/perpetual/accounts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const data = updateAccountSchema.parse(request.body);

    try {
      const account = await service.updateAccount(id, data as any);
      return { success: true, data: account };
    } catch (error) {
      return reply.code(404).send({ success: false, error: 'Account not found' });
    }
  });

  /**
   * 删除账户
   * DELETE /perpetual/accounts/:id
   */
  fastify.delete('/perpetual/accounts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await service.deleteAccount(id);
      return { success: true };
    } catch (error) {
      return reply.code(404).send({ success: false, error: 'Account not found' });
    }
  });

  // =========================================================================
  // Position Routes
  // =========================================================================

  /**
   * 获取账户所有仓位
   * GET /perpetual/accounts/:accountId/positions
   */
  fastify.get('/perpetual/accounts/:accountId/positions', async (request) => {
    const { accountId } = request.params as { accountId: string };
    const positions = await service.getAccountPositions(accountId);
    return { success: true, data: positions };
  });

  /**
   * 获取单个仓位
   * GET /perpetual/positions/:id
   */
  fastify.get('/perpetual/positions/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const position = await service.getPosition(id);

    if (!position) {
      return reply.code(404).send({ success: false, error: 'Position not found' });
    }

    return { success: true, data: position };
  });

  /**
   * 创建或更新仓位
   * POST /perpetual/positions
   */
  fastify.post('/perpetual/positions', async (request) => {
    const data = createPositionSchema.parse(request.body);
    const position = await service.upsertPosition(data as any);
    return { success: true, data: position };
  });

  /**
   * 更新仓位
   * PUT /perpetual/positions/:id
   */
  fastify.put('/perpetual/positions/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const data = updatePositionSchema.parse(request.body);

    try {
      const position = await service.updatePosition(id, data as any);
      return { success: true, data: position };
    } catch (error) {
      return reply.code(404).send({ success: false, error: 'Position not found' });
    }
  });

  /**
   * 设置止盈止损
   * PUT /perpetual/positions/:id/tp-sl
   */
  fastify.put('/perpetual/positions/:id/tp-sl', async (request, reply) => {
    const { id } = request.params as { id: string };
    const data = setTpSlSchema.parse(request.body);

    try {
      const position = await service.updatePosition(id, {
        takeProfitPrice: data.takeProfitPrice,
        stopLossPrice: data.stopLossPrice,
      });
      return { success: true, data: position };
    } catch (error) {
      return reply.code(404).send({ success: false, error: 'Position not found' });
    }
  });

  /**
   * 平仓
   * DELETE /perpetual/positions/:id
   */
  fastify.delete('/perpetual/positions/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await service.closePosition(id);
      return { success: true };
    } catch (error) {
      return reply.code(404).send({ success: false, error: 'Position not found' });
    }
  });

  /**
   * 更新仓位标记价格 (实时盈亏计算)
   * PUT /perpetual/positions/:id/mark-price
   */
  fastify.put('/perpetual/positions/:id/mark-price', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { markPrice } = request.body as { markPrice: number };

    if (typeof markPrice !== 'number' || markPrice <= 0) {
      return reply.code(400).send({ success: false, error: 'Invalid mark price' });
    }

    try {
      const position = await service.updatePositionMarkPrice(id, markPrice);
      return { success: true, data: position };
    } catch (error) {
      return reply.code(404).send({ success: false, error: 'Position not found' });
    }
  });

  /**
   * 批量更新价格
   * POST /perpetual/accounts/:accountId/prices
   */
  fastify.post('/perpetual/accounts/:accountId/prices', async (request) => {
    const { accountId } = request.params as { accountId: string };
    const { prices } = batchUpdatePricesSchema.parse(request.body);

    const positions = await service.batchUpdatePrices(accountId, prices);
    return { success: true, data: positions };
  });

  /**
   * 获取高风险仓位
   * GET /perpetual/accounts/:accountId/dangerous-positions
   */
  fastify.get('/perpetual/accounts/:accountId/dangerous-positions', async (request) => {
    const { accountId } = request.params as { accountId: string };
    const positions = await service.getDangerousPositions(accountId);
    return { success: true, data: positions };
  });
}
