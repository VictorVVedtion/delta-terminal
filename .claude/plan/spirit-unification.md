# Spirit 架构统一实施计划

## 一、目标定义

### 主要目标
将 Delta Terminal 项目中的两个 Spirit 实现统一为单一实现，删除独立的 `backend/spirit-service/` 微服务，保留 `backend/strategy-service/src/services/spirit/` 作为唯一实现。

### 预期收益
1. **减少代码重复**: 消除两套功能重叠的代码
2. **简化部署**: 减少一个需要独立部署的微服务
3. **统一维护**: 所有 Spirit 功能集中在一处维护
4. **降低复杂度**: 减少服务间通信和端口占用

---

## 二、当前状态分析

### 2.1 Spirit-Service 独立微服务

**路径**: `backend/spirit-service/`

**端口**: 3010 (配置中定义，但实际未使用)

**状态**: 已标记为 DEPRECATED (见 CLAUDE.md)

**文件结构**:
```
backend/spirit-service/
├── src/
│   ├── index.ts              # 服务入口
│   ├── app.ts                # Fastify 应用配置
│   ├── config/
│   │   └── index.ts          # 配置管理 (Zod schema)
│   ├── routes/
│   │   └── spirit.ts         # Spirit API 路由 (WebSocket 为主)
│   └── services/
│       ├── daemon.ts         # Spirit Daemon 守护进程
│       ├── emitter.ts        # Redis Pub/Sub 事件发布器
│       ├── engine.ts         # 规则评估引擎
│       ├── llm_proxy.ts      # LLM 代理 (支持 OpenRouter)
│       └── queue.ts          # BullMQ 任务队列
├── package.json              # @delta/spirit-service
└── CLAUDE.md                 # 已标记 DEPRECATED
```

**核心功能**:
- WebSocket 实时通信 (`/api/v1/spirit/ws`)
- 心跳超时处理 (30s ping, 60s timeout)
- 并发连接限制 (100 max)
- Redis Pub/Sub 事件广播
- BullMQ 任务调度
- OpenRouter LLM 集成 (配置: `OPENROUTER_API_KEY`)

### 2.2 Strategy-Service 内嵌 Spirit 模块

**路径**: `backend/strategy-service/src/services/spirit/`

**端口**: 3002 (strategy-service 端口)

**状态**: 活跃使用中

**文件结构**:
```
backend/strategy-service/src/services/spirit/
├── daemon.ts                 # Spirit Daemon
├── emitter.ts                # 事件发布器 + SSE 连接管理
├── engine.ts                 # 规则引擎 + 对话管理
├── llm_proxy.ts              # LLM 代理 (仅模拟)
├── queue.ts                  # BullMQ 队列
├── context-manager.ts        # 会话上下文管理 ★ 独有
├── dialogue-manager.ts       # 对话状态机 ★ 独有
├── __tests__/                # 测试文件
├── README.md                 # 文档
├── QUICKSTART.md             # 快速入门
└── USAGE_EXAMPLES.md         # 使用示例
```

**核心功能**:
- SSE 实时事件流 (`/api/v1/spirit/stream`)
- Redis Pub/Sub 事件广播
- BullMQ 任务调度
- **会话上下文管理** (context-manager.ts) - 独有
- **对话状态机** (dialogue-manager.ts) - 独有
- 对话 API (`/api/v1/spirit/message`)
- 会话恢复 (`/api/v1/spirit/session/:id/resume`)

---

## 三、功能对比表

| 功能模块 | spirit-service | strategy-service/spirit | 差异分析 |
|---------|----------------|------------------------|---------|
| **实时通信** | WebSocket (`/ws`) | SSE (`/stream`) | 协议不同，SSE 更简单 |
| **心跳机制** | 服务端 ping/pong | 心跳定时器 | 都实现了，strategy 更完善 |
| **连接限制** | 100 max | 无硬限制 | 需迁移限制功能 |
| **Redis Pub/Sub** | ✅ | ✅ | 相同 |
| **BullMQ 队列** | ✅ 完整 | ✅ 基础 | spirit-service 更完整 |
| **规则引擎** | 5 条规则 | 3 条规则 | spirit-service 更丰富 |
| **LLM 代理** | OpenRouter 集成 | 仅模拟 | 需迁移 OpenRouter |
| **上下文管理** | ❌ | ✅ (context-manager) | strategy 独有 |
| **对话状态机** | ❌ | ✅ (dialogue-manager) | strategy 独有 |
| **对话 API** | ❌ | ✅ (/message, /session) | strategy 独有 |
| **测试覆盖** | ❌ | ✅ (__tests__) | strategy 更完善 |
| **文档** | CLAUDE.md | 3 个 MD 文件 | strategy 更完善 |
| **配置管理** | Zod schema 验证 | 简单对象 | spirit-service 更严格 |

