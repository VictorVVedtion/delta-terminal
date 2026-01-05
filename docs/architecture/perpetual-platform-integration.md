# 永续合约平台数据集成架构

> EPIC-010 扩展：集成主流永续合约平台的鲸鱼持仓和交易数据

## 概述

除了链上钱包追踪，还需要集成各大永续合约平台的数据，追踪鲸鱼在合约市场的持仓和交易行为。

---

## 支持平台

### Tier 1 (优先支持)

| 平台 | 类型 | API 特点 | 数据类型 |
|------|------|----------|----------|
| **Hyperliquid** | 去中心化 | 免费公开 API | 实时持仓、历史交易、清算 |
| **dYdX** | 去中心化 | 免费 API | 订单簿、持仓、资金费率 |
| **GMX** | 去中心化 | Subgraph | 持仓、清算、费用 |

### Tier 2 (次优先)

| 平台 | 类型 | API 特点 | 数据类型 |
|------|------|----------|----------|
| **Binance Futures** | 中心化 | 需 API Key | 大户持仓比例、多空比 |
| **Bybit** | 中心化 | 需 API Key | 大户多空比、清算 |
| **OKX** | 中心化 | 需 API Key | 合约持仓、资金费率 |

### Tier 3 (数据聚合)

| 平台 | 特点 |
|------|------|
| **Coinglass** | 全网合约数据聚合 |
| **Laevitas** | 衍生品分析平台 |
| **DefiLlama** | DeFi 协议 TVL |

---

## 数据类型

### 1. 持仓数据

```typescript
interface PerpPosition {
  platform: PerpPlatform
  address: string
  symbol: string          // "BTC-PERP", "ETH-USD"
  side: 'long' | 'short'
  size: number            // 合约数量
  notionalValue: number   // 名义价值 (USD)
  entryPrice: number
  markPrice: number
  liquidationPrice: number
  unrealizedPnl: number
  leverage: number
  margin: number
  marginType: 'cross' | 'isolated'
  updatedAt: string
}
```

### 2. 交易历史

```typescript
interface PerpTrade {
  platform: PerpPlatform
  address: string
  txHash?: string
  symbol: string
  side: 'buy' | 'sell'
  type: 'market' | 'limit' | 'liquidation'
  size: number
  price: number
  fee: number
  realizedPnl?: number
  timestamp: string
}
```

### 3. 清算事件

```typescript
interface LiquidationEvent {
  platform: PerpPlatform
  address: string
  symbol: string
  side: 'long' | 'short'
  size: number
  price: number
  lossAmount: number
  timestamp: string
}
```

### 4. 资金费率

```typescript
interface FundingRate {
  platform: PerpPlatform
  symbol: string
  rate: number            // 如 0.0001 = 0.01%
  nextFundingTime: string
  predictedRate?: number
}
```

---

## 技术架构

### 1. 平台适配器模式

```typescript
type PerpPlatform =
  | 'hyperliquid'
  | 'dydx'
  | 'gmx'
  | 'binance_futures'
  | 'bybit'
  | 'okx'

interface PerpPlatformAdapter {
  platform: PerpPlatform

  // 获取地址持仓
  getPositions(address: string): Promise<PerpPosition[]>

  // 获取地址交易历史
  getTrades(address: string, limit?: number): Promise<PerpTrade[]>

  // 获取清算历史
  getLiquidations(address: string): Promise<LiquidationEvent[]>

  // 获取资金费率
  getFundingRates(symbols?: string[]): Promise<FundingRate[]>

  // 获取大户持仓数据 (如果平台支持)
  getTopTraders?(symbol: string, limit?: number): Promise<TopTrader[]>

  // 实时持仓更新订阅
  subscribePositions?(address: string, callback: (pos: PerpPosition) => void): () => void
}
```

### 2. Hyperliquid 适配器

```typescript
class HyperliquidAdapter implements PerpPlatformAdapter {
  platform: PerpPlatform = 'hyperliquid'

  private readonly API_BASE = 'https://api.hyperliquid.xyz'

  async getPositions(address: string): Promise<PerpPosition[]> {
    const response = await fetch(`${this.API_BASE}/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'clearinghouseState',
        user: address
      })
    })

    const data = await response.json()
    return this.parsePositions(data)
  }

  async getTrades(address: string, limit = 100): Promise<PerpTrade[]> {
    const response = await fetch(`${this.API_BASE}/info`, {
      method: 'POST',
      body: JSON.stringify({
        type: 'userFills',
        user: address
      })
    })

    const data = await response.json()
    return this.parseTrades(data).slice(0, limit)
  }

  async getLiquidations(address: string): Promise<LiquidationEvent[]> {
    // Hyperliquid 清算通过 fills 获取，type = 'liquidation'
    const trades = await this.getTrades(address, 500)
    return trades
      .filter(t => t.type === 'liquidation')
      .map(t => this.toLiquidation(t))
  }

  async getFundingRates(): Promise<FundingRate[]> {
    const response = await fetch(`${this.API_BASE}/info`, {
      method: 'POST',
      body: JSON.stringify({ type: 'meta' })
    })

    const data = await response.json()
    return this.parseFundingRates(data)
  }
}
```

### 3. 服务层

```typescript
class PerpTrackingService {
  private adapters = new Map<PerpPlatform, PerpPlatformAdapter>()

