# Epic 008: 安全关键功能 - Brownfield Enhancement

> 基于 V3 设计文档场景 S28/S30/S31，实现交易安全的核心保护机制

---

## Epic 元数据

| 属性         | 值                                                       |
| ------------ | -------------------------------------------------------- |
| Epic ID      | EPIC-008                                                 |
| 名称         | 安全关键功能 (Safety Critical Features)                  |
| 类型         | Brownfield Enhancement                                   |
| 优先级       | P0 (安全关键 - Live 部署前必须完成)                      |
| 预估 Stories | 4                                                        |
| 创建日期     | 2025-12-26                                               |
| V3 设计参考  | `S28 保证金/强平预警`, `S30 Kill Switch`, `S31 审批流程` |
| 前置依赖     | EPIC-001 ✅, EPIC-004 ✅, EPIC-006 🔄                    |

---

## Epic Goal

**在用户进行 Live 交易前，确保系统具备完整的安全保护机制，防止资金损失。**

核心功能：

1. **Kill Switch 紧急停止** - 一键停止所有交易活动
2. **审批流程** - Live 部署前的多级确认机制
3. **保证金预警** - 实时监控强平风险
4. **熔断机制** - 异常情况自动停止交易

---

## 现有系统上下文

### 已有组件

| 组件              | 路径                                 | 功能           | 状态             |
| ----------------- | ------------------------------------ | -------------- | ---------------- |
| DeployCanvas      | `components/canvas/DeployCanvas.tsx` | 策略部署 UI    | ✅ 完成 (需扩展) |
| RiskSettings      | `components/canvas/RiskSettings.tsx` | 风险配置       | ✅ 完成 (需扩展) |
| AgentStore        | `store/agent.ts`                     | Agent 状态管理 | ✅ 完成 (需扩展) |
| NotificationStore | `store/notification.ts`              | 通知系统       | ✅ 完成          |
| ExchangeStore     | `store/exchange.ts`                  | 交易所连接     | ✅ 完成          |

### 新增组件

| 组件            | 路径                                     | 功能             | 状态      |
| --------------- | ---------------------------------------- | ---------------- | --------- |
| KillSwitch      | `components/safety/KillSwitch.tsx`       | 紧急停止按钮     | 🆕 待创建 |
| KillSwitchModal | `components/safety/KillSwitchModal.tsx`  | 紧急停止确认弹窗 | 🆕 待创建 |
| ApprovalFlow    | `components/deployment/ApprovalFlow.tsx` | 审批流程组件     | 🆕 待创建 |
| MarginAlert     | `components/safety/MarginAlert.tsx`      | 保证金预警       | 🆕 待创建 |
| CircuitBreaker  | `components/safety/CircuitBreaker.tsx`   | 熔断状态显示     | 🆕 待创建 |
| useSafety       | `hooks/useSafety.ts`                     | 安全功能 Hook    | 🆕 待创建 |
| SafetyStore     | `store/safety.ts`                        | 安全状态管理     | 🆕 待创建 |

---

## 功能设计

### V3 设计规范摘要

#### S30: Kill Switch 紧急停止

| 功能     | 描述                 | 验收标准                 |
| -------- | -------------------- | ------------------------ |
| 一键停止 | 立即停止所有交易活动 | 点击后 < 1秒停止所有订单 |
| 双重确认 | 防止误触             | 需要二次确认或长按       |
| 全局可见 | 任何页面都能访问     | Header 固定位置显示      |
| 状态反馈 | 清晰的执行反馈       | 显示停止的策略数和订单数 |

#### S31: 审批流程

| 功能     | 描述                | 验收标准          |
| -------- | ------------------- | ----------------- |
| 多步确认 | Live 部署分步骤确认 | 至少 3 步确认     |
| 风险披露 | 显示潜在风险        | 强制阅读风险提示  |
| 冷却期   | 防止冲动决策        | 可选 5 分钟冷却期 |
| 审计日志 | 记录所有审批        | 保存审批历史      |

#### S28: 保证金/强平预警

| 功能     | 描述         | 验收标准                             |
| -------- | ------------ | ------------------------------------ |
| 实时监控 | 监控保证金率 | 每 10 秒更新                         |
| 分级预警 | 不同级别警告 | 黄色 (50%) / 橙色 (30%) / 红色 (15%) |
| 自动通知 | 推送预警消息 | Toast + 声音提醒                     |
| 自动减仓 | 可选自动减仓 | 用户可配置                           |

