# AI Orchestrator

> [← 返回根目录](../../CLAUDE.md) | [← 后端服务](../CLAUDE.md)

## 模块信息

| 属性         | 值                                         |
| ------------ | ------------------------------------------ |
| **模块路径** | `backend/ai-orchestrator`                  |
| **技术栈**   | Fastify 5, TypeScript, OpenRouter API, SSE |
| **端口**     | 4010 (开发环境)                            |
| **入口文件** | `src/app.ts`                               |
| **状态**     | 🚧 开发中                                  |

---

## 职责与边界

AI Orchestrator 是 Delta Terminal Intelligence Layer 的**核心编排服务**，负责：

1. **AI 模型路由** - 智能选择最优模型 (Claude, GPT-4, 等)
2. **流式对话** - SSE 实时响应流
3. **配额管理** - 用户 AI 使用量追踪
4. **技能执行** - AI 技能调度与执行
5. **上下文管理** - 对话历史与上下文压缩

---

## 目录结构

```
src/
├── app.ts                # Fastify 应用入口
├── middleware/           # 中间件 (待实现)
├── routes/
│   └── index.ts          # 路由注册
├── services/
│   ├── ai/
│   │   ├── openrouter.ts # OpenRouter 客户端
│   │   ├── anthropic.ts  # Anthropic 客户端
│   │   └── router.ts     # 模型路由器
│   ├── quota/            # 配额服务
│   └── skill/            # 技能服务
├── skills/
│   └── index.ts          # 技能注册
├── types/
│   └── index.ts          # 类型定义
└── utils/                # 工具函数
```

---

## API 接口

| 方法   | 路径                                 | 描述           |
| ------ | ------------------------------------ | -------------- |
| POST   | `/api/ai/chat`                       | 非流式对话     |
| POST   | `/api/ai/chat/stream`                | 流式对话 (SSE) |
| GET    | `/api/ai/status`                     | 用户 AI 状态   |
| GET    | `/api/ai/config`                     | AI 配置信息    |
| GET    | `/api/ai/skills`                     | 可用技能列表   |
| POST   | `/api/ai/skills/:id/execute`         | 执行指定技能   |
| GET    | `/api/ai/health`                     | 健康检查       |
| GET    | `/api/ai/conversations`              | 获取会话列表   |
| POST   | `/api/ai/conversations`              | 创建新会话     |
| GET    | `/api/ai/conversations/:id`          | 获取会话详情   |
| DELETE | `/api/ai/conversations/:id`          | 删除会话       |
| GET    | `/api/ai/conversations/:id/messages` | 获取消息历史   |
| POST   | `/api/ai/conversations/:id/messages` | 添加消息       |

---

## 核心组件

### 模型路由器 (Model Router)

根据任务类型智能选择模型：

```typescript
interface ModelRouter {
  // 根据任务选择模型
  selectModel(task: TaskType): ModelConfig

  // 可用模型列表
  getAvailableModels(): ModelInfo[]

  // 模型健康检查
  checkModelHealth(modelId: string): Promise<boolean>
}
```

### 支持的模型

| 模型              | 提供商    | 用途               |
| ----------------- | --------- | ------------------ |
| Claude 3.5 Sonnet | Anthropic | 策略生成、代码分析 |
| Claude 3.5 Haiku  | Anthropic | 快速响应、简单任务 |
| GPT-4 Turbo       | OpenAI    | 备选模型           |
| Gemini Pro        | Google    | 备选模型           |

### 技能系统 (Skills)

```typescript
interface Skill {
  id: string
  name: string
  description: string
  parameters: SkillParameter[]
  execute(params: Record<string, any>): Promise<SkillResult>
}
```

---

## 依赖关系

### 上游依赖

- OpenRouter API - 模型网关
- Anthropic API - Claude 模型
- Redis - 配额存储

### 下游依赖

- `ai-engine/nlp-processor` - NLP 处理
- `ai-engine/strategy-generator` - 策略生成
- `backend/spirit-service` - Spirit 引擎

### 共享模块

- `@delta/common-types` - AI 相关类型
- `@delta/config` - 服务配置

---

## 配置

### 环境变量

```bash
# 服务配置
PORT=4010
HOST=0.0.0.0
NODE_ENV=development

# AI API Keys
OPENROUTER_API_KEY=sk-or-v1-xxx
ANTHROPIC_API_KEY=sk-ant-xxx

# 速率限制
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW_MS=60000

# 日志
LOG_LEVEL=info
```

