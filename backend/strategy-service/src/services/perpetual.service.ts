/**
 * PerpetualService - 永续合约账户与仓位服务
 *
 * 管理永续合约账户状态、仓位信息、保证金计算
 * 参考 Hyperliquid clearinghouseState API 设计
 */

import { PrismaClient, PerpetualAccount, PerpetualPosition, AccountRiskLevel, PerpetualExchange, PositionSide, MarginMode } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

// =============================================================================
// Types
// =============================================================================

export interface CreateAccountInput {
  userId: string;
  exchange: PerpetualExchange;
  walletAddress?: string;
}

export interface UpdateAccountInput {
  totalEquity?: number;
  availableBalance?: number;
  withdrawable?: number;
  crossAccountValue?: number;
  crossMarginUsed?: number;
  crossNotionalPosition?: number;
  crossMaintenanceMargin?: number;
  marginRatio?: number;
  riskLevel?: AccountRiskLevel;
  totalUnrealizedPnl?: number;
  dailyRealizedPnl?: number;
  totalRealizedPnl?: number;
}

export interface CreatePositionInput {
  accountId: string;
  strategyId?: string;
  coin: string;
  symbol: string;
  side: PositionSide;
  size: number;
  notionalValue: number;
  entryPrice: number;
  markPrice: number;
  liquidationPrice?: number;
  leverage: number;
  maxLeverage?: number;
  marginMode?: MarginMode;
  leverageRawUsd?: number;
  marginUsed?: number;
  initialMargin?: number;
  maintenanceMargin?: number;
  unrealizedPnl?: number;
  unrealizedPnlPercent?: number;
  returnOnEquity?: number;
  takeProfitPrice?: number;
  stopLossPrice?: number;
}

export interface UpdatePositionInput {
  markPrice?: number;
  liquidationPrice?: number;
  size?: number;
  notionalValue?: number;
  leverage?: number;
  marginMode?: MarginMode;
  marginUsed?: number;
  unrealizedPnl?: number;
  unrealizedPnlPercent?: number;
  returnOnEquity?: number;
  takeProfitPrice?: number | null;
  stopLossPrice?: number | null;
  cumFundingAllTime?: number;
  cumFundingSinceChange?: number;
  cumFundingSinceOpen?: number;
}

export interface AccountWithPositions extends PerpetualAccount {
  positions: PerpetualPosition[];
}

// 风险等级阈值
const RISK_THRESHOLDS = {
  SAFE: 150,
  WARNING: 120,
  DANGER: 110,
};

// 维持保证金率 (按币种)
const MAINTENANCE_MARGIN_RATES: Record<string, number> = {
  BTC: 0.004,
  ETH: 0.004,
  SOL: 0.005,
  DEFAULT: 0.005,
};

// =============================================================================
// Service
// =============================================================================

export class PerpetualService {
  constructor(private prisma: PrismaClient) {}

  // =========================================================================
  // Account Operations
  // =========================================================================

  /**
   * 创建永续合约账户
   */
  async createAccount(input: CreateAccountInput): Promise<PerpetualAccount> {
    return this.prisma.perpetualAccount.create({
      data: {
        userId: input.userId,
        exchange: input.exchange,
        walletAddress: input.walletAddress,
      },
    });
  }

  /**
   * 获取用户账户 (按交易所)
   */
  async getAccountByExchange(userId: string, exchange: PerpetualExchange): Promise<AccountWithPositions | null> {
    return this.prisma.perpetualAccount.findUnique({
      where: {
        userId_exchange: {
          userId,
          exchange,
        },
      },
      include: {
        positions: true,
      },
    });
  }

