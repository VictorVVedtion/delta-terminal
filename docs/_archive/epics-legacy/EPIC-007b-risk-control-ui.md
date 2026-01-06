# Epic 007: 风控UI增强 - Brownfield Enhancement

> 基于 V3 设计文档场景 S29/S31/S44，扩展现有安全系统的可视化和交互功能

---

## Epic 元数据

| 属性         | 值                                                           |
| ------------ | ------------------------------------------------------------ |
| Epic ID      | EPIC-007                                                     |
| 名称         | 风控UI增强 (Risk Control UI Enhancement)                     |
| 类型         | Brownfield Enhancement                                       |
| 优先级       | P1 (安全增强功能)                                            |
| 预估 Stories | 3                                                            |
| 创建日期     | 2025-12-26                                                   |
| V3 设计参考  | `S29 熔断器UI`, `S31 审批工作流`, `S44 极端行情处理`         |
| 前置依赖     | EPIC-008 (Safety Critical) ✅, EPIC-004 (Risk Management) ✅ |

---

## Epic Goal

**在已有的安全机制基础上，提供更直观的可视化界面和更完善的用户交互流程，增强用户对风险控制功能的理解和操作体验。**

核心增强：

1. **熔断器可视化UI** - 熔断状态实时展示、手动重置、历史记录
2. **审批工作流优化** - 多级审批流程可视化、审批历史追踪
3. **极端行情处理** - 市场异常检测、自动防护、紧急通知

---

## 现有系统上下文

### 已有组件

| 组件               | 路径                                       | 功能                        | 状态    |
| ------------------ | ------------------------------------------ | --------------------------- | ------- |
| SafetyStore        | `store/safety.ts`                          | 安全状态管理 (含熔断、审批) | ✅ 完成 |
| KillSwitch         | `components/safety/KillSwitch.tsx`         | 紧急停止按钮                | ✅ 完成 |
| MarginAlert        | `components/safety/MarginAlert.tsx`        | 保证金预警                  | ✅ 完成 |
| NotificationCenter | `components/system/NotificationCenter.tsx` | 通知中心                    | ✅ 完成 |
| ToastNotification  | `components/system/Toast.tsx`              | Toast 通知                  | ✅ 完成 |

### 现有数据结构

```typescript
// 已在 store/safety.ts 中定义
interface CircuitBreakerStatus {
  triggered: boolean
  triggerReason?: CircuitBreakerTrigger
  triggeredAt?: number
  resumeAt?: number
  currentDailyLoss: number
  currentHourlyLoss: number
  consecutiveLosses: number
  canResume: boolean
}

interface ApprovalState {
  currentStep: ApprovalStep
  completedSteps: ApprovalStep[]
  riskAcknowledged: boolean
  capitalConfirmed: boolean
  approvalToken?: string
  expiresAt?: number
}

interface ApprovalRecord {
  id: string
  strategyName: string
  capitalUsed: number
  approvedAt: number
  approverAction: string
}
```

---

## 功能设计

### S29: 熔断器UI可视化

**现状**: SafetyStore 已实现熔断逻辑，但缺少用户界面展示

**增强内容**:

- 熔断状态实时展示（触发原因、恢复倒计时）
- 熔断历史记录（最近 10 次）
- 手动重置控制
- 熔断触发时的显著视觉反馈

**验收标准**:

- 熔断触发时自动弹出详情页
- 显示触发原因和触发指标值
- 倒计时恢复时显示剩余时间
- 提供强制手动重置选项（需二次确认）

### S31: 审批工作流可视化

**现状**: SafetyStore 已实现审批状态机，但缺少流程可视化

**增强内容**:

- 多步审批进度条
- 审批历史列表（最近 20 条）
- 审批详情查看（策略配置、审批时间）
- 撤销审批功能（仅限未部署）

**验收标准**:

- 3 步审批流程进度清晰可见
- 每个步骤的完成状态可追溯
- 历史记录可筛选和搜索
- 审批 Token 有效期倒计时显示

### S44: 极端行情处理UI

**现状**: 缺少市场异常检测和防护UI

**增强内容**:

- 市场崩盘预警指标展示（波动率、深度变化）
- 自动防护措施配置面板
- 紧急通知推送（声音 + Toast + NotificationCenter）
- 极端行情历史事件记录

