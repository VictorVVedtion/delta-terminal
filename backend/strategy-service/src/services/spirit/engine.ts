import { SpiritState } from '@delta/common-types';
import type { SpiritProfile, SpiritEmotionState, SpiritEmotionVisual } from '@delta/common-types';
import { FastifyBaseLogger } from 'fastify';
import { ContextManager, SessionContext } from './context-manager.js';
import { DialogueManager, DialogueIntent } from './dialogue-manager.js';
import { SpiritProfileManager } from './profile-manager.js';
import { LearningAgent } from './agents/learning-agent.js';
import { EmotionEngine, EmotionTrigger } from './emotion-engine.js';
import { OutputAdapter, SpiritOutput, ContentType, OutputContext } from './output-adapter.js';

export interface MarketSignal {
  symbol: string;
  price: number;
  indicators: {
    rsi?: number;
    macd?: {
      histogram: number;
      signal: number;
      value: number;
    };
    [key: string]: any;
  };
  timestamp: number;
}

export interface Rule {
  id: string;
  name: string;
  condition: (signal: MarketSignal) => boolean;
  action: 'buy' | 'sell' | 'alert' | 'ignore';
  priority: number; // Higher number = higher priority
  confidence: number; // 0.0 - 1.0
  description: string;
}

export interface Decision {
  action: 'buy' | 'sell' | 'alert' | 'ignore';
  ruleId: string;
  confidence: number;
  reason: string;
  suggestedState: SpiritState;
}

/**
 * 对话消息处理请求
 */
export interface MessageRequest {
  userId: string;
  sessionId?: string; // 可选，如果不提供则创建新会话
  content: string;
  metadata?: Record<string, any>;
}

export interface MessageResponse {
  sessionId: string;
  response: string;
  state: string;
  intent?: DialogueIntent;
  context?: SessionContext;
  emotion?: SpiritEmotionState;
  emotionVisual?: SpiritEmotionVisual;
  output?: SpiritOutput;
}

export class DecisionEngine {
  private rules: Rule[] = [];
  private contextManager?: ContextManager;
  private dialogueManager?: DialogueManager;
  private profileManager?: SpiritProfileManager;
  private learningAgent?: LearningAgent;
  private emotionEngine?: EmotionEngine;
  private outputAdapter?: OutputAdapter;
  private logger?: FastifyBaseLogger;

  constructor(logger?: FastifyBaseLogger) {
    this.logger = logger;

    if (logger) {
      this.contextManager = new ContextManager(logger);
      this.dialogueManager = new DialogueManager(logger);
      this.profileManager = new SpiritProfileManager(logger);
      this.learningAgent = new LearningAgent(this.profileManager, logger);
      this.emotionEngine = new EmotionEngine(logger);
      this.outputAdapter = new OutputAdapter(logger);
    }

    this.addDefaultRules();
  }

  private addDefaultRules() {
    // 1. RSI Oversold (Buy Signal)
    this.rules.push({
      id: 'rsi-oversold',
      name: 'RSI Oversold',
      condition: (s) => (s.indicators.rsi || 50) < 30,
      action: 'buy',
      priority: 10,
      confidence: 0.8,
      description: 'RSI indicates oversold conditions (< 30)',
    });

    // 2. RSI Overbought (Sell Signal)
    this.rules.push({
      id: 'rsi-overbought',
      name: 'RSI Overbought',
      condition: (s) => (s.indicators.rsi || 50) > 70,
      action: 'sell',
      priority: 10,
      confidence: 0.8,
      description: 'RSI indicates overbought conditions (> 70)',
    });

    // 3. High Volatility Risk (Alert)
    this.rules.push({
      id: 'high-volatility',
      name: 'High Volatility',
      condition: (s) => Math.abs(s.indicators.change24h || 0) > 10,
      action: 'alert',
      priority: 20,
      confidence: 0.9,
      description: '24h price change exceeds 10%',
    });
  }

