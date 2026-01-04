/**
 * Health Score Types - S74 策略健康评分类型定义
 */

/**
 * 维度评分等级
 */
export type Grade = 'A' | 'B' | 'C' | 'D' | 'F';

/**
 * 维度评分接口
 */
export interface DimensionScore {
  score: number; // 0-100
  grade: Grade;
  metrics: Record<string, number>;
}

/**
 * 策略健康评分接口
 */
export interface StrategyHealthScore {
  strategyId: string;
  overallScore: number; // 0-100
  dimensions: {
    profitability: DimensionScore;
    riskControl: DimensionScore;
    stability: DimensionScore;
    executionQuality: DimensionScore;
    marketAdaptability: DimensionScore;
  };
  suggestions: string[];
  calculatedAt: Date;
}

/**
 * 维度计算器接口
 */
export interface DimensionCalculator {
  calculate(strategyId: string): Promise<DimensionScore>;
  getSuggestions(score: DimensionScore): string[];
}

/**
 * 维度权重配置
 */
export const DIMENSION_WEIGHTS = {
  profitability: 0.3,
  riskControl: 0.25,
  stability: 0.2,
  executionQuality: 0.15,
  marketAdaptability: 0.1,
} as const;

/**
 * 根据分数获取等级
 */
export function getGrade(score: number): Grade {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

/**
 * 将 Prisma Decimal 转换为 number
 */
export function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  return Number(value);
}

/**
 * 限制数值范围在 0-100
 */
export function clampScore(score: number): number {
  return Math.min(100, Math.max(0, Math.round(score)));
}
