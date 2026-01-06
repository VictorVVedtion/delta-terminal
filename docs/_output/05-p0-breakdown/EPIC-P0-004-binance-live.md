# EPIC-P0-004: Binance Live Trading

## 概述

- **目标**: 完成币安实盘交易 API 集成 (30% → 100%)
- **范围**: 订单提交、订单取消、持仓查询、WebSocket 实时数据
- **不包含**: 其他交易所 (OKX, Bybit 推迟到 P1)

## 关联功能

| FID     | 功能名            | 在本 Epic 中的角色 |
| ------- | ----------------- | ------------------ |
| F-M4-09 | 币安实盘 API 连接 | 核心               |
| F-M4-06 | 余额持仓同步      | 核心               |
| F-M4-07 | 订单历史          | 核心               |
| F-M4-10 | 模拟→实盘切换     | 支撑               |

## 当前状态 (30%)

| 功能         | 状态      | 说明           |
| ------------ | --------- | -------------- |
| API Key 存储 | ✅ 已实现 | AES-256 加密   |
| 行情数据     | ✅ 已实现 | WebSocket 订阅 |
| 账户余额     | ⚠️ 部分   | 需完善         |
| 订单提交     | ❌ 未实现 | 核心缺口       |
| 订单取消     | ❌ 未实现 | 核心缺口       |
| 订单查询     | ❌ 未实现 | 核心缺口       |
| 持仓查询     | ⚠️ 部分   | 需完善         |

## Stories 分解

| Story ID  | 标题                   | 估算 | 依赖                | 状态 |
| --------- | ---------------------- | ---- | ------------------- | ---- |
| STORY-021 | Binance API 客户端重构 | 1d   | -                   | Todo |
| STORY-022 | 订单提交 API           | 1.5d | STORY-021           | Todo |
| STORY-023 | 订单取消 API           | 1d   | STORY-021           | Todo |
| STORY-024 | 订单查询 API           | 1d   | STORY-021           | Todo |
| STORY-025 | 持仓查询完善           | 1d   | STORY-021           | Todo |
| STORY-026 | 余额同步完善           | 0.5d | STORY-021           | Todo |
| STORY-027 | WebSocket 订单状态更新 | 1d   | STORY-022           | Todo |
| STORY-028 | 订单执行错误处理       | 1d   | STORY-022           | Todo |
| STORY-029 | 模拟→实盘切换逻辑      | 1d   | STORY-022, EPIC-001 | Todo |

## 验收标准 (Epic 级别)

- [ ] 可以通过 API 提交限价单/市价单
- [ ] 可以取消挂单
- [ ] 订单状态实时更新 (WebSocket)
- [ ] 余额和持仓 5 秒内同步
- [ ] 订单历史可查询
- [ ] 从模拟盘切换到实盘流程顺畅
- [ ] API 错误有明确提示

## 技术方案要点

### API 客户端结构

```typescript
class BinanceClient {
  // 现货
  async createOrder(params: CreateOrderParams): Promise<Order>
  async cancelOrder(orderId: string): Promise<void>
  async getOrder(orderId: string): Promise<Order>
  async getOpenOrders(): Promise<Order[]>
  async getOrderHistory(params: HistoryParams): Promise<Order[]>

  // 账户
  async getBalance(): Promise<Balance[]>
  async getPositions(): Promise<Position[]>

  // WebSocket
  subscribeOrderUpdates(callback: (update: OrderUpdate) => void): void
  subscribeBalanceUpdates(callback: (update: BalanceUpdate) => void): void
}
```

### 订单类型支持

```typescript
type OrderType = 'market' | 'limit' | 'stop_limit'
type OrderSide = 'buy' | 'sell'
type TimeInForce = 'GTC' | 'IOC' | 'FOK'

interface CreateOrderParams {
  symbol: string
  side: OrderSide
  type: OrderType
  quantity: number
  price?: number // limit 订单必需
  stopPrice?: number // stop_limit 必需
  timeInForce?: TimeInForce
}
```

### 错误处理

```typescript
enum BinanceErrorCode {
  INSUFFICIENT_BALANCE = -2010,
  PRICE_PRECISION = -1111,
  QTY_PRECISION = -1112,
  MARKET_CLOSED = -1013,
  RATE_LIMIT = -1015,
}

// 用户友好的错误消息
const errorMessages: Record<BinanceErrorCode, string> = {
  [-2010]: '余额不足，请充值后重试',
  [-1111]: '价格精度不符合要求',
  // ...
}
```

## 风险与依赖

| 风险/依赖        | 影响 | 缓解措施             |
| ---------------- | ---- | -------------------- |
| Binance API 限流 | 中   | 请求队列 + 速率限制  |
| API 权限不足     | 中   | 清晰的权限检查和提示 |
| 网络不稳定       | 高   | 重试机制 + 降级策略  |
| 时间同步问题     | 中   | NTP 时间同步         |

## 里程碑

- **开始日期**: Week 1 Day 1 (与 EPIC-001 并行)
- **目标完成**: Week 3 Day 2
- **关键检查点**:
  - Week 1 Day 5: 订单提交/取消完成
  - Week 2 Day 3: WebSocket 集成完成

---

**估算工作量**: 9 人天 **优先级**: P0 最高