**验收标准**:

- 波动率超阈值时自动触发预警
- 提供一键启用防护模式
- 记录每次极端行情事件
- 防护措施执行结果可查

---

## Stories

### Story 7.1: 熔断器可视化组件

**标题**: 实现熔断器状态展示和控制UI

**描述**: 创建 CircuitBreakerPanel 组件，可视化展示熔断器状态、触发原因、恢复倒计时，并提供手动重置功能。

**验收标准**:

- [ ] 创建 `components/safety/CircuitBreakerPanel.tsx` 组件
- [ ] 展示当前熔断状态（未触发/触发中/恢复中）
- [ ] 触发时显示原因（日亏损/时亏损/连续亏损）
- [ ] 显示触发时的指标值（如 `-12.5%` 触发 `-10%` 限额）
- [ ] 自动恢复模式下显示倒计时
- [ ] 提供手动重置按钮（需长按 3 秒确认）
- [ ] 集成到 RiskDashboard 或 Settings 页面
- [ ] 熔断触发时自动打开面板

**组件设计**:

```tsx
interface CircuitBreakerPanelProps {
  /** 是否自动展开（熔断触发时） */
  autoExpand?: boolean
  /** 展示模式：完整/紧凑 */
  mode?: 'full' | 'compact'
  /** 自定义类名 */
  className?: string
}

// 使用示例
;<CircuitBreakerPanel autoExpand={circuitBreakerStatus.triggered} mode="full" />
```

---

### Story 7.2: 审批历史记录组件

**标题**: 实现审批历史查看和管理UI

**描述**: 创建 ApprovalHistory 组件，展示所有 Live 部署的审批记录，支持查看详情、搜索筛选。

**验收标准**:

- [ ] 创建 `components/deployment/ApprovalHistory.tsx` 组件
- [ ] 展示审批记录列表（策略名、审批时间、使用资金）
- [ ] 支持按时间倒序/正序排序
- [ ] 支持按策略名搜索
- [ ] 点击记录查看详情（完整策略配置、审批步骤）
- [ ] 显示审批 Token 状态（有效/已过期）
- [ ] 对于未部署的审批，提供撤销选项
- [ ] 集成到 Settings 或 Deployment 页面
- [ ] 最多保留 100 条历史记录

**组件设计**:

```tsx
interface ApprovalHistoryProps {
  /** 最大显示条数 */
  maxRecords?: number
  /** 是否显示操作按钮（撤销） */
  showActions?: boolean
  /** 自定义类名 */
  className?: string
}

// ApprovalRecord 详情弹窗
interface ApprovalDetailModalProps {
  record: ApprovalRecord
  isOpen: boolean
  onClose: () => void
  onRevoke?: (recordId: string) => void
}
```

---

### Story 7.3: 极端行情监测面板

**标题**: 实现市场异常检测和防护UI

**描述**: 创建 ExtremeMarketPanel 组件，监测市场异常指标（波动率、深度骤变），提供防护措施配置和历史事件记录。

**验收标准**:

- [ ] 创建 `components/safety/ExtremeMarketPanel.tsx` 组件
- [ ] 监测指标：
  - 短期波动率（5 分钟内价格波动 > 5%）
  - 订单簿深度骤降（买卖盘深度下降 > 70%）
  - 异常交易量（成交量 10 倍于均值）
- [ ] 实时显示监测指标当前值
- [ ] 配置防护阈值（可自定义触发条件）
- [ ] 防护措施选项：
  - 自动暂停所有策略
  - 自动取消挂单
  - 仅发送通知（不自动操作）
- [ ] 极端行情事件历史（最近 20 条）
- [ ] 事件触发时：Toast 通知 + 声音警报 + NotificationCenter 记录
- [ ] 集成到 MonitorCanvas 侧边栏或独立页面

**组件设计**:

