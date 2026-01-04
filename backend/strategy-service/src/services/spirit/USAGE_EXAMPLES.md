# SPIRIT 引擎使用示例

## 目录

1. [基础对话](#基础对话)
2. [创建策略流程](#创建策略流程)
3. [市场分析](#市场分析)
4. [会话恢复](#会话恢复)
5. [用户偏好管理](#用户偏好管理)
6. [高级用法](#高级用法)

---

## 基础对话

### 发送第一条消息

```bash
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "content": "你好，SPIRIT！"
  }'
```

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "a1b2c3d4-e5f6-7890-1234-567890abcdef",
    "response": "收到您的消息：\"你好，SPIRIT！\"。我是 SPIRIT AI 引擎，可以帮助您创建交易策略、分析市场、管理风险。请问需要什么帮助？",
    "state": "awaiting_input",
    "context": {
      "sessionId": "a1b2c3d4-e5f6-7890-1234-567890abcdef",
      "userId": "user-123",
      "messages": [
        {
          "id": "msg-1",
          "role": "user",
          "content": "你好，SPIRIT！",
          "timestamp": 1704326400000
        },
        {
          "id": "msg-2",
          "role": "assistant",
          "content": "收到您的消息...",
          "timestamp": 1704326401000
        }
      ],
      "messageCount": 2,
      "tokenEstimate": 45
    }
  }
}
```

---

## 创建策略流程

### 步骤 1：启动策略创建

```bash
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "content": "我想创建一个交易策略"
  }'
```

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "session-456",
    "response": "好的，让我们一起创建交易策略！\n\n我需要了解以下信息：\n1. 您想交易哪个币种？（如 BTC/USDT）\n2. 使用什么时间周期？（如 1小时、4小时、日线）\n\n您可以根据自己的偏好回答，也可以让我推荐。",
    "state": "awaiting_input",
    "intent": {
      "primary": "创建交易策略",
      "subGoals": [
        "确定交易对和时间周期",
        "定义入场条件",
        "设置止盈止损",
        "配置仓位管理"
      ],
      "progress": 0,
      "context": { "step": 1 }
    }
  }
}
```

### 步骤 2：选择交易对

```bash
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "sessionId": "session-456",
    "content": "BTC/USDT，1小时周期"
  }'
```

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "session-456",
    "response": "很好！接下来我们定义入场条件。\n\n您希望在什么情况下开仓？例如：\n- RSI 超卖时买入（< 30）\n- MACD 金叉时买入\n- 突破阻力位时买入\n\n请描述您的想法。",
    "state": "awaiting_input",
    "intent": {
      "primary": "创建交易策略",
      "subGoals": [
        "定义入场条件",
        "设置止盈止损",
        "配置仓位管理"
      ],
      "progress": 25,
      "context": {
        "step": 2,
        "symbol": "BTCUSDT",
        "timeframe": "1h"
      }
    }
  }
}
```

### 步骤 3-5：继续配置...

（省略中间步骤）

### 最后一步：完成策略

```json
{
  "success": true,
  "data": {
    "sessionId": "session-456",
    "response": "✅ 策略创建完成！\n\n策略摘要：\n- 交易对：BTC/USDT\n- 时间周期：1小时\n- 入场：RSI < 30 超卖买入\n- 止损：3%\n- 止盈：10%\n- 最大仓位：20%\n\n是否需要我帮您回测这个策略？",
    "state": "awaiting_input",
    "intent": null  // 意图已完成并清除
  }
}
```

---

## 市场分析

```bash
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "content": "帮我分析一下当前市场"
  }'
```

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "session-789",
    "response": "正在为您分析市场...\n\n关注的币种：BTCUSDT, ETHUSDT\n\n根据当前技术指标：\n- BTC/USDT：RSI 45（中性），MACD 看涨\n- 建议：等待 RSI 跌破 30 再考虑入场\n\n需要更详细的分析吗？",
    "state": "awaiting_input"
  }
}
```

---

## 会话恢复

### 查看会话统计

```bash
curl http://localhost:3002/spirit/session/session-456
```

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "session-456",
    "state": "paused",
    "hasActiveIntent": true,
    "intent": {
      "primary": "创建交易策略",
      "progress": 50,
      "remainingSteps": 2,
      "elapsedTime": 180000
    }
  }
}
```

### 恢复会话

```bash
curl -X POST http://localhost:3002/spirit/session/session-456/resume \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123"
  }'
```

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "session-456",
    "response": "我们上次在进行：创建交易策略\n当前进度：50%\n剩余步骤：\n1. 设置止盈止损\n2. 配置仓位管理\n\n已收集的信息：\n- symbol: BTCUSDT\n- timeframe: 1h\n\n是否继续？",
    "state": "awaiting_input",
    "intent": {
      "primary": "创建交易策略",
      "progress": 50,
      "subGoals": ["设置止盈止损", "配置仓位管理"]
    }
  }
}
```

---

## 用户偏好管理

### 通过代码更新偏好