---

## 类型设计

```typescript
// types/safety.ts

/** Kill Switch 状态 */
export type KillSwitchStatus = 'ready' | 'triggered' | 'cooldown'

/** Kill Switch 执行结果 */
export interface KillSwitchResult {
  success: boolean
  stoppedStrategies: number
  cancelledOrders: number
  timestamp: number
  executionTime: number // ms
}

/** 审批步骤 */
export type ApprovalStep =
  | 'risk_review' // 风险审查
  | 'capital_confirm' // 资金确认
  | 'final_confirm' // 最终确认

/** 审批状态 */
export interface ApprovalState {
  currentStep: ApprovalStep
  completedSteps: ApprovalStep[]
  riskAcknowledged: boolean
  cooldownRemaining?: number // 秒
  approvalToken?: string
}

/** 保证金预警级别 */
export type MarginAlertLevel = 'safe' | 'warning' | 'danger' | 'critical'

/** 保证金状态 */
export interface MarginStatus {
  marginRatio: number // 保证金率 (0-100)
  usedMargin: number // 已用保证金
  availableMargin: number // 可用保证金
  alertLevel: MarginAlertLevel
  estimatedLiquidationPrice?: number
}

/** 熔断配置 */
export interface CircuitBreakerConfig {
  enabled: boolean
  dailyLossLimit: number // 日亏损限额 (%)
  hourlyLossLimit: number // 小时亏损限额 (%)
  consecutiveLossLimit: number // 连续亏损次数
  autoResume: boolean // 自动恢复
  resumeAfterMinutes: number // 恢复等待时间
}

/** 熔断状态 */
export interface CircuitBreakerStatus {
  triggered: boolean
  triggerReason?: string
  triggeredAt?: number
  resumeAt?: number
  currentDailyLoss: number
  currentHourlyLoss: number
  consecutiveLosses: number
}

/** 安全状态汇总 */
export interface SafetyStatus {
  killSwitch: KillSwitchStatus
  marginStatus: MarginStatus
  circuitBreaker: CircuitBreakerStatus
  lastUpdated: number
}
```

---

## UI 设计

### Kill Switch 组件

```
┌──────────────────────────────────────┐
│  Header                              │
│  ┌─────────────────────────────────┐ │
│  │ [Logo] Delta Terminal    🔴 STOP │ │  ← Kill Switch 按钮
│  └─────────────────────────────────┘ │
└──────────────────────────────────────┘

点击后弹出:
┌──────────────────────────────────────┐
│        ⚠️ 紧急停止确认                │
├──────────────────────────────────────┤
│                                      │
│  即将执行以下操作:                     │
│  • 停止所有运行中的策略 (3个)          │
│  • 取消所有挂单 (5个)                  │
│  • 平仓所有持仓 ☐ (可选)               │
│                                      │
│  ⚠️ 此操作不可撤销                    │
│                                      │
│  ┌──────────────────────────────────┐│
│  │     [ 长按 3 秒确认停止 ]          ││
│  │     ████████░░░░░░░░░░           ││
│  └──────────────────────────────────┘│
│                                      │
│            [ 取消 ]                   │
└──────────────────────────────────────┘
```

### 审批流程组件

```
┌──────────────────────────────────────┐
│  Live 部署审批                        │
├──────────────────────────────────────┤
│                                      │
│  步骤 1/3: 风险审查                   │
│  ┌──────────────────────────────────┐│
│  │ ⚠️ 风险提示                       ││
│  │                                  ││
│  │ • 此策略将使用真实资金交易          ││
│  │ • 最大可能损失: $500 (5%)          ││
│  │ • 历史回测收益不代表未来表现        ││
│  │ • 市场波动可能导致超出预期损失      ││
│  │                                  ││
│  │ ☑ 我已阅读并理解以上风险           ││
│  └──────────────────────────────────┘│
│                                      │
│  ○ 风险审查 ─── ○ 资金确认 ─── ○ 最终确认│
│                                      │
│     [ 返回 ]           [ 下一步 ]    │
└──────────────────────────────────────┘
```

### 保证金预警组件

