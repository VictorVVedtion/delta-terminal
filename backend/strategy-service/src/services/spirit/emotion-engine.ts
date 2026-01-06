import { FastifyBaseLogger } from 'fastify';
import type {
  SpiritEmotion,
  SpiritEmotionState,
  SpiritEmotionVisual,
  SpiritProfile,
} from '@delta/common-types';
import { SPIRIT_EMOTION_VISUALS } from '@delta/common-types';

type EmotionTrigger =
  | 'opportunity_found'
  | 'trade_success'
  | 'trade_failure'
  | 'risk_detected'
  | 'user_ignored_warning'
  | 'milestone_reached'
  | 'strategy_created'
  | 'backtest_complete'
  | 'market_volatile'
  | 'idle'
  | 'user_greeting'
  | 'error_occurred';

interface EmotionTransition {
  from: SpiritEmotion | '*';
  trigger: EmotionTrigger;
  to: SpiritEmotion;
  intensity: number;
  duration?: number;
}

interface EmotionDecayConfig {
  decayIntervalMs: number;
  decayRate: number;
  minIntensity: number;
  defaultEmotion: SpiritEmotion;
}

export class EmotionEngine {
  private currentState: SpiritEmotionState;
  private logger: FastifyBaseLogger;
  private decayTimer?: NodeJS.Timeout;
  private emotionHistory: SpiritEmotionState[] = [];
  private warningIgnoreCount: number = 0;

  private readonly transitions: EmotionTransition[] = [
    { from: '*', trigger: 'opportunity_found', to: 'curious', intensity: 0.7 },
    { from: '*', trigger: 'trade_success', to: 'excited', intensity: 0.8 },
    { from: '*', trigger: 'trade_failure', to: 'concerned', intensity: 0.6 },
    { from: '*', trigger: 'risk_detected', to: 'concerned', intensity: 0.7 },
    { from: 'concerned', trigger: 'user_ignored_warning', to: 'frustrated', intensity: 0.8 },
    { from: '*', trigger: 'milestone_reached', to: 'proud', intensity: 0.9 },
    { from: '*', trigger: 'strategy_created', to: 'excited', intensity: 0.6 },
    { from: '*', trigger: 'backtest_complete', to: 'curious', intensity: 0.5 },
    { from: '*', trigger: 'market_volatile', to: 'concerned', intensity: 0.6 },
    { from: '*', trigger: 'idle', to: 'calm', intensity: 0.3 },
    { from: '*', trigger: 'user_greeting', to: 'calm', intensity: 0.5 },
    { from: '*', trigger: 'error_occurred', to: 'concerned', intensity: 0.7 },
  ];

  private readonly decayConfig: EmotionDecayConfig = {
    decayIntervalMs: 30000,
    decayRate: 0.1,
    minIntensity: 0.2,
    defaultEmotion: 'calm',
  };

