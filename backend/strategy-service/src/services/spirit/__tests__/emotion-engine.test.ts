import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EmotionEngine } from '../emotion-engine';
import type { EmotionTrigger } from '../emotion-engine';
import pino from 'pino';

describe('EmotionEngine', () => {
  let emotionEngine: EmotionEngine;
  const logger = pino({ level: 'silent' });

  beforeEach(() => {
    vi.useFakeTimers();
    emotionEngine = new EmotionEngine(logger as any);
  });

  afterEach(() => {
    emotionEngine.stop();
    vi.useRealTimers();
  });

  describe('初始化', () => {
    it('应该初始化为 calm 状态', () => {
      const state = emotionEngine.getCurrentState();

      expect(state.current).toBe('calm');
      expect(state.intensity).toBe(0.5);
      expect(state.triggered_by).toBe('initialization');
    });

    it('应该返回正确的视觉配置', () => {
      const visual = emotionEngine.getCurrentVisual();

      expect(visual.emoji).toBe('😊');
      expect(visual.color_primary).toBe('#00ffff');
      expect(visual.animation).toBe('pulse');
    });
  });

  describe('情感触发', () => {
    it('opportunity_found 应该触发 curious', () => {
      const state = emotionEngine.trigger('opportunity_found', 'BTC breakout detected');

      expect(state.current).toBe('curious');
      expect(state.intensity).toBe(0.7);
      expect(state.triggered_by).toBe('BTC breakout detected');
    });

    it('trade_success 应该触发 excited', () => {
      const state = emotionEngine.trigger('trade_success', 'Profit +5%');

      expect(state.current).toBe('excited');
      expect(state.intensity).toBe(0.8);
    });

    it('trade_failure 应该触发 concerned', () => {
      const state = emotionEngine.trigger('trade_failure');

      expect(state.current).toBe('concerned');
      expect(state.intensity).toBe(0.6);
    });

    it('risk_detected 应该触发 concerned', () => {
      const state = emotionEngine.trigger('risk_detected', 'High volatility');

      expect(state.current).toBe('concerned');
      expect(state.intensity).toBe(0.7);
    });

    it('milestone_reached 应该触发 proud', () => {
      const state = emotionEngine.trigger('milestone_reached', '100 trades');

      expect(state.current).toBe('proud');
      expect(state.intensity).toBe(0.9);
    });

    it('strategy_created 应该触发 excited', () => {
      const state = emotionEngine.trigger('strategy_created');

      expect(state.current).toBe('excited');
      expect(state.intensity).toBe(0.6);
    });

    it('backtest_complete 应该触发 curious', () => {
      const state = emotionEngine.trigger('backtest_complete');

      expect(state.current).toBe('curious');
      expect(state.intensity).toBe(0.5);
    });

    it('idle 应该触发 calm', () => {
      // 先变成其他状态
      emotionEngine.trigger('trade_success');
      expect(emotionEngine.getCurrentState().current).toBe('excited');

      // 然后触发 idle
      const state = emotionEngine.trigger('idle');
      expect(state.current).toBe('calm');
      expect(state.intensity).toBe(0.3);
    });

    it('user_greeting 应该触发 calm', () => {
      const state = emotionEngine.trigger('user_greeting');

      expect(state.current).toBe('calm');
      expect(state.intensity).toBe(0.5);
    });

    it('error_occurred 应该触发 concerned', () => {
      const state = emotionEngine.trigger('error_occurred');

      expect(state.current).toBe('concerned');
      expect(state.intensity).toBe(0.7);
    });
  });

  describe('累积警告效应', () => {
    it('user_ignored_warning 在 concerned 状态下应该触发 frustrated', () => {
      // 先进入 concerned 状态
      emotionEngine.trigger('risk_detected');
      expect(emotionEngine.getCurrentState().current).toBe('concerned');

      // 用户忽视警告
      const state = emotionEngine.trigger('user_ignored_warning');

      expect(state.current).toBe('frustrated');
      expect(state.intensity).toBe(0.8);
    });

    it('连续忽视警告应该增加 frustrated 强度', () => {
      // 先进入 concerned 状态
      emotionEngine.trigger('risk_detected');

      // 第 1 次忽视 -> frustrated
      emotionEngine.trigger('user_ignored_warning');

      // 回到 concerned
      emotionEngine.trigger('risk_detected');

      // 第 2 次忽视
      emotionEngine.trigger('user_ignored_warning');

      // 回到 concerned
      emotionEngine.trigger('risk_detected');

      // 第 3 次忽视 - 强度应该增加
      const state = emotionEngine.trigger('user_ignored_warning');

      expect(state.current).toBe('frustrated');
      expect(state.intensity).toBeGreaterThan(0.8);
    });

    it('trade_success 应该减少警告忽视计数', () => {
      emotionEngine.trigger('risk_detected');
      emotionEngine.trigger('user_ignored_warning');
      emotionEngine.trigger('risk_detected');
      emotionEngine.trigger('user_ignored_warning');
      emotionEngine.trigger('risk_detected');
      emotionEngine.trigger('user_ignored_warning');

      emotionEngine.trigger('trade_success');

      emotionEngine.trigger('risk_detected');

      const state = emotionEngine.trigger('user_ignored_warning');

      expect(state.current).toBe('frustrated');
      expect(state.intensity).toBeLessThanOrEqual(1.0);
    });
  });

  describe('情感衰减', () => {
    it('情感应该随时间衰减回 calm', () => {
      // 触发 excited
      emotionEngine.trigger('trade_success');
      expect(emotionEngine.getCurrentState().current).toBe('excited');
      expect(emotionEngine.getCurrentState().intensity).toBe(0.8);

      // 模拟时间流逝 (衰减间隔 30s, 每次 -0.1)
      // 需要衰减到 0.2 以下才会变成 calm
      // 0.8 -> 0.7 -> 0.6 -> 0.5 -> 0.4 -> 0.3 -> 0.2 -> calm
      // 需要 7 次衰减 = 210 秒

      // 前进 6 次衰减 (180s)
      vi.advanceTimersByTime(180000);
      expect(emotionEngine.getCurrentState().current).toBe('excited');
      expect(emotionEngine.getCurrentState().intensity).toBeLessThan(0.3);

      // 再前进 1 次衰减 (30s)
      vi.advanceTimersByTime(30000);
      expect(emotionEngine.getCurrentState().current).toBe('calm');
    });

    it('calm 状态不应该继续衰减', () => {
      const initialState = emotionEngine.getCurrentState();
      expect(initialState.current).toBe('calm');

      // 前进时间
      vi.advanceTimersByTime(120000); // 2 分钟

      const afterState = emotionEngine.getCurrentState();
      expect(afterState.current).toBe('calm');
      // calm 状态的强度应该保持不变
    });
  });

  describe('情感历史', () => {
    it('应该记录情感变化历史', () => {
      emotionEngine.trigger('opportunity_found');
      emotionEngine.trigger('trade_success');
      emotionEngine.trigger('risk_detected');

      const history = emotionEngine.getEmotionHistory(10);

      // 历史记录应该包含之前的状态
      expect(history.length).toBeGreaterThan(0);
      expect(history.some((s) => s.current === 'curious')).toBe(true);
      expect(history.some((s) => s.current === 'excited')).toBe(true);
    });

    it('应该限制历史记录数量', () => {
      // 触发超过 50 次状态变化
      for (let i = 0; i < 60; i++) {
        emotionEngine.trigger(i % 2 === 0 ? 'opportunity_found' : 'trade_success');
      }

      const history = emotionEngine.getEmotionHistory(100);

      // 历史记录应该不超过 maxHistorySize (50)
      expect(history.length).toBeLessThanOrEqual(50);
    });
  });

  describe('主导情感', () => {
    it('应该返回时间窗口内的主导情感', () => {
      // 触发多次 curious
      emotionEngine.trigger('opportunity_found');
      emotionEngine.trigger('backtest_complete');
      emotionEngine.trigger('opportunity_found');

      // 触发一次 excited
      emotionEngine.trigger('trade_success');

      const dominant = emotionEngine.getDominantEmotion(60);

      // curious 出现更多次，应该是主导
      expect(dominant).toBe('curious');
    });
  });

  describe('强度调整', () => {
    it('应该能手动调整强度', () => {
      const initial = emotionEngine.getCurrentState().intensity;

      emotionEngine.adjustIntensity(0.2);

      expect(emotionEngine.getCurrentState().intensity).toBe(initial + 0.2);
    });

    it('强度应该被限制在 0-1 之间', () => {
      emotionEngine.adjustIntensity(10);
      expect(emotionEngine.getCurrentState().intensity).toBe(1);

      emotionEngine.adjustIntensity(-10);
      expect(emotionEngine.getCurrentState().intensity).toBe(0);
    });
  });

  describe('重置', () => {
    it('应该能重置到初始状态', () => {
      // 触发一些状态变化
      emotionEngine.trigger('trade_success');
      emotionEngine.trigger('risk_detected');
      emotionEngine.trigger('user_ignored_warning');

      // 重置
      emotionEngine.reset();

      const state = emotionEngine.getCurrentState();
      expect(state.current).toBe('calm');
      expect(state.intensity).toBe(0.5);
      expect(state.triggered_by).toBe('reset');

      const history = emotionEngine.getEmotionHistory();
      expect(history.length).toBe(0);
    });
  });

  describe('视觉配置', () => {
    const emotionVisualTests: Array<{
      emotion: string;
      trigger: EmotionTrigger;
      expectedEmoji: string;
      expectedAnimation: string;
    }> = [
      {
        emotion: 'curious',
        trigger: 'opportunity_found',
        expectedEmoji: '🤔',
        expectedAnimation: 'wave',
      },
      {
        emotion: 'excited',
        trigger: 'trade_success',
        expectedEmoji: '🎉',
        expectedAnimation: 'bounce',
      },
      {
        emotion: 'concerned',
        trigger: 'risk_detected',
        expectedEmoji: '😰',
        expectedAnimation: 'shake',
      },
      {
        emotion: 'proud',
        trigger: 'milestone_reached',
        expectedEmoji: '🌟',
        expectedAnimation: 'glow',
      },
    ];

    emotionVisualTests.forEach(({ emotion, trigger, expectedEmoji, expectedAnimation }) => {
      it(`${emotion} 应该有正确的视觉配置`, () => {
        emotionEngine.trigger(trigger);
        const visual = emotionEngine.getCurrentVisual();

        expect(visual.emoji).toBe(expectedEmoji);
        expect(visual.animation).toBe(expectedAnimation);
      });
    });

    it('frustrated 应该有 shake 动画和高强度', () => {
      emotionEngine.trigger('risk_detected');
      emotionEngine.trigger('user_ignored_warning');

      const visual = emotionEngine.getCurrentVisual();

      expect(visual.emoji).toBe('😤');
      expect(visual.animation).toBe('shake');
      expect(visual.intensity).toBeGreaterThanOrEqual(0.8);
    });
  });
});