---

## 运行方式

```bash
# 开发模式
pnpm dev --filter=@delta/ai-orchestrator

# 构建
pnpm build --filter=@delta/ai-orchestrator

# 生产运行
pnpm start --filter=@delta/ai-orchestrator
```

---

## 测试

```bash
# 单元测试
pnpm test --filter=@delta/ai-orchestrator

# 集成测试
pnpm test:integration --filter=@delta/ai-orchestrator
```

---

## SSE 流式响应格式

```typescript
// 流式事件类型
interface StreamEvent {
  type: 'text' | 'thinking' | 'tool_use' | 'done' | 'error';
  data: string | object;
  timestamp: number;
}

// 示例
event: text
data: {"content": "让我分析一下..."}

event: thinking
data: {"thought": "用户想要创建一个网格策略"}

event: done
data: {"usage": {"input_tokens": 100, "output_tokens": 200}}
```

---

## 模型 Fallback 机制

已实现自动 fallback 功能，当主模型调用失败时自动切换到备选模型：

```typescript
// src/services/llm.ts
interface FallbackConfig {
  primaryModel: string // 主模型
  fallbackModels: string[] // 备选模型列表
  maxRetries: number // 每个模型最大重试次数
  retryDelayMs: number // 重试延迟
}

// 使用方式
const result = await llmProxyWithFallback.chatWithFallback(request, {
  primaryModel: 'claude-3-5-sonnet',
  fallbackModels: ['gpt-4-turbo', 'claude-3-haiku'],
  maxRetries: 1,
  retryDelayMs: 500,
})
```

**特性**:

- 自动尝试备选模型直到成功
- 支持流式和非流式调用
- 返回实际使用的模型信息
- 流式模式发送 `fallback` 事件通知切换

---

## 待完善

- [ ] 多模型负载均衡
- [ ] 技能市场
- [x] ~~上下文窗口优化~~ ✅ 已完成 (ConversationService)
- [x] ~~模型 fallback 机制~~ ✅ 已完成
- [x] ~~JWT 解析完善~~ ✅ 已完成
- [x] ~~配额持久化到 Supabase~~ ✅ 已完成
- [x] ~~多轮对话上下文管理~~ ✅ 已完成

### JWT 认证模块

统一的 JWT 认证服务 (`src/services/auth.ts`)：

```typescript
import { getUserId, extractUserContext, authPreHandler } from '../services/auth.js'

const userId = getUserId(request)
const context = extractUserContext(request)
fastify.get('/protected', { preHandler: authPreHandler(true) }, handler)
```

### 配额持久化

混合存储架构 (`src/services/quota.ts`)：

| 层级 | 存储     | 用途       |
| ---- | -------- | ---------- |
| L1   | 本地 Map | 进程内缓存 |
| L2   | Redis    | 跨进程缓存 |
| L3   | Supabase | 持久化存储 |

环境变量：

```bash
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

数据库表：`user_ai_usage`, `ai_usage_history`

### 多轮对话上下文管理

服务端会话历史存储 (`src/services/conversation.ts`)：

| 层级 | 存储     | TTL     | 用途              |
| ---- | -------- | ------- | ----------------- |
| L1   | 本地 Map | -       | 进程内缓存        |
| L2   | Redis    | 24 小时 | 跨进程共享        |
| L3   | Supabase | 永久    | 持久化存储 + 历史 |

**API 端点**：

| 方法   | 路径                                 | 描述         |
| ------ | ------------------------------------ | ------------ |
| GET    | `/api/ai/conversations`              | 获取会话列表 |
| POST   | `/api/ai/conversations`              | 创建新会话   |
| GET    | `/api/ai/conversations/:id`          | 获取会话详情 |
| DELETE | `/api/ai/conversations/:id`          | 删除会话     |
| GET    | `/api/ai/conversations/:id/messages` | 获取消息历史 |
| POST   | `/api/ai/conversations/:id/messages` | 添加消息     |

**特性**：

- 自动上下文压缩 (超过 token 限制时)
- 会话摘要生成
- Token 计数与限制
- 消息历史分页

数据库表：`conversations`, `conversation_messages`

---

**最后更新**: 2026-01-04
