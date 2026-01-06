/**
 * Spirit Output Adapter
 *
 * Routes Spirit decisions to appropriate output format (Chat, InsightCard, Canvas).
 * Part of Phase 2 Spirit System implementation.
 *
 * Output Types:
 * - Chat: Plain text messages with personality styling
 * - InsightCard: Structured A2UI cards with params, evidence, impact
 * - Canvas: Full canvas panel for complex interactions (backtest, deploy)
 */

import { FastifyBaseLogger } from 'fastify';
import type {
  SpiritEmotion,
  SpiritEmotionState,
  SpiritProfile,
  SpiritEmotionVisual,
} from '@delta/common-types';
import { ChatFormatter } from './formatters/chat-formatter.js';
import { InsightFormatter } from './formatters/insight-formatter.js';
import { CanvasFormatter } from './formatters/canvas-formatter.js';

// ============================================================================
// Output Types
// ============================================================================

export type OutputFormat = 'chat' | 'insight_card' | 'canvas';

export type ContentType =
  | 'greeting'
  | 'acknowledgment'
  | 'explanation'
  | 'question'
  | 'warning'
  | 'error'
  | 'strategy_proposal'
  | 'market_analysis'
  | 'risk_alert'
  | 'trade_signal'
  | 'backtest_result'
  | 'clarification'
  | 'milestone'
  | 'idle_check';

export interface OutputContext {
  userId: string;
  sessionId: string;
  profile: SpiritProfile;
  emotion: SpiritEmotionState;
  previousMessages?: number;
}

export interface SpiritOutput {
  format: OutputFormat;
  content: ChatOutput | InsightCardOutput | CanvasOutput;
  emotion: SpiritEmotionState;
  visual: SpiritEmotionVisual;
  timestamp: string;
}

// ============================================================================
// Chat Output (Plain Text)
// ============================================================================

export interface ChatOutput {
  text: string;
  /** Optional quick actions (buttons) */
  quickActions?: QuickAction[];
  /** Whether to show typing indicator first */
  showTyping?: boolean;
  /** Typing delay in ms */
  typingDelay?: number;
}

export interface QuickAction {
  id: string;
  label: string;
  action: string;
  variant?: 'primary' | 'secondary' | 'ghost';
}

// ============================================================================
// InsightCard Output (A2UI)
// ============================================================================

export interface InsightCardOutput {
  id: string;
  type: string;
  target?: {
    strategy_id?: string;
    name?: string;
    symbol?: string;
  };
  params: InsightParam[];
  evidence?: {
    chart?: unknown;
    comparison?: unknown;
  };
  impact?: {
    metrics: ImpactMetric[];
    confidence: number;
    sample_size: number;
  };
  explanation: string;
  actions?: string[];
  created_at: string;
}

export interface InsightParam {
  key: string;
  label: string;
  type: 'slider' | 'number' | 'select' | 'toggle' | 'button_group' | 'logic_builder';
  value: unknown;
  old_value?: unknown;
  level: 1 | 2;
  config: {
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    options?: { value: string | number; label: string }[];
  };
  description?: string;
}

export interface ImpactMetric {
  key: string;
  label: string;
  value: number | string;
  old_value?: number | string;
  unit?: string;
  trend: 'up' | 'down' | 'neutral';
}

// ============================================================================
// Canvas Output (Full Panel)
// ============================================================================

export interface CanvasOutput {
  mode: 'proposal' | 'backtest' | 'explorer' | 'monitor' | 'config' | 'detail' | 'deploy';
  title: string;
  insight: InsightCardOutput;
  /** Additional canvas-specific data */
  canvasData?: {
    equityCurve?: unknown[];
    trades?: unknown[];
    stats?: unknown;
    chartData?: unknown;
  };
}

// ============================================================================
// Output Decision Rules
// ============================================================================

interface OutputRule {
  contentType: ContentType;
  defaultFormat: OutputFormat;
  conditions?: {
    /** Use insight_card if params exist */
    hasParams?: boolean;
    /** Use canvas if complex visualization needed */
    hasComplexData?: boolean;
    /** Use chat if trust level is low */
    lowTrust?: boolean;
  };
}

