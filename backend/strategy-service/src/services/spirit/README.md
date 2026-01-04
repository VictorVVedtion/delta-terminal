# SPIRIT 引擎 - 上下文记忆与多轮对话

## 概述

SPIRIT 引擎现在支持完整的多轮对话管理和上下文记忆功能，能够：

- **会话持久化**：自动保存对话历史到 Redis
- **上下文压缩**：智能压缩长对话，保留关键信息
- **用户偏好记忆**：记住用户的交易偏好和习惯
- **对话状态管理**：跟踪对话流程和意图
- **会话恢复**：支持中断后恢复对话

---

## 架构

```
┌─────────────────────────────────────────────────────┐
│                  DecisionEngine                      │
│  ┌──────────────────┐  ┌────────────────────────┐  │
│  │ ContextManager   │  │  DialogueManager       │  │
│  │  - 会话管理      │  │  - 状态机              │  │
│  │  - 上下文压缩    │  │  - 意图追踪            │  │
│  │  - 偏好记忆      │  │  - 对话恢复            │  │
│  └──────────────────┘  └────────────────────────┘  │
└─────────────────────────────────────────────────────┘
                        ↓
                  ┌─────────┐
                  │  Redis  │
                  │  - 会话 │
                  │  - 状态 │
                  │  - 意图 │
                  └─────────┘
```

---

## 核心模块

### 1. ContextManager (上下文管理器)

**职责**：
- 会话生命周期管理
- 消息历史持久化
- 上下文智能压缩
- 用户偏好存储

**Redis 键结构**：
```
spirit:session:{userId}:{sessionId}    # 会话数据
spirit:preferences:{userId}            # 用户偏好
```

**自动压缩触发条件**：
- 消息数超过 20 条
- Token 估算超过 4000

**压缩策略**：
- 保留最近 5 条消息
- 旧消息压缩为摘要（TODO: 使用 LLM 生成）

**会话过期**：
- 24 小时无活动自动过期

#### API

```typescript
// 创建会话
const context = await contextManager.createSession(userId, sessionId?);

// 加载会话
const context = await contextManager.loadSession(userId, sessionId);

// 添加消息
const updated = await contextManager.addMessage(context, 'user', '你好');

// 压缩上下文
const compressed = await contextManager.compressContext(context);

// 更新偏好
await contextManager.updatePreferences(userId, {
  riskTolerance: 'aggressive',
  favoriteSymbols: ['BTCUSDT']
});
```

---

### 2. DialogueManager (对话管理器)

**职责**：
- 对话状态机管理
- 意图追踪与进度管理
- 子目标完成追踪
- 对话恢复支持

**对话状态**：
- `idle` - 空闲
- `thinking` - AI 思考中
- `responding` - AI 响应中
- `awaiting_input` - 等待用户输入
- `paused` - 暂停

**意图结构**：
```typescript
{
  primary: '创建交易策略',
  subGoals: ['选择交易对', '设置参数', '确认策略'],
  progress: 50,  // 0-100
  context: { symbol: 'BTCUSDT', ... }
}
```

**Redis 键结构**：
```
spirit:dialogue:state:{sessionId}    # 对话状态
spirit:dialogue:intent:{sessionId}   # 当前意图
```

#### API

```typescript
// 设置状态
await dialogueManager.setState(sessionId, 'thinking');

// 创建意图
const intent = await dialogueManager.createIntent(
  sessionId,
  '创建策略',
  ['步骤1', '步骤2'],
  { initialData: 'value' }
);

// 更新进度
await dialogueManager.updateIntentProgress(sessionId, 50);

// 完成子目标
await dialogueManager.completeSubGoal(sessionId, '步骤1');

// 恢复对话
const resumeInfo = await dialogueManager.resumeDialogue(sessionId);
```

---

### 3. DecisionEngine (决策引擎)

**新增方法**：

#### handleMessage
处理用户消息，自动管理上下文和状态。

