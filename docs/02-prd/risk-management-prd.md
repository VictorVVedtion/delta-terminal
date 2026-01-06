# 风险管理 PRD

> **模块代号**: Module-E | **版本**: 1.0 | **更新日期**: 2026-01-05 **负责团队**: Risk Team |
> **Phase**: 2 - PRD Generation

---

## 1. 模块概述

### 1.1 业务目标

风险管理模块是 Delta Terminal 的安全核心，保护用户资金安全，通过多层风控机制防止异常损失。

### 1.2 核心功能

- **止损止盈**: 固定/百分比/追踪止损
- **仓位控制**: 单仓/总仓位限制
- **熔断机制**: 异常检测与自动暂停
- **Kill Switch**: 一键紧急停止
- **策略健康**: 5维度评分与预警

### 1.3 风险控制层次

```
Layer 1: 订单级 - 止损止盈
Layer 2: 策略级 - 仓位限制、熔断
Layer 3: 账户级 - 总风险敞口、Kill Switch
Layer 4: 系统级 - 市场异常监测
```

---

## 2. 需求清单

### 2.1 功能需求

| ID      | 需求描述                          | 优先级 | 状态        | 来源                           |
| ------- | --------------------------------- | ------ | ----------- | ------------------------------ |
| FR-E001 | 固定止损止盈                      | P0     | ✅ 已实现   | features.md:1029-1046          |
| FR-E002 | 仓位限制                          | P0     | ✅ 已实现   | features.md:1084-1124          |
| FR-E003 | 交易限额                          | P1     | ⚠️ 待实现   | features.md:1128-1143          |
| FR-E004 | 市场异常监测                      | P1     | ⚠️ 部分实现 | features.md:1150-1166          |
| FR-E005 | 策略熔断机制                      | P1     | ⚠️ 部分实现 | features.md:1169-1203          |
| FR-E006 | 策略健康评分 (5 维度)             | P1     | ✅ 已实现   | features.md:1206-1260          |
| FR-E007 | 性能衰退检测                      | P1     | ✅ 已实现   | features.md:1283-1312          |
| FR-E008 | 自动诊断报告                      | P1     | ✅ 已实现   | features.md:1315-1354          |
| FR-E009 | Kill Switch 紧急停止              | P0     | ✅ 已实现   | KillSwitch.tsx                 |
| FR-E010 | Kill Switch 调用 API 取消订单     | P0     | ⚠️ TODO     | KillSwitch.tsx:301             |
| FR-E011 | 集成 AgentStore 停止所有 agents   | P0     | ⚠️ TODO     | safety.ts:150                  |
| FR-E012 | 集成 Exchange API 取消所有订单    | P0     | ⚠️ TODO     | safety.ts:151                  |
| FR-E013 | 可选平仓所有持仓                  | P0     | ⚠️ TODO     | safety.ts:152                  |
| FR-E014 | 风险配置更新逻辑                  | P1     | ⚠️ TODO     | limits.py:129                  |
| FR-E015 | 集成紧急行动 API                  | P0     | ⚠️ TODO     | ChatInterface.tsx:1464         |
| FR-E016 | 紧急通知升级处理逻辑              | P1     | ⚠️ TODO     | UrgentNotificationModal.tsx:73 |
| FR-E017 | 从 order store 获取 pendingOrders | P0     | ⚠️ TODO     | KillSwitch.tsx:260             |

### 2.2 安全核心需求 (MVP 阻塞)

| ID      | 需求描述                                                       | 优先级 | 状态                 |
| ------- | -------------------------------------------------------------- | ------ | -------------------- |
| SEC-001 | Trading Environment Modes (sandbox/paper/live-guard/live-full) | P0     | ❌ 未实现            |
| SEC-002 | Docker + gVisor 沙盒部署                                       | P0     | ❌ 未实现            |
| SEC-003 | Trade Approval Policy (strict/smart/threshold/autonomous)      | P0     | ❌ 未实现            |
| SEC-004 | Kill Switch 熔断集成                                           | P0     | ⚠️ UI完成，API待集成 |

