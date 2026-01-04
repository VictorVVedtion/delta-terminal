import { PrismaClient, Prisma } from '@prisma/client';
import type { StrategyHealthScore, DimensionScore } from './types.js';
import { DIMENSION_WEIGHTS } from './types.js';
import { ProfitabilityCalculator } from './dimensions/profitability.js';
import { RiskControlCalculator } from './dimensions/risk-control.js';
import { StabilityCalculator } from './dimensions/stability.js';
import { ExecutionQualityCalculator } from './dimensions/execution-quality.js';
import { MarketAdaptabilityCalculator } from './dimensions/market-adaptability.js';

export class HealthScoreService {
  private profitabilityCalc: ProfitabilityCalculator;
  private riskControlCalc: RiskControlCalculator;
  private stabilityCalc: StabilityCalculator;
  private executionQualityCalc: ExecutionQualityCalculator;
  private marketAdaptabilityCalc: MarketAdaptabilityCalculator;

  constructor(private prisma: PrismaClient) {
    this.profitabilityCalc = new ProfitabilityCalculator(prisma);
    this.riskControlCalc = new RiskControlCalculator(prisma);
    this.stabilityCalc = new StabilityCalculator(prisma);
    this.executionQualityCalc = new ExecutionQualityCalculator(prisma);
    this.marketAdaptabilityCalc = new MarketAdaptabilityCalculator(prisma);
  }

  async calculateHealthScore(strategyId: string): Promise<StrategyHealthScore> {
    const [profitability, riskControl, stability, executionQuality, marketAdaptability] =
      await Promise.all([
        this.profitabilityCalc.calculate(strategyId),
        this.riskControlCalc.calculate(strategyId),
        this.stabilityCalc.calculate(strategyId),
        this.executionQualityCalc.calculate(strategyId),
        this.marketAdaptabilityCalc.calculate(strategyId),
      ]);

    const overallScore = this.calculateOverallScore({
      profitability,
      riskControl,
      stability,
      executionQuality,
      marketAdaptability,
    });

    const suggestions = this.collectSuggestions({
      profitability,
      riskControl,
      stability,
      executionQuality,
      marketAdaptability,
    });

    const result: StrategyHealthScore = {
      strategyId,
      overallScore,
      dimensions: {
        profitability,
        riskControl,
        stability,
        executionQuality,
        marketAdaptability,
      },
      suggestions,
      calculatedAt: new Date(),
    };

    await this.saveHealthScore(strategyId, result);

    return result;
  }

  async getHealthScoreHistory(strategyId: string, days: number): Promise<StrategyHealthScore[]> {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const history = await this.prisma.healthScoreHistory.findMany({
      where: {
        strategyId,
        recordedAt: { gte: startDate },
      },
      orderBy: { recordedAt: 'desc' },
    });

    return history.map((h) => ({
      strategyId: h.strategyId,
      overallScore: h.overallScore,
      dimensions: {
        profitability: this.createDimensionFromScore(h.profitability),
        riskControl: this.createDimensionFromScore(h.riskControl),
        stability: this.createDimensionFromScore(h.stability),
        executionQuality: this.createDimensionFromScore(h.executionQuality),
        marketAdaptability: this.createDimensionFromScore(h.marketAdaptability),
      },
      suggestions: [],
      calculatedAt: h.recordedAt,
    }));
  }

  async getCachedHealthScore(strategyId: string): Promise<StrategyHealthScore | null> {
    const cached = await this.prisma.strategyHealthScore.findUnique({
      where: { strategyId },
    });

    if (!cached) return null;

    if (cached.nextUpdateAt && cached.nextUpdateAt < new Date()) {
      return this.calculateHealthScore(strategyId);
    }

    const dimensionDetails = cached.dimensionDetails as Record<string, DimensionScore> | null;

    return {
      strategyId: cached.strategyId,
      overallScore: cached.overallScore,
      dimensions: {
        profitability:
          dimensionDetails?.profitability || this.createDimensionFromScore(cached.profitability),
        riskControl:
          dimensionDetails?.riskControl || this.createDimensionFromScore(cached.riskControl),
        stability: dimensionDetails?.stability || this.createDimensionFromScore(cached.stability),
        executionQuality:
          dimensionDetails?.executionQuality ||
          this.createDimensionFromScore(cached.executionQuality),
        marketAdaptability:
          dimensionDetails?.marketAdaptability ||
          this.createDimensionFromScore(cached.marketAdaptability),
      },
      suggestions: [],
      calculatedAt: cached.calculatedAt,
    };
  }