```
┌──────────────────────────────────────┐
│  保证金状态                           │
├──────────────────────────────────────┤
│                                      │
│  保证金率: 35% ⚠️                     │
│  ████████████░░░░░░░░░░░░░░░░░░░░░░ │
│  └─ 危险 ─┴─ 警告 ─┴─ 安全 ─────────┘│
│                                      │
│  已用保证金:  $6,500                  │
│  可用保证金:  $3,500                  │
│  预估强平价:  $38,200                 │
│                                      │
│  ┌──────────────────────────────────┐│
│  │ ⚠️ 保证金率低于 50%               ││
│  │ 建议减少持仓或追加保证金           ││
│  │              [ 立即减仓 ]         ││
│  └──────────────────────────────────┘│
└──────────────────────────────────────┘
```

---

## Stories

### Story 8.1: Kill Switch 紧急停止

**标题**: 实现 Kill Switch 紧急停止功能

**描述**: 创建一键紧急停止功能，允许用户在任何时候立即停止所有交易活动。

**验收标准**:

- [ ] 创建 `types/safety.ts` 类型定义
- [ ] 创建 `store/safety.ts` 安全状态管理
- [ ] 创建 `components/safety/KillSwitch.tsx` 按钮组件
- [ ] 创建 `components/safety/KillSwitchModal.tsx` 确认弹窗
- [ ] Kill Switch 按钮在 Header 中全局可见
- [ ] 支持长按 3 秒确认机制
- [ ] 执行后显示停止的策略数和订单数
- [ ] 支持可选的平仓所有持仓
- [ ] 触发后发送系统通知
- [ ] 记录 Kill Switch 执行日志

**技术设计**:

```typescript
interface KillSwitchProps {
  className?: string
}

interface KillSwitchModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (closePositions: boolean) => Promise<KillSwitchResult>
  activeStrategies: number
  pendingOrders: number
}
```

---

### Story 8.2: Live 部署审批流程

**标题**: 实现 Live 部署多步审批流程

**描述**: 创建 Live 部署的多步确认流程，确保用户充分理解风险后再进行真实资金交易。

**验收标准**:

- [ ] 创建 `components/deployment/ApprovalFlow.tsx` 审批流程组件
- [ ] 实现 3 步审批: 风险审查 → 资金确认 → 最终确认
- [ ] 风险审查步骤强制阅读风险提示
- [ ] 资金确认步骤显示将使用的资金详情
- [ ] 最终确认步骤显示完整配置摘要
- [ ] 支持可选的 5 分钟冷却期
- [ ] 生成审批 Token 用于部署验证
- [ ] 记录审批历史到日志
- [ ] 集成到 DeployCanvas 的 Live 模式

**审批流程状态机**:

```
risk_review → capital_confirm → final_confirm → approved
     ↑              ↑               ↑
     └── 返回 ──────┴───────────────┘
```

---

### Story 8.3: 保证金预警系统

**标题**: 实现保证金实时监控和预警

**描述**: 创建保证金率实时监控功能，在接近强平线时发出预警。

**验收标准**:

- [ ] 创建 `components/safety/MarginAlert.tsx` 预警组件
- [ ] 创建 `hooks/useMarginMonitor.ts` 监控 Hook
- [ ] 实时计算保证金率 (每 10 秒更新)
- [ ] 分级预警: safe (>50%) / warning (30-50%) / danger (15-30%) / critical (<15%)
- [ ] 预警级别变化时发送 Toast 通知
- [ ] critical 级别触发声音提醒
- [ ] 显示预估强平价格
- [ ] 提供快捷减仓入口
- [ ] 集成到 MonitorCanvas 侧边栏

**预警阈值**:

```typescript
const MARGIN_THRESHOLDS = {
  safe: 50, // > 50% 安全
  warning: 30, // 30-50% 警告
  danger: 15, // 15-30% 危险
  critical: 0, // < 15% 临界
}
```

---

### Story 8.4: 熔断机制

**标题**: 实现交易熔断机制

**描述**: 创建自动熔断机制，在异常亏损情况下自动停止交易。

**验收标准**:

