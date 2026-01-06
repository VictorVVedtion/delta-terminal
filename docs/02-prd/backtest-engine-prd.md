# 回测引擎 PRD

> **模块代号**: Module-C | **版本**: 1.0 | **更新日期**: 2026-01-05 **负责团队**: Data Pipeline Team
> | **Phase**: 2 - PRD Generation

---

## 1. 模块概述

### 1.1 业务目标

回测引擎是 Delta
Terminal 的策略验证核心，通过历史数据模拟策略执行，帮助用户在实际投入资金前评估策略表现。

### 1.2 核心特性

- **事件驱动架构**: 精确模拟真实交易场景
- **多指标分析**: 收益率、回撤、夏普比率、VaR 等
- **高性能**: 10,000+ bars/s 处理速度
- **可视化报告**: HTML 交互式报告 + Excel 导出

### 1.3 性能指标

| 指标        | 目标       | 实际      |
| ----------- | ---------- | --------- |
| 处理速度    | 10K bars/s | ✅ 已达成 |
| 1年数据回测 | < 10s      | ✅ 已达成 |
| 准确率      | ≥ 95%      | ✅ 已达成 |

---

## 2. 需求清单

### 2.1 功能需求

| ID      | 需求描述                            | 优先级 | 状态      | 来源                      |
| ------- | ----------------------------------- | ------ | --------- | ------------------------- |
| FR-C001 | 事件驱动回测框架                    | P0     | ✅ 已实现 | backtest-engine/          |
| FR-C002 | 支持多时间粒度 (1m/5m/15m/1h/4h/1d) | P0     | ✅ 已实现 | features.md:734           |
| FR-C003 | 回测报告生成 (HTML)                 | P0     | ✅ 已实现 | reports/                  |
| FR-C004 | 回测报告导出 (Excel)                | P0     | ✅ 已实现 | mvp-core.md:107           |
| FR-C005 | PDF 报告生成                        | P2     | ⚠️ TODO   | reports.py:24             |
| FR-C006 | RSI 策略实现                        | P1     | ⚠️ TODO   | backtest.py:214           |
| FR-C007 | 突破策略实现                        | P1     | ⚠️ TODO   | backtest.py:220           |
| FR-C008 | 实现数据库连接与查询                | P0     | ⚠️ TODO   | data_handler.py:214       |
| FR-C009 | CSV 数据加载                        | P1     | ⚠️ TODO   | data_handler.py:220       |
| FR-C010 | 参数优化 (遗传算法)                 | P2     | ⚠️ 待实现 | features.md:782-798       |
| FR-C011 | 策略对比功能                        | P1     | ✅ 已实现 | features.md:801-816       |
| FR-C012 | 从数据库加载完整回测结果            | P0     | ⚠️ TODO   | history/[id]/route.ts:22  |
| FR-C013 | 加载历史回测详情                    | P0     | ⚠️ TODO   | backtest/page.tsx:127     |
| FR-C014 | 计算平均持仓时间                    | P1     | ⚠️ TODO   | backtest/run/route.ts:805 |

### 2.2 指标体系

#### 收益指标

| 指标         | 说明               | 状态 |
| ------------ | ------------------ | ---- |
| 总收益率     | 策略总体收益百分比 | ✅   |
| 年化收益率   | 收益率年化         | ✅   |
| 月度收益     | 按月统计收益       | ✅   |
| 最大单笔盈利 | 单次交易最大收益   | ✅   |
| 最大单笔亏损 | 单次交易最大损失   | ✅   |

#### 风险指标

| 指标       | 说明               | 状态 |
| ---------- | ------------------ | ---- |
| 最大回撤   | 峰值到谷底最大跌幅 | ✅   |
| 夏普比率   | 风险调整后收益     | ✅   |
| 索提诺比率 | 下行风险调整收益   | ✅   |
| VaR (95%)  | 风险价值           | ✅   |
| CVaR (95%) | 条件风险价值       | ✅   |
| 波动率     | 收益标准差         | ✅   |

#### 交易指标

| 指标         | 说明              | 状态    |
| ------------ | ----------------- | ------- |
| 胜率         | 盈利交易占比      | ✅      |
| 盈亏比       | 平均盈利/平均亏损 | ✅      |
| 交易次数     | 总交易数量        | ✅      |
| 平均持仓时间 | 每笔交易平均时长  | ⚠️ TODO |

---

## 3. 功能详情

### 3.1 事件驱动架构

#### 核心组件

