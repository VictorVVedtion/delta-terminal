# 模拟盘交易 PRD

> **模块代号**: Module-D | **版本**: 1.0 | **更新日期**: 2026-01-05 **负责团队**: Trading Team |
> **Phase**: 2 - PRD Generation

---

## 1. 模块概述

### 1.1 业务目标

模拟盘交易模块让用户在无风险环境中验证交易策略，使用真实市场数据但虚拟资金，是策略从回测到实盘的重要过渡阶段。

### 1.2 核心特性

- **真实行情**: 使用真实市场价格数据
- **虚拟资金**: 默认 $100,000 虚拟资金
- **全功能支持**: 现货 + 永续合约模拟
- **AI 驱动**: 支持对话式下单

### 1.3 支持的交易类型

| 类型     | 说明              | 状态      |
| -------- | ----------------- | --------- |
| 现货交易 | 买入/卖出现货     | ✅ 已实现 |
| 永续合约 | 做多/做空杠杆交易 | ✅ 已实现 |
| 条件单   | 价格触发订单      | ✅ 已实现 |
| 止损止盈 | 风险控制订单      | ✅ 已实现 |

---

## 2. 需求清单

### 2.1 功能需求

| ID      | 需求描述                   | 优先级 | 状态      | 来源                         |
| ------- | -------------------------- | ------ | --------- | ---------------------------- |
| FR-D001 | 模拟盘账户 (初始 $100,000) | P0     | ✅ 已实现 | features.md:466              |
| FR-D002 | 使用真实市场价格数据       | P0     | ✅ 已实现 | features.md:467              |
| FR-D003 | 模拟盘/实盘切换            | P0     | ✅ 已实现 | features.md:485-509          |
| FR-D004 | AI 对话驱动模拟交易        | P0     | ✅ 已实现 | features.md:513-568          |
| FR-D005 | 永续合约模拟               | P0     | ✅ 已实现 | perpetual/                   |
| FR-D006 | 计算最大回撤               | P1     | ⚠️ TODO   | paperTrading.ts:531          |
| FR-D007 | 计算 maxDrawdown (永续)    | P1     | ⚠️ TODO   | perpetualPaperTrading.ts:698 |
| FR-D008 | TP/SL 模态框实现           | P1     | ⚠️ TODO   | perpetual/page.tsx:40        |
| FR-D009 | 杠杆调整模态框             | P1     | ⚠️ TODO   | perpetual/page.tsx:72        |
| FR-D010 | WebSocket 价格更新         | P0     | ⚠️ TODO   | usePaperTrading.ts:357       |
| FR-D011 | 加载状态实现               | P1     | ⚠️ TODO   | usePaperTrading.ts:409       |
| FR-D012 | 错误处理实现               | P1     | ⚠️ TODO   | usePaperTrading.ts:410       |

### 2.2 账户规格

| 参数     | 现货账户 | 永续账户 |
| -------- | -------- | -------- |
| 初始资金 | $100,000 | $100,000 |
| 最大杠杆 | 1x       | 125x     |
| 手续费   | 0.1%     | 0.04%    |
| 资金费率 | -        | 模拟     |

---

## 3. 功能详情

### 3.1 现货模拟交易

#### 用户故事

```
作为 新手交易者
我想要 用虚拟资金练习交易
以便 在不承担真实损失的情况下学习
```

#### 验收标准

- [x] 默认 $100,000 虚拟资金
- [x] 支持市价单和限价单
- [x] 使用真实市场价格执行
- [x] 实时显示持仓和盈亏
- [x] 支持一键平仓

#### 订单类型

| 类型   | 说明             | 状态      |
| ------ | ---------------- | --------- |
| 市价单 | 立即以市场价成交 | ✅        |
| 限价单 | 指定价格挂单     | ✅        |
| 止损单 | 价格触发止损     | ✅        |
| 止盈单 | 价格触发止盈     | ✅        |
| OCO    | 二选一订单       | ⚠️ 待实现 |

### 3.2 永续合约模拟

#### 核心功能

```typescript
interface PerpetualPosition {
  symbol: string
  side: 'long' | 'short'
  size: number
  entryPrice: number
  markPrice: number
  leverage: number
  margin: number
  unrealizedPnl: number
  liquidationPrice: number
}
```

#### 杠杆与保证金