```typescript
import { ContextManager } from './context-manager';

const contextManager = new ContextManager(logger);

// 更新偏好
await contextManager.updatePreferences('user-123', {
  riskTolerance: 'aggressive',
  favoriteSymbols: ['BTCUSDT', 'ETHUSDT', 'BNBUSDT'],
  interactionStyle: 'concise',
  notificationLevel: 'critical',
  defaultTimeframe: '4h'
});

// 加载偏好
const prefs = await contextManager.loadPreferences('user-123');
console.log(prefs);
```

### 偏好如何影响对话

```bash
# 用户偏好设置为 riskTolerance: 'conservative'
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "content": "分析一下风险"
  }'
```

**响应会基于偏好定制**：
```json
{
  "response": "风险管理建议：\n\n根据您的风险偏好（conservative）：\n\n1. 单笔最大损失：账户资金的 1-2%\n2. 总仓位上限：不超过 30%\n3. 最大回撤警戒线：10%\n\n当前您是否有运行中的策略需要我检查？"
}
```

---

## 高级用法

### 编程方式使用

```typescript
import { DecisionEngine } from './engine';
import { createLogger } from './logger';

const logger = createLogger('my-app');
const engine = new DecisionEngine(logger);

async function main() {
  // 发送消息
  const response1 = await engine.handleMessage({
    userId: 'user-123',
    content: '我想创建策略'
  });

  console.log('SPIRIT:', response1.response);
  const sessionId = response1.sessionId;

  // 继续对话
  const response2 = await engine.handleMessage({
    userId: 'user-123',
    sessionId,
    content: 'BTC/USDT, 1小时'
  });

  console.log('SPIRIT:', response2.response);
  console.log('进度:', response2.intent?.progress);

  // 获取统计
  const stats = await engine.getSessionStats(sessionId);
  console.log('会话统计:', stats);
}

main();
```

### 批量测试对话流程

```typescript
async function testStrategyCreation() {
  const engine = new DecisionEngine(logger);

  const messages = [
    '我想创建交易策略',
    'BTC/USDT，1小时',
    'RSI 超卖时买入',
    '止损 3%，止盈 10%',
    '最大仓位 20%'
  ];

  let sessionId: string | undefined;

  for (const msg of messages) {
    const response = await engine.handleMessage({
      userId: 'test-user',
      sessionId,
      content: msg
    });

    sessionId = response.sessionId;

    console.log(`用户: ${msg}`);
    console.log(`SPIRIT: ${response.response}`);
    console.log(`进度: ${response.intent?.progress || 100}%`);
    console.log('---');
  }

  await engine.close();
}
```

### 自定义意图处理

```typescript
import { DialogueManager } from './dialogue-manager';

const dialogueManager = new DialogueManager(logger);

// 创建自定义意图
const customIntent = await dialogueManager.createIntent(
  sessionId,
  '优化现有策略',
  [
    '分析历史性能',
    '识别改进点',
    '调整参数',
    '回测验证'
  ],
  {
    strategyId: 'strategy-123',
    initialCapital: 10000
  }
);

// 动态添加子目标
await dialogueManager.addSubGoal(sessionId, '风险评估');

// 更新进度
await dialogueManager.updateIntentProgress(sessionId, 30, {
  performanceScore: 75,
  suggestedChanges: ['增加止损', '调整仓位']
});

// 完成子目标
await dialogueManager.completeSubGoal(sessionId, '分析历史性能');
```

---

## 调试技巧

### 查看 Redis 数据

```bash
# 连接 Redis
redis-cli

# 查看所有会话
KEYS spirit:session:*

# 查看特定会话
GET spirit:session:user-123:session-456

# 查看对话状态
GET spirit:dialogue:state:session-456

# 查看意图
GET spirit:dialogue:intent:session-456

# 查看用户偏好
GET spirit:preferences:user-123
```

### 日志级别设置

```env
# .env
LOG_LEVEL=debug
```

```typescript
// 代码中
logger.debug({ sessionId, userId }, 'Processing message');
logger.info({ intent: 'create_strategy', progress: 50 }, 'Intent updated');
logger.error({ err }, 'Failed to process message');
```

---

## 常见问题

### Q: 会话何时过期？
A: 24 小时无活动自动过期。

### Q: 如何清除会话？
A:
```typescript
await contextManager.deleteSession(userId, sessionId);
```

### Q: 上下文压缩会丢失信息吗？
A: 不会。压缩只是将旧消息转换为摘要，关键信息会保留。最近 5 条消息始终保持完整。

### Q: 如何自定义压缩策略？
A: 修改 `context-manager.ts` 中的 `compressionConfig`：
```typescript
private readonly compressionConfig = {
  maxMessages: 30,        // 增加触发阈值
  maxTokens: 6000,
  keepRecentMessages: 10  // 保留更多消息
};
```

---

## 性能优化建议

1. **使用连接池**：Redis 连接应该复用，避免频繁创建
2. **批量操作**：对于高频场景，考虑批量保存会话
3. **缓存预热**：常用偏好可以在内存缓存
4. **监控 Token 使用**：定期检查 `tokenEstimate` 避免过度压缩

---

**作者**: Delta Terminal 团队
**更新日期**: 2026-01-03