---

## 四、前端依赖分析

### 4.1 前端 Spirit 客户端

**主要客户端文件**:

| 文件 | 用途 | 连接目标 |
|------|------|---------|
| `spiritClient.ts` | WebSocket 客户端 | strategy-service:3002 |
| `spiritSSE.ts` | SSE 客户端 | localhost:4003 (旧配置) |
| `spiritRealtime.ts` | Supabase Realtime | Supabase |

**分析**:
- `spiritClient.ts` 已经连接到 strategy-service (端口 3002)
- `spiritSSE.ts` 仍指向旧端口 4003，需要更新
- `spiritRealtime.ts` 使用 Supabase Realtime，独立于后端服务

### 4.2 环境变量依赖

```typescript
// spiritClient.ts
NEXT_PUBLIC_STRATEGY_URL = 'http://localhost:3002'

// spiritSSE.ts
NEXT_PUBLIC_SPIRIT_SSE_URL = 'http://localhost:4003/api/v1/spirit/stream'
```

---

## 五、详细实施计划

### 阶段 1: 功能迁移 (确保无功能丢失)

#### 1.1 迁移 LLM Proxy (OpenRouter 集成)

**目标**: 将 spirit-service 的 OpenRouter API 集成迁移到 strategy-service

**源文件**: `backend/spirit-service/src/services/llm_proxy.ts`
**目标文件**: `backend/strategy-service/src/services/spirit/llm_proxy.ts`

**需要迁移的功能**:
1. `callRealLLM()` 方法 - OpenRouter API 调用
2. `buildPrompt()` 方法 - Prompt 构建
3. `parseResponse()` 方法 - 响应解析
4. 配置项: `OPENROUTER_API_URL`, `OPENROUTER_API_KEY`, `LLM_MODEL`

#### 1.2 迁移增强的规则引擎

**目标**: 合并两个 engine.ts 的规则集

**源文件**: `backend/spirit-service/src/services/engine.ts`
**目标文件**: `backend/strategy-service/src/services/spirit/engine.ts`

**需要迁移的规则**:
1. MACD 金叉规则 (`macd-golden-cross`)
2. MACD 死叉规则 (`macd-death-cross`)

#### 1.3 迁移配置管理 (Zod 验证)

**目标**: 将 spirit-service 的 Zod 配置验证模式迁移到 strategy-service

**需要添加的配置项**:
```typescript
spirit: {
  heartbeatInterval: number;    // 心跳间隔
  marketScanInterval: number;   // 市场扫描间隔
  eventHistorySize: number;     // 事件历史大小
}

llm: {
  apiUrl: string;               // OpenRouter API URL
  apiKey?: string;              // API Key (可选)
  model: string;                // 模型名称
}
```

#### 1.4 迁移 BullMQ 队列增强

**需要迁移的功能**:
1. `clearRepeatableJobs()` 方法
2. `getQueueStats()` 方法
3. 重试策略配置 (`attempts`, `backoff`)

### 阶段 2: 路由统一

#### 2.1 保留的 API 端点 (strategy-service)

| 端点 | 方法 | 功能 | 来源 |
|------|------|------|------|
| `/api/v1/spirit/status` | GET | 获取状态 | 已有 |
| `/api/v1/spirit/history` | GET | 获取历史 | 已有 |
| `/api/v1/spirit/stream` | GET | SSE 事件流 | 已有 |
| `/api/v1/spirit/connections` | GET | 连接统计 | 已有 |
| `/api/v1/spirit/message` | POST | 发送消息 | 已有 |
| `/api/v1/spirit/session/:id` | GET | 会话统计 | 已有 |
| `/api/v1/spirit/session/:id/resume` | POST | 恢复会话 | 已有 |
| `/api/v1/spirit/signal` | POST | 提交信号 | 需迁移 |
| `/api/v1/spirit/health` | GET | 健康检查 | 需迁移 |

