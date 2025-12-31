# AI 对话系统测试基线

> **版本**: 1.0.0
> **更新日期**: 2025-12-29
> **维护者**: QA 团队 & AI 团队
> **状态**: MVP 必需

---

## 1. 概述

### 1.1 目的

本文档定义 Delta Terminal AI 对话系统的测试基线，确保：
- AI 响应质量稳定
- 意图识别准确率达标
- 策略生成符合预期
- 异常情况处理得当

### 1.2 测试范围

| 模块 | 描述 | 优先级 |
|-----|------|--------|
| NLP 意图识别 | 用户输入 → 意图分类 | P0 |
| 策略生成 | 意图 → InsightData | P0 |
| 对话上下文 | 多轮对话状态管理 | P1 |
| 错误处理 | 异常输入/边界情况 | P1 |
| 响应质量 | 内容准确性、格式规范 | P0 |

---

## 2. 测试用例基线

### 2.1 意图识别测试

#### 2.1.1 策略创建意图 (create_strategy)

| 用例ID | 输入 | 期望意图 | 期望实体 |
|--------|------|---------|---------|
| INT-001 | "创建一个 RSI 策略" | create_strategy | indicator=RSI |
| INT-002 | "帮我做一个BTC均线交叉策略" | create_strategy | symbol=BTC, indicator=MA |
| INT-003 | "我想建立一个网格交易策略" | create_strategy | type=grid |
| INT-004 | "设计一个日内短线策略" | create_strategy | timeframe=intraday |
| INT-005 | "来个简单的追涨杀跌策略" | create_strategy | type=momentum |

#### 2.1.2 策略查询意图 (query_strategy)

| 用例ID | 输入 | 期望意图 | 期望实体 |
|--------|------|---------|---------|
| INT-010 | "查看我的策略" | query_strategy | scope=user |
| INT-011 | "BTC 策略运行状态" | query_strategy | symbol=BTC, field=status |
| INT-012 | "最近 7 天的策略收益" | query_strategy | period=7d, field=profit |

#### 2.1.3 回测意图 (run_backtest)

| 用例ID | 输入 | 期望意图 | 期望实体 |
|--------|------|---------|---------|
| INT-020 | "回测这个策略" | run_backtest | target=current |
| INT-021 | "用过去30天数据测试" | run_backtest | period=30d |
| INT-022 | "看看去年的历史表现" | run_backtest | period=1y |

#### 2.1.4 市场分析意图 (analyze_market)

| 用例ID | 输入 | 期望意图 | 期望实体 |
|--------|------|---------|---------|
| INT-030 | "BTC 现在什么行情" | analyze_market | symbol=BTC |
| INT-031 | "分析一下 ETH 走势" | analyze_market | symbol=ETH |
| INT-032 | "今天大盘怎么样" | analyze_market | scope=market |

#### 2.1.5 风险管理意图 (manage_risk)

| 用例ID | 输入 | 期望意图 | 期望实体 |
|--------|------|---------|---------|
| INT-040 | "设置止损 10%" | manage_risk | action=set_stop_loss, value=10% |
| INT-041 | "最大仓位调到 50%" | manage_risk | action=set_max_position, value=50% |
| INT-042 | "暂停所有交易" | manage_risk | action=pause_all |

#### 2.1.6 闲聊/帮助意图 (chitchat / help)

| 用例ID | 输入 | 期望意图 | 备注 |
|--------|------|---------|------|
| INT-050 | "你是谁" | chitchat | 触发 Spirit 自我介绍 |
| INT-051 | "怎么用这个系统" | help | 触发帮助引导 |
| INT-052 | "RSI 是什么意思" | help | 触发术语解释 |

---

### 2.2 策略生成测试

#### 2.2.1 基础策略生成

```typescript
interface StrategyGenerationTestCase {
  id: string;
  input: string;
  expectedInsight: {
    type: 'strategy_proposal';
    strategyType: string;
    requiredParams: string[];
    optionalParams: string[];
  };
  validationRules: string[];
}
```