---

## 3. 功能详情

### 3.1 止损止盈

#### 止损类型

| 类型     | 说明             | 状态      |
| -------- | ---------------- | --------- |
| 固定价格 | 指定价格触发     | ✅        |
| 百分比   | 相对入场价百分比 | ✅        |
| 追踪止损 | 动态跟踪最高价   | ⚠️ 待实现 |
| 时间止损 | 超时自动平仓     | ⚠️ 待实现 |

#### 配置示例

```typescript
interface StopLossConfig {
  type: 'fixed' | 'percentage' | 'trailing'
  value: number
  triggerPrice?: number

  // 追踪止损参数
  trailingDistance?: number
  trailingStep?: number
}

interface TakeProfitConfig {
  type: 'fixed' | 'percentage'
  value: number

  // 分批止盈
  partialTakeProfit?: {
    percentage: number
    target: number
  }[]
}
```

### 3.2 仓位控制

#### 限制规则

| 规则         | 说明               | 默认值     |
| ------------ | ------------------ | ---------- |
| 单仓位限制   | 单个策略最大仓位   | 总资金 20% |
| 单交易对限制 | 单个交易对最大持仓 | 总资金 30% |
| 总仓位限制   | 所有策略总仓位     | 总资金 80% |
| 单笔订单限制 | 单次下单金额       | 总资金 10% |

#### 实现逻辑

```typescript
function validatePositionLimit(
  newOrder: Order,
  currentPositions: Position[],
  accountBalance: number,
  limits: PositionLimits
): ValidationResult {
  // 检查单仓位
  const symbolPosition = currentPositions
    .filter((p) => p.symbol === newOrder.symbol)
    .reduce((sum, p) => sum + p.value, 0)

  if (symbolPosition + newOrder.value > accountBalance * limits.singlePosition) {
    return { valid: false, reason: '超出单仓位限制' }
  }

  // 检查总仓位
  const totalPosition = currentPositions.reduce((sum, p) => sum + p.value, 0)
  if (totalPosition + newOrder.value > accountBalance * limits.totalPosition) {
    return { valid: false, reason: '超出总仓位限制' }
  }

  return { valid: true }
}
```

### 3.3 策略熔断

#### 熔断条件

| 条件     | 触发阈值     | 动作     |
| -------- | ------------ | -------- |
| 单日亏损 | > 5%         | 暂停策略 |
| 连续亏损 | 5 笔         | 暂停策略 |
| 最大回撤 | > 10%        | 暂停策略 |
| 异常交易 | 1分钟 > 10笔 | 暂停策略 |

#### 熔断流程

```mermaid
stateDiagram-v2
    [*] --> Running: 策略运行
    Running --> Monitoring: 风控检查
    Monitoring --> Running: 正常
    Monitoring --> Warning: 接近阈值
    Warning --> CircuitBreak: 触发熔断
    CircuitBreak --> Paused: 暂停策略
    Paused --> Running: 用户恢复

    CircuitBreak --> Notification: 发送告警
```

### 3.4 Kill Switch

#### 功能说明

Kill Switch 是一键紧急停止按钮，触发后：

1. **立即停止**: 暂停所有运行中的策略
2. **取消订单**: 撤销所有未成交订单
3. **可选平仓**: 用户确认后平掉所有持仓
4. **发送通知**: 推送紧急告警

#### 状态定义

```typescript
interface KillSwitchState {
  isTriggered: boolean
  triggeredAt?: Date
  triggeredBy: 'user' | 'system' | 'api'
  reason?: string

  actions: {
    strategiesPaused: number
    ordersCancelled: number
    positionsClosed: number
  }
}
```

#### 触发方式

