# 策略管理 PRD

> **模块代号**: Module-B | **版本**: 1.0 | **更新日期**: 2026-01-05 **负责团队**: Backend Team |
> **Phase**: 2 - PRD Generation

---

## 1. 模块概述

### 1.1 业务目标

策略管理模块是 Delta Terminal 的策略生命周期管理中心，负责策略的创建、存储、版本控制、部署和归档。

### 1.2 核心功能

- **CRUD 操作**: 策略的增删改查
- **版本控制**: 历史版本追踪与回滚
- **状态管理**: 策略生命周期状态流转
- **策略类型**: 条件单、DCA、网格交易等

### 1.3 策略生命周期

```
Draft → Backtesting → Paper → Live-Guard → Live-Full → Archived
  ↑                     ↓
  └─────── Paused ←─────┘
```

---

## 2. 需求清单

### 2.1 功能需求

| ID      | 需求描述                      | 优先级 | 状态        | 来源                         |
| ------- | ----------------------------- | ------ | ----------- | ---------------------------- |
| FR-B001 | 策略 CRUD 基础操作            | P0     | ✅ 已实现   | features.md:819-825          |
| FR-B002 | 策略删除 (软删除 + 回收站)    | P0     | ✅ 已实现   | features.md:826-860          |
| FR-B003 | 策略归档功能                  | P0     | ✅ 已实现   | features.md:864-878          |
| FR-B004 | 策略版本历史 (保留 50 个版本) | P0     | ✅ 已实现   | features.md:882-897          |
| FR-B005 | 版本对比功能                  | P0     | ✅ 已实现   | features.md:893              |
| FR-B006 | 回退到历史版本                | P0     | ✅ 已实现   | features.md:894              |
| FR-B007 | 创建版本快照                  | P1     | ⚠️ TODO     | VersionHistoryCanvas.tsx:274 |
| FR-B008 | 条件单策略 (价格/指标触发)    | P0     | ✅ 已实现   | features.md:600-638          |
| FR-B009 | 定投 (DCA) 策略               | P1     | ⚠️ 待实现   | features.md:642-674          |
| FR-B010 | 网格交易策略                  | P1     | ⚠️ 待实现   | features.md:678-715          |
| FR-B011 | 追踪止损                      | P1     | ⚠️ 待实现   | features.md:1049-1080        |
| FR-B012 | 多因子策略构建                | P1     | ⚠️ 部分实现 | features.md:900-954          |
| FR-B013 | 多交易对策略                  | P1     | ⚠️ 待实现   | features.md:957-1012         |

### 2.2 策略状态

| 状态        | 说明         | 允许操作         |
| ----------- | ------------ | ---------------- |
| draft       | 草稿         | 编辑、删除、回测 |
| backtesting | 回测中       | 取消             |
| paper       | 模拟运行     | 暂停、编辑、升级 |
| live-guard  | 实盘(保守)   | 暂停、降级       |
| live-full   | 实盘(全自动) | 暂停、降级       |
| paused      | 已暂停       | 恢复、编辑、归档 |
| archived    | 已归档       | 恢复、删除       |

---

## 3. 功能详情

### 3.1 策略 CRUD

#### 创建策略

```typescript
interface CreateStrategyRequest {
  name: string
  description?: string
  symbol: string // 交易对
  exchange: string // 交易所
  type: StrategyType // conditional | dca | grid | custom
  config: StrategyConfig
  riskManagement: RiskConfig
}

interface StrategyConfig {
  triggers: Trigger[]
  actions: Action[]
  conditions?: Condition[]
}
```

#### 策略类型

| 类型        | 说明                      | 状态      |
| ----------- | ------------------------- | --------- |
| conditional | 条件单 - 价格/指标触发    | ✅ 已实现 |
| dca         | 定投策略 - 固定周期买入   | ⚠️ 待实现 |
| grid        | 网格交易 - 区间内网格买卖 | ⚠️ 待实现 |
| custom      | 自定义策略 - AI 生成      | ✅ 已实现 |

### 3.2 版本控制

#### 版本历史

- **保留数量**: 50 个版本
- **自动保存**: 每次修改自动创建版本
- **手动快照**: 用户可创建命名快照

#### 版本对比

```typescript
interface VersionDiff {
  versionA: string
  versionB: string
  changes: {
    field: string
    oldValue: any
    newValue: any
  }[]
}
```

#### 回滚机制

- 支持回滚到任意历史版本
- 回滚操作本身创建新版本
- 不删除回滚点之后的版本

### 3.3 策略部署

#### 部署流程

```mermaid
stateDiagram-v2
    [*] --> Draft: 创建
    Draft --> Backtesting: 开始回测
    Backtesting --> Draft: 回测完成
    Draft --> Paper: 部署模拟
    Paper --> LiveGuard: 升级实盘
    LiveGuard --> LiveFull: 全自动

    Paper --> Paused: 暂停
    LiveGuard --> Paused: 暂停
    LiveFull --> Paused: 暂停

    Paused --> Paper: 恢复模拟
    Paused --> LiveGuard: 恢复实盘

    Draft --> Archived: 归档
    Paused --> Archived: 归档
    Archived --> Draft: 恢复
```

#### 部署前检查

