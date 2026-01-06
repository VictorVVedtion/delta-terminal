import { FastifyBaseLogger } from 'fastify';
import { SpiritProfileManager } from '../profile-manager.js';
import type { SpiritProfile, SpiritProfileChangeProposal, LearnedRule } from '@delta/common-types';

interface PatternObservation {
  type: string;
  value: unknown;
  timestamp: number;
  confidence: number;
}

interface LearningConfig {
  minObservationsForPattern: number;
  minConfidenceThreshold: number;
  observationWindowDays: number;
  maxProposalsPerSession: number;
}

export class LearningAgent {
  private profileManager: SpiritProfileManager;
  private logger: FastifyBaseLogger;
  private observations: Map<string, PatternObservation[]> = new Map();
  private proposalCountThisSession: number = 0;

  private readonly config: LearningConfig = {
    minObservationsForPattern: 3,
    minConfidenceThreshold: 0.75,
    observationWindowDays: 7,
    maxProposalsPerSession: 5,
  };

  constructor(profileManager: SpiritProfileManager, logger: FastifyBaseLogger) {
    this.profileManager = profileManager;
    this.logger = logger;
  }

  async observeInteraction(
    userId: string,
    interactionType: string,
    data: Record<string, unknown>
  ): Promise<void> {
    const key = `${userId}:${interactionType}`;

    if (!this.observations.has(key)) {
      this.observations.set(key, []);
    }

    const observations = this.observations.get(key)!;
    observations.push({
      type: interactionType,
      value: data,
      timestamp: Date.now(),
      confidence: 1.0,
    });

    const windowMs = this.config.observationWindowDays * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - windowMs;
    const filtered = observations.filter((o) => o.timestamp >= cutoff);
    this.observations.set(key, filtered);

    this.logger.debug(
      { userId, interactionType, observationCount: filtered.length },
      'Recorded observation'
    );
  }

  async analyzeAndPropose(userId: string): Promise<SpiritProfileChangeProposal[]> {
    if (this.proposalCountThisSession >= this.config.maxProposalsPerSession) {
      this.logger.debug({ userId }, 'Max proposals per session reached');
      return [];
    }

    const profile = await this.profileManager.getProfile(userId);
    if (!profile) {
      return [];
    }

    const proposals: SpiritProfileChangeProposal[] = [];

    const traitProposals = await this.analyzeTraitPatterns(userId, profile);
    proposals.push(...traitProposals);

    const preferenceProposals = await this.analyzePreferencePatterns(userId, profile);
    proposals.push(...preferenceProposals);

    const behaviorProposals = await this.analyzeBehaviorPatterns(userId, profile);
    proposals.push(...behaviorProposals);

    const limitedProposals = proposals.slice(
      0,
      this.config.maxProposalsPerSession - this.proposalCountThisSession
    );
    this.proposalCountThisSession += limitedProposals.length;

    return limitedProposals;
  }

  async applyProposals(userId: string, proposals: SpiritProfileChangeProposal[]): Promise<number> {
    let appliedCount = 0;

    for (const proposal of proposals) {
      const result = await this.profileManager.proposeChange(userId, proposal);
      if (result.approved) {
        appliedCount++;
        this.logger.info({ userId, section: proposal.section }, 'Learning proposal applied');
      } else {
        this.logger.debug(
          { userId, section: proposal.section, reason: result.reason },
          'Learning proposal rejected'
        );
      }
    }

    return appliedCount;
  }

  private async analyzeTraitPatterns(
    userId: string,
    profile: SpiritProfile
  ): Promise<SpiritProfileChangeProposal[]> {
    const proposals: SpiritProfileChangeProposal[] = [];

    const feedbackKey = `${userId}:feedback`;
    const feedbackObs = this.observations.get(feedbackKey) || [];

    if (feedbackObs.length < this.config.minObservationsForPattern) {
      return proposals;
    }

    const positiveFeedback = feedbackObs.filter(
      (o) => (o.value as { sentiment?: string })?.sentiment === 'positive'
    ).length;
    const negativeFeedback = feedbackObs.filter(
      (o) => (o.value as { sentiment?: string })?.sentiment === 'negative'
    ).length;
    const total = positiveFeedback + negativeFeedback;

    if (total < this.config.minObservationsForPattern) {
      return proposals;
    }

    const positiveRate = positiveFeedback / total;

    if (positiveRate > 0.8 && profile.base_persona.traits.warmth < 0.9) {
      proposals.push({
        section: 'base_persona.traits.warmth',
        old_value: profile.base_persona.traits.warmth,
        new_value: Math.min(profile.base_persona.traits.warmth + 0.05, 1.0),
        reason: 'User responds positively to current communication style',
        evidence: { positiveRate, sampleSize: total },
        confidence: positiveRate,
      });
    }

    if (positiveRate < 0.4 && profile.base_persona.traits.warmth > 0.3) {
      proposals.push({
        section: 'base_persona.traits.warmth',
        old_value: profile.base_persona.traits.warmth,
        new_value: Math.max(profile.base_persona.traits.warmth - 0.05, 0),
        reason: 'User may prefer less warm communication',
        evidence: { positiveRate, sampleSize: total },
        confidence: 1 - positiveRate,
      });
    }

    return proposals;
  }