  public evaluate(signal: MarketSignal): Decision {
    // Sort rules by priority
    const sortedRules = [...this.rules].sort((a, b) => b.priority - a.priority);

    for (const rule of sortedRules) {
      try {
        if (rule.condition(signal)) {
          return {
            action: rule.action,
            ruleId: rule.id,
            confidence: rule.confidence,
            reason: rule.description,
            suggestedState: this.mapActionToState(rule.action),
          };
        }
      } catch (err) {
        console.error(`Error evaluating rule ${rule.id}:`, err);
      }
    }

    return {
      action: 'ignore',
      ruleId: 'default',
      confidence: 0,
      reason: 'No rules matched',
      suggestedState: 'monitoring',
    };
  }

  private mapActionToState(action: string): SpiritState {
    switch (action) {
      case 'buy':
      case 'sell':
        return 'executing';
      case 'alert':
        return 'alerting';
      default:
        return 'monitoring';
    }
  }

  public addRule(rule: Rule) {
    this.rules.push(rule);
  }

  /**
   * 处理对话消息（新增功能）
   */
  public async handleMessage(request: MessageRequest): Promise<MessageResponse> {
    if (!this.contextManager || !this.dialogueManager) {
      throw new Error(
        'Context and Dialogue managers not initialized. Provide a logger in constructor.'
      );
    }

    const { userId, sessionId: providedSessionId, content, metadata } = request;

    // 1. 加载或创建会话上下文
    let context: SessionContext;
    let sessionId = providedSessionId;

    if (sessionId) {
      const loaded = await this.contextManager.loadSession(userId, sessionId);
      if (loaded) {
        context = loaded;
      } else {
        // 会话不存在，创建新会话
        context = await this.contextManager.createSession(userId, sessionId);
      }
    } else {
      // 创建新会话
      context = await this.contextManager.createSession(userId);
      sessionId = context.sessionId;
    }

    // 2. 检查对话状态
    const currentState = await this.dialogueManager.getState(sessionId);
    const currentIntent = await this.dialogueManager.getCurrentIntent(sessionId);

    this.logger?.debug(
      {
        sessionId,
        userId,
        state: currentState,
        hasIntent: currentIntent !== null,
      },
      'Processing message'
    );

    // 3. 更新对话状态为 thinking
    await this.dialogueManager.setState(sessionId, 'thinking');

    // 4. 添加用户消息到上下文
    context = await this.contextManager.addMessage(context, 'user', content, metadata);

    // 5. 生成响应（这里是模拟逻辑，实际应调用 LLM）
    const response = await this.generateResponse(context, currentIntent);

    // 6. 添加助手消息到上下文
    context = await this.contextManager.addMessage(context, 'assistant', response);

    await this.dialogueManager.setState(sessionId, 'awaiting_input');

    const profile = await this.profileManager?.getOrCreateProfile(userId);
    const emotionState = this.emotionEngine?.getCurrentState();
    const emotionVisual = this.emotionEngine?.getCurrentVisual();

    let output: SpiritOutput | undefined;
    if (this.outputAdapter && profile && emotionState) {
      const outputContext: OutputContext = {
        userId,
        sessionId,
        profile,
        emotion: emotionState,
        previousMessages: context.messages.length,
      };
      const contentType = this.detectContentType(response);
      output = this.outputAdapter.autoFormat(contentType, { text: response }, outputContext);
    }

    return {
      sessionId,
      response,
      state: 'awaiting_input',
      intent: currentIntent || undefined,
      context,
      emotion: emotionState,
      emotionVisual,
      output,
    };
  }

  private detectContentType(response: string): ContentType {
    if (response.includes('⚠️') || response.includes('风险') || response.includes('注意')) {
      return 'warning';
    }
    if (response.includes('✅') || response.includes('完成')) {
      return 'acknowledgment';
    }
    if (response.includes('？') && response.includes('您')) {
      return 'question';
    }
    if (response.includes('策略') && response.includes('创建')) {
      return 'strategy_proposal';
    }
    if (response.includes('市场') || response.includes('分析')) {
      return 'market_analysis';
    }
    return 'explanation';
  }