```typescript
const response = await engine.handleMessage({
  userId: 'user-123',
  sessionId?: 'session-456',  // 可选
  content: '我想创建一个交易策略',
  metadata?: { source: 'web' }
});

// 返回
{
  sessionId: 'session-456',
  response: '好的，让我们一起创建...',
  state: 'awaiting_input',
  intent: { ... },
  context: { ... }
}
```

#### resumeDialogue
恢复中断的对话。

```typescript
const resumed = await engine.resumeDialogue(userId, sessionId);

if (resumed) {
  console.log(resumed.response);  // "我们上次在进行：创建交易策略..."
}
```

#### getSessionStats
获取会话统计信息。

```typescript
const stats = await engine.getSessionStats(sessionId);

// 返回
{
  sessionId: 'session-456',
  state: 'awaiting_input',
  hasActiveIntent: true,
  intent: {
    primary: '创建交易策略',
    progress: 50,
    remainingSteps: 2,
    elapsedTime: 120000
  }
}
```

---

## HTTP API

### POST /spirit/message

发送消息到 SPIRIT 引擎。

**请求**：
```json
{
  "userId": "user-123",
  "sessionId": "session-456",  // 可选，不提供则创建新会话
  "content": "我想分析市场",
  "metadata": {
    "source": "web"
  }
}
```

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "session-456",
    "response": "正在为您分析市场...",
    "state": "awaiting_input",
    "intent": {
      "primary": "市场分析",
      "progress": 0,
      "subGoals": []
    }
  }
}
```

---

### GET /spirit/session/:sessionId

获取会话统计。

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "session-456",
    "state": "awaiting_input",
    "hasActiveIntent": true,
    "intent": {
      "primary": "创建交易策略",
      "progress": 50,
      "remainingSteps": 2
    }
  }
}
```

---

### POST /spirit/session/:sessionId/resume

恢复会话。

**请求**：
```json
{
  "userId": "user-123"
}
```

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "session-456",
    "response": "我们上次在进行：创建交易策略\n当前进度：50%\n剩余步骤：\n1. 设置止盈止损\n2. 配置仓位管理\n是否继续？",
    "state": "awaiting_input",
    "intent": { ... }
  }
}
```

---

## 对话流程示例

### 创建策略流程

```
用户: "我想创建一个交易策略"
  ↓
SPIRIT: 创建意图 (progress: 0%)
  ↓
SPIRIT: "好的，让我们一起创建交易策略！
       1. 您想交易哪个币种？
       2. 使用什么时间周期？"
  ↓
用户: "BTC/USDT，1小时"
  ↓
SPIRIT: 完成子目标 "确定交易对和时间周期" (progress: 25%)
  ↓
SPIRIT: "很好！接下来我们定义入场条件..."
  ↓
用户: "RSI 超卖时买入"
  ↓
SPIRIT: 完成子目标 "定义入场条件" (progress: 50%)
  ↓
... (继续直到 100%)
```

---

## Token 估算

**中文**：1 字 ≈ 2 tokens
**英文**：1 词 ≈ 1.3 tokens

示例：
```
"这是一段中文文本，大约20个字" ≈ 40 tokens
"This is an English sentence" ≈ 6 tokens
```

---

## 测试

```bash
# 运行测试
pnpm test src/services/spirit/__tests__

# 测试覆盖率
pnpm test:coverage
```

---

## 配置

在 `.env` 中配置 Redis：

```env
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
```

---

## TODO

- [ ] 集成真实 LLM 生成摘要（当前为模拟实现）
- [ ] 优化 Token 估算算法
- [ ] 添加会话搜索功能
- [ ] 支持会话导出/导入
- [ ] 添加更多意图类型
- [ ] 实现多语言支持
- [ ] 添加会话分析和洞察

---

## 依赖

- **ioredis**: Redis 客户端
- **fastify**: Web 框架
- **@delta/common-types**: 类型定义

---

## 作者

Delta Terminal 开发团队

**最后更新**: 2026-01-03