```
┌─────────────────────────────────────────────────────────────┐
│                    EventEngine (事件引擎)                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ MarketEvent │  │ SignalEvent │  │ OrderEvent/FillEvent│  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
         │                   │                     │
         ▼                   ▼                     ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│ DataHandler     │  │ Strategy        │  │ ExecutionHandler│
│ - 历史数据加载  │  │ - 信号生成      │  │ - 订单执行模拟  │
│ - K线数据流     │  │ - 指标计算      │  │ - 滑点/手续费   │
└─────────────────┘  └─────────────────┘  └─────────────────┘
                                                  │
                                                  ▼
                                         ┌─────────────────┐
                                         │ Portfolio       │
                                         │ - 持仓管理      │
                                         │ - 资金管理      │
                                         │ - 盈亏计算      │
                                         └─────────────────┘
```

#### 事件类型

| 事件        | 说明         | 触发时机  |
| ----------- | ------------ | --------- |
| MarketEvent | 市场数据更新 | 每根 K 线 |
| SignalEvent | 交易信号     | 策略触发  |
| OrderEvent  | 订单创建     | 信号确认  |
| FillEvent   | 成交回报     | 订单执行  |

### 3.2 回测流程

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant Engine
    participant DataHandler

    User->>Frontend: 配置回测参数
    Frontend->>API: POST /backtest/run
    API->>Engine: 创建回测任务
    Engine->>DataHandler: 加载历史数据

    loop 每根K线
        DataHandler->>Engine: MarketEvent
        Engine->>Engine: 策略计算
        Engine->>Engine: 生成信号
        Engine->>Engine: 执行订单
        Engine->>Engine: 更新持仓
    end

    Engine->>API: 回测完成
    API->>Frontend: 返回结果
    Frontend->>User: 展示报告
```

### 3.3 报告系统

#### HTML 报告内容

| 模块       | 内容         | 状态    |
| ---------- | ------------ | ------- |
| 摘要       | 关键指标概览 | ✅      |
| 收益曲线   | 累计收益走势 | ✅      |
| 回撤图     | 回撤幅度变化 | ✅      |
| 月度热力图 | 月度收益分布 | ✅      |
| 交易列表   | 详细交易记录 | ✅      |
| 持仓分析   | 持仓时间分布 | ⚠️ TODO |

#### 导出格式

| 格式  | 内容           | 状态    |
| ----- | -------------- | ------- |
| HTML  | 交互式完整报告 | ✅      |
| Excel | 数据表格导出   | ✅      |
| PDF   | 可打印报告     | ⚠️ TODO |
| JSON  | 原始数据       | ✅      |

---

## 4. 技术实现

### 4.1 架构图

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ BacktestPage│  │ StatsCard   │  │ EquityCurve         │  │
│  │ /backtest   │  │ 指标展示    │  │ 收益曲线            │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    ▼                   ▼
        ┌───────────────────┐  ┌───────────────────┐
        │ Next.js API Route │  │ Strategy Service  │
        │ /api/backtest/*   │  │ 策略配置获取      │
        └───────────────────┘  └───────────────────┘
                    │
                    ▼
        ┌───────────────────────────────────────────┐
        │         Backtest Engine (Python)          │
        │         :8010                             │
        │  ┌─────────┐  ┌─────────┐  ┌─────────┐   │
        │  │EventEng │  │DataHdlr │  │Portfolio│   │
        │  └─────────┘  └─────────┘  └─────────┘   │
        │  ┌─────────┐  ┌─────────┐  ┌─────────┐   │
        │  │Execution│  │Metrics  │  │Reports  │   │
        │  └─────────┘  └─────────┘  └─────────┘   │
        └───────────────────────────────────────────┘
```

### 4.2 代码映射

| 层级            | 模块           | 代码路径                                                      |
| --------------- | -------------- | ------------------------------------------------------------- |
| **前端页面**    | 回测页         | `src/app/backtest/page.tsx`                                   |
| **前端组件**    | 回测历史       | `src/components/backtest/BacktestHistory.tsx`                 |
|                 | 统计卡片       | `src/components/backtest/BacktestStatsCard.tsx`               |
| **前端 Store**  | Backtest Store | `src/store/backtest.ts`                                       |
| **API 路由**    | 回测运行       | `src/app/api/backtest/run/route.ts`                           |
|                 | 回测取消       | `src/app/api/backtest/cancel/route.ts`                        |
|                 | 历史查询       | `src/app/api/backtest/history/[id]/route.ts`                  |
| **Python 引擎** | 事件引擎       | `data-pipeline/backtest-engine/src/engine/event_engine.py`    |
|                 | 回测引擎       | `data-pipeline/backtest-engine/src/engine/backtest_engine.py` |
|                 | 数据处理       | `data-pipeline/backtest-engine/src/engine/data_handler.py`    |
|                 | 执行模块       | `data-pipeline/backtest-engine/src/engine/execution.py`       |
|                 | 组合管理       | `data-pipeline/backtest-engine/src/engine/portfolio.py`       |
| **指标计算**    | 性能指标       | `data-pipeline/backtest-engine/src/metrics/performance.py`    |
|                 | 风险指标       | `data-pipeline/backtest-engine/src/metrics/risk.py`           |
| **报告生成**    | 报告生成器     | `data-pipeline/backtest-engine/src/reports/generator.py`      |
| **API 端点**    | 回测接口       | `data-pipeline/backtest-engine/src/api/endpoints/backtest.py` |
|                 | 报告接口       | `data-pipeline/backtest-engine/src/api/endpoints/reports.py`  |

