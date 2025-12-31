/**
 * Spirit Decision Engine - 规则评估引擎
 * 从 strategy-service 迁移并优化
 */
import type { SpiritState } from '@delta/common-types';

/**
 * 市场信号输入
 */
export interface MarketSignal {
  symbol: string;
  price: number;
  indicators: {
    rsi?: number;
    macd?: number;
    change24h?: number;
    volume?: number;
  };
  timestamp: number;
}

/**
 * 规则定义
 */
interface Rule {
  id: string;
  name: string;
  priority: number;
  condition: (signal: MarketSignal) => boolean;
  action: 'buy' | 'sell' | 'alert' | 'ignore';
  confidence: number;
  suggestedState: SpiritState;
}

/**
 * 决策结果
 */
export interface Decision {
  action: 'buy' | 'sell' | 'alert' | 'ignore';
  ruleId: string;
  ruleName: string;
  confidence: number;
  reason: string;
  suggestedState: SpiritState;
}

/**
 * 规则引擎 - 评估市场信号并做出决策
 */
export class DecisionEngine {
  private rules: Rule[] = [];

  constructor() {
    this.initializeDefaultRules();
  }

  /**
   * 初始化默认规则
   */
  private initializeDefaultRules() {
    this.rules = [
      // RSI 超卖规则 - 买入信号
      {
        id: 'rsi-oversold',
        name: 'RSI超卖买入',
        priority: 1,
        condition: (signal) => (signal.indicators.rsi ?? 50) < 30,
        action: 'buy',
        confidence: 0.8,
        suggestedState: 'executing',
      },
      // RSI 超买规则 - 卖出信号
      {
        id: 'rsi-overbought',
        name: 'RSI超买卖出',
        priority: 2,
        condition: (signal) => (signal.indicators.rsi ?? 50) > 70,
        action: 'sell',
        confidence: 0.8,
        suggestedState: 'executing',
      },
      // 高波动警告
      {
        id: 'high-volatility',
        name: '高波动警告',
        priority: 0, // 最高优先级
        condition: (signal) => Math.abs(signal.indicators.change24h ?? 0) > 10,
        action: 'alert',
        confidence: 0.9,
        suggestedState: 'alerting',
      },
      // MACD 金叉
      {
        id: 'macd-golden-cross',
        name: 'MACD金叉',
        priority: 3,
        condition: (signal) => (signal.indicators.macd ?? 0) > 0,
        action: 'buy',
        confidence: 0.7,
        suggestedState: 'analyzing',
      },
      // MACD 死叉
      {
        id: 'macd-death-cross',
        name: 'MACD死叉',
        priority: 3,
        condition: (signal) => (signal.indicators.macd ?? 0) < 0,
        action: 'sell',
        confidence: 0.7,
        suggestedState: 'analyzing',
      },
    ];

    // 按优先级排序
    this.rules.sort((a, b) => a.priority - b.priority);
  }

  /**
   * 添加自定义规则
   */
  public addRule(rule: Rule) {
    this.rules.push(rule);
    this.rules.sort((a, b) => a.priority - b.priority);
  }

  /**
   * 评估市场信号
   */
  public evaluate(signal: MarketSignal): Decision {
    // 按优先级顺序评估规则
    for (const rule of this.rules) {
      if (rule.condition(signal)) {
        return {
          action: rule.action,
          ruleId: rule.id,
          ruleName: rule.name,
          confidence: rule.confidence,
          reason: this.generateReason(rule, signal),
          suggestedState: rule.suggestedState,
        };
      }
    }

    // 默认忽略
    return {
      action: 'ignore',
      ruleId: 'default',
      ruleName: '无匹配规则',
      confidence: 0.5,
      reason: '当前市场信号无明确方向',
      suggestedState: 'monitoring',
    };
  }

  /**
   * 生成决策原因描述
   */
  private generateReason(rule: Rule, signal: MarketSignal): string {
    const { rsi, change24h, macd } = signal.indicators;

    switch (rule.id) {
      case 'rsi-oversold':
        return `${signal.symbol} RSI=${rsi?.toFixed(1)} 低于30，市场超卖，建议买入`;
      case 'rsi-overbought':
        return `${signal.symbol} RSI=${rsi?.toFixed(1)} 高于70，市场超买，建议卖出`;
      case 'high-volatility':
        return `${signal.symbol} 24h变化 ${change24h?.toFixed(2)}%，波动剧烈，触发风险警告`;
      case 'macd-golden-cross':
        return `${signal.symbol} MACD=${macd?.toFixed(4)} 金叉信号，趋势向上`;
      case 'macd-death-cross':
        return `${signal.symbol} MACD=${macd?.toFixed(4)} 死叉信号，趋势向下`;
      default:
        return `${rule.name} 规则触发`;
    }
  }

  /**
   * 获取所有规则
   */
  public getRules(): Rule[] {
    return [...this.rules];
  }
}