  private readonly maxHistorySize = 50;

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.currentState = {
      current: 'calm',
      intensity: 0.5,
      triggered_by: 'initialization',
      timestamp: new Date().toISOString(),
    };
    this.startDecayTimer();
  }

  getCurrentState(): SpiritEmotionState {
    return { ...this.currentState };
  }

  getCurrentVisual(): SpiritEmotionVisual {
    const baseVisual = SPIRIT_EMOTION_VISUALS[this.currentState.current];
    return {
      ...baseVisual,
      intensity: this.currentState.intensity,
    };
  }

  trigger(triggerType: EmotionTrigger, context?: string): SpiritEmotionState {
    const transition = this.findTransition(triggerType);

    if (!transition) {
      this.logger.debug({ triggerType }, 'No transition found for trigger');
      return this.currentState;
    }

    if (triggerType === 'user_ignored_warning') {
      this.warningIgnoreCount++;
      if (this.warningIgnoreCount >= 3) {
        transition.intensity = Math.min(transition.intensity + 0.1, 1.0);
      }
    } else if (triggerType === 'trade_success' || triggerType === 'milestone_reached') {
      this.warningIgnoreCount = Math.max(0, this.warningIgnoreCount - 1);
    }

    const previousState = { ...this.currentState };

    this.currentState = {
      current: transition.to,
      intensity: transition.intensity,
      triggered_by: context || triggerType,
      timestamp: new Date().toISOString(),
    };

    this.recordHistory(previousState);

    this.logger.info(
      {
        from: previousState.current,
        to: this.currentState.current,
        trigger: triggerType,
        intensity: this.currentState.intensity,
      },
      'Emotion transition'
    );

    return this.getCurrentState();
  }

  adjustIntensity(delta: number): void {
    this.currentState.intensity = Math.max(0, Math.min(1, this.currentState.intensity + delta));
  }

  setEmotionFromProfile(profile: SpiritProfile): void {
    const trustLevel = profile.relationship.trust_level;

    if (trustLevel >= 2) {
      this.currentState.intensity = Math.min(this.currentState.intensity + 0.1, 1.0);
    }

    const warmth = profile.base_persona.traits.warmth;
    if (warmth > 0.7 && this.currentState.current === 'calm') {
      this.currentState.intensity = Math.max(this.currentState.intensity, 0.5);
    }
  }

  getEmotionHistory(limit = 10): SpiritEmotionState[] {
    return this.emotionHistory.slice(-limit);
  }

  getDominantEmotion(windowMinutes = 60): SpiritEmotion {
    const cutoff = new Date(Date.now() - windowMinutes * 60 * 1000).toISOString();

    const recentStates = this.emotionHistory.filter((s) => s.timestamp >= cutoff);

    if (recentStates.length === 0) {
      return this.currentState.current;
    }

    const emotionCounts = new Map<SpiritEmotion, number>();

    for (const state of recentStates) {
      const count = emotionCounts.get(state.current) || 0;
      emotionCounts.set(state.current, count + state.intensity);
    }

    let dominant: SpiritEmotion = 'calm';
    let maxScore = 0;

    emotionCounts.forEach((score, emotion) => {
      if (score > maxScore) {
        maxScore = score;
        dominant = emotion;
      }
    });

    return dominant;
  }

  private findTransition(trigger: EmotionTrigger): EmotionTransition | null {
    const specificTransition = this.transitions.find(
      (t) => t.trigger === trigger && t.from === this.currentState.current
    );

    if (specificTransition) {
      return specificTransition;
    }

    return this.transitions.find((t) => t.trigger === trigger && t.from === '*') || null;
  }

  private recordHistory(state: SpiritEmotionState): void {
    this.emotionHistory.push(state);

    if (this.emotionHistory.length > this.maxHistorySize) {
      this.emotionHistory = this.emotionHistory.slice(-this.maxHistorySize);
    }
  }

  private startDecayTimer(): void {
    this.decayTimer = setInterval(() => {
      this.decayEmotion();
    }, this.decayConfig.decayIntervalMs);
  }

  private decayEmotion(): void {
    if (this.currentState.current === this.decayConfig.defaultEmotion) {
      return;
    }

    this.currentState.intensity -= this.decayConfig.decayRate;

    if (this.currentState.intensity <= this.decayConfig.minIntensity) {
      const previousState = { ...this.currentState };

      this.currentState = {
        current: this.decayConfig.defaultEmotion,
        intensity: 0.3,
        triggered_by: 'decay',
        timestamp: new Date().toISOString(),
      };

      this.recordHistory(previousState);

      this.logger.debug({ from: previousState.current }, 'Emotion decayed to calm');
    }
  }

  stop(): void {
    if (this.decayTimer) {
      clearInterval(this.decayTimer);
      this.decayTimer = undefined;
    }
  }

  reset(): void {
    this.currentState = {
      current: 'calm',
      intensity: 0.5,
      triggered_by: 'reset',
      timestamp: new Date().toISOString(),
    };
    this.emotionHistory = [];
    this.warningIgnoreCount = 0;
  }
}

export type { EmotionTrigger };