| 方式     | 说明             | 状态      |
| -------- | ---------------- | --------- |
| UI 按钮  | 前端红色紧急按钮 | ✅        |
| API 调用 | REST API 触发    | ⚠️ TODO   |
| 自动触发 | 系统异常自动触发 | ⚠️ TODO   |
| Telegram | Bot 命令触发     | ⚠️ 待实现 |

### 3.5 策略健康评分

#### 5 维度评分

| 维度       | 权重 | 评估指标               |
| ---------- | ---- | ---------------------- |
| 盈利能力   | 25%  | 总收益率、胜率、盈亏比 |
| 风险控制   | 25%  | 最大回撤、VaR、波动率  |
| 稳定性     | 20%  | 收益标准差、夏普比率   |
| 执行质量   | 15%  | 滑点、成交率、延迟     |
| 市场适应性 | 15%  | 不同行情表现一致性     |

#### 评分计算

```typescript
function calculateHealthScore(strategy: Strategy): HealthScore {
  const profitability = calculateProfitabilityScore(strategy)
  const riskControl = calculateRiskControlScore(strategy)
  const stability = calculateStabilityScore(strategy)
  const execution = calculateExecutionScore(strategy)
  const adaptability = calculateAdaptabilityScore(strategy)

  const totalScore =
    profitability * 0.25 +
    riskControl * 0.25 +
    stability * 0.2 +
    execution * 0.15 +
    adaptability * 0.15

  return {
    total: totalScore,
    breakdown: {
      profitability,
      riskControl,
      stability,
      execution,
      adaptability,
    },
    grade: getGrade(totalScore), // A/B/C/D/F
    trend: calculateTrend(strategy),
  }
}
```

### 3.6 性能衰退检测

#### 检测指标

| 指标     | 衰退信号   |
| -------- | ---------- |
| 胜率     | 下降 > 10% |
| 盈亏比   | 下降 > 20% |
| 夏普比率 | 下降 > 30% |
| 回撤     | 增加 > 50% |

#### 自动诊断报告

```typescript
interface DiagnosticReport {
  strategyId: string
  generatedAt: Date

  summary: {
    healthScore: number
    healthTrend: 'improving' | 'stable' | 'declining'
    riskLevel: 'low' | 'medium' | 'high' | 'critical'
  }

  issues: {
    severity: 'warning' | 'error' | 'critical'
    category: string
    description: string
    recommendation: string
  }[]

  recommendations: string[]
}
```

---

## 4. 技术实现

### 4.1 架构图

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ Risk Page   │  │ KillSwitch  │  │ CircuitBreaker      │  │
│  │ /risk       │  │ Component   │  │ Panel               │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ Stores: safety, circuitBreaker, riskSettings        │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    ▼                   ▼
        ┌───────────────────┐  ┌───────────────────┐
        │ Risk Manager      │  │ Strategy Service  │
        │ :8022 (Python)    │  │ :3002             │
        │ - 风险计算        │  │ - 熔断控制        │
        │ - 限额管理        │  │ - 健康评分        │
        └───────────────────┘  └───────────────────┘
```

### 4.2 代码映射

| 层级           | 模块             | 代码路径                                                   |
| -------------- | ---------------- | ---------------------------------------------------------- |
| **前端页面**   | 风险页           | `src/app/risk/page.tsx`                                    |
| **前端组件**   | Kill Switch      | `src/components/safety/KillSwitch.tsx`                     |
|                | Kill Switch (旧) | `src/components/KillSwitch.tsx`                            |
|                | 熔断面板         | `src/components/safety/CircuitBreakerPanel.tsx`            |
|                | 紧急通知         | `src/components/notification/UrgentNotificationModal.tsx`  |
| **前端 Store** | Safety Store     | `src/store/safety.ts`                                      |
|                | Circuit Breaker  | `src/store/circuitBreaker.ts`                              |
|                | Risk Settings    | `src/store/riskSettings.ts`                                |
| **后端服务**   | 风险管理         | `trading-engine/risk-manager/`                             |
|                | 限额端点         | `trading-engine/risk-manager/src/api/endpoints/limits.py`  |
|                | 风险服务         | `trading-engine/risk-manager/src/services/risk_service.py` |

### 4.3 API 接口

#### POST /api/risk/kill-switch

```typescript
// Request
interface KillSwitchRequest {
  action: 'trigger' | 'reset'
  reason?: string
  closePositions?: boolean
}