  /**
   * 获取用户所有账户
   */
  async getUserAccounts(userId: string): Promise<AccountWithPositions[]> {
    return this.prisma.perpetualAccount.findMany({
      where: { userId },
      include: { positions: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * 更新账户状态
   */
  async updateAccount(accountId: string, input: UpdateAccountInput): Promise<PerpetualAccount> {
    const updateData: Record<string, unknown> = {};

    // 转换 number 为 Decimal
    if (input.totalEquity !== undefined) updateData.totalEquity = new Decimal(input.totalEquity);
    if (input.availableBalance !== undefined) updateData.availableBalance = new Decimal(input.availableBalance);
    if (input.withdrawable !== undefined) updateData.withdrawable = new Decimal(input.withdrawable);
    if (input.crossAccountValue !== undefined) updateData.crossAccountValue = new Decimal(input.crossAccountValue);
    if (input.crossMarginUsed !== undefined) updateData.crossMarginUsed = new Decimal(input.crossMarginUsed);
    if (input.crossNotionalPosition !== undefined) updateData.crossNotionalPosition = new Decimal(input.crossNotionalPosition);
    if (input.crossMaintenanceMargin !== undefined) updateData.crossMaintenanceMargin = new Decimal(input.crossMaintenanceMargin);
    if (input.marginRatio !== undefined) updateData.marginRatio = new Decimal(input.marginRatio);
    if (input.riskLevel !== undefined) updateData.riskLevel = input.riskLevel;
    if (input.totalUnrealizedPnl !== undefined) updateData.totalUnrealizedPnl = new Decimal(input.totalUnrealizedPnl);
    if (input.dailyRealizedPnl !== undefined) updateData.dailyRealizedPnl = new Decimal(input.dailyRealizedPnl);
    if (input.totalRealizedPnl !== undefined) updateData.totalRealizedPnl = new Decimal(input.totalRealizedPnl);

    return this.prisma.perpetualAccount.update({
      where: { id: accountId },
      data: updateData,
    });
  }

  /**
   * 删除账户 (级联删除仓位)
   */
  async deleteAccount(accountId: string): Promise<void> {
    await this.prisma.perpetualAccount.delete({
      where: { id: accountId },
    });
  }

  /**
   * 同步账户状态 (从交易所数据更新)
   */
  async syncAccountState(
    accountId: string,
    exchangeData: {
      totalEquity: number;
      availableBalance: number;
      withdrawable: number;
      crossAccountValue: number;
      crossMarginUsed: number;
      crossNotionalPosition: number;
      crossMaintenanceMargin: number;
      totalUnrealizedPnl: number;
      dailyRealizedPnl: number;
    }
  ): Promise<PerpetualAccount> {
    // 计算保证金率和风险等级
    const marginRatio = exchangeData.crossMaintenanceMargin > 0
      ? (exchangeData.totalEquity / exchangeData.crossMaintenanceMargin) * 100
      : 999;

    const riskLevel = this.calculateRiskLevel(marginRatio);

    return this.updateAccount(accountId, {
      ...exchangeData,
      marginRatio,
      riskLevel,
    });
  }

  // =========================================================================
  // Position Operations
  // =========================================================================

  /**
   * 创建或更新仓位 (开仓/加仓)
   */
  async upsertPosition(input: CreatePositionInput): Promise<PerpetualPosition> {
    // 计算保证金相关数据
    const initialMargin = input.initialMargin ?? (input.notionalValue / input.leverage);
    const maintenanceRate = MAINTENANCE_MARGIN_RATES[input.coin] ?? MAINTENANCE_MARGIN_RATES.DEFAULT;
    const maintenanceMargin = input.maintenanceMargin ?? (initialMargin * maintenanceRate * 2);
    const liquidationPrice = input.liquidationPrice ?? this.calculateLiquidationPrice(
      input.side,
      input.entryPrice,
      input.leverage,
      maintenanceRate
    );

    // 检查是否已存在该币种仓位
    const existingPosition = await this.prisma.perpetualPosition.findFirst({
      where: {
        accountId: input.accountId,
        coin: input.coin,
        side: input.side,
      },
    });

    if (existingPosition) {
      // 更新现有仓位
      return this.prisma.perpetualPosition.update({
        where: { id: existingPosition.id },
        data: {
          size: new Decimal(input.size),
          notionalValue: new Decimal(input.notionalValue),
          entryPrice: new Decimal(input.entryPrice),
          markPrice: new Decimal(input.markPrice),
          liquidationPrice: liquidationPrice ? new Decimal(liquidationPrice) : null,
          leverage: input.leverage,
          maxLeverage: input.maxLeverage ?? 50,
          marginMode: input.marginMode ?? 'cross',
          leverageRawUsd: input.leverageRawUsd ? new Decimal(input.leverageRawUsd) : null,
          marginUsed: new Decimal(input.marginUsed ?? initialMargin),
          initialMargin: new Decimal(initialMargin),
          maintenanceMargin: new Decimal(maintenanceMargin),
          unrealizedPnl: new Decimal(input.unrealizedPnl ?? 0),
          unrealizedPnlPercent: new Decimal(input.unrealizedPnlPercent ?? 0),
          returnOnEquity: new Decimal(input.returnOnEquity ?? 0),
          takeProfitPrice: input.takeProfitPrice ? new Decimal(input.takeProfitPrice) : null,
          stopLossPrice: input.stopLossPrice ? new Decimal(input.stopLossPrice) : null,
        },
      });
    }

    // 创建新仓位
    return this.prisma.perpetualPosition.create({
      data: {
        accountId: input.accountId,
        strategyId: input.strategyId,
        coin: input.coin,
        symbol: input.symbol,
        side: input.side,
        size: new Decimal(input.size),
        notionalValue: new Decimal(input.notionalValue),
        entryPrice: new Decimal(input.entryPrice),
        markPrice: new Decimal(input.markPrice),
        liquidationPrice: liquidationPrice ? new Decimal(liquidationPrice) : null,
        leverage: input.leverage,
        maxLeverage: input.maxLeverage ?? 50,
        marginMode: input.marginMode ?? 'cross',
        leverageRawUsd: input.leverageRawUsd ? new Decimal(input.leverageRawUsd) : null,
        marginUsed: new Decimal(input.marginUsed ?? initialMargin),
        initialMargin: new Decimal(initialMargin),
        maintenanceMargin: new Decimal(maintenanceMargin),
        unrealizedPnl: new Decimal(input.unrealizedPnl ?? 0),
        unrealizedPnlPercent: new Decimal(input.unrealizedPnlPercent ?? 0),
        returnOnEquity: new Decimal(input.returnOnEquity ?? 0),
        takeProfitPrice: input.takeProfitPrice ? new Decimal(input.takeProfitPrice) : null,
        stopLossPrice: input.stopLossPrice ? new Decimal(input.stopLossPrice) : null,
      },
    });
  }

  /**
   * 获取仓位
   */
  async getPosition(positionId: string): Promise<PerpetualPosition | null> {
    return this.prisma.perpetualPosition.findUnique({
      where: { id: positionId },
    });
  }

  /**
   * 获取账户所有仓位
   */
  async getAccountPositions(accountId: string): Promise<PerpetualPosition[]> {
    return this.prisma.perpetualPosition.findMany({
      where: { accountId },
      orderBy: { openedAt: 'desc' },
    });
  }

  /**
   * 更新仓位
   */
  async updatePosition(positionId: string, input: UpdatePositionInput): Promise<PerpetualPosition> {
    const updateData: Record<string, unknown> = {};

    if (input.markPrice !== undefined) updateData.markPrice = new Decimal(input.markPrice);
    if (input.liquidationPrice !== undefined) updateData.liquidationPrice = input.liquidationPrice ? new Decimal(input.liquidationPrice) : null;
    if (input.size !== undefined) updateData.size = new Decimal(input.size);
    if (input.notionalValue !== undefined) updateData.notionalValue = new Decimal(input.notionalValue);
    if (input.leverage !== undefined) updateData.leverage = input.leverage;
    if (input.marginMode !== undefined) updateData.marginMode = input.marginMode;
    if (input.marginUsed !== undefined) updateData.marginUsed = new Decimal(input.marginUsed);
    if (input.unrealizedPnl !== undefined) updateData.unrealizedPnl = new Decimal(input.unrealizedPnl);
    if (input.unrealizedPnlPercent !== undefined) updateData.unrealizedPnlPercent = new Decimal(input.unrealizedPnlPercent);
    if (input.returnOnEquity !== undefined) updateData.returnOnEquity = new Decimal(input.returnOnEquity);
    if (input.takeProfitPrice !== undefined) updateData.takeProfitPrice = input.takeProfitPrice ? new Decimal(input.takeProfitPrice) : null;
    if (input.stopLossPrice !== undefined) updateData.stopLossPrice = input.stopLossPrice ? new Decimal(input.stopLossPrice) : null;
    if (input.cumFundingAllTime !== undefined) updateData.cumFundingAllTime = new Decimal(input.cumFundingAllTime);
    if (input.cumFundingSinceChange !== undefined) updateData.cumFundingSinceChange = new Decimal(input.cumFundingSinceChange);
    if (input.cumFundingSinceOpen !== undefined) updateData.cumFundingSinceOpen = new Decimal(input.cumFundingSinceOpen);

    return this.prisma.perpetualPosition.update({
      where: { id: positionId },
      data: updateData,
    });
  }

  /**
   * 平仓 (删除仓位)
   */
  async closePosition(positionId: string): Promise<void> {
    await this.prisma.perpetualPosition.delete({
      where: { id: positionId },
    });
  }

  /**
   * 更新仓位标记价格 (用于实时盈亏计算)
   */
  async updatePositionMarkPrice(
    positionId: string,
    markPrice: number
  ): Promise<PerpetualPosition> {
    const position = await this.getPosition(positionId);
    if (!position) {
      throw new Error(`Position not found: ${positionId}`);
    }

    // 计算未实现盈亏
    const { pnl, pnlPercent, roe } = this.calculateUnrealizedPnl(
      position.side,
      Number(position.entryPrice),
      markPrice,
      Number(position.size),
      position.leverage
    );

    // 重新计算爆仓价
    const maintenanceRate = MAINTENANCE_MARGIN_RATES[position.coin] ?? MAINTENANCE_MARGIN_RATES.DEFAULT;
    const liquidationPrice = this.calculateLiquidationPrice(
      position.side,
      Number(position.entryPrice),
      position.leverage,
      maintenanceRate
    );

    return this.updatePosition(positionId, {
      markPrice,
      notionalValue: markPrice * Number(position.size),
      unrealizedPnl: pnl,
      unrealizedPnlPercent: pnlPercent,
      returnOnEquity: roe,
      liquidationPrice,
    });
  }

  /**
   * 批量更新价格 (用于实时推送)
   */
  async batchUpdatePrices(
    accountId: string,
    prices: Record<string, number>
  ): Promise<PerpetualPosition[]> {
    const positions = await this.getAccountPositions(accountId);
    const updatedPositions: PerpetualPosition[] = [];

    for (const position of positions) {
      const markPrice = prices[position.coin];
      if (markPrice) {
        const updated = await this.updatePositionMarkPrice(position.id, markPrice);
        updatedPositions.push(updated);
      }
    }

    // 更新账户总未实现盈亏
    const totalUnrealizedPnl = updatedPositions.reduce(
      (sum, p) => sum + Number(p.unrealizedPnl),
      0
    );

    await this.updateAccount(accountId, { totalUnrealizedPnl });

    return updatedPositions;
  }

  // =========================================================================
  // Calculation Helpers
  // =========================================================================

  /**
   * 计算未实现盈亏
   */
  calculateUnrealizedPnl(
    side: PositionSide,
    entryPrice: number,
    markPrice: number,
    size: number,
    leverage: number
  ): { pnl: number; pnlPercent: number; roe: number } {
    let pnl = 0;
    if (side === 'long') {
      pnl = (markPrice - entryPrice) * size;
    } else {
      pnl = (entryPrice - markPrice) * size;
    }

    const positionValue = entryPrice * size;
    const pnlPercent = positionValue > 0 ? (pnl / positionValue) * 100 : 0;

    const initialMargin = positionValue / leverage;
    const roe = initialMargin > 0 ? (pnl / initialMargin) * 100 : 0;

    return { pnl, pnlPercent, roe };
  }

  /**
   * 计算爆仓价格
   */
  calculateLiquidationPrice(
    side: PositionSide,
    entryPrice: number,
    leverage: number,
    maintenanceRate: number
  ): number {
    if (side === 'long') {
      // Long: liqPrice = entryPrice × (1 - 1/leverage + maintenanceRate)
      return entryPrice * (1 - 1 / leverage + maintenanceRate);
    } else {
      // Short: liqPrice = entryPrice × (1 + 1/leverage - maintenanceRate)
      return entryPrice * (1 + 1 / leverage - maintenanceRate);
    }
  }

  /**
   * 计算风险等级
   */
  calculateRiskLevel(marginRatio: number): AccountRiskLevel {
    if (marginRatio >= RISK_THRESHOLDS.SAFE) {
      return 'safe';
    } else if (marginRatio >= RISK_THRESHOLDS.WARNING) {
      return 'warning';
    } else if (marginRatio >= RISK_THRESHOLDS.DANGER) {
      return 'danger';
    } else {
      return 'liquidation';
    }
  }

  /**
   * 获取高风险仓位 (距离爆仓 < 10%)
   */
  async getDangerousPositions(accountId: string): Promise<PerpetualPosition[]> {
    const positions = await this.getAccountPositions(accountId);

    return positions.filter((pos) => {
      if (!pos.liquidationPrice) return false;

      const markPrice = Number(pos.markPrice);
      const liqPrice = Number(pos.liquidationPrice);
      const distancePercent = Math.abs(((markPrice - liqPrice) / markPrice) * 100);

      return distancePercent < 10;
    });
  }
}
