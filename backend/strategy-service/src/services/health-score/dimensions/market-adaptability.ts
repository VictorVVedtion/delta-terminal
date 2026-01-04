import { PrismaClient } from '@prisma/client';
import type { DimensionScore, DimensionCalculator } from '../types.js';
import { getGrade, toNumber, clampScore } from '../types.js';

export class MarketAdaptabilityCalculator implements DimensionCalculator {
  constructor(private prisma: PrismaClient) {}

  async calculate(strategyId: string): Promise<DimensionScore> {
    const strategy = await this.prisma.strategy.findUnique({
      where: { id: strategyId },
      select: {
        createdAt: true,
        startedAt: true,
        updatedAt: true,
        status: true,
        type: true,
      },
    });

    if (!strategy) {
      return this.createDefaultScore();
    }

    const performanceInDifferentMarkets = await this.calculateMarketPerformance(strategyId);
    const trendAdaptation = await this.calculateTrendAdaptation(strategyId);
    const runningDays = this.calculateRunningDays(strategy.startedAt);

    let score = 60;

    score += this.getMarketPerformanceScore(performanceInDifferentMarkets);
    score += this.getTrendAdaptationScore(trendAdaptation);
    score += this.getRunningDaysBonus(runningDays);
    score += this.getStatusBonus(strategy.status);
    score += await this.getVersionIterationBonus(strategyId);

    const finalScore = clampScore(score);

    return {
      score: finalScore,
      grade: getGrade(finalScore),
      metrics: {
        performanceInDifferentMarkets,
        trendAdaptation,
      },
    };
  }

  private async calculateMarketPerformance(strategyId: string): Promise<number> {
    const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const executions = await this.prisma.strategyExecution.findMany({
      where: {
        strategyId,
        status: 'SUCCESS',
        completedAt: { gte: monthAgo },
      },
      select: { profit: true, completedAt: true },
      orderBy: { completedAt: 'asc' },
    });

    if (executions.length < 10) return 50;

    const weeklyProfits: number[] = [];
    let currentWeek = 0;
    let weekProfit = 0;
    let weekCount = 0;

    for (const exec of executions) {
      if (!exec.completedAt) continue;

      const weekNum = Math.floor(
        (exec.completedAt.getTime() - monthAgo.getTime()) / (7 * 24 * 60 * 60 * 1000)
      );

      if (weekNum !== currentWeek && weekCount > 0) {
        weeklyProfits.push(weekProfit / weekCount);
        weekProfit = 0;
        weekCount = 0;
        currentWeek = weekNum;
      }

      weekProfit += toNumber(exec.profit);
      weekCount++;
    }

    if (weekCount > 0) {
      weeklyProfits.push(weekProfit / weekCount);
    }

    if (weeklyProfits.length < 2) return 50;

    const positiveWeeks = weeklyProfits.filter((p) => p > 0).length;
    return (positiveWeeks / weeklyProfits.length) * 100;
  }

  private async calculateTrendAdaptation(strategyId: string): Promise<number> {
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

    const recentExecutions = await this.prisma.strategyExecution.findMany({
      where: {
        strategyId,
        status: 'SUCCESS',
        completedAt: { gte: twoWeeksAgo },
      },
      select: { profit: true },
    });

    if (recentExecutions.length === 0) return 50;

    const profits = recentExecutions.map((e) => toNumber(e.profit));
    const wins = profits.filter((p) => p > 0).length;

    return (wins / profits.length) * 100;
  }

  private calculateRunningDays(startedAt: Date | null): number {
    if (!startedAt) return 0;
    return Math.floor((Date.now() - startedAt.getTime()) / (24 * 60 * 60 * 1000));
  }

  private getMarketPerformanceScore(performance: number): number {
    return (performance - 50) * 0.3;
  }

  private getTrendAdaptationScore(adaptation: number): number {
    return (adaptation - 50) * 0.2;
  }

  private getRunningDaysBonus(days: number): number {
    return Math.min(15, days / 7);
  }

  private getStatusBonus(status: string): number {
    if (status === 'ACTIVE') return 10;
    if (status === 'PAUSED') return 5;
    return 0;
  }

  private async getVersionIterationBonus(strategyId: string): Promise<number> {
    const versionCount = await this.prisma.strategy.count({
      where: {
        OR: [{ id: strategyId }, { parentId: strategyId }],
      },
    });

    return Math.min(10, versionCount * 2);
  }

  private createDefaultScore(): DimensionScore {
    return {
      score: 50,
      grade: 'D',
      metrics: {
        performanceInDifferentMarkets: 50,
        trendAdaptation: 50,
      },
    };
  }

  getSuggestions(score: DimensionScore): string[] {
    const suggestions: string[] = [];

    if (score.metrics.performanceInDifferentMarkets < 50) {
      suggestions.push('策略在不同市场环境下表现不一，考虑增加市场状态判断逻辑');
    }

    if (score.metrics.trendAdaptation < 50) {
      suggestions.push('近期趋势适应性较弱，建议根据市场变化调整策略参数');
    }

    return suggestions;
  }
}