| 杠杆 | 初始保证金 | 维持保证金 |
| ---- | ---------- | ---------- |
| 1x   | 100%       | 0.5%       |
| 10x  | 10%        | 0.5%       |
| 20x  | 5%         | 0.5%       |
| 50x  | 2%         | 0.5%       |
| 125x | 0.8%       | 0.4%       |

#### 强平机制

```
强平价格 = 开仓价格 * (1 - 方向 * (初始保证金率 - 维持保证金率))

例如: 做多 BTC @ $50,000，10x 杠杆
强平价格 = 50000 * (1 - 1 * (10% - 0.5%)) = $45,250
```

### 3.3 AI 对话交易

#### 支持的指令

| 指令     | 示例            | 状态 |
| -------- | --------------- | ---- |
| 买入     | "买入 0.1 BTC"  | ✅   |
| 卖出     | "卖出全部 ETH"  | ✅   |
| 做多     | "10倍做多 BTC"  | ✅   |
| 做空     | "5倍做空 ETH"   | ✅   |
| 设置止损 | "止损 3%"       | ✅   |
| 设置止盈 | "止盈 10%"      | ✅   |
| 平仓     | "平掉 BTC 仓位" | ✅   |
| 查询     | "我的持仓"      | ✅   |

#### 交互流程

```mermaid
sequenceDiagram
    participant User
    participant AI
    participant PaperStore
    participant Market

    User->>AI: "10倍做多 0.1 BTC"
    AI->>AI: 解析意图
    AI->>Market: 获取当前价格
    Market-->>AI: $65,000
    AI->>User: InsightCard (确认订单)
    User->>AI: 批准
    AI->>PaperStore: 创建持仓
    PaperStore-->>AI: 成功
    AI->>User: "已建仓: 做多 0.1 BTC @ $65,000"
```

### 3.4 实时数据

#### 价格源

| 数据源            | 用途         | 状态    |
| ----------------- | ------------ | ------- |
| Hyperliquid       | 永续合约价格 | ✅      |
| Binance WebSocket | 现货价格     | ⚠️ TODO |
| CoinGecko         | 备用价格     | ✅      |

#### 更新频率

| 数据 | 频率 | 方式      |
| ---- | ---- | --------- |
| 价格 | 1s   | WebSocket |
| 持仓 | 1s   | 计算更新  |
| 盈亏 | 1s   | 实时计算  |
| 账户 | 5s   | 轮询      |

---

## 4. 技术实现

### 4.1 架构图

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                        │
│  ┌─────────────────┐  ┌─────────────────────────────────┐   │
│  │ Paper Trading   │  │ Perpetual Trading               │   │
│  │ /paper-trading  │  │ /perpetual                      │   │
│  └─────────────────┘  └─────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ Components: TradingPanel, PositionCard, TradeHistory│    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ Stores: paperTrading, perpetualAccount, perpetualPT │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    ▼                   ▼
        ┌───────────────────┐  ┌───────────────────┐
        │ Strategy Service  │  │ Market Data       │
        │ :3002             │  │ (Hyperliquid)     │
        │ - 永续合约API     │  │ - 实时价格        │
        └───────────────────┘  └───────────────────┘
```

### 4.2 状态管理

```typescript
// paperTrading.ts
interface PaperTradingStore {
  // 账户
  balance: number
  equity: number

  // 持仓
  positions: Position[]

  // 订单
  openOrders: Order[]
  orderHistory: Order[]

  // 交易历史
  trades: Trade[]

  // 统计
  stats: {
    totalPnL: number
    winRate: number
    maxDrawdown: number // TODO
    sharpeRatio: number
  }

