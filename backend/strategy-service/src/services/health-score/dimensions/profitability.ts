import { PrismaClient } from '@prisma/client';
import type { DimensionScore, DimensionCalculator } from '../types.js';
import { getGrade, toNumber, clampScore } from '../types.js';

export class ProfitabilityCalculator implements DimensionCalculator {
  constructor(private prisma: PrismaClient) {}

  async calculate(strategyId: string): Promise<DimensionScore> {
    const strategy = await this.prisma.strategy.findUnique({
      where: { id: strategyId },
      select: {
        profitRate: true,
        totalProfit: true,
        winRate: true,
        totalTrades: true,
      },
    });

    if (!strategy) {
      return this.createDefaultScore();
    }

    const totalProfit = toNumber(strategy.totalProfit);
    const profitRate = toNumber(strategy.profitRate);
    const winRate = toNumber(strategy.winRate);
    const totalTrades = strategy.totalTrades || 0;

    const sharpeRatio = await this.calculateSharpeRatio(strategyId);

    let score = 50;

    score += this.getProfitRateScore(profitRate);
    score += this.getWinRateScore(winRate);
    score += this.getSharpeRatioScore(sharpeRatio);
    score += this.getTradeExperienceScore(totalTrades);

    const finalScore = clampScore(score);

    return {
      score: finalScore,
      grade: getGrade(finalScore),
      metrics: {
        totalProfit,
        profitRate,
        winRate,
        sharpeRatio,
      },
    };
  }

  private async calculateSharpeRatio(strategyId: string): Promise<number> {
    const backtest = await this.prisma.backtestResult.findFirst({
      where: { strategyId },
      select: { sharpeRatio: true },
      orderBy: { createdAt: 'desc' },
    });

    return toNumber(backtest?.sharpeRatio);
  }

  private getProfitRateScore(profitRate: number): number {
    return Math.min(25, Math.max(-25, profitRate * 2.5));
  }

  private getWinRateScore(winRate: number): number {
    return Math.min(20, Math.max(-20, (winRate - 50) * 0.4));
  }

  private getSharpeRatioScore(sharpeRatio: number): number {
    if (sharpeRatio > 0) {
      return Math.min(15, sharpeRatio * 7.5);
    }
    return Math.max(-10, sharpeRatio * 5);
  }

  private getTradeExperienceScore(totalTrades: number): number {
    return Math.min(10, totalTrades / 10);
  }

  private createDefaultScore(): DimensionScore {
    return {
      score: 50,
      grade: 'D',
      metrics: {
        totalProfit: 0,
        profitRate: 0,
        winRate: 0,
        sharpeRatio: 0,
      },
    };
  }

  getSuggestions(score: DimensionScore): string[] {
    const suggestions: string[] = [];

    if (score.metrics.profitRate < 0) {
      suggestions.push('当前策略处于亏损状态，建议检查入场时机和止损设置');
    }

    if (score.metrics.winRate < 40) {
      suggestions.push('胜率偏低，考虑优化交易信号过滤条件');
    }

    if (score.metrics.sharpeRatio < 1) {
      suggestions.push('风险调整后收益较低，建议控制波动性或提高收益率');
    }

    return suggestions;
  }
}