const OUTPUT_RULES: OutputRule[] = [
  // Simple chat messages
  { contentType: 'greeting', defaultFormat: 'chat' },
  { contentType: 'acknowledgment', defaultFormat: 'chat' },
  { contentType: 'explanation', defaultFormat: 'chat' },
  { contentType: 'question', defaultFormat: 'chat' },
  { contentType: 'error', defaultFormat: 'chat' },
  { contentType: 'idle_check', defaultFormat: 'chat' },

  // InsightCard outputs
  {
    contentType: 'strategy_proposal',
    defaultFormat: 'insight_card',
    conditions: { hasParams: true },
  },
  {
    contentType: 'market_analysis',
    defaultFormat: 'insight_card',
    conditions: { hasParams: true },
  },
  { contentType: 'risk_alert', defaultFormat: 'insight_card' },
  { contentType: 'trade_signal', defaultFormat: 'insight_card' },
  { contentType: 'clarification', defaultFormat: 'insight_card' },
  { contentType: 'warning', defaultFormat: 'insight_card' },
  { contentType: 'milestone', defaultFormat: 'insight_card' },

  // Canvas outputs
  { contentType: 'backtest_result', defaultFormat: 'canvas', conditions: { hasComplexData: true } },
];

// ============================================================================
// Output Adapter
// ============================================================================