// Response
interface KillSwitchResponse {
  success: boolean
  state: KillSwitchState
  actions: {
    strategiesPaused: number
    ordersCancelled: number
    positionsClosed?: number
  }
}
```

#### GET /api/risk/health/:strategyId

```typescript
// Response
interface HealthResponse {
  strategyId: string
  healthScore: HealthScore
  diagnosticReport?: DiagnosticReport
}
```

#### PUT /api/risk/limits

```typescript
// Request
interface LimitsUpdateRequest {
  singlePositionLimit?: number
  totalPositionLimit?: number
  singleOrderLimit?: number
  dailyLossLimit?: number
  circuitBreaker?: CircuitBreakerConfig
}
```

---

## 5. 验收标准

### 5.1 功能验收

| 场景        | 验收标准         | 测试方法 |
| ----------- | ---------------- | -------- |
| 止损触发    | 价格到达立即执行 | 模拟测试 |
| 仓位限制    | 超限订单被拒绝   | 单元测试 |
| 熔断触发    | 条件满足立即暂停 | 集成测试 |
| Kill Switch | 一键停止所有交易 | E2E 测试 |

### 5.2 性能验收

| 指标        | 目标      | 测试方法 |
| ----------- | --------- | -------- |
| 止损响应    | < 100ms   | 延迟测试 |
| Kill Switch | < 1s 完成 | E2E 测试 |
| 健康评分    | < 500ms   | API 测试 |

### 5.3 安全验证

| 验证项      | 标准        |
| ----------- | ----------- |
| 止损可靠性  | 100% 触发率 |
| 熔断准确性  | 0 误触发    |
| Kill Switch | 100% 生效   |

---

## 6. 依赖关系

### 6.1 上游依赖

| 依赖     | 说明     | 重要程度 |
| -------- | -------- | -------- |
| 策略服务 | 策略状态 | 核心     |
| 交易引擎 | 订单管理 | 核心     |
| 市场数据 | 价格触发 | 核心     |

### 6.2 下游影响

| 影响模块 | 说明             |
| -------- | ---------------- |
| 所有交易 | 风控通过才能执行 |
| 仪表盘   | 展示风险状态     |
| 通知系统 | 风险告警         |

---

## 7. 待办事项

### 7.1 P0 待完成 (MVP 阻塞)

- [ ] SEC-001: Trading Environment Modes
- [ ] SEC-002: Docker + gVisor 沙盒
- [ ] SEC-003: Trade Approval Policy
- [ ] FR-E010: Kill Switch API 集成
- [ ] FR-E011: AgentStore 集成
- [ ] FR-E012: Exchange API 集成
- [ ] FR-E013: 平仓所有持仓

### 7.2 P1 待完成

- [ ] FR-E003: 交易限额
- [ ] FR-E014: 风险配置更新
- [ ] FR-E015: 紧急行动 API
- [ ] FR-E016: 紧急通知升级
- [ ] 追踪止损实现

### 7.3 Post-MVP

- [ ] AI 风险建议
- [ ] 风险预测模型
- [ ] 多账户风险聚合
- [ ] 合规报告生成

---

## 8. 变更记录

| 日期       | 版本 | 变更内容                          | 作者                     |
| ---------- | ---- | --------------------------------- | ------------------------ |
| 2026-01-05 | 1.0  | 初始版本，整合自 Phase 1 需求清单 | Product Doc Orchestrator |

---

**文档生成者**: Product Doc Orchestrator **数据来源**: requirements-inventory.md, features.md,
mvp-core.md