  /**
   * 生成响应（模拟实现）
   * TODO: 实际应该调用 LLM
   */
  private async generateResponse(
    context: SessionContext,
    intent: DialogueIntent | null
  ): Promise<string> {
    const lastMessage = context.messages.filter((m) => m.role === 'user').pop();

    if (!lastMessage) {
      this.emotionEngine?.trigger('user_greeting', 'new_conversation');
      return '请问有什么可以帮助您？';
    }

    const content = lastMessage.content.toLowerCase();

    if (content.includes('策略') || content.includes('创建')) {
      this.emotionEngine?.trigger('strategy_created', 'strategy_intent');
      return this.handleStrategyIntent(context, intent);
    } else if (content.includes('市场') || content.includes('分析')) {
      this.emotionEngine?.trigger('opportunity_found', 'market_analysis');
      return this.handleMarketIntent(context);
    } else if (content.includes('风险')) {
      this.emotionEngine?.trigger('risk_detected', 'risk_query');
      return this.handleRiskIntent(context);
    } else {
      this.emotionEngine?.trigger('user_greeting', 'general_message');
      return `收到您的消息："${lastMessage.content}"。我是 SPIRIT AI 引擎，可以帮助您创建交易策略、分析市场、管理风险。请问需要什么帮助？`;
    }
  }

  /**
   * 处理策略创建意图
   */
  private async handleStrategyIntent(
    context: SessionContext,
    existingIntent: DialogueIntent | null
  ): Promise<string> {
    if (!this.dialogueManager) return '系统错误';

    // 如果没有现有意图，创建新意图
    if (!existingIntent) {
      const intent = await this.dialogueManager.createIntent(
        context.sessionId,
        '创建交易策略',
        ['确定交易对和时间周期', '定义入场条件', '设置止盈止损', '配置仓位管理'],
        { step: 1 }
      );

      this.logger?.info(
        { sessionId: context.sessionId, intent: intent.primary },
        'New strategy intent created'
      );

      return `好的，让我们一起创建交易策略！

我需要了解以下信息：
1. 您想交易哪个币种？（如 BTC/USDT）
2. 使用什么时间周期？（如 1小时、4小时、日线）

您可以根据自己的偏好回答，也可以让我推荐。`;
    }

    // 有现有意图，继续推进
    const progress = existingIntent.progress;

    if (progress < 25) {
      // 第一步：确定交易对
      await this.dialogueManager.updateIntentProgress(
        context.sessionId,
        25,
        { symbol: 'BTCUSDT', timeframe: '1h' } // 模拟提取
      );

      await this.dialogueManager.completeSubGoal(context.sessionId, '确定交易对和时间周期');

      return `很好！接下来我们定义入场条件。

您希望在什么情况下开仓？例如：
- RSI 超卖时买入（< 30）
- MACD 金叉时买入
- 突破阻力位时买入

请描述您的想法。`;
    } else if (progress < 50) {
      // 第二步：入场条件
      await this.dialogueManager.updateIntentProgress(context.sessionId, 50);
      await this.dialogueManager.completeSubGoal(context.sessionId, '定义入场条件');

      return `了解！现在我们设置风险控制。

请设置：
1. 止损比例（建议 2-5%）
2. 止盈目标（建议 5-15%）

您的选择是？`;
    } else if (progress < 75) {
      // 第三步：止盈止损
      await this.dialogueManager.updateIntentProgress(context.sessionId, 75);
      await this.dialogueManager.completeSubGoal(context.sessionId, '设置止盈止损');

      return `最后一步！仓位管理配置：

1. 单笔交易最大仓位（建议 10-30%）
2. 最大同时持仓数量（建议 3-5 个）

您的决定？`;
    } else {
      await this.dialogueManager.updateIntentProgress(context.sessionId, 100);
      await this.dialogueManager.completeSubGoal(context.sessionId, '配置仓位管理');
      await this.dialogueManager.clearIntent(context.sessionId);

      this.emotionEngine?.trigger('milestone_reached', 'strategy_completed');

      return `✅ 策略创建完成！

策略摘要：
- 交易对：BTC/USDT
- 时间周期：1小时
- 入场：RSI < 30 超卖买入
- 止损：3%
- 止盈：10%
- 最大仓位：20%

是否需要我帮您回测这个策略？`;
    }
  }

