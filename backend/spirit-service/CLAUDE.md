# Spirit Service

> [← 返回根目录](../../CLAUDE.md) | [← 后端服务](../CLAUDE.md)

## ⚠️ 状态: DEPRECATED

> **此服务已废弃**。Spirit 功能已整合到 `backend/strategy-service` 中。前端 `spiritClient.ts`
> 连接的是 strategy-service (端口 3002)，而非此服务。
>
> **保留原因**: 参考实现 + 未来可能独立扩展 **废弃日期**: 2026-01-04

## 模块信息

| 属性         | 值                                           |
| ------------ | -------------------------------------------- |
| **模块路径** | `backend/spirit-service`                     |
| **技术栈**   | Fastify 5, TypeScript, WebSocket, SSE, Redis |
| **端口**     | 3010 (未使用)                                |
| **入口文件** | `src/index.ts`                               |
| **状态**     | ⚠️ DEPRECATED (功能已在 strategy-service)    |

---

## 职责与边界

Spirit Service 是 Delta Terminal 的**实时 AI 引擎服务**，负责：

1. **SSE 长连接管理** - 服务器推送事件流，支持流式 AI 响应
2. **WebSocket 实时通信** - 双向实时数据传输
3. **Spirit Daemon 守护进程** - 后台 AI 任务调度与执行
4. **流式思考链** - 实时展示 AI 推理过程（ReasoningNode/ReasoningChain）
5. **上下文感知** - 基于用户偏好和历史的个性化建议

---

## 目录结构

```
src/
├── index.ts              # 服务入口
├── app.ts                # Fastify 应用配置
├── config/
│   └── index.ts          # 配置管理
├── routes/
│   └── spirit.ts         # Spirit API 路由
└── services/
    ├── daemon.ts         # Spirit Daemon 守护进程
    ├── emitter.ts        # 事件发射器
    ├── engine.ts         # AI 引擎核心
    ├── llm_proxy.ts      # LLM 代理服务
    └── queue.ts          # 任务队列
```

---

## API 接口

### HTTP 端点

| 方法 | 路径      | 描述                   |
| ---- | --------- | ---------------------- |
| GET  | `/health` | 健康检查               |
| GET  | `/ready`  | 就绪检查 (Daemon 状态) |

### WebSocket 端点

| 路径                | 描述                      |
| ------------------- | ------------------------- |
| `/api/v1/spirit/ws` | Spirit 实时通信 WebSocket |

### SSE 端点

| 路径                    | 描述                |
| ----------------------- | ------------------- |
| `/api/v1/spirit/stream` | Spirit 流式响应 SSE |

---

## 核心组件

### Spirit Daemon

守护进程负责：

- 后台 AI 任务调度
- 心跳检测与连接保活
- 任务队列管理
- 优雅启动与关闭

```typescript
// 生命周期钩子
app.addHook('onReady', async () => {
  await daemon.start()
})

app.addHook('onClose', async () => {
  await daemon.shutdown()
})
```

---

## 依赖关系

### 上游依赖

- `ai-engine/nlp-processor` - NLP 处理与 InsightData 生成
- `backend/ai-orchestrator` - AI 模型路由与调度

### 下游依赖

- `frontend/web-app` - 前端 SSE 客户端
- Redis - 消息队列与状态缓存

### 共享模块

- `@delta/common-types` - Spirit 类型定义
- `@delta/config` - 服务配置

---

## 配置

### 环境变量

```bash
# 服务配置
PORT=4004
HOST=0.0.0.0
NODE_ENV=development

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# CORS
CORS_ORIGIN=http://localhost:3000

# 日志
LOG_LEVEL=info
```

---

## 运行方式

```bash
# 开发模式
pnpm dev --filter=@delta/spirit-service

# 构建
pnpm build --filter=@delta/spirit-service

# 生产运行
pnpm start --filter=@delta/spirit-service
```

---

## 测试

```bash
# 单元测试
pnpm test --filter=@delta/spirit-service

# 集成测试 (SSE 流)
pnpm test:integration --filter=@delta/spirit-service
```

---

## 待完善

- [x] SSE 连接稳定性优化 ✅ (2026-01-03)
- [ ] 断线重连机制 (客户端实现)
- [ ] 多轮对话上下文管理
- [x] 心跳超时处理 ✅ (2026-01-03)
- [x] 并发连接限制 ✅ (2026-01-03)
- [x] 对接真实 LLM API ✅ (2026-01-03)

### 已实现的增强功能

**WebSocket 稳定性增强** (2026-01-03):

- 心跳超时处理：服务端每 30 秒发送 ping，60 秒无响应自动断开
- 并发连接限制：最大 100 个并发 WebSocket 连接
- 客户端心跳响应：处理 ping/pong 消息
- 连接统计 API：`GET /api/v1/spirit/connections`

**LLM 集成** (2026-01-03):

- OpenRouter API 集成：`src/services/llm_proxy.ts`
- 支持模型：Claude 3.5 Sonnet (可配置)
- 自动 Fallback：API 不可用时回退到模拟分析
- 配置：`OPENROUTER_API_KEY` 环境变量

```typescript
// llm_proxy.ts - 信号分析流程
if (this.apiUrl && this.apiKey) {
  return this.callRealLLM(signal) // 调用 OpenRouter API
}
return this.simulateAnalysis(signal) // 降级到模拟
```

---

**最后更新**: 2026-01-03
