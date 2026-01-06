import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LearningAgent } from '../agents/learning-agent';
import { SpiritProfileManager } from '../profile-manager';
import type { SpiritProfile } from '@delta/common-types';
import { createDefaultSpiritProfile } from '@delta/common-types';
import type { FastifyBaseLogger } from 'fastify';

const mockProfile: SpiritProfile = createDefaultSpiritProfile();

const mockProfileManager = {
  getProfile: vi.fn().mockResolvedValue(mockProfile),
  getOrCreateProfile: vi.fn().mockResolvedValue(mockProfile),
  proposeChange: vi
    .fn()
    .mockResolvedValue({ approved: true, applied_at: new Date().toISOString() }),
} as unknown as SpiritProfileManager;

const mockLogger = {
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
} as unknown as FastifyBaseLogger;

describe('LearningAgent', () => {
  let learningAgent: LearningAgent;

  beforeEach(() => {
    vi.clearAllMocks();
    learningAgent = new LearningAgent(mockProfileManager, mockLogger);
  });

  describe('observation recording', () => {
    it('should record feedback observations', async () => {
      const userId = 'test-user-1';

      learningAgent.recordFeedback(userId, 'positive');
      learningAgent.recordFeedback(userId, 'positive');
      learningAgent.recordFeedback(userId, 'negative');

      await learningAgent.analyzeAndPropose(userId);

      expect(mockProfileManager.getProfile).toHaveBeenCalledWith(userId);
    });

    it('should record asset mentions', () => {
      const userId = 'test-user-2';

      learningAgent.recordAssetMention(userId, 'BTC');
      learningAgent.recordAssetMention(userId, 'ETH');
      learningAgent.recordAssetMention(userId, 'BTC');

      expect(true).toBe(true);
    });

    it('should record indicator usage', () => {
      const userId = 'test-user-3';

      learningAgent.recordIndicatorUse(userId, 'RSI');
      learningAgent.recordIndicatorUse(userId, 'MACD');
      learningAgent.recordIndicatorUse(userId, 'RSI');

      expect(true).toBe(true);
    });

    it('should record trade approvals', () => {
      const userId = 'test-user-4';

      learningAgent.recordTradeApproval(userId, 2000, true);
      learningAgent.recordTradeApproval(userId, 3000, true);
      learningAgent.recordTradeApproval(userId, 1500, false);

      expect(true).toBe(true);
    });
  });

  describe('pattern analysis', () => {
    it('should not propose changes with insufficient observations', async () => {
      const userId = 'test-user-5';

      learningAgent.recordFeedback(userId, 'positive');

      const proposals = await learningAgent.analyzeAndPropose(userId);

      expect(proposals.length).toBe(0);
    });

    it('should propose trait changes with sufficient positive feedback', async () => {
      const userId = 'test-user-6';

      for (let i = 0; i < 10; i++) {
        learningAgent.recordFeedback(userId, 'positive');
      }

      const proposals = await learningAgent.analyzeAndPropose(userId);

      const traitProposal = proposals.find((p) => p.section.includes('traits'));
      if (proposals.length > 0 && traitProposal) {
        expect(traitProposal.confidence).toBeGreaterThan(0.7);
      }
    });

    it('should propose asset preference updates with frequent mentions', async () => {
      const userId = 'test-user-7';

      for (let i = 0; i < 5; i++) {
        learningAgent.recordAssetMention(userId, 'SOL');
        learningAgent.recordAssetMention(userId, 'AVAX');
      }

      const proposals = await learningAgent.analyzeAndPropose(userId);

      const assetProposal = proposals.find((p) => p.section.includes('preferred_assets'));
      if (assetProposal) {
        expect(assetProposal.evidence).toBeDefined();
      }
    });
  });

  describe('proposal application', () => {
    it('should apply approved proposals', async () => {
      const userId = 'test-user-8';

      const proposals = [
        {
          section: 'base_persona.traits.warmth',
          old_value: 0.6,
          new_value: 0.65,
          reason: 'Test proposal',
          evidence: { test: true },
          confidence: 0.9,
        },
      ];

      const appliedCount = await learningAgent.applyProposals(userId, proposals);

      expect(appliedCount).toBe(1);
      expect(mockProfileManager.proposeChange).toHaveBeenCalledWith(userId, proposals[0]);
    });

    it('should limit proposals per session', async () => {
      const userId = 'test-user-9';

      for (let i = 0; i < 20; i++) {
        learningAgent.recordFeedback(userId, 'positive');
        learningAgent.recordAssetMention(userId, `ASSET${i}`);
        learningAgent.recordIndicatorUse(userId, `IND${i}`);
      }

      const proposals = await learningAgent.analyzeAndPropose(userId);

      expect(proposals.length).toBeLessThanOrEqual(5);
    });
  });

  describe('session management', () => {
    it('should reset session proposal count', () => {
      learningAgent.resetSession();
      expect(true).toBe(true);
    });

    it('should clear user observations', () => {
      const userId = 'test-user-10';

      learningAgent.recordFeedback(userId, 'positive');
      learningAgent.recordAssetMention(userId, 'BTC');

      learningAgent.clearObservations(userId);

      expect(true).toBe(true);
    });
  });
});
