# Delta Terminal - API 契约 (API Contracts)

> 版本：1.0  
> 更新日期：2026-01-05  
> 参考实现：`shared/common-types/src/`（建议统一从 `@delta/common-types` 导入）

---

## 1. 目标

本文件定义前后端/服务之间交互时的**核心数据结构契约**，用于：

- 统一字段命名与语义（避免前后端各自“猜字段”）
- 降低跨服务变更成本（契约先行 + 版本化）
- 作为 `shared/common-types` 类型的文档化镜像（可读性优先）

---

## 2. 核心数据结构（TypeScript）

### 2.1 Strategy

来源：`shared/common-types/src/strategy.types.ts`

```ts
export enum StrategyStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  PAUSED = 'paused',
  STOPPED = 'stopped',
}

export enum StrategyType {
  TREND_FOLLOWING = 'trend_following',
  MEAN_REVERSION = 'mean_reversion',
  ARBITRAGE = 'arbitrage',
  MARKET_MAKING = 'market_making',
  CUSTOM = 'custom',
}

export interface Strategy {
  id: string
  userId: string
  name: string
  description?: string
  type: StrategyType
  status: StrategyStatus
  config: Record<string, unknown>
  createdAt: string // ISO datetime
  updatedAt: string // ISO datetime
}
```

### 2.2 Order

来源：`shared/common-types/src/order.types.ts`

```ts
export enum OrderType {
  MARKET = 'market',
  LIMIT = 'limit',
  STOP_LOSS = 'stop_loss',
  STOP_LIMIT = 'stop_limit',
  TAKE_PROFIT = 'take_profit',
}

export enum OrderSide {
  BUY = 'buy',
  SELL = 'sell',
}

export enum OrderStatus {
  PENDING = 'pending',
  OPEN = 'open',
  PARTIALLY_FILLED = 'partially_filled',
  FILLED = 'filled',
  CANCELLED = 'cancelled',
  REJECTED = 'rejected',
  EXPIRED = 'expired',
}

export enum TimeInForce {
  GTC = 'gtc',
  IOC = 'ioc',
  FOK = 'fok',
  DAY = 'day',
}

export interface Order {
  id: string
  userId: string
  strategyId?: string
  exchange: string
  symbol: string
  type: OrderType
  side: OrderSide
  status: OrderStatus
  price?: number
  quantity: number
  filledQuantity: number
  averagePrice?: number
  timeInForce: TimeInForce
  createdAt: string // ISO datetime
  updatedAt: string // ISO datetime
  executedAt?: string // ISO datetime
}
```

### 2.3 Position（Perp）

来源：`shared/common-types/src/perpetual.ts`（`PerpetualPosition`）

> 当前系统以永续合约为主，因此 Position 契约以 Perp 持仓为基线；如后续引入现货/期权，可扩展为 discriminated
> union（例如 `type: 'perp' | 'spot'`）。

```ts
export type PositionSide = 'long' | 'short'
export type MarginMode = 'cross' | 'isolated'

export interface LeverageInfo {
  type: MarginMode
  value: number // 1..125
  rawUsd?: number
}

export interface Position {
  id: string
  accountId: string
  coin: string
  symbol: string

  side: PositionSide
  size: number
  notionalValue: number

  entryPrice: number
  markPrice: number
  liquidationPrice: number | null

  leverage: LeverageInfo
  maxLeverage: number
  marginUsed: number
  initialMargin: number
  maintenanceMargin: number

  unrealizedPnl: number
  unrealizedPnlPercent: number
  returnOnEquity: number

  takeProfitPrice: number | null
  stopLossPrice: number | null

  openedAt: number // ms timestamp
  updatedAt: number // ms timestamp
}
```

### 2.4 InsightData / Proposal（A2UI）

来源：`shared/common-types/src/insight.types.ts`

```ts
export type InsightType = 'strategy_create' | 'strategy_modify' | 'batch_adjust' | 'risk_alert'

export interface InsightTarget {
  strategyId: string
  name: string
  symbol: string
}

export type ParamType =
  | 'slider'
  | 'number'
  | 'select'
  | 'toggle'
  | 'button_group'
  | 'logic_builder'
  | 'heatmap_slider'

export type ParamLevel = 1 | 2

export interface InsightParam {
  key: string
  label: string
  type: ParamType
  value: number | string | boolean | string[] | unknown[]
  oldValue?: number | string | boolean | string[] | unknown[]
  level: ParamLevel
  constraints?: { type: string; rule: string; message: string; severity?: 'error' | 'warning' }[]
  config: {
    min?: number
    max?: number
    step?: number
    options?: { value: string | number; label: string; description?: string }[]
    unit?: string
    precision?: number
  }
  description?: string
  disabled?: boolean
}

export interface InsightData {
  id: string
  type: InsightType
  target?: InsightTarget
  params: InsightParam[]
  evidence?: Record<string, unknown>
  impact?: Record<string, unknown>
  explanation: string
  createdAt: string // ISO datetime
}

export type ProposalStatus = 'pending' | 'approved' | 'rejected' | 'expired'

export interface Proposal {
  id: string
  insight: InsightData
  status: ProposalStatus
  createdAt: string // ISO datetime
  approvedAt?: string // ISO datetime
  rejectedAt?: string // ISO datetime
  expiredAt?: string // ISO datetime
}
```

---

## 3. 兼容性与版本化（约定）

- **新增字段**：允许（后向兼容），必须提供默认语义或可选字段
- **删除/改名/改类型**：禁止直接进行；需通过版本化或双写/双读迁移窗口完成
- **时间字段**：
  - 业务实体（Strategy/Order）统一用 ISO datetime string（与 `shared/common-types` 一致）
  - 高频事件（行情/WS）允许使用毫秒时间戳（number）
