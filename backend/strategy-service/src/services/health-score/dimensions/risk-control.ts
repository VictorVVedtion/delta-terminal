import { PrismaClient, RiskLevel } from '@prisma/client';
import type { DimensionScore, DimensionCalculator } from '../types.js';
import { getGrade, toNumber, clampScore } from '../types.js';

export class RiskControlCalculator implements DimensionCalculator {
  private readonly RISK_LEVEL_ADJUSTMENTS: Record<RiskLevel, number> = {
    LOW: 10,
    MEDIUM: 0,
    HIGH: -15,
    EXTREME: -30,
  };

  constructor(private prisma: PrismaClient) {}

  async calculate(strategyId: string): Promise<DimensionScore> {
    const strategy = await this.prisma.strategy.findUnique({
      where: { id: strategyId },
      select: {
        maxDrawdown: true,
        riskLevel: true,
        currentCapital: true,
        initialCapital: true,
      },
    });

    if (!strategy) {
      return this.createDefaultScore();
    }

    const maxDrawdown = toNumber(strategy.maxDrawdown);
    const riskLevel = strategy.riskLevel;
    const currentCapital = toNumber(strategy.currentCapital);
    const initialCapital = toNumber(strategy.initialCapital);

    const volatility = await this.calculateVolatility(strategyId);
    const riskRewardRatio = await this.calculateRiskRewardRatio(strategyId);

    let score = 70;

    score -= this.getDrawdownPenalty(maxDrawdown);
    score += this.RISK_LEVEL_ADJUSTMENTS[riskLevel];
    score += this.getCapitalProtectionScore(currentCapital, initialCapital);
    score -= this.getVolatilityPenalty(volatility);
    score += this.getRiskRewardScore(riskRewardRatio);

    const finalScore = clampScore(score);

    return {
      score: finalScore,
      grade: getGrade(finalScore),
      metrics: {
        maxDrawdown,
        volatility,
        riskRewardRatio,
      },
    };
  }

  private async calculateVolatility(strategyId: string): Promise<number> {
    const executions = await this.prisma.strategyExecution.findMany({
      where: {
        strategyId,
        status: 'SUCCESS',
      },
      select: { profitRate: true },
      orderBy: { completedAt: 'desc' },
      take: 50,
    });

    const returns = executions.map((e) => toNumber(e.profitRate));
    if (returns.length < 2) return 0;

    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance =
      returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / (returns.length - 1);

    return Math.sqrt(variance);
  }

  private async calculateRiskRewardRatio(strategyId: string): Promise<number> {
    const executions = await this.prisma.strategyExecution.findMany({
      where: {
        strategyId,
        status: 'SUCCESS',
      },
      select: { profit: true },
      take: 100,
    });

    const profits = executions.map((e) => toNumber(e.profit));
    const wins = profits.filter((p) => p > 0);
    const losses = profits.filter((p) => p < 0);

    if (wins.length === 0 || losses.length === 0) return 1;

    const avgWin = wins.reduce((a, b) => a + b, 0) / wins.length;
    const avgLoss = Math.abs(losses.reduce((a, b) => a + b, 0) / losses.length);

    return avgLoss > 0 ? avgWin / avgLoss : 1;
  }

  private getDrawdownPenalty(maxDrawdown: number): number {
    return maxDrawdown * 2;
  }

  private getCapitalProtectionScore(currentCapital: number, initialCapital: number): number {
    if (initialCapital === 0) return 0;

    const capitalRatio = currentCapital / initialCapital;
    if (capitalRatio >= 1) {
      return Math.min(15, (capitalRatio - 1) * 30);
    }
    return Math.max(-20, (capitalRatio - 1) * 40);
  }

  private getVolatilityPenalty(volatility: number): number {
    return Math.min(15, volatility * 3);
  }

  private getRiskRewardScore(ratio: number): number {
    if (ratio >= 2) return 10;
    if (ratio >= 1.5) return 5;
    if (ratio >= 1) return 0;
    return -10;
  }

  private createDefaultScore(): DimensionScore {
    return {
      score: 50,
      grade: 'D',
      metrics: {
        maxDrawdown: 0,
        volatility: 0,
        riskRewardRatio: 1,
      },
    };
  }

  getSuggestions(score: DimensionScore): string[] {
    const suggestions: string[] = [];

    if (score.metrics.maxDrawdown > 20) {
      suggestions.push('最大回撤超过 20%，建议降低单笔仓位或设置更严格的止损');
    }

    if (score.metrics.volatility > 10) {
      suggestions.push('收益波动较大，考虑分散投资或调整交易频率');
    }

    if (score.metrics.riskRewardRatio < 1.5) {
      suggestions.push('风险回报比偏低，建议优化止盈止损比例');
    }

    return suggestions;
  }
}