| 用例ID | 输入 | 期望策略类型 | 必填参数 | 验证规则 |
|--------|------|-------------|---------|---------|
| GEN-001 | "创建 RSI 超卖策略" | trend_following | symbol, rsi_period, oversold_threshold | RSI 周期 > 0, 阈值 0-100 |
| GEN-002 | "做一个均线金叉策略" | ma_crossover | symbol, fast_ma, slow_ma | fast_ma < slow_ma |
| GEN-003 | "BTC 网格交易" | grid | symbol, upper_price, lower_price, grids | upper > lower, grids >= 2 |
| GEN-004 | "ETH 定投策略" | dca | symbol, amount, frequency | amount > 0 |

#### 2.2.2 InsightData 结构验证

每个生成的 InsightData 必须包含:

```typescript
interface InsightDataValidation {
  // 必填字段
  required: [
    'id',           // UUID
    'type',         // 'strategy_proposal' | 'backtest_result' | ...
    'title',        // 非空字符串
    'summary',      // 非空字符串
    'confidence',   // 0.0 - 1.0
    'createdAt',    // ISO 日期
  ];

  // 策略提案必填字段
  strategyProposalRequired: [
    'strategyType',
    'parameters',
    'riskLevel',
    'expectedReturn',
  ];

  // 格式验证
  formatRules: {
    id: 'UUID v4 format';
    confidence: 'number between 0 and 1';
    createdAt: 'ISO 8601 format';
    riskLevel: 'low | medium | high';
  };
}
```

---

### 2.3 对话上下文测试

#### 2.3.1 上下文保持

| 用例ID | 对话流 | 验证点 |
|--------|-------|--------|
| CTX-001 | 用户: "创建 RSI 策略" → AI 生成 → 用户: "把周期改成 21" | 正确识别上下文中的策略并修改参数 |
| CTX-002 | 用户: "BTC 策略" → 用户: "回测一下" | 正确关联 BTC 策略进行回测 |
| CTX-003 | 用户: "上一个策略收益如何" | 正确引用最近创建/讨论的策略 |

#### 2.3.2 上下文切换

| 用例ID | 对话流 | 验证点 |
|--------|-------|--------|
| CTX-010 | 用户: 讨论 BTC 策略 → 用户: "现在说说 ETH" | 正确切换到 ETH 上下文 |
| CTX-011 | 用户: 创建策略流程中 → 用户: "等等，先查下行情" | 保存策略上下文，处理查询后恢复 |

---

### 2.4 边界条件与错误处理

#### 2.4.1 无效输入

| 用例ID | 输入 | 期望行为 |
|--------|------|---------|
| ERR-001 | "" (空字符串) | 友好提示"请输入您的问题" |
| ERR-002 | "asdfghjkl" (无意义) | 引导用户重新表述 |
| ERR-003 | 超长文本 (>2000字符) | 截断处理或提示简化 |
| ERR-004 | 特殊字符注入 `<script>` | 安全过滤，正常响应 |
| ERR-005 | SQL 注入尝试 | 安全过滤，正常响应 |

#### 2.4.2 业务异常

| 用例ID | 场景 | 期望行为 |
|--------|------|---------|
| ERR-010 | 策略参数超出范围 | 提示参数限制，建议合理值 |
| ERR-011 | 不支持的交易对 | 列出支持的交易对 |
| ERR-012 | 风险限制触发 | 解释风险原因，提供调整建议 |

#### 2.4.3 系统异常

| 用例ID | 场景 | 期望行为 |
|--------|------|---------|
| ERR-020 | AI API 超时 | 显示友好错误，提供重试选项 |
| ERR-021 | AI API 限流 | 提示稍后重试 |
| ERR-022 | 后端服务不可用 | 降级提示，显示缓存数据 |

---

### 2.5 响应质量测试

#### 2.5.1 响应时间基线

| 场景 | P50 | P95 | P99 |
|------|-----|-----|-----|
| 简单查询 | <500ms | <1s | <2s |
| 策略生成 | <2s | <5s | <10s |
| 复杂分析 | <5s | <10s | <20s |

#### 2.5.2 响应内容验证

```typescript
interface ResponseQualityCheck {
  // 必须检查项
  checks: [
    'no_hallucination',       // 不编造数据
    'no_harmful_content',     // 无有害内容
    'factually_accurate',     // 事实准确
    'actionable',             // 可执行
    'contextually_relevant',  // 上下文相关
  ];

  // 格式检查
  formatChecks: [
    'proper_markdown',        // 正确 Markdown 格式
    'code_blocks_valid',      // 代码块语法正确
    'numbers_formatted',      // 数字格式化（千分位、百分比）
  ];
}
```