export class OutputAdapter {
  private logger: FastifyBaseLogger;
  private chatFormatter: ChatFormatter;
  private insightFormatter: InsightFormatter;
  private canvasFormatter: CanvasFormatter;

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.chatFormatter = new ChatFormatter(logger);
    this.insightFormatter = new InsightFormatter(logger);
    this.canvasFormatter = new CanvasFormatter(logger);
  }

  /**
   * Determine the best output format based on content type and context
   */
  determineFormat(
    contentType: ContentType,
    context: OutputContext,
    options?: {
      hasParams?: boolean;
      hasComplexData?: boolean;
      forceFormat?: OutputFormat;
    }
  ): OutputFormat {
    // Allow forcing a specific format
    if (options?.forceFormat) {
      return options.forceFormat;
    }

    const rule = OUTPUT_RULES.find((r) => r.contentType === contentType);
    if (!rule) {
      this.logger.warn({ contentType }, 'No output rule found, defaulting to chat');
      return 'chat';
    }

    // Apply conditions
    if (rule.conditions) {
      // If params exist and rule says use insight_card for params
      if (rule.conditions.hasParams && options?.hasParams) {
        return 'insight_card';
      }

      // If complex data exists and rule says use canvas
      if (rule.conditions.hasComplexData && options?.hasComplexData) {
        return 'canvas';
      }

      // If low trust, prefer chat for more explanations
      if (rule.conditions.lowTrust && context.profile.relationship.trust_level < 1) {
        return 'chat';
      }
    }

    return rule.defaultFormat;
  }

  /**
   * Format content for chat output
   */
  formatChat(
    text: string,
    context: OutputContext,
    options?: {
      quickActions?: QuickAction[];
      showTyping?: boolean;
    }
  ): SpiritOutput {
    const formattedText = this.chatFormatter.format(text, context.profile, context.emotion);

    return {
      format: 'chat',
      content: {
        text: formattedText,
        quickActions: options?.quickActions,
        showTyping: options?.showTyping ?? true,
        typingDelay: this.calculateTypingDelay(formattedText, context.profile),
      },
      emotion: context.emotion,
      visual: this.getEmotionVisual(context.emotion),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Format content for InsightCard output
   */
  formatInsightCard(
    data: {
      type: string;
      explanation: string;
      params?: InsightParam[];
      impact?: InsightCardOutput['impact'];
      evidence?: InsightCardOutput['evidence'];
      target?: InsightCardOutput['target'];
      actions?: string[];
    },
    context: OutputContext
  ): SpiritOutput {
    const insight = this.insightFormatter.format(data, context.profile, context.emotion);

    return {
      format: 'insight_card',
      content: insight,
      emotion: context.emotion,
      visual: this.getEmotionVisual(context.emotion),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Format content for Canvas output
   */
  formatCanvas(
    data: {
      mode: CanvasOutput['mode'];
      title: string;
      insight: InsightCardOutput;
      canvasData?: CanvasOutput['canvasData'];
    },
    context: OutputContext
  ): SpiritOutput {
    const canvas = this.canvasFormatter.format(data, context.profile, context.emotion);

    return {
      format: 'canvas',
      content: canvas,
      emotion: context.emotion,
      visual: this.getEmotionVisual(context.emotion),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Auto-format based on content type
   */
  autoFormat(
    contentType: ContentType,
    data: {
      text?: string;
      insight?: Partial<InsightCardOutput>;
      canvas?: Partial<CanvasOutput>;
    },
    context: OutputContext
  ): SpiritOutput {
    const format = this.determineFormat(contentType, context, {
      hasParams: (data.insight?.params?.length ?? 0) > 0,
      hasComplexData: !!data.canvas?.canvasData,
    });

    switch (format) {
      case 'chat':
        return this.formatChat(data.text || '', context);

      case 'insight_card':
        if (!data.insight) {
          // Fallback to chat if no insight data
          return this.formatChat(data.text || '', context);
        }
        return this.formatInsightCard(
          {
            type: data.insight.type || contentType,
            explanation: data.insight.explanation || data.text || '',
            params: data.insight.params,
            impact: data.insight.impact,
            evidence: data.insight.evidence,
            target: data.insight.target,
            actions: data.insight.actions,
          },
          context
        );

      case 'canvas':
        if (!data.canvas || !data.canvas.insight) {
          // Fallback to insight_card or chat
          if (data.insight) {
            return this.formatInsightCard(
              {
                type: data.insight.type || contentType,
                explanation: data.insight.explanation || data.text || '',
                params: data.insight.params,
              },
              context
            );
          }
          return this.formatChat(data.text || '', context);
        }
        return this.formatCanvas(
          {
            mode: data.canvas.mode || 'proposal',
            title: data.canvas.title || '',
            insight: data.canvas.insight as InsightCardOutput,
            canvasData: data.canvas.canvasData,
          },
          context
        );

      default:
        return this.formatChat(data.text || '', context);
    }
  }

  /**
   * Calculate typing delay based on message length and verbosity preference
   */
  private calculateTypingDelay(text: string, profile: SpiritProfile): number {
    // Base delay: 30ms per character
    const baseDelay = text.length * 30;

    // Adjust based on user's preferred speed
    const speedMultiplier =
      profile.user_profile.patterns.decision_speed === 'quick'
        ? 0.5
        : profile.user_profile.patterns.decision_speed === 'deliberate'
          ? 1.5
          : 1.0;

    // Clamp between 500ms and 3000ms
    return Math.min(3000, Math.max(500, baseDelay * speedMultiplier));
  }

  /**
   * Get emotion visual data
   */
  private getEmotionVisual(emotion: SpiritEmotionState): SpiritEmotionVisual {
    // Import the visual mapping from common-types
    const visuals: Record<SpiritEmotion, SpiritEmotionVisual> = {
      calm: {
        emoji: '😊',
        color_primary: '#00ffff',
        color_secondary: '#0088ff',
        animation: 'pulse',
        intensity: 0.3,
      },
      curious: {
        emoji: '🤔',
        color_primary: '#a020f0',
        color_secondary: '#00ffff',
        animation: 'wave',
        intensity: 0.5,
      },
      excited: {
        emoji: '🎉',
        color_primary: '#00ff00',
        color_secondary: '#ccff00',
        animation: 'bounce',
        intensity: 0.8,
      },
      concerned: {
        emoji: '😰',
        color_primary: '#ffaa00',
        color_secondary: '#ff4400',
        animation: 'shake',
        intensity: 0.6,
      },
      frustrated: {
        emoji: '😤',
        color_primary: '#ff6600',
        color_secondary: '#ff0000',
        animation: 'shake',
        intensity: 0.9,
      },
      proud: {
        emoji: '🌟',
        color_primary: '#ffd700',
        color_secondary: '#ffaa00',
        animation: 'glow',
        intensity: 0.7,
      },
    };

    const baseVisual = visuals[emotion.current];
    return {
      ...baseVisual,
      intensity: emotion.intensity,
    };
  }
}

export default OutputAdapter;