  constructor() {
    this.registerAdapter(new HyperliquidAdapter())
    this.registerAdapter(new DydxAdapter())
    this.registerAdapter(new GmxAdapter())
    // ...
  }

  // 获取地址在所有平台的持仓
  async getAllPositions(address: string): Promise<PerpPosition[]> {
    const results = await Promise.allSettled(
      Array.from(this.adapters.values()).map(a => a.getPositions(address))
    )

    return results
      .filter((r): r is PromiseFulfilledResult<PerpPosition[]> => r.status === 'fulfilled')
      .flatMap(r => r.value)
  }

  // 获取特定平台持仓
  async getPlatformPositions(platform: PerpPlatform, address: string): Promise<PerpPosition[]> {
    const adapter = this.adapters.get(platform)
    if (!adapter) throw new Error(`Platform ${platform} not supported`)
    return adapter.getPositions(address)
  }

  // 检测大额持仓变化
  async detectLargePositionChanges(
    address: string,
    threshold: number = 100000
  ): Promise<PositionChange[]> {
    // 对比历史持仓，检测变化
  }
}
```

---

## API 端点

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/api/perp/positions` | 获取地址合约持仓 |
| GET | `/api/perp/trades` | 获取地址交易历史 |
| GET | `/api/perp/liquidations` | 获取清算事件 |
| GET | `/api/perp/funding-rates` | 获取资金费率 |
| GET | `/api/perp/top-traders` | 获取大户排行 |
| POST | `/api/perp/track` | 开始追踪地址 |

---

## 与鲸鱼追踪集成

### 统一视图

```typescript
interface WhaleProfile {
  // 链上数据 (EPIC-010 现有)
  onChain: {
    solana?: WhaleWallet
    ethereum?: WhaleWallet
    // ...
  }

  // 永续合约数据 (新增)
  perpetuals: {
    hyperliquid?: PerpPosition[]
    dydx?: PerpPosition[]
    gmx?: PerpPosition[]
    // ...
  }

  // 汇总统计
  summary: {
    totalOnChainValue: number
    totalPerpNotional: number
    netExposure: 'long' | 'short' | 'neutral'
    leverage: number
    unrealizedPnl: number
  }
}
```

### 告警扩展

```typescript
type WhaleAlertType =
  // 现有链上告警
  | 'large_transfer_out'
  | 'transfer_to_exchange'
  // 新增合约告警
  | 'large_position_opened'    // 开大仓
  | 'large_position_closed'    // 平大仓
  | 'position_liquidated'      // 被清算
  | 'leverage_increased'       // 加杠杆
  | 'position_flipped'         // 多空翻转
```

---

## 前端组件

### PerpPositionCard

```tsx
interface PerpPositionCardProps {
  position: PerpPosition
  onClose?: () => void
}

// 显示：
// - 平台 logo + 名称
// - 交易对 (BTC-PERP)
// - 方向 (Long/Short) + 颜色
// - 仓位大小 + 名义价值
// - 杠杆倍数
// - 未实现盈亏 (颜色)
// - 清算价格
// - 开仓时间
```

### WhaleProfileView

```tsx
// 合并显示：
// 1. 链上资产卡片 (SOL, ETH, 代币)
// 2. 合约持仓卡片 (各平台)
// 3. 总体统计 (净多空、总杠杆)
// 4. 历史行为分析
```

---

## 实现优先级

### Phase 1: Hyperliquid (1 周)
- [ ] Hyperliquid API 集成
- [ ] 持仓/交易/清算查询
- [ ] PerpPositionCard 组件
- [ ] 基本告警

### Phase 2: dYdX + GMX (1 周)
- [ ] dYdX v4 API 集成
- [ ] GMX Subgraph 集成
- [ ] 统一数据格式

### Phase 3: CEX 数据 (1 周)
- [ ] Binance Futures API (大户持仓比)
- [ ] Coinglass 聚合数据
- [ ] 市场情绪指标

### Phase 4: 高级功能 (2 周)
- [ ] 持仓变化实时推送
- [ ] 鲸鱼行为模式分析
- [ ] 多维度排行榜

---

## 环境变量

```env
# Hyperliquid (无需 key)
# 公开 API

# dYdX
DYDX_API_KEY=xxx

# GMX
GMX_SUBGRAPH_URL=https://api.thegraph.com/subgraphs/name/gmx-io/gmx-stats

# Binance Futures
BINANCE_API_KEY=xxx
BINANCE_SECRET_KEY=xxx

# Coinglass
COINGLASS_API_KEY=xxx
```

---

**创建时间**: 2026-01-05
**状态**: 设计中
**依赖**: EPIC-010 鲸鱼追踪
