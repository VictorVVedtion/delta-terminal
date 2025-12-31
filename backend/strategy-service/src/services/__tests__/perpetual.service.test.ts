/**
 * PerpetualService Unit Tests
 *
 * Tests for perpetual futures account and position management
 */

import { PrismaClient, AccountRiskLevel, PositionSide } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { PerpetualService, CreatePositionInput } from '../perpetual.service.js';

// =============================================================================
// Mocks
// =============================================================================

const mockPrismaClient = {
  perpetualAccount: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  perpetualPosition: {
    create: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
} as unknown as PrismaClient;

// =============================================================================
// Test Suite
// =============================================================================

describe('PerpetualService', () => {
  let service: PerpetualService;

  beforeEach(() => {
    service = new PerpetualService(mockPrismaClient);
    jest.clearAllMocks();
  });

  // ===========================================================================
  // Calculation Tests (Pure Functions - No DB)
  // ===========================================================================

  describe('calculateUnrealizedPnl', () => {
    it('should calculate PnL for long position with profit', () => {
      const result = service.calculateUnrealizedPnl(
        'long' as PositionSide,
        100,  // entry price
        110,  // mark price (10% up)
        1,    // size
        10    // leverage
      );

      expect(result.pnl).toBe(10);               // (110 - 100) * 1 = 10
      expect(result.pnlPercent).toBe(10);        // 10 / 100 * 100 = 10%
      expect(result.roe).toBe(100);              // 10 / (100/10) * 100 = 100%
    });

    it('should calculate PnL for long position with loss', () => {
      const result = service.calculateUnrealizedPnl(
        'long' as PositionSide,
        100,  // entry price
        90,   // mark price (10% down)
        1,    // size
        10    // leverage
      );

      expect(result.pnl).toBe(-10);              // (90 - 100) * 1 = -10
      expect(result.pnlPercent).toBe(-10);       // -10 / 100 * 100 = -10%
      expect(result.roe).toBe(-100);             // -10 / (100/10) * 100 = -100%
    });

    it('should calculate PnL for short position with profit', () => {
      const result = service.calculateUnrealizedPnl(
        'short' as PositionSide,
        100,  // entry price
        90,   // mark price (10% down = profit for short)
        1,    // size
        10    // leverage
      );

      expect(result.pnl).toBe(10);               // (100 - 90) * 1 = 10
      expect(result.pnlPercent).toBe(10);        // 10 / 100 * 100 = 10%
      expect(result.roe).toBe(100);              // 10 / (100/10) * 100 = 100%
    });

    it('should calculate PnL for short position with loss', () => {
      const result = service.calculateUnrealizedPnl(
        'short' as PositionSide,
        100,  // entry price
        110,  // mark price (10% up = loss for short)
        1,    // size
        10    // leverage
      );

      expect(result.pnl).toBe(-10);              // (100 - 110) * 1 = -10
      expect(result.pnlPercent).toBe(-10);       // -10 / 100 * 100 = -10%
      expect(result.roe).toBe(-100);             // -10 / (100/10) * 100 = -100%
    });

    it('should handle larger position sizes', () => {
      const result = service.calculateUnrealizedPnl(
        'long' as PositionSide,
        50000, // BTC entry
        55000, // BTC mark
        0.1,   // 0.1 BTC
        20     // 20x leverage
      );

      expect(result.pnl).toBe(500);              // (55000 - 50000) * 0.1 = 500
      expect(result.pnlPercent).toBe(10);        // 500 / 5000 * 100 = 10%
      expect(result.roe).toBe(200);              // 500 / (5000/20) * 100 = 200%
    });
  });

  describe('calculateLiquidationPrice', () => {
    it('should calculate liquidation price for long position', () => {
      // Long: liqPrice = entryPrice × (1 - 1/leverage + maintenanceRate)
      // Example: 10x leverage, 0.5% maintenance
      // liqPrice = 100 × (1 - 0.1 + 0.005) = 100 × 0.905 = 90.5
      const liqPrice = service.calculateLiquidationPrice(
        'long' as PositionSide,
        100,    // entry price
        10,     // 10x leverage
        0.005   // 0.5% maintenance rate
      );

      expect(liqPrice).toBeCloseTo(90.5, 2);
    });

    it('should calculate liquidation price for short position', () => {
      // Short: liqPrice = entryPrice × (1 + 1/leverage - maintenanceRate)
      // Example: 10x leverage, 0.5% maintenance
      // liqPrice = 100 × (1 + 0.1 - 0.005) = 100 × 1.095 = 109.5
      const liqPrice = service.calculateLiquidationPrice(
        'short' as PositionSide,
        100,    // entry price
        10,     // 10x leverage
        0.005   // 0.5% maintenance rate
      );

      expect(liqPrice).toBeCloseTo(109.5, 2);
    });

    it('should handle high leverage', () => {
      // 50x leverage long
      const liqPrice = service.calculateLiquidationPrice(
        'long' as PositionSide,
        100,
        50,
        0.004
      );

      // liqPrice = 100 × (1 - 0.02 + 0.004) = 100 × 0.984 = 98.4
      expect(liqPrice).toBeCloseTo(98.4, 2);
    });

    it('should handle low leverage', () => {
      // 2x leverage long
      const liqPrice = service.calculateLiquidationPrice(
        'long' as PositionSide,
        100,
        2,
        0.005
      );

      // liqPrice = 100 × (1 - 0.5 + 0.005) = 100 × 0.505 = 50.5
      expect(liqPrice).toBeCloseTo(50.5, 2);
    });
  });

  describe('calculateRiskLevel', () => {
    it('should return safe for margin ratio >= 150%', () => {
      expect(service.calculateRiskLevel(150)).toBe('safe');
      expect(service.calculateRiskLevel(200)).toBe('safe');
      expect(service.calculateRiskLevel(999)).toBe('safe');
    });

    it('should return warning for margin ratio 120-150%', () => {
      expect(service.calculateRiskLevel(120)).toBe('warning');
      expect(service.calculateRiskLevel(135)).toBe('warning');
      expect(service.calculateRiskLevel(149.9)).toBe('warning');
    });

    it('should return danger for margin ratio 110-120%', () => {
      expect(service.calculateRiskLevel(110)).toBe('danger');
      expect(service.calculateRiskLevel(115)).toBe('danger');
      expect(service.calculateRiskLevel(119.9)).toBe('danger');
    });

    it('should return liquidation for margin ratio < 110%', () => {
      expect(service.calculateRiskLevel(109.9)).toBe('liquidation');
      expect(service.calculateRiskLevel(100)).toBe('liquidation');
      expect(service.calculateRiskLevel(0)).toBe('liquidation');
    });
  });

  // ===========================================================================
  // Account Operations Tests
  // ===========================================================================

  describe('createAccount', () => {
    it('should create a new perpetual account', async () => {
      const mockAccount = {
        id: 'acc-1',
        userId: 'user-1',
        exchange: 'hyperliquid',
        walletAddress: '0x1234',
        totalEquity: new Decimal(10000),
        availableBalance: new Decimal(8000),
        withdrawable: new Decimal(5000),
        marginRatio: new Decimal(999),
        riskLevel: 'safe' as AccountRiskLevel,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (mockPrismaClient.perpetualAccount.create as jest.Mock).mockResolvedValue(mockAccount);

      const result = await service.createAccount({
        userId: 'user-1',
        exchange: 'hyperliquid',
        walletAddress: '0x1234',
      });

      expect(mockPrismaClient.perpetualAccount.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          exchange: 'hyperliquid',
          walletAddress: '0x1234',
        },
      });
      expect(result).toEqual(mockAccount);
    });
  });

  describe('getAccountByExchange', () => {
    it('should return account with positions', async () => {
      const mockAccountWithPositions = {
        id: 'acc-1',
        userId: 'user-1',
        exchange: 'hyperliquid',
        positions: [
          { id: 'pos-1', coin: 'BTC', side: 'long' },
          { id: 'pos-2', coin: 'ETH', side: 'short' },
        ],
      };

      (mockPrismaClient.perpetualAccount.findUnique as jest.Mock).mockResolvedValue(
        mockAccountWithPositions
      );

      const result = await service.getAccountByExchange('user-1', 'hyperliquid');

      expect(mockPrismaClient.perpetualAccount.findUnique).toHaveBeenCalledWith({
        where: {
          userId_exchange: {
            userId: 'user-1',
            exchange: 'hyperliquid',
          },
        },
        include: {
          positions: true,
        },
      });
      expect(result?.positions).toHaveLength(2);
    });

    it('should return null for non-existent account', async () => {
      (mockPrismaClient.perpetualAccount.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.getAccountByExchange('user-1', 'binance');

      expect(result).toBeNull();
    });
  });

  describe('updateAccount', () => {
    it('should update account with new values', async () => {
      const mockUpdatedAccount = {
        id: 'acc-1',
        totalEquity: new Decimal(15000),
        marginRatio: new Decimal(180),
        riskLevel: 'safe' as AccountRiskLevel,
      };

      (mockPrismaClient.perpetualAccount.update as jest.Mock).mockResolvedValue(mockUpdatedAccount);

      const result = await service.updateAccount('acc-1', {
        totalEquity: 15000,
        marginRatio: 180,
        riskLevel: 'safe',
      });

      expect(mockPrismaClient.perpetualAccount.update).toHaveBeenCalledWith({
        where: { id: 'acc-1' },
        data: expect.objectContaining({
          totalEquity: expect.any(Decimal),
          marginRatio: expect.any(Decimal),
          riskLevel: 'safe',
        }),
      });
      expect(result).toEqual(mockUpdatedAccount);
    });
  });

  // ===========================================================================
  // Position Operations Tests
  // ===========================================================================

  describe('upsertPosition', () => {
    const basePositionInput: CreatePositionInput = {
      accountId: 'acc-1',
      coin: 'BTC',
      symbol: 'BTC-PERP',
      side: 'long',
      size: 0.1,
      notionalValue: 5000,
      entryPrice: 50000,
      markPrice: 50500,
      leverage: 10,
    };

    it('should create new position if none exists', async () => {
      (mockPrismaClient.perpetualPosition.findFirst as jest.Mock).mockResolvedValue(null);
      (mockPrismaClient.perpetualPosition.create as jest.Mock).mockResolvedValue({
        id: 'pos-1',
        ...basePositionInput,
      });

      const result = await service.upsertPosition(basePositionInput);

      expect(mockPrismaClient.perpetualPosition.findFirst).toHaveBeenCalledWith({
        where: {
          accountId: 'acc-1',
          coin: 'BTC',
          side: 'long',
        },
      });
      expect(mockPrismaClient.perpetualPosition.create).toHaveBeenCalled();
      expect(result.id).toBe('pos-1');
    });

    it('should update existing position', async () => {
      const existingPosition = {
        id: 'pos-1',
        accountId: 'acc-1',
        coin: 'BTC',
        side: 'long',
      };

      (mockPrismaClient.perpetualPosition.findFirst as jest.Mock).mockResolvedValue(existingPosition);
      (mockPrismaClient.perpetualPosition.update as jest.Mock).mockResolvedValue({
        ...existingPosition,
        size: new Decimal(0.2),
      });

      await service.upsertPosition({
        ...basePositionInput,
        size: 0.2,
      });

      expect(mockPrismaClient.perpetualPosition.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'pos-1' },
        })
      );
    });
  });

  describe('updatePositionMarkPrice', () => {
    it('should update mark price and recalculate PnL', async () => {
      const mockPosition = {
        id: 'pos-1',
        coin: 'BTC',
        side: 'long',
        size: new Decimal(0.1),
        entryPrice: new Decimal(50000),
        markPrice: new Decimal(50000),
        leverage: 10,
      };

      (mockPrismaClient.perpetualPosition.findUnique as jest.Mock).mockResolvedValue(mockPosition);
      (mockPrismaClient.perpetualPosition.update as jest.Mock).mockImplementation(({ data }) => ({
        ...mockPosition,
        ...data,
      }));

      await service.updatePositionMarkPrice('pos-1', 55000);

      expect(mockPrismaClient.perpetualPosition.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'pos-1' },
          data: expect.objectContaining({
            markPrice: expect.any(Decimal),
            unrealizedPnl: expect.any(Decimal),
          }),
        })
      );

      // Verify the calculated values
      const updateCall = (mockPrismaClient.perpetualPosition.update as jest.Mock).mock.calls[0][0];
      expect(Number(updateCall.data.markPrice)).toBe(55000);
      expect(Number(updateCall.data.unrealizedPnl)).toBe(500); // (55000 - 50000) * 0.1 = 500
    });

    it('should throw error for non-existent position', async () => {
      (mockPrismaClient.perpetualPosition.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.updatePositionMarkPrice('non-existent', 55000)).rejects.toThrow(
        'Position not found: non-existent'
      );
    });
  });

  describe('getDangerousPositions', () => {
    it('should return positions within 10% of liquidation', async () => {
      const mockPositions = [
        {
          id: 'pos-1',
          coin: 'BTC',
          side: 'long',
          markPrice: new Decimal(50000),
          liquidationPrice: new Decimal(48000), // 4% away - DANGEROUS
        },
        {
          id: 'pos-2',
          coin: 'ETH',
          side: 'long',
          markPrice: new Decimal(3000),
          liquidationPrice: new Decimal(2500), // 16.7% away - SAFE
        },
        {
          id: 'pos-3',
          coin: 'SOL',
          side: 'short',
          markPrice: new Decimal(100),
          liquidationPrice: new Decimal(105), // 5% away - DANGEROUS
        },
      ];

      (mockPrismaClient.perpetualPosition.findMany as jest.Mock).mockResolvedValue(mockPositions);

      const result = await service.getDangerousPositions('acc-1');

      expect(result).toHaveLength(2);
      expect(result.map((p) => p.id)).toEqual(['pos-1', 'pos-3']);
    });

    it('should return empty array when no dangerous positions', async () => {
      const mockPositions = [
        {
          id: 'pos-1',
          markPrice: new Decimal(50000),
          liquidationPrice: new Decimal(40000), // 20% away
        },
      ];

      (mockPrismaClient.perpetualPosition.findMany as jest.Mock).mockResolvedValue(mockPositions);

      const result = await service.getDangerousPositions('acc-1');

      expect(result).toHaveLength(0);
    });

    it('should ignore positions without liquidation price', async () => {
      const mockPositions = [
        {
          id: 'pos-1',
          markPrice: new Decimal(50000),
          liquidationPrice: null, // No liquidation price
        },
      ];

      (mockPrismaClient.perpetualPosition.findMany as jest.Mock).mockResolvedValue(mockPositions);

      const result = await service.getDangerousPositions('acc-1');

      expect(result).toHaveLength(0);
    });
  });
});