### 4.3 API 接口

#### POST /api/backtest/run

```typescript
// Request
interface BacktestRequest {
  strategyId: string
  symbol: string
  timeframe: '1m' | '5m' | '15m' | '1h' | '4h' | '1d'
  startDate: string // ISO 8601
  endDate: string
  initialCapital: number
  commission: number // 0.001 = 0.1%
  slippage: number // 0.0005 = 0.05%
}

// Response
interface BacktestResponse {
  backtestId: string
  status: 'running' | 'completed' | 'failed'
  progress?: number
}
```

#### GET /api/backtest/result/:id

```typescript
// Response
interface BacktestResult {
  id: string
  strategyId: string
  status: 'completed' | 'failed'
  metrics: {
    totalReturn: number
    annualizedReturn: number
    maxDrawdown: number
    sharpeRatio: number
    sortinoRatio: number
    winRate: number
    profitFactor: number
    totalTrades: number
    var95: number
    cvar95: number
  }
  trades: Trade[]
  equityCurve: EquityPoint[]
  reportUrl: string
}
```

#### GET /api/backtest/report/:id

```typescript
// Query params
interface ReportQuery {
  format: 'html' | 'excel' | 'pdf' | 'json'
}

// Response: File download
```

---

## 5. 验收标准

### 5.1 功能验收

| 场景       | 验收标准            | 测试方法   |
| ---------- | ------------------- | ---------- |
| 基础回测   | 单交易对回测完成    | 集成测试   |
| 多时间粒度 | 所有粒度支持        | 参数化测试 |
| 报告生成   | HTML/Excel 正常导出 | 输出验证   |
| 策略对比   | 多策略同时回测对比  | E2E 测试   |

### 5.2 性能验收

| 指标        | 目标       | 测试方法 |
| ----------- | ---------- | -------- |
| 处理速度    | 10K bars/s | 性能测试 |
| 1年数据回测 | < 10s      | 计时测试 |
| 内存占用    | < 500MB    | 资源监控 |
| 并发任务    | 10+        | 压力测试 |

### 5.3 准确性验证

| 验证项   | 方法            |
| -------- | --------------- |
| 收益计算 | 手工验算对比    |
| 回撤计算 | 峰值追踪验证    |
| 夏普比率 | 标准公式验证    |
| 交易成本 | 滑点+手续费核对 |

---

## 6. 依赖关系

### 6.1 上游依赖

| 依赖             | 说明        | 重要程度 |
| ---------------- | ----------- | -------- |
| Strategy Service | 策略配置    | 核心     |
| Market Data      | 历史K线数据 | 核心     |
| Database         | 结果存储    | 高       |

### 6.2 下游影响

| 影响模块 | 说明                 |
| -------- | -------------------- |
| 策略管理 | 回测结果影响策略评分 |
| 模拟盘   | 回测通过后可部署模拟 |
| 风险管理 | 提供历史风险数据     |

---

## 7. 待办事项

### 7.1 P0 待完成

- [ ] FR-C008: 数据库连接与查询
- [ ] FR-C012: 完整回测结果加载
- [ ] FR-C013: 历史回测详情加载

### 7.2 P1 待完成

- [ ] FR-C005: PDF 报告生成
- [ ] FR-C006: RSI 策略实现
- [ ] FR-C007: 突破策略实现
- [ ] FR-C009: CSV 数据加载
- [ ] FR-C014: 平均持仓时间计算

### 7.3 Post-MVP

- [ ] FR-C010: 参数优化 (遗传算法)
- [ ] Walk-forward 分析
- [ ] 蒙特卡洛模拟
- [ ] 多资产组合回测

---

## 8. 变更记录

| 日期       | 版本 | 变更内容                          | 作者                     |
| ---------- | ---- | --------------------------------- | ------------------------ |
| 2026-01-05 | 1.0  | 初始版本，整合自 Phase 1 需求清单 | Product Doc Orchestrator |

---

**文档生成者**: Product Doc Orchestrator **数据来源**: requirements-inventory.md, features.md,
mvp-core.md