```tsx
interface ExtremeMarketPanelProps {
  /** 监控交易对 */
  symbol: string
  /** 是否启用声音警报 */
  soundEnabled?: boolean
  /** 自定义类名 */
  className?: string
}

interface ExtremeMarketConfig {
  enabled: boolean
  volatilityThreshold: number // 波动率阈值 (%)
  depthDropThreshold: number // 深度下降阈值 (%)
  volumeSpikeMultiplier: number // 交易量倍数
  autoProtectionMode: 'pause_all' | 'cancel_orders' | 'notify_only'
}

interface ExtremeMarketEvent {
  id: string
  timestamp: number
  symbol: string
  triggerReason: 'volatility' | 'depth_drop' | 'volume_spike'
  triggerValue: number
  protectionAction: string
}
```

---

## 集成计划

### Header 集成

```tsx
// components/layout/Header.tsx
export function Header() {
  const circuitBreakerStatus = useSafetyStore(selectCircuitBreakerStatus)
  const [showCBPanel, setShowCBPanel] = useState(false)

  return (
    <header>
      {/* 现有组件: KillSwitch, MarginAlert */}

      {/* 新增: 熔断器状态指示器 */}
      {circuitBreakerStatus.triggered && (
        <Button variant="destructive" onClick={() => setShowCBPanel(true)}>
          <AlertTriangle className="h-4 w-4" />
          熔断中
        </Button>
      )}
    </header>
  )
}
```

### Settings 页面集成

```tsx
// app/settings/page.tsx
export default function SettingsPage() {
  return (
    <Tabs defaultValue="general">
      <TabsList>
        <TabsTrigger value="safety">安全设置</TabsTrigger>
      </TabsList>

      <TabsContent value="safety">
        <CircuitBreakerPanel mode="full" />
        <ApprovalHistory maxRecords={50} showActions />
        <ExtremeMarketPanel symbol="BTC/USDT" />
      </TabsContent>
    </Tabs>
  )
}
```

### MonitorCanvas 侧边栏集成

```tsx
// components/canvas/MonitorCanvas.tsx - 右侧边栏
<aside className="w-80 border-l">
  <Tabs>
    <TabsList>
      <TabsTrigger value="alerts">警报</TabsTrigger>
      <TabsTrigger value="protection">防护</TabsTrigger>
    </TabsList>

    <TabsContent value="alerts">
      <MarginAlert compact />
      <SentinelAlerts />
    </TabsContent>

    <TabsContent value="protection">
      <ExtremeMarketPanel symbol={activeSymbol} />
    </TabsContent>
  </Tabs>
</aside>
```

---

## UI 设计规范

### 熔断器面板

```
┌─────────────────────────────────────────┐
│  ⚠️ 熔断器状态                           │
├─────────────────────────────────────────┤
│                                         │
│  状态: 🔴 触发中                         │
│  触发原因: 日亏损超限                     │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ 触发指标                           │  │
│  │ 当前日亏损: -12.5%                 │  │
│  │ 限制阈值:   -10.0%                 │  │
│  │ 触发时间: 2025-12-26 14:30         │  │
│  └───────────────────────────────────┘  │
│                                         │
│  自动恢复: 30 分钟后                     │
│  ⏱️ 剩余时间: 18:23                     │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │  [长按 3 秒手动重置]             │   │
│  │  ████░░░░░░░░░░░░░░░             │   │
│  └─────────────────────────────────┘   │
│                                         │
│  [ 查看历史 ]                           │
└─────────────────────────────────────────┘
```

### 审批历史列表

```
┌─────────────────────────────────────────┐
│  📋 审批历史                             │
├─────────────────────────────────────────┤
│                                         │
│  [搜索策略名...] 🔍   [⬇️ 时间倒序]     │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ BTC 趋势策略 v2                   │  │
│  │ 资金: $5,000  •  2025-12-25 10:30 │  │
│  │ ✅ 已部署  •  Token 已过期         │  │
│  │          [ 查看详情 ]             │  │
│  └───────────────────────────────────┘  │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ ETH 网格策略                      │  │
│  │ 资金: $2,000  •  2025-12-24 15:45 │  │
│  │ ⏳ 未部署  •  Token 有效 (2:15)   │  │
│  │   [ 查看详情 ]  [ 撤销审批 ]      │  │
│  └───────────────────────────────────┘  │
│                                         │
│  共 18 条记录                           │
└─────────────────────────────────────────┘
```

### 极端行情面板

