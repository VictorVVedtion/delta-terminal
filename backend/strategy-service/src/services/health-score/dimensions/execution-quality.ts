import { PrismaClient } from '@prisma/client';
import type { DimensionScore, DimensionCalculator } from '../types.js';
import { getGrade, toNumber, clampScore } from '../types.js';

export class ExecutionQualityCalculator implements DimensionCalculator {
  constructor(private prisma: PrismaClient) {}

  async calculate(strategyId: string): Promise<DimensionScore> {
    const executionStats = await this.prisma.strategyExecution.groupBy({
      by: ['status'],
      where: { strategyId },
      _count: true,
    });

    const totalExecutions = executionStats.reduce((sum, s) => sum + s._count, 0);
    const successfulExecutions = executionStats.find((s) => s.status === 'SUCCESS')?._count || 0;
    const fillRate = totalExecutions > 0 ? (successfulExecutions / totalExecutions) * 100 : 100;

    const slippage = await this.calculateAverageSlippage(strategyId);
    const latency = await this.calculateAverageLatency(strategyId);

    let score = 70;

    score += this.getFillRateScore(fillRate);
    score -= this.getSlippagePenalty(slippage);
    score -= this.getLatencyPenalty(latency);
    score += this.getExperienceBonus(totalExecutions);

    const finalScore = clampScore(score);

    return {
      score: finalScore,
      grade: getGrade(finalScore),
      metrics: {
        slippage,
        fillRate,
        latency,
      },
    };
  }

  private async calculateAverageSlippage(strategyId: string): Promise<number> {
    const executionsWithPrices = await this.prisma.strategyExecution.findMany({
      where: {
        strategyId,
        status: 'SUCCESS',
        price: { not: null },
        avgPrice: { not: null },
      },
      select: { price: true, avgPrice: true },
      take: 50,
    });

    if (executionsWithPrices.length === 0) return 0;

    const slippages = executionsWithPrices.map((e) => {
      const expectedPrice = toNumber(e.price);
      const actualPrice = toNumber(e.avgPrice);
      if (expectedPrice === 0) return 0;
      return Math.abs((actualPrice - expectedPrice) / expectedPrice) * 100;
    });

    return slippages.reduce((a, b) => a + b, 0) / slippages.length;
  }

  private async calculateAverageLatency(strategyId: string): Promise<number> {
    const executions = await this.prisma.strategyExecution.findMany({
      where: {
        strategyId,
        status: 'SUCCESS',
        executedAt: { not: null },
      },
      select: { createdAt: true, executedAt: true },
      take: 50,
    });

    if (executions.length === 0) return 0;

    const latencies = executions.map((e) => {
      if (!e.executedAt) return 0;
      return e.executedAt.getTime() - e.createdAt.getTime();
    });

    return latencies.reduce((a, b) => a + b, 0) / latencies.length;
  }

  private getFillRateScore(fillRate: number): number {
    return (fillRate - 90) * 2.5;
  }

  private getSlippagePenalty(slippage: number): number {
    return Math.min(20, slippage * 20);
  }

  private getLatencyPenalty(latencyMs: number): number {
    if (latencyMs <= 1000) return 0;
    if (latencyMs <= 5000) return 5;
    if (latencyMs <= 10000) return 10;
    return 15;
  }

  private getExperienceBonus(totalExecutions: number): number {
    return Math.min(10, totalExecutions / 20);
  }

  getSuggestions(score: DimensionScore): string[] {
    const suggestions: string[] = [];

    if (score.metrics.slippage > 0.5) {
      suggestions.push('滑点较高，考虑使用限价单或调整下单时机');
    }

    if (score.metrics.fillRate < 95) {
      suggestions.push('订单成交率偏低，检查订单参数和交易所连接状态');
    }

    if (score.metrics.latency > 5000) {
      suggestions.push('执行延迟较高，考虑优化网络连接或减少订单复杂度');
    }

    return suggestions;
  }
}
