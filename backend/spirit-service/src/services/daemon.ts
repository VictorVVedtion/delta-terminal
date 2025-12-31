/**
 * Spirit Daemon - 主控服务
 * 协调队列、规则引擎、事件发布和 LLM 分析
 */
import type { FastifyBaseLogger } from 'fastify';
import { SpiritQueue, QUEUE_NAMES } from './queue.js';
import { SpiritEmitter } from './emitter.js';
import { DecisionEngine, type MarketSignal } from './engine.js';
import { LLMAnalyzer } from './llm_proxy.js';
import { config } from '../config/index.js';

/**
 * Spirit Daemon 主控服务
 */
export class SpiritDaemon {
  private queue: SpiritQueue;
  private emitter: SpiritEmitter;
  private engine: DecisionEngine;
  private llm: LLMAnalyzer;
  private logger: FastifyBaseLogger;
  private isRunning = false;

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.queue = new SpiritQueue(logger);
    this.emitter = new SpiritEmitter(logger);
    this.engine = new DecisionEngine();
    this.llm = new LLMAnalyzer(logger);
  }

  /**
   * 启动 Daemon
   */
  public async start(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn('Spirit Daemon 已在运行');
      return;
    }

    this.isRunning = true;
    this.logger.info('👻 Spirit Daemon 启动中...');

    // 注册 Workers
    await this.registerWorkers();

    // 调度任务
    await this.scheduleJobs();

    // 发布启动事件
    await this.emitter.systemStatus('Spirit 已启动', '守护进程已初始化并开始监控', 'monitoring');

    this.logger.info('✨ Spirit Daemon 已完全启动');
  }

  /**
   * 注册所有 Workers
   */
  private async registerWorkers(): Promise<void> {
    // 1. Heartbeat Worker
    this.queue.registerWorker(QUEUE_NAMES.HEARTBEAT, async () => {
      await this.emitter.heartbeat();
    });

    // 2. Market Scan Worker
    this.queue.registerWorker<MarketSignal>(QUEUE_NAMES.MARKET_SCAN, async (job) => {
      const signal = job.data;
      this.logger.debug({ symbol: signal.symbol }, '处理市场信号');

      const decision = this.engine.evaluate(signal);

      if (decision.action !== 'ignore') {
        if (decision.action === 'alert') {
          await this.emitter.riskAlert(
            signal.symbol,
            'volatility',
            decision.reason,
            { signal, decision }
          );
        } else {
          await this.emitter.signalDetected(
            signal.symbol,
            decision.action,
            decision.reason,
            decision.confidence,
            { signal, decision }
          );
        }
      } else {
        // 模糊信号 - 30% 概率触发 LLM 分析
        const rsi = signal.indicators.rsi ?? 50;
        if (rsi > 45 && rsi < 55 && Math.random() > 0.7) {
          await this.queue.addJob(QUEUE_NAMES.LLM_CALL, 'analyze-ambiguous', {
            signal,
            reason: '市场信号模糊，需要深度分析',
          });
        }
      }
    });

    // 3. LLM Call Worker
    this.queue.registerWorker<{ signal: MarketSignal; reason: string }>(
      QUEUE_NAMES.LLM_CALL,
      async (job) => {
        const { signal, reason } = job.data;

        // 发布分析中状态
        await this.emitter.systemStatus(
          'Spirit 分析中',
          `正在分析 ${signal.symbol}：${reason}`,
          'analyzing'
        );

        // 执行 LLM 分析
        const analysis = await this.llm.analyzeSignal(signal);

        // 发布分析结果
        await this.emitter.publish(
          'strategy_decision' as any,
          'p1',
          analysis.suggestedAction === 'hold' ? 'monitoring' : 'executing',
          `AI 决策: ${analysis.suggestedAction.toUpperCase()} ${signal.symbol}`,
          analysis.reasoning,
          {
            symbol: signal.symbol,
            sentiment: analysis.sentiment,
            confidence: analysis.confidence,
            riskLevel: analysis.riskLevel,
          }
        );
      }
    );

    this.logger.info('所有 Workers 已注册');
  }

  /**
   * 调度定时任务
   */
  private async scheduleJobs(): Promise<void> {
    // 清理旧的重复任务
    await this.queue.clearRepeatableJobs(QUEUE_NAMES.HEARTBEAT);
    await this.queue.clearRepeatableJobs(QUEUE_NAMES.MARKET_SCAN);

    // 调度心跳 (每5秒)
    await this.queue.addJob(QUEUE_NAMES.HEARTBEAT, 'pulse', {}, {
      repeat: { pattern: '*/5 * * * * *' },
    });
    this.logger.info('💓 心跳任务已调度');

    // 调度市场模拟器 (每10秒 - 仅用于演示)
    await this.queue.addJob<MarketSignal>(QUEUE_NAMES.MARKET_SCAN, 'simulate-btc', {
      symbol: 'BTC/USDT',
      price: 95000 + Math.random() * 2000,
      indicators: {
        rsi: 20 + Math.random() * 60, // 20-80
        change24h: -5 + Math.random() * 10, // -5% to +5%
      },
      timestamp: Date.now(),
    }, {
      repeat: { pattern: '*/10 * * * * *' },
    });

    // 风险信号模拟器 (每30秒)
    await this.queue.addJob<MarketSignal>(QUEUE_NAMES.MARKET_SCAN, 'simulate-eth-risk', {
      symbol: 'ETH/USDT',
      price: 3500,
      indicators: {
        rsi: 50,
        change24h: -12.5, // 高波动触发警告
      },
      timestamp: Date.now(),
    }, {
      repeat: { pattern: '*/30 * * * * *' },
    });

    this.logger.info('📈 市场扫描任务已调度');
  }

  /**
   * 手动提交市场信号
   */
  public async submitSignal(signal: MarketSignal): Promise<void> {
    await this.queue.addJob(QUEUE_NAMES.MARKET_SCAN, 'manual-signal', signal);
    this.logger.info({ symbol: signal.symbol }, '手动信号已提交');
  }

  /**
   * 获取服务状态
   */
  public async getStatus(): Promise<{
    running: boolean;
    queues: Record<string, any>;
  }> {
    const queues: Record<string, any> = {};

    for (const name of Object.values(QUEUE_NAMES)) {
      queues[name] = await this.queue.getQueueStats(name);
    }

    return {
      running: this.isRunning,
      queues,
    };
  }

  /**
   * 关闭 Daemon
   */
  public async shutdown(): Promise<void> {
    this.logger.info('Spirit Daemon 关闭中...');

    await this.emitter.systemStatus('Spirit 关闭', '守护进程正在关闭', 'dormant');

    await this.queue.close();
    await this.emitter.close();

    this.isRunning = false;
    this.logger.info('Spirit Daemon 已关闭');
  }
}
