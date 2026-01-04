import { PrismaClient } from '@prisma/client';
import type { DimensionScore, DimensionCalculator } from '../types.js';
import { getGrade, toNumber, clampScore } from '../types.js';

export class StabilityCalculator implements DimensionCalculator {
  constructor(private prisma: PrismaClient) {}

  async calculate(strategyId: string): Promise<DimensionScore> {
    const executions = await this.prisma.strategyExecution.findMany({
      where: {
        strategyId,
        status: 'SUCCESS',
      },
      select: { profit: true, profitRate: true, completedAt: true },
      orderBy: { completedAt: 'desc' },
      take: 100,
    });

    const profits = executions.map((e) => toNumber(e.profit));
    const consistencyOfReturns = this.calculateConsistency(profits);
    const { maxConsecutiveWins, maxConsecutiveLosses } = this.calculateStreaks(profits);
    const drawdownRecovery = await this.calculateDrawdownRecovery(strategyId);

    let score = 60;

    score += this.getConsistencyScore(consistencyOfReturns);
    score += this.getStreakScore(maxConsecutiveWins, maxConsecutiveLosses);
    score += this.getRecoveryScore(drawdownRecovery);

    const finalScore = clampScore(score);

    return {
      score: finalScore,
      grade: getGrade(finalScore),
      metrics: {
        consistencyOfReturns,
        drawdownRecovery,
      },
    };
  }

  private calculateConsistency(profits: number[]): number {
    if (profits.length < 5) return 50;

    const mean = profits.reduce((a, b) => a + b, 0) / profits.length;
    if (Math.abs(mean) < 0.001) return 50;

    const variance = profits.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / profits.length;
    const stdDev = Math.sqrt(variance);
    const coefficientOfVariation = stdDev / Math.abs(mean);

    return Math.max(0, 100 - coefficientOfVariation * 20);
  }

  private calculateStreaks(profits: number[]): {
    maxConsecutiveWins: number;
    maxConsecutiveLosses: number;
  } {
    let maxWins = 0;
    let maxLosses = 0;
    let currentWins = 0;
    let currentLosses = 0;

    for (const profit of profits) {
      if (profit > 0) {
        currentWins++;
        maxWins = Math.max(maxWins, currentWins);
        currentLosses = 0;
      } else if (profit < 0) {
        currentLosses++;
        maxLosses = Math.max(maxLosses, currentLosses);
        currentWins = 0;
      }
    }

    return { maxConsecutiveWins: maxWins, maxConsecutiveLosses: maxLosses };
  }

  private async calculateDrawdownRecovery(strategyId: string): Promise<number> {
    const strategy = await this.prisma.strategy.findUnique({
      where: { id: strategyId },
      select: {
        currentCapital: true,
        initialCapital: true,
        totalProfit: true,
      },
    });

    if (!strategy) return 0;

    const currentCapital = toNumber(strategy.currentCapital);
    const initialCapital = toNumber(strategy.initialCapital);

    if (initialCapital === 0) return 0;

    const peakCapital = Math.max(currentCapital, initialCapital);
    const recoveryRatio = currentCapital / peakCapital;

    return recoveryRatio * 100;
  }

  private getConsistencyScore(consistency: number): number {
    return (consistency - 50) * 0.4;
  }

  private getStreakScore(wins: number, losses: number): number {
    const balance = wins / Math.max(1, wins + losses);
    return (balance - 0.5) * 20;
  }

  private getRecoveryScore(recovery: number): number {
    if (recovery >= 100) return 10;
    if (recovery >= 90) return 5;
    if (recovery >= 80) return 0;
    return Math.max(-15, (recovery - 80) * 0.75);
  }

  getSuggestions(score: DimensionScore): string[] {
    const suggestions: string[] = [];

    if (score.metrics.consistencyOfReturns < 40) {
      suggestions.push('收益一致性较低，建议标准化仓位大小和交易规则');
    }

    if (score.metrics.drawdownRecovery < 90) {
      suggestions.push('策略尚未从回撤中完全恢复，建议谨慎增加仓位');
    }

    return suggestions;
  }
}
