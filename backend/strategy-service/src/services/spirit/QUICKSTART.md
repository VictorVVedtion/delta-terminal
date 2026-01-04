# SPIRIT 对话功能 - 快速开始指南

> 5 分钟快速上手 SPIRIT 的上下文记忆和多轮对话功能

---

## 🚀 前置要求

- Node.js >= 18
- Redis 运行中（默认 localhost:6379）
- strategy-service 已启动

---

## ⚡ 快速测试

### 1. 启动服务

```bash
cd backend/strategy-service
pnpm install
pnpm dev
```

服务运行在 `http://localhost:3002`

---

### 2. 发送第一条消息

```bash
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "test-user",
    "content": "你好，SPIRIT！"
  }'
```

**预期响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "...",
    "response": "收到您的消息：\"你好，SPIRIT！\"...",
    "state": "awaiting_input"
  }
}
```

**保存 `sessionId`** 用于后续对话！

---

### 3. 继续对话（使用相同 sessionId）

```bash
# 使用上一步返回的 sessionId
SESSION_ID="你的-session-id"

curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d "{
    \"userId\": \"test-user\",
    \"sessionId\": \"$SESSION_ID\",
    \"content\": \"我想创建一个交易策略\"
  }"
```

**预期响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "...",
    "response": "好的，让我们一起创建交易策略！\n\n我需要了解以下信息：\n1. 您想交易哪个币种？...",
    "state": "awaiting_input",
    "intent": {
      "primary": "创建交易策略",
      "progress": 0,
      "subGoals": [...]
    }
  }
}
```

---

### 4. 继续推进对话

```bash
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d "{
    \"userId\": \"test-user\",
    \"sessionId\": \"$SESSION_ID\",
    \"content\": \"BTC/USDT，1小时周期\"
  }"
```

**进度会更新到 25%！**

---

### 5. 查看会话统计

```bash
curl http://localhost:3002/spirit/session/$SESSION_ID
```

**响应**：
```json
{
  "success": true,
  "data": {
    "sessionId": "...",
    "state": "awaiting_input",
    "hasActiveIntent": true,
    "intent": {
      "primary": "创建交易策略",
      "progress": 25,
      "remainingSteps": 3
    }
  }
}
```

---

### 6. 恢复会话（模拟断线重连）

```bash
curl -X POST http://localhost:3002/spirit/session/$SESSION_ID/resume \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "test-user"
  }'
```

**响应包含恢复消息**：
```json
{
  "success": true,
  "data": {
    "response": "我们上次在进行：创建交易策略\n当前进度：25%\n剩余步骤：\n1. 定义入场条件\n2. 设置止盈止损\n3. 配置仓位管理\n\n是否继续？",
    "intent": { ... }
  }
}
```

---

## 🔍 查看 Redis 数据

```bash
# 连接 Redis
redis-cli

# 查看所有会话
KEYS spirit:session:*

# 查看特定会话（替换为你的 sessionId）
GET spirit:session:test-user:你的-session-id

# 查看对话状态
KEYS spirit:dialogue:*
```

---

## 🧪 使用 TypeScript/JavaScript

```typescript
// 发送消息
const response = await fetch('http://localhost:3002/spirit/message', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    userId: 'test-user',
    content: '我想创建策略'
  })
});

const data = await response.json();
console.log('SPIRIT:', data.data.response);
console.log('Session ID:', data.data.sessionId);

// 继续对话
const response2 = await fetch('http://localhost:3002/spirit/message', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    userId: 'test-user',
    sessionId: data.data.sessionId,
    content: 'BTC/USDT, 1小时'
  })
});

const data2 = await response2.json();
console.log('进度:', data2.data.intent.progress);
```

---

## 🎯 测试不同场景

### 市场分析

```bash
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "test-user",
    "content": "帮我分析当前市场"
  }'
```

### 风险管理

```bash
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "test-user",
    "content": "检查一下风险控制"
  }'
```

### 通用对话

```bash
curl -X POST http://localhost:3002/spirit/message \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "test-user",
    "content": "今天天气怎么样？"
  }'
```

---

## 🐛 故障排查

### 问题：无法连接到服务
**解决**：
```bash
# 检查服务是否运行
curl http://localhost:3002/health

# 查看日志
tail -f backend/strategy-service/logs/app.log
```

### 问题：Redis 连接失败
**解决**：
```bash
# 检查 Redis 是否运行
redis-cli ping
# 应返回 PONG

# 检查 .env 配置
cat backend/strategy-service/.env | grep REDIS
```

### 问题：会话丢失
**原因**：会话过期（24小时无活动）

**解决**：创建新会话，或调整过期时间：
```typescript
// context-manager.ts
private readonly SESSION_TTL = 48 * 60 * 60; // 改为 48 小时
```

---

## 📝 运行单元测试

```bash
cd backend/strategy-service

# 运行所有 spirit 测试
pnpm test src/services/spirit/__tests__

# 只运行 context-manager 测试
pnpm test src/services/spirit/__tests__/context-manager.test.ts

# 查看覆盖率
pnpm test:coverage
```

---

## 📚 下一步

- 阅读 [README.md](./README.md) 了解详细功能
- 查看 [USAGE_EXAMPLES.md](./USAGE_EXAMPLES.md) 学习高级用法
- 阅读 [总结文档](../../../../docs/stories/SPIRIT_CONTEXT_MEMORY_SUMMARY.md) 了解实现细节

---

## 💡 提示

1. **保存 sessionId**：每次对话都需要它
2. **用户 ID 必须一致**：同一会话的 userId 必须相同
3. **Redis 必须运行**：否则会话无法保存
4. **查看日志**：开发时设置 `LOG_LEVEL=debug`

---

## 🎉 成功！

你已经成功运行了 SPIRIT 的对话功能！

**接下来可以**：
- 集成到前端应用
- 自定义意图处理逻辑
- 调整压缩策略
- 集成真实 LLM

---

**问题反馈**: [GitHub Issues](https://github.com/your-org/delta-terminal/issues)
**文档更新**: 2026-01-03