  private calculateOverallScore(dimensions: StrategyHealthScore['dimensions']): number {
    const weightedSum =
      dimensions.profitability.score * DIMENSION_WEIGHTS.profitability +
      dimensions.riskControl.score * DIMENSION_WEIGHTS.riskControl +
      dimensions.stability.score * DIMENSION_WEIGHTS.stability +
      dimensions.executionQuality.score * DIMENSION_WEIGHTS.executionQuality +
      dimensions.marketAdaptability.score * DIMENSION_WEIGHTS.marketAdaptability;

    return Math.round(weightedSum);
  }

  private collectSuggestions(dimensions: StrategyHealthScore['dimensions']): string[] {
    const suggestions: string[] = [];

    suggestions.push(...this.profitabilityCalc.getSuggestions(dimensions.profitability));
    suggestions.push(...this.riskControlCalc.getSuggestions(dimensions.riskControl));
    suggestions.push(...this.stabilityCalc.getSuggestions(dimensions.stability));
    suggestions.push(...this.executionQualityCalc.getSuggestions(dimensions.executionQuality));
    suggestions.push(...this.marketAdaptabilityCalc.getSuggestions(dimensions.marketAdaptability));

    return suggestions.slice(0, 5);
  }

  private createDimensionFromScore(score: number): DimensionScore {
    let grade: 'A' | 'B' | 'C' | 'D' | 'F';
    if (score >= 90) grade = 'A';
    else if (score >= 80) grade = 'B';
    else if (score >= 70) grade = 'C';
    else if (score >= 60) grade = 'D';
    else grade = 'F';

    return { score, grade, metrics: {} };
  }

  private async saveHealthScore(strategyId: string, result: StrategyHealthScore): Promise<void> {
    const level = this.getHealthLevel(result.overallScore);
    const { trend, trendValue } = await this.calculateTrend(strategyId, result.overallScore);

    await this.prisma.strategyHealthScore.upsert({
      where: { strategyId },
      create: {
        strategyId,
        overallScore: result.overallScore,
        level,
        trend,
        trendValue,
        profitability: result.dimensions.profitability.score,
        riskControl: result.dimensions.riskControl.score,
        stability: result.dimensions.stability.score,
        executionQuality: result.dimensions.executionQuality.score,
        marketAdaptability: result.dimensions.marketAdaptability.score,
        dimensionDetails: result.dimensions as unknown as Prisma.InputJsonValue,
        nextUpdateAt: new Date(Date.now() + 60 * 60 * 1000),
      },
      update: {
        overallScore: result.overallScore,
        level,
        trend,
        trendValue,
        profitability: result.dimensions.profitability.score,
        riskControl: result.dimensions.riskControl.score,
        stability: result.dimensions.stability.score,
        executionQuality: result.dimensions.executionQuality.score,
        marketAdaptability: result.dimensions.marketAdaptability.score,
        dimensionDetails: result.dimensions as unknown as Prisma.InputJsonValue,
        calculatedAt: new Date(),
        nextUpdateAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    await this.prisma.healthScoreHistory.create({
      data: {
        strategyId,
        overallScore: result.overallScore,
        level,
        profitability: result.dimensions.profitability.score,
        riskControl: result.dimensions.riskControl.score,
        stability: result.dimensions.stability.score,
        executionQuality: result.dimensions.executionQuality.score,
        marketAdaptability: result.dimensions.marketAdaptability.score,
      },
    });
  }

  private getHealthLevel(score: number): 'healthy' | 'normal' | 'warning' | 'danger' {
    if (score >= 80) return 'healthy';
    if (score >= 60) return 'normal';
    if (score >= 40) return 'warning';
    return 'danger';
  }

  private async calculateTrend(
    strategyId: string,
    currentScore: number
  ): Promise<{ trend: 'up' | 'down' | 'stable'; trendValue: number }> {
    const lastScore = await this.prisma.healthScoreHistory.findFirst({
      where: { strategyId },
      orderBy: { recordedAt: 'desc' },
      select: { overallScore: true },
    });

    if (!lastScore) {
      return { trend: 'stable', trendValue: 0 };
    }

    const diff = currentScore - lastScore.overallScore;

    if (diff > 2) return { trend: 'up', trendValue: diff };
    if (diff < -2) return { trend: 'down', trendValue: diff };
    return { trend: 'stable', trendValue: 0 };
  }
}