  /**
   * 处理市场分析意图
   */
  private handleMarketIntent(context: SessionContext): string {
    const preferences = context.preferences;
    const symbols = preferences.favoriteSymbols || ['BTCUSDT'];

    return `正在为您分析市场...

关注的币种：${symbols.join(', ')}

根据当前技术指标：
- BTC/USDT：RSI 45（中性），MACD 看涨
- 建议：等待 RSI 跌破 30 再考虑入场

需要更详细的分析吗？`;
  }

  /**
   * 处理风险管理意图
   */
  private handleRiskIntent(context: SessionContext): string {
    return `风险管理建议：

根据您的风险偏好（${context.preferences.riskTolerance || 'moderate'}）：

1. 单笔最大损失：账户资金的 2-3%
2. 总仓位上限：不超过 50%
3. 最大回撤警戒线：15%

当前您是否有运行中的策略需要我检查？`;
  }

  /**
   * 恢复对话
   */
  public async resumeDialogue(userId: string, sessionId: string): Promise<MessageResponse | null> {
    if (!this.contextManager || !this.dialogueManager) {
      throw new Error('Managers not initialized');
    }

    const resumeInfo = await this.dialogueManager.resumeDialogue(sessionId);

    if (!resumeInfo.canResume) {
      return null;
    }

    const context = await this.contextManager.loadSession(userId, sessionId);

    if (!context) {
      return null;
    }

    return {
      sessionId,
      response: resumeInfo.message || '欢迎回来！',
      state: 'awaiting_input',
      intent: resumeInfo.intent || undefined,
      context,
    };
  }

  /**
   * 获取会话统计
   */
  public async getSessionStats(sessionId: string) {
    if (!this.dialogueManager) {
      throw new Error('Dialogue manager not initialized');
    }

    return await this.dialogueManager.getDialogueStats(sessionId);
  }

  public async getSpiritProfile(userId: string): Promise<SpiritProfile | null> {
    if (!this.profileManager) {
      throw new Error('Profile manager not initialized');
    }
    return this.profileManager.getProfile(userId);
  }

  public async getOrCreateSpiritProfile(userId: string): Promise<SpiritProfile> {
    if (!this.profileManager) {
      throw new Error('Profile manager not initialized');
    }
    return this.profileManager.getOrCreateProfile(userId);
  }

  public recordUserFeedback(userId: string, sentiment: 'positive' | 'negative' | 'neutral'): void {
    if (this.learningAgent) {
      this.learningAgent.recordFeedback(userId, sentiment);
    }
  }

  public recordAssetMention(userId: string, asset: string): void {
    if (this.learningAgent) {
      this.learningAgent.recordAssetMention(userId, asset);
    }
  }

  public recordIndicatorUse(userId: string, indicator: string): void {
    if (this.learningAgent) {
      this.learningAgent.recordIndicatorUse(userId, indicator);
    }
  }

  public async triggerLearning(userId: string): Promise<number> {
    if (!this.learningAgent) {
      return 0;
    }

    const proposals = await this.learningAgent.analyzeAndPropose(userId);
    if (proposals.length === 0) {
      return 0;
    }

    return this.learningAgent.applyProposals(userId, proposals);
  }

  public async close() {
    if (this.contextManager) {
      await this.contextManager.close();
    }

    if (this.dialogueManager) {
      await this.dialogueManager.close();
    }

    if (this.emotionEngine) {
      this.emotionEngine.stop();
    }
  }

  public triggerEmotion(trigger: EmotionTrigger, context?: string): SpiritEmotionState | null {
    if (!this.emotionEngine) return null;
    return this.emotionEngine.trigger(trigger, context);
  }

  public getEmotionState(): SpiritEmotionState | null {
    return this.emotionEngine?.getCurrentState() ?? null;
  }

  public getEmotionVisual(): SpiritEmotionVisual | null {
    return this.emotionEngine?.getCurrentVisual() ?? null;
  }

  public getEmotionHistory(limit = 10) {
    return this.emotionEngine?.getEmotionHistory(limit) ?? [];
  }

  public resetEmotion(): void {
    this.emotionEngine?.reset();
  }
}
