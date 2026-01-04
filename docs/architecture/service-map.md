# Delta Terminal 服务架构图

> 最后更新: 2026-01-04 | 版本: 2.0

---

## 一、服务端口分配 (官方)

| 服务                                    | 端口 | 技术栈     | 状态    | 描述                      |
| --------------------------------------- | ---- | ---------- | ------- | ------------------------- |
| **frontend/web-app**                    | 3000 | Next.js 15 | ✅ 活跃 | 主前端应用                |
| **backend/auth-service**                | 3001 | Fastify 5  | ✅ 活跃 | 用户认证 (JWT, OAuth)     |
| **backend/strategy-service**            | 3002 | Fastify 5  | ✅ 活跃 | 策略管理 + Spirit 实时    |
| **backend/user-service**                | 3003 | Fastify 4  | ⚠️ 闲置 | 用户资料管理              |
| **backend/api-gateway**                 | 4000 | Fastify 4  | ⚠️ 闲置 | API 网关 (未启用)         |
| **backend/ai-orchestrator**             | 4010 | Fastify 5  | ✅ 活跃 | AI 服务编排               |
| **backend/spirit-service**              | 3010 | Fastify 5  | ❌ 废弃 | 功能已在 strategy-service |
| **ai-engine/nlp-processor**             | 8001 | FastAPI    | ✅ 活跃 | NLP 处理 + Insight 生成   |
| **ai-engine/signal-analyzer**           | 8002 | FastAPI    | ⚠️ 闲置 | 信号分析                  |
| **ai-engine/strategy-generator**        | 8003 | FastAPI    | ⚠️ 闲置 | 策略生成                  |
| **data-pipeline/backtest-engine**       | 8010 | FastAPI    | ✅ 活跃 | 回测引擎                  |
| **data-pipeline/market-data-collector** | 8011 | FastAPI    | ⚠️ 闲置 | 市场数据采集              |
| **trading-engine/order-executor**       | 8020 | FastAPI    | ⚠️ 闲置 | 订单执行                  |
| **trading-engine/exchange-connector**   | 8021 | FastAPI    | ⚠️ 闲置 | 交易所连接器              |
| **trading-engine/risk-manager**         | 8022 | FastAPI    | ⚠️ 闲置 | 风险管理                  |

---

## 二、前端调用关系 (实际使用)

```
┌─────────────────────────────────────────────────────────────────────┐
│                         frontend/web-app                            │
│                           (localhost:3000)                          │
└─────────────────────────────────────────────────────────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        │                           │                           │
        ▼                           ▼                           ▼
┌───────────────┐         ┌─────────────────┐         ┌─────────────────┐
│ lib/api.ts    │         │ lib/spiritClient│         │ /api/* Routes   │
│               │         │                 │         │ (Next.js)       │
└───────┬───────┘         └────────┬────────┘         └────────┬────────┘
        │                          │                           │
        ▼                          ▼                           │
┌───────────────┐         ┌─────────────────┐                  │
│ auth-service  │         │ strategy-service│                  │
│ :3001         │         │ :3002           │                  │
│               │         │ + Spirit WS     │                  │
└───────────────┘         └─────────────────┘                  │
                                                               │
        ┌──────────────────────────────────────────────────────┘
        │
        ├─────────────────┐
        │                 │
        ▼                 ▼
┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌───────────────┐
│ /api/ai/*     │ │ /api/market/* │ │ /api/backtest │ │ /api/spirit/* │
│               │ │               │ │               │ │               │
└───────┬───────┘ └───────┬───────┘ └───────┬───────┘ └───────┬───────┘
        │                 │                 │                 │
        ▼                 ▼                 ▼                 ▼
┌───────────────┐ ┌───────────────┐ ┌───────────────┐ ┌───────────────┐
│ai-orchestrator│ │ OKX API       │ │backtest-engine│ │nlp-processor  │
│ :4010         │ │ (外部)        │ │ :8010         │ │ :8001         │
└───────────────┘ └───────────────┘ └───────────────┘ └───────────────┘
        │                                                     │
        │                                                     │
        ▼                                                     │
┌───────────────┐                                             │
│ OpenRouter    │                                             │
│ (外部 LLM)    │◄────────────────────────────────────────────┘
└───────────────┘
```

---

## 三、前端环境变量映射

| 环境变量                          | 目标服务          | 默认值                  |
| --------------------------------- | ----------------- | ----------------------- |
| `NEXT_PUBLIC_API_URL`             | auth-service      | `http://localhost:3001` |
| `NEXT_PUBLIC_STRATEGY_URL`        | strategy-service  | `http://localhost:3002` |
| `NEXT_PUBLIC_AI_ORCHESTRATOR_URL` | ai-orchestrator   | `http://localhost:4010` |
| `NLP_PROCESSOR_URL`               | nlp-processor     | `http://localhost:8001` |
| `BACKTEST_ENGINE_URL`             | backtest-engine   | `http://localhost:8010` |
| `OPENROUTER_API_KEY`              | OpenRouter (外部) | -                       |

---

## 四、服务状态说明

### ✅ 活跃 (Active)

正在被前端使用，代码已实现并测试。

### ⚠️ 闲置 (Idle)

代码已实现但未被前端集成。可能是：

- 计划中但未启用
- 功能在其他服务中临时实现
- 等待业务需求激活

### ❌ 废弃 (Deprecated)

不再使用，功能已迁移到其他服务。

---

## 五、架构决策记录 (ADR)

### ADR-001: Spirit 功能整合

**日期**: 2026-01-04  
**状态**: 已决定  
**决策**: Spirit 实时 AI 功能整合到 strategy-service，spirit-service 标记为废弃。  
**原因**: 减少服务数量，简化部署；strategy-service 已有相关依赖和路由。

### ADR-002: 直连模式 vs API Gateway

**日期**: 2026-01-04  
**状态**: 已决定  
**决策**: 前端直接连接后端服务，暂不启用 api-gateway。  
**原因**: 开发阶段简化架构；生产环境可考虑启用 API Gateway 做认证和限流。

### ADR-003: 前端 API Routes 代理模式

**日期**: 2026-01-04  
**状态**: 已决定  
**决策**: 使用 Next.js API Routes 作为 BFF (Backend for Frontend)。  
**原因**: 隐藏 API Keys、统一错误处理、简化 CORS。

---

## 六、未来规划

1. **Phase 1 (当前)**: 直连模式，最小可用架构
2. **Phase 2**: 启用 api-gateway，统一认证和限流
3. **Phase 3**: 整合 trading-engine 模块，实现真实交易
4. **Phase 4**: 微服务拆分，Kubernetes 部署

---

**维护者**: Delta Terminal 架构团队  
**最后更新**: 2026-01-04
