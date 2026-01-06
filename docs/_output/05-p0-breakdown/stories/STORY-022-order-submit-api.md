# STORY-022: 订单提交 API

## 基本信息

- **所属 Epic**: EPIC-P0-004 Binance Live Trading
- **关联功能**: F-M4-09
- **估算**: 1.5d
- **优先级**: P0

## 用户故事

**As a** 交易者 **I want** 通过系统提交订单到币安 **So that** 我的策略可以在实盘执行

## 验收标准

- [ ] Given 有效的 API Key, When 提交市价单, Then 订单成功创建并返回订单 ID
- [ ] Given 有效的 API Key, When 提交限价单, Then 订单成功挂单
- [ ] Given 余额不足, When 提交订单, Then 返回友好的错误提示
- [ ] Given 价格精度错误, When 提交订单, Then 返回精度修正建议
- [ ] Given 订单创建成功, When 查询订单, Then 可以获取订单状态

## 技术备注

### 涉及文件

- `trading-engine/exchange-connector/src/binance/order.py` (新建)
- `trading-engine/exchange-connector/src/binance/client.py` (修改)
- `backend/strategy-service/src/services/trading/order.ts` (修改)

### API 接口设计

```typescript
// POST /api/orders
interface CreateOrderRequest {
  symbol: string // e.g., 'BTCUSDT'
  side: 'buy' | 'sell'
  type: 'market' | 'limit'
  quantity: number
  price?: number // required for limit orders
  timeInForce?: 'GTC' | 'IOC' | 'FOK'
}

interface CreateOrderResponse {
  orderId: string
  clientOrderId: string
  symbol: string
  status: 'NEW' | 'FILLED' | 'PARTIALLY_FILLED'
  executedQty: number
  executedPrice: number
  timestamp: number
}
```

### Binance API 调用

```python
# trading-engine/exchange-connector/src/binance/order.py
import ccxt

class BinanceOrderExecutor:
    def __init__(self, api_key: str, api_secret: str):
        self.exchange = ccxt.binance({
            'apiKey': api_key,
            'secret': api_secret,
            'sandbox': False,  # 控制由 Environment Mode 决定
        })

    async def create_market_order(self, symbol: str, side: str, amount: float):
        """创建市价单"""
        return await self.exchange.create_market_order(symbol, side, amount)

    async def create_limit_order(self, symbol: str, side: str, amount: float, price: float):
        """创建限价单"""
        return await self.exchange.create_limit_order(symbol, side, amount, price)
```

### 错误处理

```typescript
const handleBinanceError = (error: any): UserFriendlyError => {
  switch (error.code) {
    case -2010:
      return { message: '余额不足，请充值后重试', recoverable: true }
    case -1111:
      return {
        message: `价格精度不符合要求，建议使用 ${suggestPrice(error)}`,
        recoverable: true,
      }
    default:
      return { message: '订单创建失败，请稍后重试', recoverable: true }
  }
}
```

## 注意事项

1. **环境检查**: 只有在 `live-guard` 或 `live-full` 环境下才能调用真实 API
2. **审批检查**: `live-guard` 模式下需要先通过审批
3. **速率限制**: 遵守 Binance API 速率限制 (1200 requests/minute)
4. **精度处理**: 自动处理 quantity 和 price 的精度

## 设计参考

- Binance API 文档: https://binance-docs.github.io/apidocs/spot/en/
- CCXT 文档: https://docs.ccxt.com/

---

**创建日期**: 2026-01-05 **负责人**: TBD
