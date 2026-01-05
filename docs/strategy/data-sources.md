# OpenAlpha 数据源与信息架构

> 综合数据源参考文档 - 仅使用免费 API 和开源数据

**版本**: 1.0.0  
**最后更新**: 2026-01-04  
**关联文档**: [roadmap-2027.md](./roadmap-2027.md)

---

## 目录

1. [信息架构概览](#1-信息架构概览)
2. [数据源分类](#2-数据源分类)
3. [交易所 API (免费)](#3-交易所-api-免费)
4. [市场数据 API (免费)](#4-市场数据-api-免费)
5. [DeFi 数据源 (免费)](#5-defi-数据源-免费)
6. [社交与情绪数据 (免费)](#6-社交与情绪数据-免费)
7. [宏观经济数据 (免费)](#7-宏观经济数据-免费)
8. [替代数据源 (免费)](#8-替代数据源-免费)
9. [避免的付费服务](#9-避免的付费服务)
10. [数据集成模式](#10-数据集成模式)
11. [代码示例](#11-代码示例)

---

## 1. 信息架构概览

### 1.1 数据流向图

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           OPENALPHA 信息架构                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                        数据采集层 (Ingestion)                        │   │
│  │                                                                      │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐            │   │
│  │  │ Exchange │  │  Market  │  │   DeFi   │  │  Social  │            │   │
│  │  │   APIs   │  │   Data   │  │   Data   │  │   Data   │            │   │
│  │  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘            │   │
│  │       │             │             │             │                   │   │
│  │  ┌────▼─────────────▼─────────────▼─────────────▼────┐              │   │
│  │  │              统一数据收集器 (Unified Collector)     │              │   │
│  │  │         market-data-collector (Port: 8011)        │              │   │
│  │  └────────────────────────┬──────────────────────────┘              │   │
│  └───────────────────────────┼──────────────────────────────────────────┘   │
│                              │                                              │
│  ┌───────────────────────────▼──────────────────────────────────────────┐   │
│  │                         数据存储层 (Storage)                          │   │
│  │                                                                       │   │
│  │   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐              │   │
│  │   │  PostgreSQL │    │ TimescaleDB │    │    Redis    │              │   │
│  │   │  (Supabase) │    │ (时序数据)   │    │   (缓存)    │              │   │
│  │   │             │    │             │    │             │              │   │
│  │   │ • 用户数据   │    │ • OHLCV     │    │ • 实时行情  │              │   │
│  │   │ • 策略配置   │    │ • Tick 数据  │    │ • 会话状态  │              │   │
│  │   │ • 交易记录   │    │ • 指标序列   │    │ • 热数据    │              │   │
│  │   └──────┬──────┘    └──────┬──────┘    └──────┬──────┘              │   │
│  │          │                  │                  │                     │   │
│  └──────────┼──────────────────┼──────────────────┼─────────────────────┘   │
│             │                  │                  │                         │
│  ┌──────────▼──────────────────▼──────────────────▼─────────────────────┐   │
│  │                         数据处理层 (Processing)                       │   │
│  │                                                                       │   │
│  │   ┌───────────────┐   ┌───────────────┐   ┌───────────────┐          │   │
│  │   │ AI Engine     │   │ Trading Engine│   │ Backtest      │          │   │
│  │   │               │   │               │   │ Engine        │          │   │
│  │   │ • NLP 处理    │   │ • 信号执行    │   │ • 历史回放    │          │   │
│  │   │ • 策略生成    │   │ • 风险管理    │   │ • 性能分析    │          │   │
│  │   │ • 信号分析    │   │ • 订单路由    │   │ • 参数优化    │          │   │
│  │   └───────┬───────┘   └───────┬───────┘   └───────┬───────┘          │   │
│  │           │                   │                   │                  │   │
│  └───────────┼───────────────────┼───────────────────┼──────────────────┘   │
│              │                   │                   │                      │
│  ┌───────────▼───────────────────▼───────────────────▼──────────────────┐   │
│  │                          应用层 (Application)                         │   │
│  │                                                                       │   │
│  │   ┌─────────────────────────────────────────────────────────────┐    │   │
│  │   │                    Web App (Next.js)                         │    │   │
│  │   │                                                              │    │   │
│  │   │  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐         │    │   │
│  │   │  │ A2UI    │  │ 策略    │  │ 回测    │  │ 监控    │         │    │   │
│  │   │  │ 洞察系统 │  │ 管理器  │  │ 面板    │  │ 仪表盘  │         │    │   │
│  │   │  └─────────┘  └─────────┘  └─────────┘  └─────────┘         │    │   │
│  │   └─────────────────────────────────────────────────────────────┘    │   │
│  └───────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1.2 数据类型与用途

| 数据类型   | 来源                | 刷新频率 | 存储位置    | 主要用途             |
| ---------- | ------------------- | -------- | ----------- | -------------------- |
| 实时行情   | Exchange WebSocket  | 实时     | Redis       | 交易执行、止损监控   |
| OHLCV K线  | Exchange REST       | 1s-1d    | TimescaleDB | 技术分析、回测       |
| 订单簿深度 | Exchange WebSocket  | 实时     | Redis       | 流动性分析、滑点预估 |
| 持仓/资金  | Exchange REST       | 按需     | PostgreSQL  | 仓位管理、风控       |
| 社交情绪   | Reddit/Twitter API  | 15min    | PostgreSQL  | 情绪策略             |
| 链上数据   | Etherscan/DeFiLlama | 1min-1h  | TimescaleDB | DeFi 策略            |
| 宏观指标   | FRED/Yahoo          | 日/周    | PostgreSQL  | 宏观策略             |

---

## 2. 数据源分类

### 2.1 按 Phase 分类

```
Phase 1 (Crypto 核心)
├── Binance API ★
├── CoinGecko API
├── CryptoCompare API
└── Fear & Greed Index

Phase 3 (TradFi 基础)
├── Alpaca API
├── Yahoo Finance
├── Alpha Vantage
├── FRED API
└── OANDA API (Demo)

Phase 4 (DeFi)
├── DeFiLlama API
├── The Graph
├── Etherscan API
├── Dune Analytics
├── Reddit API
└── CryptoPanic API

Phase 5 (替代资产)
├── Polymarket API
└── Sports Data (TBD)

Phase 6 (期权)
└── Deribit API (Testnet)
```

### 2.2 按数据类型分类

| 类型         | 数据源                                  | 免费限制          |
| ------------ | --------------------------------------- | ----------------- |
| **交易执行** | Binance, OKX, Bybit, Alpaca, OANDA      | 无限制 (个人使用) |
| **价格数据** | CoinGecko, Yahoo Finance, Alpha Vantage | 5-50 calls/min    |
| **历史数据** | CryptoCompare, Yahoo Finance            | 免费 tier         |
| **链上数据** | Etherscan, The Graph, Dune              | 5 calls/sec       |
| **情绪数据** | Reddit, Fear & Greed                    | 60 calls/min      |
| **宏观数据** | FRED                                    | 无限制            |

---

## 3. 交易所 API (免费)

### 3.1 Binance API ★ (主力)

| 属性           | 值                                                   |
| -------------- | ---------------------------------------------------- |
| **官网**       | https://www.binance.com/en/binance-api               |
| **文档**       | https://binance-docs.github.io/apidocs/              |
| **费用**       | 完全免费                                             |
| **Rate Limit** | 1200 requests/min (REST), 5 messages/sec (WebSocket) |
| **认证**       | API Key + Secret (HMAC SHA256)                       |
| **支持市场**   | Spot, Futures (USDT-M, COIN-M), Options              |
| **数据延迟**   | <10ms (WebSocket)                                    |

#### 关键端点

```yaml
REST API (api.binance.com):
  市场数据:
    - GET /api/v3/ticker/price # 最新价格
    - GET /api/v3/klines # K线数据
    - GET /api/v3/depth # 订单簿
    - GET /api/v3/trades # 最近成交
    - GET /api/v3/exchangeInfo # 交易对信息

  账户:
    - GET /api/v3/account # 账户信息
    - GET /api/v3/myTrades # 历史成交
    - GET /api/v3/openOrders # 当前挂单

  交易:
    - POST /api/v3/order # 下单
    - DELETE /api/v3/order # 撤单
    - POST /api/v3/order/test # 测试下单

WebSocket Streams (stream.binance.com):
  - <symbol>@ticker # 24h 行情
  - <symbol>@kline_<interval> # K线推送
  - <symbol>@depth # 订单簿增量
  - <symbol>@aggTrade # 聚合成交
  - <symbol>@trade # 逐笔成交
```

#### 环境配置

```bash
# .env
BINANCE_API_KEY=your_api_key
BINANCE_API_SECRET=your_api_secret
BINANCE_TESTNET=false                   # true 使用测试网
BINANCE_TESTNET_API_KEY=testnet_key     # 测试网 API Key
BINANCE_TESTNET_API_SECRET=testnet_secret
```

### 3.2 OKX API

| 属性           | 值                                           |
| -------------- | -------------------------------------------- |
| **官网**       | https://www.okx.com/docs-v5/                 |
| **费用**       | 完全免费                                     |
| **Rate Limit** | 20 requests/2s (私有), 无限制 (公开市场数据) |
| **认证**       | API Key + Secret + Passphrase                |
| **支持市场**   | Spot, Margin, Futures, Perpetual, Options    |

### 3.3 Bybit API

| 属性           | 值                                     |
| -------------- | -------------------------------------- |
| **官网**       | https://bybit-exchange.github.io/docs/ |
| **费用**       | 完全免费                               |
| **Rate Limit** | 120 requests/min                       |
| **认证**       | API Key + Secret                       |
| **支持市场**   | Spot, Derivatives (Linear, Inverse)    |

### 3.4 Alpaca API (美股)

| 属性           | 值                                             |
| -------------- | ---------------------------------------------- |
| **官网**       | https://alpaca.markets/docs/api-documentation/ |
| **费用**       | 完全免费 (零佣金交易)                          |
| **Rate Limit** | 200 requests/min                               |
| **认证**       | API Key + Secret                               |
| **支持市场**   | 美股, ETF                                      |
| **特点**       | Paper Trading 免费, 无需实盘资金即可测试       |

#### 关键端点

```yaml
Market Data (data.alpaca.markets):
  - GET /v2/stocks/{symbol}/bars # K线
  - GET /v2/stocks/{symbol}/quotes # 报价
  - GET /v2/stocks/{symbol}/trades # 成交
  - WSS /stream # 实时数据流

Trading (api.alpaca.markets):
  - GET /v2/account # 账户
  - GET /v2/positions # 持仓
  - POST /v2/orders # 下单
  - DELETE /v2/orders/{order_id} # 撤单
```

### 3.5 OANDA API (外汇)

| 属性           | 值                             |
| -------------- | ------------------------------ |
| **官网**       | https://developer.oanda.com/   |
| **费用**       | 免费 (Practice 账户)           |
| **Rate Limit** | 30 requests/sec                |
| **认证**       | Bearer Token                   |
| **支持市场**   | 外汇, CFD                      |
| **特点**       | 免费模拟账户, 100,000 虚拟资金 |

### 3.6 Deribit API (加密期权)

| 属性           | 值                          |
| -------------- | --------------------------- |
| **官网**       | https://docs.deribit.com/   |
| **费用**       | 免费                        |
| **Rate Limit** | 20 requests/sec             |
| **认证**       | API Key + Secret            |
| **支持市场**   | BTC/ETH 期权, 永续合约      |
| **Testnet**    | test.deribit.com (免费测试) |

---

## 4. 市场数据 API (免费)

### 4.1 CoinGecko API

| 属性           | 值                                                |
| -------------- | ------------------------------------------------- |
| **官网**       | https://www.coingecko.com/en/api                  |
| **文档**       | https://docs.coingecko.com/reference/introduction |
| **费用**       | 免费 tier (Demo API Key)                          |
| **Rate Limit** | 30 calls/min (免费), 500 calls/min (Demo Key)     |
| **认证**       | 可选 API Key (x-cg-demo-api-key)                  |
| **数据覆盖**   | 10,000+ 加密货币, 500+ 交易所                     |

#### 关键端点

```yaml
价格:
  - GET /simple/price # 当前价格 (多币种)
  - GET /coins/{id}/market_chart # 历史价格图表
  - GET /coins/{id}/ohlc # OHLC K线

市场:
  - GET /coins/markets # 市场排名
  - GET /exchanges # 交易所列表
  - GET /coins/{id}/tickers # 交易对行情

全局:
  - GET /global # 全球市场数据
  - GET /global/decentralized_finance # DeFi 市场数据
```

### 4.2 CryptoCompare API

| 属性           | 值                                 |
| -------------- | ---------------------------------- |
| **官网**       | https://min-api.cryptocompare.com/ |
| **费用**       | 免费 tier                          |
| **Rate Limit** | 100,000 calls/month (免费)         |
| **数据类型**   | 历史 OHLCV, 社交数据, 新闻         |

#### 关键端点

```yaml
历史数据:
  - GET /data/v2/histominute # 分钟 K线 (最多 7 天)
  - GET /data/v2/histohour # 小时 K线 (最多 2000 根)
  - GET /data/v2/histoday # 日 K线 (全部历史)

实时:
  - GET /data/pricemulti # 多币种价格
  - GET /data/top/totalvolfull # 成交量排名
```

### 4.3 Yahoo Finance (yfinance)

| 属性           | 值                              |
| -------------- | ------------------------------- |
| **库**         | `pip install yfinance`          |
| **费用**       | 完全免费                        |
| **Rate Limit** | 无官方限制 (建议 <2000/小时)    |
| **数据覆盖**   | 美股, ETF, 指数, 外汇, 加密货币 |
| **历史深度**   | 最长 30 年                      |

```python
# 用法示例
import yfinance as yf

# 获取股票数据
msft = yf.Ticker("MSFT")
hist = msft.history(period="1y")

# 批量下载
data = yf.download(["AAPL", "GOOGL", "MSFT"], period="1mo")
```

### 4.4 Alpha Vantage API

| 属性           | 值                             |
| -------------- | ------------------------------ |
| **官网**       | https://www.alphavantage.co/   |
| **费用**       | 免费 tier                      |
| **Rate Limit** | 5 calls/min, 100 calls/day     |
| **数据类型**   | 股票, 外汇, 加密货币, 技术指标 |

#### 关键端点

```yaml
股票:
  - function=TIME_SERIES_INTRADAY # 日内数据
  - function=TIME_SERIES_DAILY # 日线
  - function=GLOBAL_QUOTE # 实时报价

外汇:
  - function=FX_INTRADAY # 外汇日内
  - function=FX_DAILY # 外汇日线

技术指标:
  - function=RSI # RSI
  - function=MACD # MACD
  - function=SMA # 简单移动平均
```

---

## 5. DeFi 数据源 (免费)

### 5.1 DeFiLlama API ★

| 属性           | 值                                |
| -------------- | --------------------------------- |
| **官网**       | https://defillama.com/docs/api    |
| **费用**       | 完全免费, 完全开源                |
| **Rate Limit** | 无限制 (合理使用)                 |
| **数据覆盖**   | TVL, 收益率, DEX 交易量, 桥接数据 |

#### 关键端点

```yaml
TVL:
  - GET /tvl/{protocol} # 协议 TVL
  - GET /charts # TVL 历史图表
  - GET /protocols # 所有协议列表

收益率:
  - GET /pools # 所有收益池
  - GET /yields/chart/{pool} # 收益率历史

DEX:
  - GET /dexs # DEX 列表
  - GET /overview/dexs # DEX 交易量概览

稳定币:
  - GET /stablecoins # 稳定币列表
  - GET /stablecoincharts/all # 稳定币市值历史
```

### 5.2 The Graph

| 属性         | 值                                |
| ------------ | --------------------------------- |
| **官网**     | https://thegraph.com/             |
| **费用**     | 免费 tier (100,000 queries/month) |
| **查询语言** | GraphQL                           |
| **数据覆盖** | Uniswap, Aave, Compound, ENS 等   |

```graphql
# Uniswap V3 查询示例
{
  pools(first: 10, orderBy: totalValueLockedUSD, orderDirection: desc) {
    id
    token0 {
      symbol
    }
    token1 {
      symbol
    }
    feeTier
    totalValueLockedUSD
    volumeUSD
  }
}
```

### 5.3 Etherscan API

| 属性           | 值                         |
| -------------- | -------------------------- |
| **官网**       | https://docs.etherscan.io/ |
| **费用**       | 免费 tier                  |
| **Rate Limit** | 5 calls/sec                |
| **数据覆盖**   | ETH 交易, 代币, 合约, Gas  |

#### 关键端点

```yaml
账户:
  - ?module=account&action=balance # ETH 余额
  - ?module=account&action=tokentx # ERC-20 转账记录

合约:
  - ?module=contract&action=getabi # 合约 ABI
  - ?module=contract&action=getsourcecode # 合约源码

Gas:
  - ?module=gastracker&action=gasoracle # Gas 价格预估
```

### 5.4 Dune Analytics

| 属性         | 值                     |
| ------------ | ---------------------- |
| **官网**     | https://dune.com/      |
| **费用**     | 免费 (公开查询)        |
| **查询语言** | SQL (DuneSQL)          |
| **数据覆盖** | 多链链上数据, 社区查询 |

```sql
-- 查询 Uniswap V3 日交易量
SELECT
    date_trunc('day', block_time) as day,
    SUM(amount_usd) as volume
FROM uniswap_v3.trades
WHERE block_time > NOW() - INTERVAL '30' DAY
GROUP BY 1
ORDER BY 1
```

---

## 6. 社交与情绪数据 (免费)

### 6.1 Reddit API

| 属性                | 值                                            |
| ------------------- | --------------------------------------------- |
| **官网**            | https://www.reddit.com/dev/api/               |
| **费用**            | 免费                                          |
| **Rate Limit**      | 60 calls/min (OAuth)                          |
| **认证**            | OAuth 2.0                                     |
| **关键 Subreddits** | r/cryptocurrency, r/bitcoin, r/wallstreetbets |

#### 关键端点

```yaml
帖子:
  - GET /r/{subreddit}/hot # 热门帖子
  - GET /r/{subreddit}/new # 最新帖子
  - GET /r/{subreddit}/search # 搜索

用户:
  - GET /user/{username}/about # 用户信息
  - GET /user/{username}/submitted # 用户帖子
```

### 6.2 Fear & Greed Index

| 属性           | 值                                                  |
| -------------- | --------------------------------------------------- |
| **官网**       | https://alternative.me/crypto/fear-and-greed-index/ |
| **API**        | https://api.alternative.me/fng/                     |
| **费用**       | 完全免费                                            |
| **Rate Limit** | 无限制                                              |
| **更新频率**   | 每日                                                |

```yaml
端点:
  - GET /?limit=1 # 最新指数
  - GET /?limit=365 # 历史 365 天
  - GET /?date_format=us # 美国日期格式

响应示例: { 'data': [{ 'value': '45', 'value_classification': 'Fear', 'timestamp': '1704326400' }] }
```

### 6.3 CryptoPanic API

| 属性           | 值                                      |
| -------------- | --------------------------------------- |
| **官网**       | https://cryptopanic.com/developers/api/ |
| **费用**       | 免费 tier                               |
| **Rate Limit** | 5 calls/min                             |
| **数据类型**   | 新闻聚合, 情绪标注                      |

### 6.4 GitHub API

| 属性           | 值                                 |
| -------------- | ---------------------------------- |
| **官网**       | https://docs.github.com/en/rest    |
| **费用**       | 免费                               |
| **Rate Limit** | 60/hour (无认证), 5000/hour (认证) |
| **用途**       | 项目活跃度, 开发者活动             |

```yaml
关键端点:
  - GET /repos/{owner}/{repo} # 仓库信息
  - GET /repos/{owner}/{repo}/commits # 提交记录
  - GET /repos/{owner}/{repo}/contributors # 贡献者
  - GET /search/repositories # 搜索仓库
```

---

## 7. 宏观经济数据 (免费)

### 7.1 FRED API ★ (美联储经济数据)

| 属性           | 值                                         |
| -------------- | ------------------------------------------ |
| **官网**       | https://fred.stlouisfed.org/docs/api/fred/ |
| **费用**       | 完全免费                                   |
| **Rate Limit** | 无限制                                     |
| **数据覆盖**   | 800,000+ 经济时间序列                      |
| **认证**       | API Key (免费注册)                         |

#### 关键序列

| 序列 ID    | 名称               | 更新频率 |
| ---------- | ------------------ | -------- |
| `DFF`      | 联邦基金有效利率   | 日       |
| `T10Y2Y`   | 10年-2年国债利差   | 日       |
| `UNRATE`   | 失业率             | 月       |
| `CPIAUCSL` | CPI 消费者物价指数 | 月       |
| `GDP`      | 美国 GDP           | 季度     |
| `M2SL`     | M2 货币供应量      | 月       |
| `DGS10`    | 10年期国债收益率   | 日       |
| `VIXCLS`   | VIX 恐慌指数       | 日       |

#### 端点

```yaml
GET /fred/series/observations:
  参数:
    - series_id: 序列ID (如 DFF)
    - observation_start: 开始日期
    - observation_end: 结束日期
    - frequency: 频率 (d/w/m/q/a)
    - api_key: 你的 API Key
```

---

## 8. 替代数据源 (免费)

### 8.1 Polymarket API (预测市场)

| 属性         | 值                           |
| ------------ | ---------------------------- |
| **官网**     | https://docs.polymarket.com/ |
| **费用**     | 免费                         |
| **数据类型** | 事件赔率, 交易量, 历史价格   |

```yaml
端点:
  - GET /markets # 所有市场
  - GET /markets/{id} # 单个市场详情
  - GET /markets/{id}/prices # 价格历史
```

### 8.2 NewsAPI (新闻)

| 属性           | 值                   |
| -------------- | -------------------- |
| **官网**       | https://newsapi.org/ |
| **费用**       | 免费 tier (开发者)   |
| **Rate Limit** | 100 calls/day        |
| **数据覆盖**   | 80,000+ 新闻源       |

---

## 9. 避免的付费服务

以下服务虽然功能强大,但费用过高,我们使用免费替代方案:

| 付费服务               | 月费     | 免费替代方案                            | 覆盖程度 |
| ---------------------- | -------- | --------------------------------------- | -------- |
| ~~LunarCrush~~         | $200-500 | Reddit API + Fear & Greed + CryptoPanic | ~80%     |
| ~~Nansen~~             | $1,500+  | Etherscan + Dune + The Graph            | ~70%     |
| ~~Glassnode~~          | $800+    | CryptoQuant Free + DeFiLlama            | ~60%     |
| ~~Bloomberg Terminal~~ | $2,000+  | Yahoo Finance + FRED + Alpha Vantage    | ~50%     |
| ~~Santiment~~          | $500+    | Reddit + GitHub + CryptoCompare Social  | ~60%     |
| ~~Kaiko~~              | $1,000+  | CCXT + 交易所原生 API                   | ~90%     |
| ~~Messari Pro~~        | $300+    | CoinGecko + DeFiLlama                   | ~70%     |

---

## 10. 数据集成模式

### 10.1 统一连接器接口

```typescript
// shared/common-types/src/data-source.ts

interface DataSourceConfig {
  id: string
  name: string
  type: 'exchange' | 'market_data' | 'defi' | 'social' | 'macro' | 'alternative'
  baseUrl: string
  authType: 'none' | 'api_key' | 'oauth' | 'bearer'
  rateLimit: {
    requests: number
    period: 'second' | 'minute' | 'hour' | 'day'
  }
}

interface UnifiedDataFetcher {
  // 价格数据
  getPrice(symbol: string): Promise<PriceData>
  getOHLCV(symbol: string, interval: string, limit: number): Promise<OHLCV[]>

  // 订单簿
  getOrderBook(symbol: string, depth: number): Promise<OrderBook>

  // 历史数据
  getHistoricalData(symbol: string, start: Date, end: Date): Promise<OHLCV[]>
}
```

### 10.2 数据流管道

```
┌─────────────────────────────────────────────────────────────────┐
│                       数据采集管道                               │
│                                                                 │
│   ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐     │
│   │ Sources │───>│ Fetcher │───>│ Cleaner │───>│ Storage │     │
│   │         │    │         │    │         │    │         │     │
│   │ • API   │    │ • Rate  │    │ • Valid │    │ • Redis │     │
│   │ • WS    │    │   Limit │    │ • Dedup │    │ • Timesc│     │
│   │ • RSS   │    │ • Retry │    │ • Fill  │    │ • PG    │     │
│   └─────────┘    └─────────┘    └─────────┘    └─────────┘     │
│                                                                 │
│   ┌─────────────────────────────────────────────────────┐      │
│   │                   BullMQ 任务队列                    │      │
│   │                                                      │      │
│   │  ┌─────────┐  ┌─────────┐  ┌─────────┐             │      │
│   │  │ fetch:  │  │ fetch:  │  │ fetch:  │             │      │
│   │  │ price   │  │ ohlcv   │  │ social  │             │      │
│   │  │ (1s)    │  │ (1m)    │  │ (15m)   │             │      │
│   │  └─────────┘  └─────────┘  └─────────┘             │      │
│   └─────────────────────────────────────────────────────┘      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 11. 代码示例

### 11.1 Python: Binance 数据采集

```python
# data-pipeline/market-data-collector/src/collectors/binance.py

import ccxt
import asyncio
from typing import List, Dict

class BinanceCollector:
    """Binance 数据采集器 (使用 CCXT)"""

    def __init__(self, api_key: str = None, secret: str = None):
        self.exchange = ccxt.binance({
            'apiKey': api_key,
            'secret': secret,
            'enableRateLimit': True,  # 自动处理 rate limit
            'options': {
                'defaultType': 'spot',  # 或 'future'
            }
        })

    async def fetch_ohlcv(
        self,
        symbol: str,
        timeframe: str = '1h',
        limit: int = 100
    ) -> List[Dict]:
        """获取 K 线数据"""
        ohlcv = await asyncio.to_thread(
            self.exchange.fetch_ohlcv,
            symbol,
            timeframe,
            limit=limit
        )

        return [
            {
                'timestamp': candle[0],
                'open': candle[1],
                'high': candle[2],
                'low': candle[3],
                'close': candle[4],
                'volume': candle[5],
            }
            for candle in ohlcv
        ]

    async def fetch_ticker(self, symbol: str) -> Dict:
        """获取最新行情"""
        ticker = await asyncio.to_thread(
            self.exchange.fetch_ticker,
            symbol
        )
        return {
            'symbol': ticker['symbol'],
            'last': ticker['last'],
            'bid': ticker['bid'],
            'ask': ticker['ask'],
            'volume': ticker['baseVolume'],
            'change_24h': ticker['percentage'],
        }

    async def watch_trades(self, symbol: str, callback):
        """WebSocket 实时成交 (需要 ccxt.pro)"""
        # 注: ccxt.pro 是付费版, 可用原生 WebSocket 替代
        pass


# 使用示例
async def main():
    collector = BinanceCollector()

    # 获取 BTC/USDT 小时 K 线
    ohlcv = await collector.fetch_ohlcv('BTC/USDT', '1h', 24)
    print(f"最新收盘价: {ohlcv[-1]['close']}")

    # 获取实时行情
    ticker = await collector.fetch_ticker('BTC/USDT')
    print(f"BTC 当前价格: ${ticker['last']:,.2f}")

if __name__ == '__main__':
    asyncio.run(main())
```

### 11.2 Python: DeFiLlama 收益率查询

```python
# data-pipeline/market-data-collector/src/collectors/defillama.py

import httpx
from typing import List, Dict, Optional

class DeFiLlamaCollector:
    """DeFiLlama 数据采集器"""

    BASE_URL = "https://yields.llama.fi"

    def __init__(self):
        self.client = httpx.AsyncClient(timeout=30.0)

    async def get_pools(
        self,
        chain: Optional[str] = None,
        project: Optional[str] = None,
        min_tvl: float = 100000,
        min_apy: float = 0
    ) -> List[Dict]:
        """获取收益池列表"""
        response = await self.client.get(f"{self.BASE_URL}/pools")
        pools = response.json()['data']

        # 过滤
        filtered = []
        for pool in pools:
            if chain and pool.get('chain') != chain:
                continue
            if project and pool.get('project') != project:
                continue
            if pool.get('tvlUsd', 0) < min_tvl:
                continue
            if pool.get('apy', 0) < min_apy:
                continue
            filtered.append({
                'pool_id': pool['pool'],
                'chain': pool['chain'],
                'project': pool['project'],
                'symbol': pool['symbol'],
                'tvl_usd': pool['tvlUsd'],
                'apy': pool['apy'],
                'apy_base': pool.get('apyBase'),
                'apy_reward': pool.get('apyReward'),
            })

        return sorted(filtered, key=lambda x: x['apy'], reverse=True)

    async def get_protocol_tvl(self, protocol: str) -> Dict:
        """获取协议 TVL"""
        response = await self.client.get(
            f"https://api.llama.fi/tvl/{protocol}"
        )
        return {'protocol': protocol, 'tvl': response.json()}


# 使用示例
async def main():
    collector = DeFiLlamaCollector()

    # 获取以太坊上 APY > 5% 的池子
    pools = await collector.get_pools(
        chain='Ethereum',
        min_tvl=1_000_000,
        min_apy=5.0
    )

    print("Top 5 Ethereum Yield Pools:")
    for pool in pools[:5]:
        print(f"  {pool['project']}/{pool['symbol']}: "
              f"{pool['apy']:.2f}% APY, ${pool['tvl_usd']/1e6:.1f}M TVL")

if __name__ == '__main__':
    import asyncio
    asyncio.run(main())
```

### 11.3 TypeScript: 统一数据采集服务

```typescript
// data-pipeline/market-data-collector/src/unified-collector.ts

import { Redis } from 'ioredis'
import { Queue, Worker } from 'bullmq'

interface CollectorConfig {
  source: 'binance' | 'coingecko' | 'defillama' | 'fred'
  symbols: string[]
  interval: number // 毫秒
}

class UnifiedCollector {
  private redis: Redis
  private queue: Queue

  constructor(redisUrl: string) {
    this.redis = new Redis(redisUrl)
    this.queue = new Queue('data-collection', { connection: this.redis })
  }

  async scheduleCollection(config: CollectorConfig): Promise<void> {
    await this.queue.add(
      `collect:${config.source}`,
      { symbols: config.symbols },
      {
        repeat: { every: config.interval },
        removeOnComplete: 100,
        removeOnFail: 50,
      }
    )
  }

  async cachePrice(symbol: string, price: number): Promise<void> {
    const key = `price:${symbol}`
    await this.redis.set(
      key,
      JSON.stringify({
        price,
        timestamp: Date.now(),
      }),
      'EX',
      60
    ) // 60秒过期
  }

  async getCachedPrice(symbol: string): Promise<number | null> {
    const data = await this.redis.get(`price:${symbol}`)
    if (!data) return null
    return JSON.parse(data).price
  }
}

// Worker 处理采集任务
const worker = new Worker(
  'data-collection',
  async (job) => {
    const { symbols } = job.data

    switch (job.name) {
      case 'collect:binance':
        // 调用 Binance API
        break
      case 'collect:coingecko':
        // 调用 CoinGecko API
        break
      // ...
    }
  },
  { connection: new Redis(process.env.REDIS_URL!) }
)
```

### 11.4 Python: FRED 宏观数据

```python
# data-pipeline/market-data-collector/src/collectors/fred.py

import httpx
from datetime import datetime, timedelta
from typing import List, Dict

class FREDCollector:
    """美联储经济数据 (FRED) 采集器"""

    BASE_URL = "https://api.stlouisfed.org/fred"

    # 常用序列
    SERIES = {
        'fed_rate': 'DFF',           # 联邦基金利率
        'yield_curve': 'T10Y2Y',     # 10年-2年利差
        'unemployment': 'UNRATE',     # 失业率
        'cpi': 'CPIAUCSL',           # CPI
        'vix': 'VIXCLS',             # VIX 恐慌指数
        'm2': 'M2SL',                # M2 货币供应
        'treasury_10y': 'DGS10',     # 10年期国债
    }

    def __init__(self, api_key: str):
        self.api_key = api_key
        self.client = httpx.AsyncClient()

    async def get_series(
        self,
        series_id: str,
        start_date: datetime = None,
        end_date: datetime = None
    ) -> List[Dict]:
        """获取时间序列数据"""
        if not start_date:
            start_date = datetime.now() - timedelta(days=365)
        if not end_date:
            end_date = datetime.now()

        response = await self.client.get(
            f"{self.BASE_URL}/series/observations",
            params={
                'series_id': series_id,
                'api_key': self.api_key,
                'file_type': 'json',
                'observation_start': start_date.strftime('%Y-%m-%d'),
                'observation_end': end_date.strftime('%Y-%m-%d'),
            }
        )

        data = response.json()['observations']
        return [
            {
                'date': obs['date'],
                'value': float(obs['value']) if obs['value'] != '.' else None
            }
            for obs in data
        ]

    async def get_macro_snapshot(self) -> Dict:
        """获取宏观经济快照"""
        snapshot = {}
        for name, series_id in self.SERIES.items():
            data = await self.get_series(series_id)
            if data:
                # 获取最新值
                latest = next((d for d in reversed(data) if d['value']), None)
                if latest:
                    snapshot[name] = {
                        'value': latest['value'],
                        'date': latest['date'],
                        'series_id': series_id,
                    }
        return snapshot


# 使用示例
async def main():
    collector = FREDCollector(api_key='your_api_key')

    # 获取宏观快照
    snapshot = await collector.get_macro_snapshot()

    print("=== 宏观经济快照 ===")
    print(f"联邦基金利率: {snapshot['fed_rate']['value']}%")
    print(f"10年-2年利差: {snapshot['yield_curve']['value']}%")
    print(f"VIX 恐慌指数: {snapshot['vix']['value']}")
    print(f"失业率: {snapshot['unemployment']['value']}%")

if __name__ == '__main__':
    import asyncio
    asyncio.run(main())
```

---

## 附录: 快速参考表

### API Rate Limits 速查

| 数据源        | 免费限制  | 建议间隔 |
| ------------- | --------- | -------- |
| Binance REST  | 1200/min  | 50ms     |
| Binance WS    | 5 msg/sec | 200ms    |
| CoinGecko     | 30/min    | 2s       |
| Alpha Vantage | 5/min     | 12s      |
| Etherscan     | 5/sec     | 200ms    |
| Reddit        | 60/min    | 1s       |
| FRED          | 无限制    | 100ms    |
| DeFiLlama     | 无限制    | 100ms    |

### 环境变量模板

```bash
# .env.data-sources

# === 交易所 ===
BINANCE_API_KEY=
BINANCE_API_SECRET=
OKX_API_KEY=
OKX_API_SECRET=
OKX_PASSPHRASE=
ALPACA_API_KEY=
ALPACA_API_SECRET=

# === 市场数据 ===
COINGECKO_API_KEY=        # 可选 (Demo Key)
ALPHA_VANTAGE_API_KEY=
CRYPTOCOMPARE_API_KEY=

# === 链上数据 ===
ETHERSCAN_API_KEY=
POLYGON_ETHERSCAN_KEY=
ARBISCAN_API_KEY=

# === 社交数据 ===
REDDIT_CLIENT_ID=
REDDIT_CLIENT_SECRET=
GITHUB_TOKEN=

# === 宏观数据 ===
FRED_API_KEY=
```

---

**文档版本历史**

| 版本  | 日期       | 变更说明                                   |
| ----- | ---------- | ------------------------------------------ |
| 1.0.0 | 2026-01-04 | 初始版本: 信息架构、全数据源规格、代码示例 |

---

**维护者**: OpenAlpha 数据工程组  
**最后更新**: 2026-01-04
