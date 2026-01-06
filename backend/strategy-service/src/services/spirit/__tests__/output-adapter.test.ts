import { describe, it, expect, beforeEach } from 'vitest';
import { OutputAdapter, ContentType, OutputContext } from '../output-adapter';
import type { SpiritProfile, SpiritEmotionState } from '@delta/common-types';
import pino from 'pino';

describe('OutputAdapter', () => {
  let adapter: OutputAdapter;
  const logger = pino({ level: 'silent' });

  const createMockProfile = (overrides: Partial<SpiritProfile> = {}): SpiritProfile => ({
    version: '1.0',
    schema_version: 1,
    base_persona: {
      name: 'Spirit',
      traits: {
        warmth: 0.7,
        formality: 0.3,
        verbosity: 0.5,
        humor: 0.4,
        assertiveness: 0.6,
        patience: 0.8,
      },
      style: {
        primary_language: 'zh-CN',
        emoji_usage: 'moderate',
        metaphor_style: 'trading',
        explanation_depth: 'adaptive',
      },
      voice: {
        greeting_style: 'contextual',
        sign_off_style: 'encouraging',
        error_handling: 'supportive',
      },
    },
    user_profile: {
      trading: {
        risk_tolerance: 'moderate',
        preferred_assets: ['BTC', 'ETH'],
        preferred_timeframes: ['1h', '4h'],
        trading_style: 'swing',
        max_position_size: 0.2,
        favorite_indicators: ['RSI', 'MACD'],
      },
      communication: {
        preferred_detail_level: 'moderate',
        wants_explanations: true,
        wants_alternatives: true,
        prefers_visual: true,
        notification_frequency: 'important_only',
      },
      patterns: {
        active_hours: ['09:00-12:00', '20:00-23:00'],
        decision_speed: 'moderate',
        confirmation_preference: 'always',
        typical_session_length: 25,
      },
      summary: {
        total_sessions: 47,
        total_messages: 892,
        strategies_created: 12,
        backtests_run: 34,
        trades_approved: 156,
      },
    },
    experience_log: { max_entries: 50, entries: [] },
    behavior_rules: {
      proactive: {
        morning_briefing: true,
        opportunity_alerts: true,
        risk_warnings: true,
        milestone_celebrations: true,
        idle_check_ins: false,
      },
      responses: {
        always_show_confidence: true,
        always_show_evidence: true,
        default_to_conservative: true,
        ask_before_execute: true,
      },
      triggers: {
        alert_on_drawdown_percent: 5,
        alert_on_profit_percent: 10,
        alert_on_volatility_spike: true,
        alert_on_news_events: true,
      },
      learned: [],
    },
    relationship: {
      trust_level: 2,
      trust_score: 0.72,
      thresholds: { level_1: 0.25, level_2: 0.5, level_3: 0.8 },
      factors: {
        sessions_count: 47,
        successful_recommendations: 34,
        rejected_recommendations: 8,
        user_overrides: 12,
        positive_feedback: 28,
        negative_feedback: 3,
      },
      rapport: {
        nickname_used: false,
        personal_topics_shared: false,
        humor_appreciated: true,
        direct_communication_preferred: true,
      },
      autonomy: {
        level_0: { can_suggest: true, can_execute: false, requires_confirmation: 'always' },
        level_1: { can_suggest: true, can_execute: false, requires_confirmation: 'always' },
        level_2: { can_suggest: true, can_execute: true, requires_confirmation: 'important_only' },
        level_3: {
          can_suggest: true,
          can_execute: true,
          requires_confirmation: 'large_trades_only',
        },
      },
    },
    evolution_log: [],
    immutable_rules: [],
    ...overrides,
  });

  const createMockEmotion = (
    emotion: string = 'calm',
    intensity: number = 0.5
  ): SpiritEmotionState => ({
    current: emotion as any,
    intensity,
    triggered_by: 'test',
    timestamp: new Date().toISOString(),
  });

  const createMockContext = (overrides: Partial<OutputContext> = {}): OutputContext => ({
    userId: 'test-user',
    sessionId: 'test-session',
    profile: createMockProfile(),
    emotion: createMockEmotion(),
    ...overrides,
  });

  beforeEach(() => {
    adapter = new OutputAdapter(logger as any);
  });

  describe('determineFormat', () => {
    const chatContentTypes: ContentType[] = [
      'greeting',
      'acknowledgment',
      'explanation',
      'question',
      'error',
      'idle_check',
    ];

    chatContentTypes.forEach((contentType) => {
      it(`${contentType} 应该默认使用 chat 格式`, () => {
        const context = createMockContext();
        const format = adapter.determineFormat(contentType, context);
        expect(format).toBe('chat');
      });
    });

    const insightContentTypes: ContentType[] = [
      'risk_alert',
      'trade_signal',
      'clarification',
      'warning',
      'milestone',
    ];

    insightContentTypes.forEach((contentType) => {
      it(`${contentType} 应该默认使用 insight_card 格式`, () => {
        const context = createMockContext();
        const format = adapter.determineFormat(contentType, context);
        expect(format).toBe('insight_card');
      });
    });

    it('strategy_proposal 有参数时应该使用 insight_card', () => {
      const context = createMockContext();
      const format = adapter.determineFormat('strategy_proposal', context, { hasParams: true });
      expect(format).toBe('insight_card');
    });

    it('backtest_result 有复杂数据时应该使用 canvas', () => {
      const context = createMockContext();
      const format = adapter.determineFormat('backtest_result', context, { hasComplexData: true });
      expect(format).toBe('canvas');
    });

    it('forceFormat 应该覆盖默认格式', () => {
      const context = createMockContext();
      const format = adapter.determineFormat('greeting', context, { forceFormat: 'insight_card' });
      expect(format).toBe('insight_card');
    });

    it('strategy_proposal 默认使用 insight_card 格式', () => {
      const context = createMockContext();
      const format = adapter.determineFormat('strategy_proposal', context);
      expect(format).toBe('insight_card');
    });

    it('strategy_proposal 有参数标记时仍使用 insight_card', () => {
      const context = createMockContext();
      const format = adapter.determineFormat('strategy_proposal', context, { hasParams: true });
      expect(format).toBe('insight_card');
    });
  });

  describe('formatChat', () => {
    it('应该返回 chat 格式的输出', () => {
      const context = createMockContext();
      const output = adapter.formatChat('你好，我是 Spirit！', context);

      expect(output.format).toBe('chat');
      expect(output.content).toHaveProperty('text');
      expect(output.emotion).toBe(context.emotion);
      expect(output.visual).toBeDefined();
      expect(output.timestamp).toBeDefined();
    });

    it('应该包含 quick actions', () => {
      const context = createMockContext();
      const quickActions = [
        { id: 'action1', label: '确认', action: 'confirm', variant: 'primary' as const },
      ];
      const output = adapter.formatChat('请确认操作', context, { quickActions });

      expect((output.content as any).quickActions).toEqual(quickActions);
    });

    it('应该设置 typing 延迟', () => {
      const context = createMockContext();
      const output = adapter.formatChat('这是一条较长的消息，需要更多时间显示', context);

      expect((output.content as any).showTyping).toBe(true);
      expect((output.content as any).typingDelay).toBeGreaterThan(0);
    });

    it('快速决策用户应该有较短或相同的 typing 延迟', () => {
      const quickProfile = createMockProfile();
      quickProfile.user_profile.patterns.decision_speed = 'quick';
      const context = createMockContext({ profile: quickProfile });
      const longMessage = '这是一条非常长的测试消息，用于验证 typing 延迟的计算逻辑是否正确';
      const outputQuick = adapter.formatChat(longMessage, context);

      const deliberateProfile = createMockProfile();
      deliberateProfile.user_profile.patterns.decision_speed = 'deliberate';
      const deliberateContext = createMockContext({ profile: deliberateProfile });
      const outputDeliberate = adapter.formatChat(longMessage, deliberateContext);

      expect((outputQuick.content as any).typingDelay).toBeLessThanOrEqual(
        (outputDeliberate.content as any).typingDelay
      );
    });
  });

  describe('formatInsightCard', () => {
    it('应该返回 insight_card 格式的输出', () => {
      const context = createMockContext();
      const output = adapter.formatInsightCard(
        {
          type: 'strategy_proposal',
          explanation: '建议调整止损位',
          params: [
            {
              key: 'stop_loss',
              label: '止损价',
              type: 'slider',
              value: 38000,
              level: 1,
              config: { min: 35000, max: 40000, step: 100, unit: 'USDT' },
            },
          ],
        },
        context
      );

      expect(output.format).toBe('insight_card');
      expect((output.content as any).type).toBe('strategy_proposal');
      expect((output.content as any).params).toHaveLength(1);
      expect(output.emotion).toBe(context.emotion);
    });

    it('应该包含 impact 数据', () => {
      const context = createMockContext();
      const output = adapter.formatInsightCard(
        {
          type: 'strategy_proposal',
          explanation: '优化建议',
          impact: {
            metrics: [
              { key: 'win_rate', label: '胜率', value: 65, old_value: 58, unit: '%', trend: 'up' },
            ],
            confidence: 0.85,
            sample_size: 100,
          },
        },
        context
      );

      expect((output.content as any).impact).toBeDefined();
      expect((output.content as any).impact.confidence).toBe(0.85);
    });
  });

  describe('formatCanvas', () => {
    it('应该返回 canvas 格式的输出', () => {
      const context = createMockContext();
      const mockInsight = {
        id: 'insight-1',
        type: 'backtest_result',
        params: [],
        explanation: '回测完成',
        created_at: new Date().toISOString(),
      };

      const output = adapter.formatCanvas(
        {
          mode: 'backtest',
          title: 'BTC 策略回测结果',
          insight: mockInsight,
          canvasData: {
            equityCurve: [
              { x: 1, y: 10000 },
              { x: 2, y: 10500 },
            ],
            stats: { totalReturn: 0.05, maxDrawdown: 0.02 },
          },
        },
        context
      );

      expect(output.format).toBe('canvas');
      expect((output.content as any).mode).toBe('backtest');
      expect((output.content as any).title).toBe('BTC 策略回测结果');
      expect((output.content as any).canvasData).toBeDefined();
    });
  });

  describe('autoFormat', () => {
    it('应该根据内容类型自动选择格式', () => {
      const context = createMockContext();

      const greetingOutput = adapter.autoFormat('greeting', { text: '你好！' }, context);
      expect(greetingOutput.format).toBe('chat');

      const alertOutput = adapter.autoFormat(
        'risk_alert',
        {
          text: '风险警告',
          insight: {
            type: 'risk_alert',
            explanation: '检测到风险',
          },
        },
        context
      );
      expect(alertOutput.format).toBe('insight_card');
    });

    it('有 insight 数据时应该使用 insight_card', () => {
      const context = createMockContext();
      const output = adapter.autoFormat(
        'strategy_proposal',
        {
          text: '策略建议',
          insight: {
            type: 'strategy_proposal',
            explanation: '建议调整参数',
            params: [
              { key: 'param1', label: '参数1', type: 'slider', value: 10, level: 1, config: {} },
            ],
          },
        },
        context
      );

      expect(output.format).toBe('insight_card');
    });

    it('没有 insight 数据时应该回退到 chat', () => {
      const context = createMockContext();
      const output = adapter.autoFormat('strategy_proposal', { text: '简单建议' }, context);

      expect(output.format).toBe('chat');
    });
  });

  describe('emotion visual', () => {
    const emotionTests = [
      { emotion: 'calm', expectedEmoji: '😊', expectedAnimation: 'pulse' },
      { emotion: 'curious', expectedEmoji: '🤔', expectedAnimation: 'wave' },
      { emotion: 'excited', expectedEmoji: '🎉', expectedAnimation: 'bounce' },
      { emotion: 'concerned', expectedEmoji: '😰', expectedAnimation: 'shake' },
      { emotion: 'frustrated', expectedEmoji: '😤', expectedAnimation: 'shake' },
      { emotion: 'proud', expectedEmoji: '🌟', expectedAnimation: 'glow' },
    ];

    emotionTests.forEach(({ emotion, expectedEmoji, expectedAnimation }) => {
      it(`${emotion} 情感应该有正确的视觉配置`, () => {
        const context = createMockContext({ emotion: createMockEmotion(emotion, 0.7) });
        const output = adapter.formatChat('测试', context);

        expect(output.visual.emoji).toBe(expectedEmoji);
        expect(output.visual.animation).toBe(expectedAnimation);
        expect(output.visual.intensity).toBe(0.7);
      });
    });
  });
});