```
┌─────────────────────────────────────────┐
│  🌪️ 极端行情监测 - BTC/USDT             │
├─────────────────────────────────────────┤
│                                         │
│  监测指标                                │
│  ┌───────────────────────────────────┐  │
│  │ 波动率 (5分钟): 2.3% / 5.0%       │  │
│  │ ████████░░░░░░░░░░░░ 安全         │  │
│  │                                   │  │
│  │ 订单簿深度: -15% / -70%           │  │
│  │ ██████████████████░░ 正常         │  │
│  │                                   │  │
│  │ 交易量倍数: 2.1x / 10x            │  │
│  │ ████████████████████ 正常         │  │
│  └───────────────────────────────────┘  │
│                                         │
│  防护设置                                │
│  ☑️ 启用自动防护                        │
│  防护措施: [暂停所有策略 ▼]             │
│  声音警报: [🔔 开启]                    │
│                                         │
│  最近事件 (3)                            │
│  • 2025-12-25 22:15 - 波动率超限 (8.2%)│
│  • 2025-12-23 03:40 - 深度骤降 (-82%) │
│  • 2025-12-20 14:22 - 交易量激增 (15x)│
│                                         │
│  [ 查看所有事件 ]                        │
└─────────────────────────────────────────┘
```

---

## 默认配置

```typescript
// 极端行情监测默认配置
const DEFAULT_EXTREME_MARKET_CONFIG: ExtremeMarketConfig = {
  enabled: true,
  volatilityThreshold: 5.0, // 5 分钟波动 > 5%
  depthDropThreshold: 70, // 深度下降 > 70%
  volumeSpikeMultiplier: 10, // 交易量 > 10x 均值
  autoProtectionMode: 'notify_only', // 默认仅通知
}

// 审批历史保留配置
const APPROVAL_HISTORY_CONFIG = {
  maxRecords: 100, // 最多保留 100 条
  tokenValidityMinutes: 5, // Token 有效期 5 分钟
  allowRevokeBeforeDeploy: true, // 允许撤销未部署审批
}

// 熔断器UI配置
const CIRCUIT_BREAKER_UI_CONFIG = {
  autoExpandOnTrigger: true, // 触发时自动展开
  manualResetConfirmSeconds: 3, // 手动重置需 3 秒长按
  showTriggerMetrics: true, // 显示触发指标详情
}
```

---

## 兼容性要求

- [ ] 复用现有 SafetyStore 状态，不修改现有 API
- [ ] 与 KillSwitch/MarginAlert 组件样式一致
- [ ] 遵循现有 Shadcn/ui 组件模式
- [ ] 不影响 EPIC-008 已实现功能
- [ ] 通知系统复用 NotificationCenter 和 Toast

---

## 风险缓解

**主要风险**: 熔断器UI与后端熔断逻辑不同步

**缓解方案**:

- 组件直接订阅 SafetyStore 状态
- 不在UI层实现熔断判断逻辑
- 所有操作通过 Store Actions 执行

**回滚计划**:

- 新增组件可单独禁用
- 不影响现有 SafetyStore 核心功能
- 移除新增路由即可回滚

---

## Definition of Done

- [ ] Story 7.1: CircuitBreakerPanel 完成并集成
- [ ] Story 7.2: ApprovalHistory 完成并集成
- [ ] Story 7.3: ExtremeMarketPanel 完成并集成
- [ ] 所有组件遵循现有设计模式
- [ ] 通过 TypeScript 类型检查
- [ ] 与现有安全功能无冲突
- [ ] 用户可通过 UI 完成所有风控操作
- [ ] 无 P0/P1 Bug

---

## 验证清单

### 范围验证

- [x] Epic 可在 3 个 Stories 内完成
- [x] 无需修改现有 SafetyStore API
- [x] 遵循现有 components/safety 组件模式
- [x] 复用 Shadcn/ui 基础组件

### 风险评估

- [x] 对现有系统风险: 低 (纯UI增强)
- [x] SafetyStore 已有熔断和审批逻辑
- [x] 回滚方案可行 (移除新组件即可)
- [x] 团队熟悉 React 组件开发

---

**创建时间**: 2025-12-26 **创建者**: BMad Analyst Agent **来源**: V3 设计文档 S29/S31/S44 **依赖**:
EPIC-008 (Safety Critical Features), EPIC-005 (Notification System)