  // 操作
  placeOrder: (order: OrderRequest) => Promise<Order>
  cancelOrder: (orderId: string) => void
  closePosition: (positionId: string) => void
  resetAccount: () => void
}
```

### 4.3 代码映射

| 层级           | 模块          | 代码路径                                                     |
| -------------- | ------------- | ------------------------------------------------------------ |
| **前端页面**   | 模拟交易页    | `src/app/paper-trading/page.tsx`                             |
|                | 永续合约页    | `src/app/perpetual/page.tsx`                                 |
| **前端组件**   | 交易面板      | `src/components/paper-trading/PaperTradingPanel.tsx`         |
|                | 持仓卡片      | `src/components/paper-trading/PositionCard.tsx`              |
|                | 交易历史      | `src/components/paper-trading/TradeHistory.tsx`              |
|                | 状态卡片      | `src/components/paper-trading/PaperTradingStatusCard.tsx`    |
| **前端 Store** | Paper Trading | `src/store/paperTrading.ts`                                  |
|                | 永续账户      | `src/store/perpetualAccount.ts`                              |
|                | 永续交易      | `src/store/perpetualPaperTrading.ts`                         |
| **市场数据**   | Hyperliquid   | `src/lib/hyperliquid.ts`                                     |
|                | 价格 Hook     | `src/hooks/useHyperliquidPrice.ts`                           |
| **后端服务**   | 永续服务      | `backend/strategy-service/src/services/perpetual.service.ts` |
|                | 永续路由      | `backend/strategy-service/src/routes/perpetual.ts`           |

### 4.4 订单执行逻辑

```typescript
// 市价单执行
async function executeMarketOrder(order: OrderRequest): Promise<Trade> {
  const currentPrice = await getMarketPrice(order.symbol)

  // 计算滑点
  const slippage = order.side === 'buy' ? 1.001 : 0.999
  const executionPrice = currentPrice * slippage

  // 计算手续费
  const commission = order.amount * executionPrice * 0.001

  // 更新余额
  if (order.side === 'buy') {
    balance -= order.amount * executionPrice + commission
  } else {
    balance += order.amount * executionPrice - commission
  }

  return {
    orderId: order.id,
    price: executionPrice,
    amount: order.amount,
    commission,
    timestamp: Date.now(),
  }
}
```

---

## 5. 验收标准

### 5.1 功能验收

| 场景 | 验收标准             | 测试方法 |
| ---- | -------------------- | -------- |
| 开仓 | 正确计算保证金和仓位 | 单元测试 |
| 平仓 | 正确计算盈亏         | 单元测试 |
| 强平 | 价格触发强平         | 模拟测试 |
| 订单 | 限价单正确挂单       | 集成测试 |

### 5.2 性能验收

| 指标     | 目标    | 测试方法 |
| -------- | ------- | -------- |
| 价格更新 | < 100ms | 延迟测试 |
| 订单执行 | < 200ms | 响应时间 |
| 盈亏计算 | < 50ms  | 性能测试 |

### 5.3 准确性验证

| 验证项   | 标准         |
| -------- | ------------ |
| 盈亏计算 | 误差 < 0.01% |
| 强平价格 | 与公式一致   |
| 手续费   | 与设定一致   |
| 资金费率 | 与交易所一致 |

---

## 6. 依赖关系

### 6.1 上游依赖

| 依赖             | 说明     | 重要程度 |
| ---------------- | -------- | -------- |
| Market Data      | 实时价格 | 核心     |
| AI Chat          | 对话交易 | 高       |
| Strategy Service | 策略执行 | 高       |

### 6.2 下游影响

| 影响模块 | 说明               |
| -------- | ------------------ |
| 实盘交易 | 模拟验证后升级实盘 |
| 风险管理 | 提供模拟交易数据   |
| 仪表盘   | 展示模拟盈亏       |

---

## 7. 待办事项

### 7.1 P0 待完成

- [ ] FR-D010: WebSocket 价格更新
- [ ] 稳定的价格源切换

### 7.2 P1 待完成

- [ ] FR-D006: 计算最大回撤
- [ ] FR-D007: 永续合约 maxDrawdown
- [ ] FR-D008: TP/SL 模态框
- [ ] FR-D009: 杠杆调整模态框
- [ ] FR-D011: 加载状态
- [ ] FR-D012: 错误处理

### 7.3 Post-MVP

- [ ] OCO 订单支持
- [ ] 条件止损止盈
- [ ] 模拟交易竞赛
- [ ] 社交交易功能

---

## 8. 变更记录

| 日期       | 版本 | 变更内容                          | 作者                     |
| ---------- | ---- | --------------------------------- | ------------------------ |
| 2026-01-05 | 1.0  | 初始版本，整合自 Phase 1 需求清单 | Product Doc Orchestrator |

---

**文档生成者**: Product Doc Orchestrator **数据来源**: requirements-inventory.md, features.md,
mvp-core.md
