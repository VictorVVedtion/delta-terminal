# Backend Services

> [← 返回根目录](../CLAUDE.md)

## 概述

`backend/` 目录包含 Delta Terminal 的所有后端服务，采用微服务架构，基于 Node.js + Fastify 构建。

---

## 服务列表

| 服务                                             | 端口 | 职责                                | 状态      |
| ------------------------------------------------ | ---- | ----------------------------------- | --------- |
| [api-gateway](./api-gateway/CLAUDE.md)           | 3001 | API 网关、路由、认证、限流          | ✅ 已完成 |
| [auth-service](./auth-service/CLAUDE.md)         | 4001 | 用户认证、JWT 管理、OAuth           | ✅ 已完成 |
| [user-service](./user-service/CLAUDE.md)         | 4002 | 用户资料管理、设置、API 密钥        | ✅ 已完成 |
| [strategy-service](./strategy-service/CLAUDE.md) | 4003 | 策略 CRUD、版本管理、执行记录       | ✅ 已完成 |
| [ai-orchestrator](./ai-orchestrator/CLAUDE.md)   | 4010 | AI 服务编排、模型路由、配额管理     | 🚧 开发中 |
| [spirit-service](./spirit-service/CLAUDE.md)     | 4004 | SPIRIT 实时 AI 引擎、SSE、WebSocket | 🚧 开发中 |

---

## 技术栈

- **框架**: Fastify 4/5
- **语言**: TypeScript 5.3
- **数据库**: PostgreSQL (Supabase)
- **ORM**: Prisma 6
- **缓存**: Redis 7
- **消息队列**: BullMQ
- **文档**: Swagger/OpenAPI

---

## 服务端口规范

```
3000-3999: Frontend & API Gateway
4000-4999: Backend Services (Node.js)
```

---

## 运行方式

```bash
# 启动所有后端服务
pnpm dev --filter="./backend/*"

# 启动特定服务
pnpm dev --filter=@delta/api-gateway
pnpm dev --filter=@delta/auth-service
pnpm dev --filter=@delta/strategy-service

# 构建
pnpm build --filter="./backend/*"
```

---

## 服务间通信

```mermaid
graph LR
    A[API Gateway] --> B[Auth Service]
    A --> C[User Service]
    A --> D[Strategy Service]
    A --> E[AI Orchestrator]
    E --> F[Spirit Service]
```

---

**最后更新**: 2025-12-31
