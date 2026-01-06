import { FastifyBaseLogger } from 'fastify';
import { randomUUID } from 'crypto';
import type { SpiritProfile, SpiritEmotionState } from '@delta/common-types';
import type { InsightCardOutput, InsightParam } from '../output-adapter.js';

interface InsightFormatInput {
  type: string;
  explanation: string;
  params?: InsightParam[];
  impact?: InsightCardOutput['impact'];
  evidence?: InsightCardOutput['evidence'];
  target?: InsightCardOutput['target'];
  actions?: string[];
}

export class InsightFormatter {
  constructor(_logger: FastifyBaseLogger) {}

  format(
    data: InsightFormatInput,
    profile: SpiritProfile,
    emotion: SpiritEmotionState
  ): InsightCardOutput {
    const explanation = this.formatExplanation(data.explanation, profile, emotion);
    const params = this.formatParams(data.params || [], profile);
    const impact = this.formatImpact(data.impact, profile);

    return {
      id: randomUUID(),
      type: data.type,
      target: data.target,
      params,
      evidence: data.evidence,
      impact,
      explanation,
      actions: data.actions || this.getDefaultActions(data.type),
      created_at: new Date().toISOString(),
    };
  }

  private formatExplanation(
    explanation: string,
    profile: SpiritProfile,
    emotion: SpiritEmotionState
  ): string {
    const verbosity = profile.base_persona.traits.verbosity;
    const wantsExplanations = profile.user_profile.communication.wants_explanations;

    if (!wantsExplanations && verbosity < 0.3) {
      const sentences = explanation.split(/[。！？]/);
      return sentences[0] + '。';
    }

    if (emotion.current === 'concerned' || emotion.current === 'frustrated') {
      return `⚠️ ${explanation}`;
    }

    return explanation;
  }

  private formatParams(params: InsightParam[], profile: SpiritProfile): InsightParam[] {
    const detailLevel = profile.user_profile.communication.preferred_detail_level;

    if (detailLevel === 'minimal') {
      return params.filter((p) => p.level === 1);
    }

    return params;
  }

  private formatImpact(
    impact: InsightCardOutput['impact'] | undefined,
    profile: SpiritProfile
  ): InsightCardOutput['impact'] | undefined {
    if (!impact) return undefined;

    const alwaysShowConfidence = profile.behavior_rules.responses.always_show_confidence;
    const detailLevel = profile.user_profile.communication.preferred_detail_level;

    let metrics = impact.metrics;
    if (detailLevel === 'minimal') {
      metrics = metrics.slice(0, 3);
    }

    return {
      ...impact,
      metrics,
      confidence: alwaysShowConfidence ? impact.confidence : 0,
    };
  }

  private getDefaultActions(type: string): string[] {
    switch (type) {
      case 'strategy_create':
      case 'strategy_modify':
        return ['approve', 'reject', 'run_backtest'];
      case 'risk_alert':
        return ['approve', 'reject'];
      case 'trade_signal':
        return ['approve', 'reject', 'modify_params'];
      case 'backtest':
        return ['deploy_paper', 'modify_params'];
      default:
        return ['approve', 'reject'];
    }
  }
}