### 阶段 3: 前端更新

#### 3.1 更新 spiritSSE.ts

**文件**: `frontend/web-app/src/lib/spiritSSE.ts`

**变更**:
```typescript
// 旧配置
url: process.env.NEXT_PUBLIC_SPIRIT_SSE_URL || 'http://localhost:4003/api/v1/spirit/stream'

// 新配置
url: process.env.NEXT_PUBLIC_STRATEGY_URL
  ? `${process.env.NEXT_PUBLIC_STRATEGY_URL}/api/v1/spirit/stream`
  : 'http://localhost:3002/api/v1/spirit/stream'
```

### 阶段 4: 配置和部署脚本更新

#### 4.1 更新 CLAUDE.md 文件

需要更新:
1. 根目录 `/CLAUDE.md` - 移除 spirit-service
2. `backend/CLAUDE.md` - 移除 spirit-service (端口 4004)

### 阶段 5: 删除 spirit-service

```bash
rm -rf backend/spirit-service/
```

### 阶段 6: 测试验证

#### 6.1 功能测试清单

| 测试项 | 验证方法 |
|--------|---------|
| SSE 连接 | 前端连接 `/api/v1/spirit/stream` |
| 心跳事件 | 观察 30s 间隔心跳 |
| Redis Pub/Sub | 发布事件检查广播 |
| BullMQ 任务 | 检查定时任务执行 |
| LLM 分析 | 调用 `/api/spirit/analyze` |
| 对话功能 | 调用 `/api/v1/spirit/message` |

---

## 六、风险评估

### 高风险

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| LLM 功能丢失 | AI 分析降级为模拟 | 完整迁移 OpenRouter 集成 |
| WebSocket 兼容性 | 部分前端可能仍期望 WS | 确认所有前端已切换 SSE |

### 中风险

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| 配置遗漏 | 功能异常 | 对比配置项清单 |
| 端口冲突 | 服务启动失败 | 确认 3002 端口唯一使用 |

---

## 七、验收标准

### 功能验收

- [ ] strategy-service 启动正常，Spirit 功能完整
- [ ] 前端 SSE 连接正常，收到心跳事件
- [ ] LLM 分析功能正常 (配置 OpenRouter API Key 时)
- [ ] 对话功能正常 (创建会话、发送消息、恢复会话)
- [ ] BullMQ 定时任务正常执行
- [ ] Redis Pub/Sub 事件广播正常

### 代码验收

- [ ] spirit-service 目录已完全删除
- [ ] 无残留引用指向 spirit-service
- [ ] 所有环境变量已清理
- [ ] 所有文档已更新

---

## 八、实施顺序总结

1. **迁移 LLM Proxy** - 迁移 OpenRouter 集成到 strategy-service
2. **合并规则引擎** - 添加 MACD 相关规则
3. **更新配置** - 添加 Spirit/LLM 配置项
4. **迁移 API 端点** - 添加 `/signal` 和 `/health` 端点
5. **更新前端** - 修复 spiritSSE.ts 端口配置
6. **更新文档** - 更新所有 CLAUDE.md
7. **删除 spirit-service** - 删除整个目录
8. **测试验证** - 执行完整测试流程

---

## Critical Files

实施此计划最关键的文件：

- `backend/strategy-service/src/services/spirit/llm_proxy.ts` - 需要迁移 OpenRouter API 集成
- `backend/strategy-service/src/services/spirit/engine.ts` - 需要合并规则集
- `backend/strategy-service/src/config/index.ts` - 需要添加 Spirit 和 LLM 配置项
- `backend/strategy-service/src/routes/spirit.ts` - 需要添加新端点
- `frontend/web-app/src/lib/spiritSSE.ts` - 需要更新 SSE URL 配置