| 检查项   | Draft→Paper | Paper→Live   |
| -------- | ----------- | ------------ |
| 止损设置 | 建议        | 必须         |
| 回测通过 | 建议        | 建议         |
| 风险评估 | 可选        | 必须         |
| 用户确认 | 是          | 是(二次确认) |

---

## 4. 技术实现

### 4.1 数据模型

```prisma
model Strategy {
  id            String         @id @default(uuid())
  userId        String
  name          String
  description   String?
  symbol        String
  exchange      String
  type          StrategyType
  status        StrategyStatus @default(DRAFT)
  config        Json
  riskConfig    Json
  currentVersion Int           @default(1)
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt
  deletedAt     DateTime?

  versions      StrategyVersion[]
  executions    Execution[]

  @@index([userId, status])
}

model StrategyVersion {
  id          String   @id @default(uuid())
  strategyId  String
  version     Int
  config      Json
  riskConfig  Json
  snapshot    String?  // 命名快照
  createdAt   DateTime @default(now())

  strategy    Strategy @relation(fields: [strategyId], references: [id])

  @@unique([strategyId, version])
}
```

### 4.2 代码映射

| 层级           | 模块           | 代码路径                                                    |
| -------------- | -------------- | ----------------------------------------------------------- |
| **前端页面**   | 策略列表       | `src/app/strategies/page.tsx`                               |
|                | 策略详情       | `src/app/strategies/[id]/page.tsx`                          |
| **前端组件**   | 策略卡片       | `src/components/strategy/StrategyCard.tsx`                  |
|                | 部署画布       | `src/components/canvas/DeployCanvas.tsx`                    |
|                | 版本历史       | `src/components/canvas/VersionHistoryCanvas.tsx`            |
| **前端 Store** | Strategy Store | `src/store/strategy.ts`                                     |
| **后端服务**   | 策略服务       | `backend/strategy-service/src/routes/strategies.ts`         |
|                | 策略逻辑       | `backend/strategy-service/src/services/strategy.service.ts` |
| **数据库**     | Prisma Schema  | `backend/strategy-service/prisma/schema.prisma`             |

### 4.3 API 接口

#### GET /api/strategies

```typescript
// Query params
interface StrategyListQuery {
  status?: StrategyStatus
  type?: StrategyType
  page?: number
  limit?: number
}

// Response
interface StrategyListResponse {
  strategies: Strategy[]
  total: number
  page: number
  totalPages: number
}
```

#### POST /api/strategies

```typescript
// Request
interface CreateStrategyRequest {
  name: string
  symbol: string
  exchange: string
  type: StrategyType
  config: StrategyConfig
  riskManagement: RiskConfig
}

// Response
interface Strategy {
  id: string
  name: string
  status: StrategyStatus
  // ...
}
```

#### PUT /api/strategies/:id/deploy

```typescript
// Request
interface DeployRequest {
  targetStatus: 'paper' | 'live-guard' | 'live-full'
  confirmRisk?: boolean
}

// Response
interface DeployResponse {
  success: boolean
  strategy: Strategy
  warnings?: string[]
}
```

---

## 5. 验收标准

### 5.1 功能验收

| 场景     | 验收标准         | 测试方法     |
| -------- | ---------------- | ------------ |
| 策略创建 | 所有必填字段验证 | 单元测试     |
| 版本控制 | 保留 50 个版本   | 集成测试     |
| 状态流转 | 符合状态机规则   | 状态机测试   |
| 软删除   | 30 天后自动清理  | 定时任务测试 |

### 5.2 性能验收

| 指标         | 目标    | 测试方法 |
| ------------ | ------- | -------- |
| 策略列表加载 | < 200ms | API 测试 |
| 版本对比     | < 500ms | API 测试 |
| 策略部署     | < 1s    | E2E 测试 |

---

## 6. 依赖关系

### 6.1 上游依赖

| 依赖         | 说明     | 重要程度 |
| ------------ | -------- | -------- |
| Auth Service | 用户认证 | 核心     |
| AI Chat      | 策略来源 | 高       |
| Database     | 数据存储 | 核心     |

### 6.2 下游影响

| 影响模块 | 说明         |
| -------- | ------------ |
| 回测引擎 | 提供策略配置 |
| 模拟盘   | 策略执行     |
| 实盘交易 | 策略执行     |
| 风险管理 | 策略风险评估 |

---

## 7. 待办事项

### 7.1 P0 待完成

- [x] 基础 CRUD ✅
- [x] 版本控制 ✅
- [x] 状态管理 ✅

### 7.2 P1 待完成

- [ ] FR-B007: 创建版本快照
- [ ] FR-B009: DCA 定投策略
- [ ] FR-B010: 网格交易策略
- [ ] FR-B011: 追踪止损
- [ ] FR-B013: 多交易对策略

### 7.3 Post-MVP

- [ ] 策略市场（分享/订阅）
- [ ] 策略模板库
- [ ] 策略组合管理

---

## 8. 变更记录

| 日期       | 版本 | 变更内容                          | 作者                     |
| ---------- | ---- | --------------------------------- | ------------------------ |
| 2026-01-05 | 1.0  | 初始版本，整合自 Phase 1 需求清单 | Product Doc Orchestrator |

---

**文档生成者**: Product Doc Orchestrator **数据来源**: requirements-inventory.md, features.md,
mvp-core.md