- [ ] 创建 `components/safety/CircuitBreaker.tsx` 熔断状态组件
- [ ] 创建熔断配置 UI (可在设置中配置)
- [ ] 实现日亏损限额熔断 (默认 10%)
- [ ] 实现小时亏损限额熔断 (默认 5%)
- [ ] 实现连续亏损次数熔断 (默认 5 次)
- [ ] 熔断触发时自动停止所有策略
- [ ] 熔断触发时发送通知
- [ ] 支持手动解除熔断
- [ ] 支持可选的自动恢复
- [ ] 熔断状态在 Header 中显示

**熔断规则**:

```typescript
const DEFAULT_CIRCUIT_BREAKER: CircuitBreakerConfig = {
  enabled: true,
  dailyLossLimit: 10, // 日亏损 10% 触发
  hourlyLossLimit: 5, // 时亏损 5% 触发
  consecutiveLossLimit: 5, // 连续 5 次亏损触发
  autoResume: false, // 不自动恢复
  resumeAfterMinutes: 60, // 手动解除后 60 分钟冷却
}
```

---

## 集成计划

### Header 集成

```tsx
// components/layout/Header.tsx
export function Header() {
  return (
    <header>
      {/* ... existing content ... */}

      {/* 安全状态区域 */}
      <div className="flex items-center gap-2">
        <CircuitBreakerIndicator /> {/* 熔断状态指示 */}
        <MarginIndicator /> {/* 保证金状态指示 */}
        <KillSwitch /> {/* 紧急停止按钮 */}
      </div>
    </header>
  )
}
```

### DeployCanvas 集成

```tsx
// DeployCanvas Live 模式流程
function handleLiveDeploy() {
  // 1. 打开审批流程
  setShowApprovalFlow(true)
}

function handleApprovalComplete(token: string) {
  // 2. 验证审批 Token
  // 3. 执行部署
  deploy({ ...config, approvalToken: token })
}
```

---

## 默认值

```typescript
// 安全配置默认值
const DEFAULT_SAFETY_CONFIG = {
  killSwitch: {
    confirmMethod: 'longPress', // 'longPress' | 'doubleClick'
    longPressDuration: 3000, // 3 秒
    closePositionsDefault: false,
  },
  approval: {
    coolingPeriodEnabled: false,
    coolingPeriodMinutes: 5,
    requireRiskAcknowledge: true,
  },
  marginAlert: {
    enabled: true,
    soundEnabled: true,
    autoReducePosition: false,
  },
  circuitBreaker: {
    enabled: true,
    dailyLossLimit: 10,
    hourlyLossLimit: 5,
    consecutiveLossLimit: 5,
    autoResume: false,
  },
}
```

---

## 安全考虑

### Kill Switch 安全性

- **防误触**: 长按 3 秒确认，防止意外触发
- **原子操作**: 所有停止操作在一个事务中完成
- **失败回滚**: 如果部分停止失败，恢复已停止的策略
- **离线可用**: 本地也能触发 (通过 API 取消订单)

### 审批流程安全性

- **Token 验证**: 审批 Token 有时效性 (5 分钟)
- **不可跳过**: Live 模式强制要求完成所有步骤
- **审计追踪**: 所有审批操作记录日志

### 保证金预警安全性

- **实时更新**: 不依赖缓存，实时查询交易所
- **多通道通知**: Toast + 声音 + 可选邮件
- **自动保护**: 可配置自动减仓

---

## Definition of Done

- [ ] 所有 4 个 Stories 完成并通过验收
- [ ] Kill Switch 功能正常，< 1 秒响应
- [ ] 审批流程集成到 DeployCanvas
- [ ] 保证金预警实时更新
- [ ] 熔断机制可配置并正常触发
- [ ] Header 集成安全状态显示
- [ ] TypeScript 类型检查通过
- [ ] 无 P0/P1 级别 Bug
- [ ] 安全功能有单元测试覆盖

---

## 验证清单

### 范围验证

- [x] Epic 可在 4 个 Stories 内完成
- [x] 无需架构层面变更
- [x] 遵循现有组件模式
- [x] 复用已有 UI 组件

### 风险评估

- [x] 对现有系统风险: 低 (新增组件)
- [x] 安全功能必须在 Live 前完成
- [x] 回滚方案可行 (安全功能可单独禁用)

---

**创建时间**: 2025-12-26 **创建者**: YOLO Workflow Autonomous Agent **来源**:
V3 设计文档 S28/S30/S31