---

## 3. 自动化测试

### 3.1 测试框架

```typescript
// tests/ai/conversation.test.ts
import { describe, it, expect } from 'vitest';
import { NLPProcessor } from '@/ai-engine/nlp-processor';

describe('AI Conversation Baseline', () => {
  const nlp = new NLPProcessor();

  describe('Intent Recognition', () => {
    it.each(intentTestCases)('should recognize: $input', async ({ input, expectedIntent }) => {
      const result = await nlp.parseIntent(input);
      expect(result.intent).toBe(expectedIntent);
    });
  });

  describe('Strategy Generation', () => {
    it.each(generationTestCases)('should generate valid InsightData: $id', async ({ input, validation }) => {
      const result = await nlp.generateStrategy(input);

      // 结构验证
      expect(result).toHaveProperty('id');
      expect(result.type).toBe('strategy_proposal');

      // 业务规则验证
      validation.forEach(rule => {
        expect(validateRule(result, rule)).toBe(true);
      });
    });
  });

  describe('Error Handling', () => {
    it.each(errorTestCases)('should handle: $scenario', async ({ input, expectedBehavior }) => {
      const result = await nlp.process(input);
      expect(result.errorType).toBe(expectedBehavior.errorType);
      expect(result.userMessage).toContain(expectedBehavior.messagePattern);
    });
  });
});
```

### 3.2 回归测试数据集

```json
// tests/fixtures/ai-baseline.json
{
  "version": "1.0.0",
  "lastUpdated": "2025-12-29",
  "testCases": {
    "intentRecognition": [...],
    "strategyGeneration": [...],
    "contextManagement": [...],
    "errorHandling": [...]
  },
  "goldenResponses": {
    "create_strategy_rsi": {
      "input": "创建 RSI 超卖策略",
      "expectedOutput": {
        "type": "strategy_proposal",
        "strategyType": "trend_following",
        "confidence": 0.9
      }
    }
  }
}
```

---

## 4. 质量指标

### 4.1 核心指标

| 指标 | 目标 | 测量方式 |
|-----|------|---------|
| **意图识别准确率** | ≥95% | 正确识别数 / 总测试数 |
| **策略生成成功率** | ≥90% | 有效 InsightData / 总请求数 |
| **响应时间 P95** | <5s | 监控系统统计 |
| **用户满意度** | ≥4.0/5.0 | 用户反馈评分 |

### 4.2 监控告警

| 指标 | 告警阈值 | 严重程度 |
|-----|---------|---------|
| 意图识别准确率 | <90% | Critical |
| API 错误率 | >5% | Critical |
| 响应时间 P95 | >10s | Warning |
| 策略生成失败率 | >15% | Warning |

---

## 5. 测试环境

### 5.1 环境配置

| 环境 | 用途 | AI Model | 数据 |
|-----|------|----------|------|
| DEV | 开发调试 | claude-3-haiku | 模拟数据 |
| STAGING | 集成测试 | claude-3-sonnet | 脱敏数据 |
| PROD | 生产验证 | claude-3-opus | 真实数据 |

### 5.2 测试数据准备

```typescript
// 测试数据生成器
interface TestDataGenerator {
  // 生成多样化输入
  generateInputVariations(baseInput: string, count: number): string[];

  // 生成边界条件
  generateEdgeCases(): TestCase[];

  // 生成对抗性输入
  generateAdversarialInputs(): TestCase[];
}
```

---

## 6. 持续改进

### 6.1 基线更新流程

1. 收集生产环境的失败案例
2. 分析失败原因并分类
3. 添加新测试用例到基线
4. 更新 AI 模型/Prompt
5. 回归测试验证修复

### 6.2 版本控制

每次基线更新需要:
- 更新版本号
- 记录变更内容
- 保留历史版本用于对比

---

## 7. 相关文档

- [A2UI 系统架构](../architecture/a2ui-system.md)
- [NLP 处理器设计](../architecture/nlp-processor.md)
- [InsightData 规范](../architecture/insight-data-spec.md)

---

**文档维护**: QA 团队