  private async analyzePreferencePatterns(
    userId: string,
    profile: SpiritProfile
  ): Promise<SpiritProfileChangeProposal[]> {
    const proposals: SpiritProfileChangeProposal[] = [];

    const assetKey = `${userId}:asset_mention`;
    const assetObs = this.observations.get(assetKey) || [];

    if (assetObs.length >= this.config.minObservationsForPattern) {
      const assetCounts = new Map<string, number>();

      for (const obs of assetObs) {
        const asset = (obs.value as { asset?: string })?.asset;
        if (asset) {
          assetCounts.set(asset, (assetCounts.get(asset) || 0) + 1);
        }
      }

      const topAssets = Array.from(assetCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([asset]) => asset);

      const currentAssets = profile.user_profile.trading.preferred_assets;
      const newAssets = Array.from(new Set([...currentAssets, ...topAssets])).slice(0, 10);

      if (JSON.stringify(newAssets) !== JSON.stringify(currentAssets)) {
        proposals.push({
          section: 'user_profile.trading.preferred_assets',
          old_value: currentAssets,
          new_value: newAssets,
          reason: 'User frequently mentions these assets',
          evidence: { assetCounts: Object.fromEntries(assetCounts), sampleSize: assetObs.length },
          confidence: Math.min(assetObs.length / 10, 1.0),
        });
      }
    }

    const indicatorKey = `${userId}:indicator_use`;
    const indicatorObs = this.observations.get(indicatorKey) || [];

    if (indicatorObs.length >= this.config.minObservationsForPattern) {
      const indicatorCounts = new Map<string, number>();

      for (const obs of indicatorObs) {
        const indicator = (obs.value as { indicator?: string })?.indicator;
        if (indicator) {
          indicatorCounts.set(indicator, (indicatorCounts.get(indicator) || 0) + 1);
        }
      }

      const topIndicators = Array.from(indicatorCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([indicator]) => indicator);

      const currentIndicators = profile.user_profile.trading.favorite_indicators;
      const newIndicators = Array.from(new Set([...currentIndicators, ...topIndicators])).slice(
        0,
        10
      );

      if (JSON.stringify(newIndicators) !== JSON.stringify(currentIndicators)) {
        proposals.push({
          section: 'user_profile.trading.favorite_indicators',
          old_value: currentIndicators,
          new_value: newIndicators,
          reason: 'User frequently uses these indicators',
          evidence: {
            indicatorCounts: Object.fromEntries(indicatorCounts),
            sampleSize: indicatorObs.length,
          },
          confidence: Math.min(indicatorObs.length / 10, 1.0),
        });
      }
    }

    return proposals;
  }

  private async analyzeBehaviorPatterns(
    userId: string,
    profile: SpiritProfile
  ): Promise<SpiritProfileChangeProposal[]> {
    const proposals: SpiritProfileChangeProposal[] = [];

    const approvalKey = `${userId}:trade_approval`;
    const approvalObs = this.observations.get(approvalKey) || [];

    if (approvalObs.length >= this.config.minObservationsForPattern) {
      const quickApprovals = approvalObs.filter((o) => {
        const data = o.value as { responseTimeMs?: number };
        return data.responseTimeMs !== undefined && data.responseTimeMs < 5000;
      }).length;

      const quickApprovalRate = quickApprovals / approvalObs.length;

      if (
        quickApprovalRate > 0.8 &&
        !profile.behavior_rules.learned.some((r) => r.rule.includes('quick approval'))
      ) {
        const newRule: LearnedRule = {
          rule: 'User tends to approve trades quickly - consider streamlined approval flow',
          confidence: quickApprovalRate,
          learned_from: 'pattern_detection',
          timestamp: new Date().toISOString(),
        };

        const existingRules = profile.behavior_rules.learned;
        proposals.push({
          section: 'behavior_rules.learned',
          old_value: existingRules,
          new_value: [...existingRules, newRule],
          reason: 'Detected quick approval pattern',
          evidence: { quickApprovalRate, sampleSize: approvalObs.length },
          confidence: quickApprovalRate,
        });
      }
    }

    return proposals;
  }

  recordFeedback(
    userId: string,
    sentiment: 'positive' | 'negative' | 'neutral',
    context?: string
  ): void {
    this.observeInteraction(userId, 'feedback', { sentiment, context, timestamp: Date.now() });
  }

  recordAssetMention(userId: string, asset: string): void {
    this.observeInteraction(userId, 'asset_mention', { asset, timestamp: Date.now() });
  }

  recordIndicatorUse(userId: string, indicator: string): void {
    this.observeInteraction(userId, 'indicator_use', { indicator, timestamp: Date.now() });
  }

  recordTradeApproval(userId: string, responseTimeMs: number, approved: boolean): void {
    this.observeInteraction(userId, 'trade_approval', {
      responseTimeMs,
      approved,
      timestamp: Date.now(),
    });
  }

  recordSessionActivity(userId: string, activeHour: number, sessionLengthMinutes: number): void {
    this.observeInteraction(userId, 'session_activity', {
      activeHour,
      sessionLengthMinutes,
      timestamp: Date.now(),
    });
  }

  resetSession(): void {
    this.proposalCountThisSession = 0;
  }

  clearObservations(userId: string): void {
    const keysToDelete: string[] = [];

    const allKeys = Array.from(this.observations.keys());
    for (const key of allKeys) {
      if (key.startsWith(`${userId}:`)) {
        keysToDelete.push(key);
      }
    }

    for (const key of keysToDelete) {
      this.observations.delete(key);
    }

    this.logger.info({ userId, clearedKeys: keysToDelete.length }, 'Cleared user observations');
  }
}
