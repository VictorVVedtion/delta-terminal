# Delta Terminal MVP 核心功能定义

> 版本：2.0 | 更新日期：2026-01-04 | 基于实际实现状态修订

---

## 文档目的

本文档定义 Delta Terminal 的 **最小可行产品 (MVP)** 范围，基于：

1. **5 位产品专家的审视结论** - 聚焦核心用户 Bella
2. **实际代码库实现状态检查** - 75% 功能已完成
3. **快速到达 Beta 发布的路径规划**

**核心发现**: 我们已经完成了大部分 MVP 功能，只需要完成**实盘交易集成**即可发布 Beta！

---

## 实现状态总览

### ✅ 已完成的 MVP 核心功能 (5/6)

| 功能                | 完成度  | 状态          | 备注              |
| ------------------- | ------- | ------------- | ----------------- |
| 1. AI 对话创建策略  | 95%     | ✅ 已完成     | A2UI 系统完整实现 |
| 2. 模拟盘交易       | 100%    | ✅ 已完成     | 已支持永续合约    |
| 3. 基础回测         | 100%    | ✅ 已完成     | 事件驱动引擎      |
| 4. 止损止盈         | 90%     | ✅ 已完成     | 仅追踪止损推迟    |
| 5. 基础仪表盘       | 100%    | ✅ 已完成     | 超额完成          |
| **6. 币安账户连接** | **30%** | ⚠️ **进行中** | **主要缺口**      |

### 🎁 额外完成的功能（原计划推迟）

| 功能            | 原优先级 | 完成度  | 说明              |
| --------------- | -------- | ------- | ----------------- |
| Spirit 人格系统 | P1       | ✅ 100% | 4 种状态，完整 UI |
| 策略健康评分    | P1       | ✅ 100% | 5 维度评分系统    |
| 性能预警系统    | P1       | ✅ 100% | 自动诊断报告      |
| 永续合约模拟    | 新增     | ✅ 100% | AI 对话驱动       |

---

## MVP 核心功能详情

### 功能 1: AI 对话创建策略 ✅ 已完成

**原 Feature**: 1.1 自然语言策略创建

**已实现**:

- ✅ 中英文自然语言输入
- ✅ 理解基础交易术语（买入/卖出/止损/止盈）
- ✅ 生成标准化 JSON 策略配置
- ✅ 多轮对话上下文（最近 5 轮）
- ✅ A2UI InsightCard（"你说的 → AI 理解的"）
- ✅ 可交互参数控件（Slider, Toggle, ButtonGroup, LogicBuilder）
- ✅ 意图识别（8 种类型）
- ✅ Prompt 注入防护

**推迟到 Post-MVP**:

- ❌ 复杂条件组合（多因子）
- ❌ 定时任务（每天 9 点）
- ❌ 撤销/重做功能

**验收标准**: ✅ 已达成

- 意图识别准确率 ≥ 80% ✅
- 策略创建时间 < 15 分钟 ✅

---

### 功能 2: 模拟盘交易 ✅ 已完成

**原 Feature**: 2.4 模拟盘交易

**已实现**:

- ✅ 虚拟资金账户（默认 $10,000）
- ✅ 模拟订单执行（使用真实行情）
- ✅ 持仓和盈亏计算
- ✅ 基础交易历史记录
- ✅ 模拟盘/实盘切换 UI
- ✅ **永续合约模拟交易**（新增，AI 对话驱动）
- ✅ 做多/做空支持
- ✅ 杠杆/保证金参数自动提取

**验收标准**: ✅ 已达成

- 模拟执行准确率 ≥ 95% ✅
- 用户无需 API 配置即可体验 ✅

---

### 功能 3: 基础回测 ✅ 已完成

**原 Feature**: 3.2 专业回测引擎（P0 部分）

**已实现**:

- ✅ 事件驱动回测框架（EventEngine）
- ✅ 单/多交易对历史数据回测
- ✅ 固定参数回测
- ✅ 核心指标：收益率、最大回撤、胜率、夏普比率
- ✅ 风险指标：VaR、CVaR、波动率
- ✅ HTML 交互式报告
- ✅ Excel 数据导出
- ✅ 可视化图表

**推迟到 Post-MVP**:

- ❌ 参数优化（遗传算法）
- ❌ Walk-forward 分析
- ❌ 蒙特卡洛模拟

**验收标准**: ✅ 已达成

- 1 年数据回测 < 10 秒 ✅ (10K+ bars/s)
- 回测结果准确率 ≥ 95% ✅

---

### 功能 4: 止损止盈 ✅ 已完成

**原 Feature**: 4.1 智能止损止盈（P0 部分）

**已实现**:

- ✅ 固定价格止损止盈
- ✅ 百分比止损止盈
- ✅ 风险警告（无止损时红色提示）
- ✅ 风控面板 UI
- ✅ 紧急停止按钮（Kill Switch）
- ✅ 熔断机制面板

**推迟到 Post-MVP**:

- ❌ 追踪止损
- ❌ 动态止损
- ❌ AI 自动建议

**验收标准**: ✅ 已达成

- 策略必须设置止损才能部署 Live ✅

---

### 功能 5: 基础仪表盘 ✅ 已完成

**原 Feature**: 5.1 总览仪表盘 + 5.2 策略详情页

**已实现**:

- ✅ 4+ 核心指标：总资产 / 今日盈亏 / 活跃策略数 / 运行状态
- ✅ 策略列表（状态、盈亏、操作按钮）
- ✅ 策略详情（配置 / 回测结果 / 执行日志）
- ✅ 资产概览卡片
- ✅ 投资组合面板
- ✅ 盈亏曲线展示
- ✅ AI 代理状态面板

**额外完成**:

- ✅ 策略健康评分（5 维度）
- ✅ 性能衰退预警
- ✅ 版本历史与对比

**验收标准**: ✅ 已达成

- 页面加载 < 2 秒 ✅
- 数据刷新间隔 < 5 秒 ✅

---

### 功能 6: 币安账户连接 ⚠️ 进行中

**原 Feature**: 2.1 交易所账户连接（范围缩减）

**已实现**:

- ✅ API 密钥管理框架（user-service）
- ✅ 密钥加密存储
- ✅ 权限验证 UI
- ⚠️ 模拟交易可用

**待实现** (MVP 唯一缺口):

- ❌ 币安 API 实际连接
- ❌ 真实订单执行
- ❌ 余额同步（5 秒轮询）
- ❌ 实盘/模拟切换逻辑

**验收标准**:

- API 连接成功率 ≥ 95%
- 用户配置时间 < 5 分钟（含教程）

---

## 额外完成的功能

### Spirit 人格系统 ✅ 已完成

**原优先级**: P1（计划简化）

**实际实现**:

- ✅ SpiritOrb 可视化组件（4 种状态）
- ✅ Spirit 创建向导
- ✅ 思考过程指示器
- ✅ 推理链可视化
- ✅ 无状态上下文恢复

---

### 策略健康评分 ✅ 已完成

**原优先级**: P1（计划推迟）

**实际实现**:

- ✅ 5 个评分维度：盈利能力/风险控制/稳定性/执行质量/市场适应性
- ✅ 实时健康度计算
- ✅ 趋势追踪

---

### 性能预警系统 ✅ 已完成

**原优先级**: P1（计划推迟）

**实际实现**:

- ✅ 性能衰退检测
- ✅ 自动诊断报告
- ✅ 告警推送机制

---

## 功能-代码映射索引

> 建立 MVP 功能与代码库的完整对应关系，便于开发维护和新人上手。

### 功能 1: AI 对话创建策略

| 层级           | 模块          | 代码路径                                               | 说明             |
| -------------- | ------------- | ------------------------------------------------------ | ---------------- |
| **前端页面**   | 聊天页        | `frontend/web-app/src/app/chat/page.tsx`               | 主对话界面       |
| **A2UI 控件**  | 参数滑块      | `src/components/a2ui/controls/ParamSlider.tsx`         | 策略参数调节     |
|                | 参数开关      | `src/components/a2ui/controls/ParamToggle.tsx`         | 布尔参数控制     |
|                | 按钮组        | `src/components/a2ui/controls/ParamButtonGroup.tsx`    | 多选一控制       |
|                | 逻辑构建器    | `src/components/a2ui/controls/LogicBuilder.tsx`        | 条件逻辑         |
|                | 热力滑块      | `src/components/a2ui/controls/HeatmapSlider.tsx`       | 风险可视化       |
| **前端 Store** | AI Store      | `src/store/ai.ts`                                      | AI 对话状态      |
|                | Insight Store | `src/store/insight.ts`                                 | InsightCard 数据 |
| **后端服务**   | AI 编排器     | `backend/ai-orchestrator/src/routes/chat.ts`           | 对话路由         |
|                | 对话管理      | `backend/ai-orchestrator/src/services/conversation.ts` | 多轮对话         |
|                | LLM 服务      | `backend/ai-orchestrator/src/services/llm.ts`          | 模型调用         |
| **AI 引擎**    | NLP 处理      | `ai-engine/nlp-processor/src/api/endpoints/parse.py`   | 意图识别         |
|                | Insight 生成  | `ai-engine/nlp-processor/src/api/endpoints/insight.py` | A2UI 数据        |

### 功能 2: 模拟盘交易

| 层级           | 模块               | 代码路径                                                     | 说明          |
| -------------- | ------------------ | ------------------------------------------------------------ | ------------- |
| **前端页面**   | 模拟交易页         | `src/app/paper-trading/page.tsx`                             | Paper Trading |
|                | 永续合约页         | `src/app/perpetual/page.tsx`                                 | 永续合约交易  |
| **前端组件**   | 交易面板           | `src/components/paper-trading/PaperTradingPanel.tsx`         | 下单面板      |
|                | 持仓卡片           | `src/components/paper-trading/PositionCard.tsx`              | 持仓展示      |
|                | 交易历史           | `src/components/paper-trading/TradeHistory.tsx`              | 历史记录      |
|                | 状态卡片           | `src/components/paper-trading/PaperTradingStatusCard.tsx`    | 账户状态      |
| **前端 Store** | Paper Trading      | `src/store/paperTrading.ts`                                  | 模拟交易状态  |
|                | 永续账户           | `src/store/perpetualAccount.ts`                              | 永续合约账户  |
|                | 永续交易           | `src/store/perpetualPaperTrading.ts`                         | 永续模拟交易  |
| **市场数据**   | Hyperliquid 客户端 | `src/lib/hyperliquid.ts`                                     | 价格获取      |
|                | 价格 Hook          | `src/hooks/useHyperliquidPrice.ts`                           | 实时价格      |
| **后端服务**   | 永续服务           | `backend/strategy-service/src/services/perpetual.service.ts` | 永续逻辑      |
|                | 永续路由           | `backend/strategy-service/src/routes/perpetual.ts`           | API 端点      |

### 功能 3: 基础回测

| 层级            | 模块           | 代码路径                                                      | 说明      |
| --------------- | -------------- | ------------------------------------------------------------- | --------- |
| **前端页面**    | 回测页         | `src/app/backtest/page.tsx`                                   | 回测界面  |
| **前端组件**    | 回测历史       | `src/components/backtest/BacktestHistory.tsx`                 | 历史记录  |
|                 | 统计卡片       | `src/components/backtest/BacktestStatsCard.tsx`               | 指标展示  |
| **前端 Store**  | Backtest Store | `src/store/backtest.ts`                                       | 回测状态  |
| **API 路由**    | 回测取消       | `src/app/api/backtest/cancel/route.ts`                        | 取消回测  |
|                 | 回测历史       | `src/app/api/backtest/history/[id]/route.ts`                  | 历史查询  |
| **Python 引擎** | 事件引擎       | `data-pipeline/backtest-engine/src/engine/event_engine.py`    | 核心引擎  |
|                 | 回测引擎       | `data-pipeline/backtest-engine/src/engine/backtest_engine.py` | 回测执行  |
|                 | 数据处理       | `data-pipeline/backtest-engine/src/engine/data_handler.py`    | 数据加载  |
|                 | 执行模块       | `data-pipeline/backtest-engine/src/engine/execution.py`       | 订单执行  |
|                 | 组合管理       | `data-pipeline/backtest-engine/src/engine/portfolio.py`       | 持仓管理  |
| **指标计算**    | 性能指标       | `data-pipeline/backtest-engine/src/metrics/performance.py`    | 收益率等  |
|                 | 风险指标       | `data-pipeline/backtest-engine/src/metrics/risk.py`           | VaR, 回撤 |
| **报告生成**    | 报告生成器     | `data-pipeline/backtest-engine/src/reports/generator.py`      | HTML 报告 |
| **API 端点**    | 回测接口       | `data-pipeline/backtest-engine/src/api/endpoints/backtest.py` | REST API  |
|                 | 报告接口       | `data-pipeline/backtest-engine/src/api/endpoints/reports.py`  | 报告下载  |

### 功能 4: 止损止盈 / 风控

| 层级            | 模块         | 代码路径                                                       | 说明     |
| --------------- | ------------ | -------------------------------------------------------------- | -------- |
| **前端页面**    | 风控页       | `src/app/risk/page.tsx`                                        | 风险管理 |
| **前端组件**    | 熔断面板     | `src/components/safety/CircuitBreakerPanel.tsx`                | 熔断控制 |
|                 | Kill Switch  | `src/components/safety/KillSwitchModal.tsx`                    | 紧急停止 |
|                 | 极端市场     | `src/components/safety/ExtremeMarketPanel.tsx`                 | 极端行情 |
|                 | 风控配置     | `src/components/risk/RiskControlConfigPanel.tsx`               | 参数配置 |
|                 | 告警展示     | `src/components/risk/SentinelAlerts.tsx`                       | 风险告警 |
| **前端 Store**  | Safety Store | `src/store/safety.ts`                                          | 安全状态 |
| **前端类型**    | 风险类型     | `src/types/risk.ts`                                            | 类型定义 |
|                 | 安全类型     | `src/types/safety.ts`                                          | 安全类型 |
| **验证 Hook**   | 风险验证     | `src/hooks/useRiskValidation.ts`                               | 止损验证 |
| **Python 引擎** | 风险服务     | `trading-engine/risk-manager/src/services/risk_service.ts`     | 风控逻辑 |
|                 | 告警服务     | `trading-engine/risk-manager/src/services/alert_service.py`    | 告警推送 |
| **风控规则**    | 仓位限制     | `trading-engine/risk-manager/src/rules/position_limit.py`      | 持仓上限 |
|                 | 订单限制     | `trading-engine/risk-manager/src/rules/order_size_limit.py`    | 单笔限额 |
|                 | 日损限制     | `trading-engine/risk-manager/src/rules/daily_loss_limit.py`    | 日亏上限 |
|                 | 回撤限制     | `trading-engine/risk-manager/src/rules/drawdown_limit.py`      | 最大回撤 |
| **监控模块**    | 持仓监控     | `trading-engine/risk-manager/src/monitors/position_monitor.py` | 实时监控 |
|                 | 盈亏监控     | `trading-engine/risk-manager/src/monitors/pnl_monitor.py`      | P&L 追踪 |

### 功能 5: 基础仪表盘

| 层级           | 模块          | 代码路径                                         | 说明       |
| -------------- | ------------- | ------------------------------------------------ | ---------- |
| **前端页面**   | 首页          | `src/app/page.tsx`                               | 仪表盘首页 |
|                | 策略页        | `src/app/strategies/page.tsx`                    | 策略列表   |
|                | 设置页        | `src/app/settings/page.tsx`                      | 用户设置   |
| **前端组件**   | 概览面板      | `src/components/dashboard/Overview.tsx`          | 核心指标   |
|                | 资产卡片      | `src/components/dashboard/PortfolioCard.tsx`     | 资产展示   |
|                | 策略列表      | `src/components/strategy/StrategyList.tsx`       | 策略管理   |
| **版本管理**   | 版本列表      | `src/components/version/VersionList.tsx`         | 历史版本   |
|                | 版本对比      | `src/components/version/VersionCompare.tsx`      | 差异对比   |
|                | 历史画布      | `src/components/canvas/VersionHistoryCanvas.tsx` | 版本画布   |
| **前端 Store** | Agent Store   | `src/store/agent.ts`                             | 代理状态   |
|                | Monitor Store | `src/store/monitor.ts`                           | 监控数据   |
|                | Version Store | `src/store/version.ts`                           | 版本状态   |
|                | Lifecycle     | `src/store/strategyLifecycle.ts`                 | 生命周期   |

### 功能 6: 交易所连接 (进行中)

| 层级              | 模块           | 代码路径                                                            | 说明       |
| ----------------- | -------------- | ------------------------------------------------------------------- | ---------- |
| **前端组件**      | 连接卡片       | `src/components/exchange/ExchangeConnectionCard.tsx`                | 连接 UI    |
|                   | 交易所图标     | `src/components/exchange/ExchangeIcon.tsx`                          | 图标展示   |
| **前端 Store**    | Exchange Store | `src/store/exchange.ts`                                             | 连接状态   |
| **后端服务**      | API Key 服务   | `backend/user-service/src/services/apiKey.service.ts`               | 密钥管理   |
|                   | 加密工具       | `backend/user-service/src/utils/encryption.ts`                      | 密钥加密   |
| **Python 连接器** | 基础连接器     | `trading-engine/exchange-connector/src/connectors/base.py`          | 抽象基类   |
|                   | 币安连接       | `trading-engine/exchange-connector/src/connectors/binance.py`       | ⚠️ 待完善  |
|                   | OKX 连接       | `trading-engine/exchange-connector/src/connectors/okx.py`           | 已实现     |
|                   | Bybit 连接     | `trading-engine/exchange-connector/src/connectors/bybit.py`         | 已实现     |
|                   | Hyperliquid    | `trading-engine/exchange-connector/src/connectors/hyperliquid.py`   | 已实现     |
|                   | 工厂类         | `trading-engine/exchange-connector/src/connectors/factory.py`       | 连接器创建 |
| **WebSocket**     | 币安 WS        | `trading-engine/exchange-connector/src/websocket/binance_ws.py`     | 实时数据   |
|                   | OKX WS         | `trading-engine/exchange-connector/src/websocket/okx_ws.py`         | 实时数据   |
|                   | Hyperliquid WS | `trading-engine/exchange-connector/src/websocket/hyperliquid_ws.py` | 实时数据   |
| **订单执行**      | 基础执行器     | `trading-engine/order-executor/src/executor/base.py`                | 抽象基类   |
|                   | 市价单         | `trading-engine/order-executor/src/executor/market_executor.py`     | 市价执行   |
|                   | 限价单         | `trading-engine/order-executor/src/executor/limit_executor.py`      | 限价执行   |
|                   | TWAP           | `trading-engine/order-executor/src/executor/twap_executor.py`       | 时间加权   |
|                   | 冰山单         | `trading-engine/order-executor/src/executor/iceberg_executor.py`    | 大单拆分   |

### Spirit 人格系统

| 层级           | 模块         | 代码路径                                                           | 说明     |
| -------------- | ------------ | ------------------------------------------------------------------ | -------- |
| **前端页面**   | Spirit 页    | `src/app/spirit/page.tsx`                                          | 主界面   |
| **前端组件**   | Spirit Orb   | `src/components/spirit/SpiritOrb.tsx`                              | 状态球   |
|                | 创建向导     | `src/components/spirit/SpiritCreationWizard.tsx`                   | 创建流程 |
|                | 状态栏       | `src/components/spirit/SpiritStatusBar.tsx`                        | 状态展示 |
|                | 偏好面板     | `src/components/spirit/SpiritPreferencesPanel.tsx`                 | 偏好设置 |
|                | 日志视图     | `src/components/spirit/SpiritLogView.tsx`                          | 思考日志 |
|                | Toast 管理   | `src/components/spirit/SpiritToastManager.tsx`                     | 通知管理 |
|                | Spirit Beam  | `src/components/spirit/SpiritBeam.tsx`                             | 光束效果 |
| **前端 Store** | Spirit Store | `src/store/spiritStore.ts`                                         | 状态管理 |
|                | 偏好 Store   | `src/store/spiritPreferences.ts`                                   | 偏好设置 |
| **后端服务**   | Spirit 路由  | `backend/strategy-service/src/routes/spirit.ts`                    | SSE 端点 |
|                | Spirit 引擎  | `backend/strategy-service/src/services/spirit/engine.ts`           | 核心引擎 |
|                | 上下文管理   | `backend/strategy-service/src/services/spirit/context-manager.ts`  | 上下文   |
|                | 对话管理     | `backend/strategy-service/src/services/spirit/dialogue-manager.ts` | 多轮对话 |
|                | LLM 代理     | `backend/strategy-service/src/services/spirit/llm_proxy.ts`        | 模型调用 |
|                | 事件发射     | `backend/strategy-service/src/services/spirit/emitter.ts`          | SSE 推送 |
|                | 守护进程     | `backend/strategy-service/src/services/spirit/daemon.ts`           | 后台任务 |
|                | 消息队列     | `backend/strategy-service/src/services/spirit/queue.ts`            | 任务队列 |

### 策略健康评分

| 层级           | 模块         | 代码路径                                                                               | 说明     |
| -------------- | ------------ | -------------------------------------------------------------------------------------- | -------- |
| **前端 Store** | Health Store | `src/store/healthScore.ts`                                                             | 评分状态 |
| **后端路由**   | 评分路由     | `backend/strategy-service/src/routes/health-score.ts`                                  | API 端点 |
|                | 详情路由     | `backend/strategy-service/src/routes/strategy-health-score.ts`                         | 详情查询 |
| **评分服务**   | 评分服务     | `backend/strategy-service/src/services/health-score.service.ts`                        | 入口服务 |
|                | 核心服务     | `backend/strategy-service/src/services/health-score/health-score.service.ts`           | 计算逻辑 |
| **评分维度**   | 盈利能力     | `backend/strategy-service/src/services/health-score/dimensions/profitability.ts`       | 盈利评分 |
|                | 风险控制     | `backend/strategy-service/src/services/health-score/dimensions/risk-control.ts`        | 风控评分 |
|                | 稳定性       | `backend/strategy-service/src/services/health-score/dimensions/stability.ts`           | 稳定评分 |
|                | 执行质量     | `backend/strategy-service/src/services/health-score/dimensions/execution-quality.ts`   | 执行评分 |
|                | 市场适应     | `backend/strategy-service/src/services/health-score/dimensions/market-adaptability.ts` | 适应评分 |

### 性能预警系统

| 层级         | 模块     | 代码路径                                                               | 说明     |
| ------------ | -------- | ---------------------------------------------------------------------- | -------- |
| **后端路由** | 预警路由 | `backend/strategy-service/src/routes/performance-alert.ts`             | API 端点 |
| **监控服务** | 性能监控 | `backend/strategy-service/src/services/performance-monitor.service.ts` | 监控逻辑 |

### 🆕 安全核心 (待实现)

| 层级           | 模块           | 代码路径                   | 说明        |
| -------------- | -------------- | -------------------------- | ----------- |
| **前端 Store** | Environment    | `src/store/environment.ts` | 🆕 环境模式 |
| **前端类型**   | Environment    | `src/types/environment.ts` | 🆕 类型定义 |
| **基础设施**   | Docker Compose | `docker-compose.yml`       | 服务编排    |
|                | App Compose    | `docker-compose.app.yml`   | 应用编排    |
| **待创建**     | gVisor 配置    | `infra/gvisor/`            | ⏳ 沙盒配置 |
|                | 网络白名单     | `infra/network/`           | ⏳ iptables |

---

## 当前技术架构

### 已启用的服务（4 核心 + 2 AI）

```
frontend (Next.js 15)
    │
    ├── auth-service (Fastify 5) :3001 ── ✅ 活跃
    │       └── 用户认证、JWT、OAuth
    │
    ├── strategy-service (Fastify 5) :3002 ── ✅ 活跃
    │       └── 策略管理 + Spirit 实时 AI
    │
    ├── ai-orchestrator (Fastify 5) :4010 ── ✅ 活跃
    │       └── AI 模型路由、配额管理
    │
    └── nlp-processor (FastAPI) :8001 ── ✅ 活跃
            └── NLP 意图识别、A2UI 生成
```

### 已完成但暂未启用

```
user-service :3003 ── ⚠️ 闲置（功能已合并到 auth-service）
api-gateway :4000 ── ⚠️ 闲置（前端直连模式）
backtest-engine :8010 ── ✅ 活跃
market-data-collector :8011 ── ⚠️ 闲置
```

### 已废弃

```
spirit-service :3010 ── ❌ 废弃（功能已迁移到 strategy-service）
```

---

## 修订后的里程碑计划

### ~~Milestone 1: 核心流程~~ ✅ 已完成

- [x] AI 对话 → 策略生成
- [x] 模拟账户 → 模拟执行
- [x] 基础仪表盘

---

### ~~Milestone 2: 回测与风控~~ ✅ 已完成

- [x] 回测引擎集成
- [x] 止损止盈验证
- [x] 风险警告展示
- [x] 健康评分系统（额外完成）

---

### Milestone 3: 实盘连接 + 交易环境隔离 ⏳ 当前阶段 (预计 2-3 周)

**核心任务**:

- [ ] 币安 API 连接实现
  - [ ] API Key 验证
  - [ ] 账户余额读取
  - [ ] 订单执行接口
- [ ] 实盘订单执行
  - [ ] 限价单/市价单
  - [ ] 订单状态同步
  - [ ] 错误处理
- [ ] 模拟→实盘切换
  - [ ] UI 切换开关
  - [ ] 风险确认流程
  - [ ] 数据隔离

**🆕 安全核心 (P0)**:

- [ ] Trading Environment Modes (交易环境模式)
  - [ ] sandbox: 只读模式，无交易权限
  - [ ] paper: 模拟盘，虚拟资金
  - [ ] live-guard: 实盘保护模式，金额/频率限制
  - [ ] live-full: 完全实盘，需二次确认
- [ ] Docker + gVisor 沙盒部署
  - [ ] AWS 安装 gVisor runtime
  - [ ] trading-engine 服务沙盒化
  - [ ] 网络白名单 (仅交易所 API)

**Done 定义**: 3 名 Beta 用户成功在实盘运行策略 ≥ 3 天，交易环境隔离正常工作

---

### Milestone 4: Beta 发布 + 交易审批 (预计 1-2 周)

- [ ] Bug 修复与稳定性
- [ ] 性能优化
- [ ] 用户引导优化
- [ ] 文档完善

**🆕 安全核心 (P0)**:

- [ ] Trade Approval Policy (交易审批策略)
  - [ ] strict: 每笔交易需确认
  - [ ] smart: 异常时确认
  - [ ] threshold: 超阈值确认 (金额/频率)
  - [ ] autonomous: 自主执行 (高级用户)
- [ ] Kill Switch 集成
  - [ ] 紧急停止按钮
  - [ ] 自动熔断触发

**Done 定义**: NPS ≥ 20, 无 P0 Bug, 审批策略可配置

---

### Milestone 5: 安全增强 🆕 Post-MVP (预计 2-4 周)

**AI Agent 执行沙盒**:

- [ ] 评估 E2B / K8s Agent Sandbox
- [ ] 策略代码隔离执行
- [ ] 代码注入防护增强
- [ ] Agent 行为审计日志

**合规与监控**:

- [ ] 交易操作完整日志
- [ ] 风险事件回溯
- [ ] 多区域部署支持

**Done 定义**: 通过安全审计，无高危漏洞

---

## MVP 用户旅程（当前可用）

```
新用户 → 注册 → [模拟账户自动创建] ✅
                    ↓
           AI 对话创建策略 ✅
                    ↓
           回测验证 → 查看结果 ✅
                    ↓
           部署到模拟盘 → 观察表现 ✅
                    ↓
           永续合约模拟交易 ✅ (新增)
                    ↓
    [待实现] 连接币安 → 部署到实盘 ⏳
```

---

## 成功指标（MVP 验证）

| 指标                | 目标  | 当前状态  | 验证方式      |
| ------------------- | ----- | --------- | ------------- |
| **首次策略创建率**  | ≥ 15% | ⏳ 待验证 | Mixpanel 漏斗 |
| **AI 对话成功率**   | ≥ 80% | ✅ 可用   | 后端日志      |
| **模拟盘→实盘转化** | ≥ 30% | ⏳ 待实盘 | 用户行为追踪  |
| **7 天留存率**      | ≥ 25% | ⏳ 待验证 | Mixpanel 留存 |
| **NPS 评分**        | ≥ 20  | ⏳ 待发布 | 用户调研      |

---

## 功能对照表（更新版）

| 原 Feature                        | 原优先级 | 实现状态  | 完成度 | 说明               |
| --------------------------------- | -------- | --------- | ------ | ------------------ |
| 1.1 自然语言策略创建              | P0       | ✅ 完成   | 95%    | A2UI 完整实现      |
| 1.2 策略智能分析                  | P1       | ⚠️ 部分   | 60%    | 框架完成           |
| 1.3 AI 市场洞察                   | P2       | ⚠️ 部分   | 40%    | 基础架构           |
| 1.4 Trading Spirit                | P1       | ✅ 完成   | 100%   | 超额完成           |
| 2.1 交易所连接                    | P0       | ⏳ 进行中 | 30%    | **主要缺口**       |
| 2.2 实时账户同步                  | P0       | ⚠️ 部分   | 40%    | 模拟可用           |
| 2.3 智能订单路由                  | P2       | ❌ 推迟   | 0%     | Post-MVP           |
| 2.4 模拟盘交易                    | P0       | ✅ 完成   | 100%   | 含永续合约         |
| 3.1 多样化策略类型                | P0-P2    | ⚠️ 部分   | 50%    | 条件单完成         |
| 3.2 专业回测引擎                  | P0-P2    | ✅ 完成   | 100%   | 事件驱动           |
| 3.3 策略生命周期                  | P0       | ✅ 完成   | 100%   | CRUD+状态          |
| 3.4 多因子策略                    | P1       | ❌ 推迟   | 0%     | Post-MVP           |
| 3.5 多交易对策略                  | P1       | ❌ 推迟   | 0%     | Post-MVP           |
| 4.1 止损止盈                      | P0       | ✅ 完成   | 90%    | 追踪止损推迟       |
| 4.2 仓位管理                      | P0       | ✅ 完成   | 80%    | 单策略限额         |
| 4.3 异常监测与熔断                | P1       | ⚠️ 部分   | 60%    | UI 完成            |
| 4.4 策略健康评分                  | P1       | ✅ 完成   | 100%   | 超额完成           |
| 4.5 策略性能预警                  | P1       | ✅ 完成   | 100%   | 超额完成           |
| 5.1 总览仪表盘                    | P0       | ✅ 完成   | 100%   | 超额完成           |
| 5.2 策略详情页                    | P0       | ✅ 完成   | 90%    | 含版本对比         |
| 5.3 高级图表                      | P1       | ⚠️ 部分   | 50%    | 基础图表完成       |
| 6.1 移动端审批                    | P1       | ❌ 推迟   | 0%     | Post-MVP           |
| 6.2 紧急通知渠道                  | P1       | ⚠️ 部分   | 30%    | 基础通知           |
| **7.1 Trading Environment Modes** | **P0**   | ⏳ 待实现 | 0%     | 🆕 M3 安全核心     |
| **7.2 Trade Approval Policy**     | **P0**   | ⏳ 待实现 | 0%     | 🆕 M4 安全核心     |
| 7.3 Docker + gVisor 沙盒          | P0       | ⏳ 待实现 | 0%     | 🆕 AWS 部署        |
| 7.4 AI Agent 执行沙盒             | P1       | ❌ 推迟   | 0%     | Post-MVP (E2B/K8s) |

---

## 下一步行动（按优先级）

### 🔴 立即执行 (M3 必须)

1. **[ ] 实现币安 API 连接** - MVP 唯一功能缺口
   - 创建 `trading-engine/exchange-connector` 实盘适配
   - 实现 API Key 验证流程
   - 实现订单执行接口

2. **[ ] 完成模拟→实盘切换**
   - 前端 UI 切换组件
   - 风险确认对话框
   - 后端状态管理

3. **[ ] 🆕 Trading Environment Modes** - P0 安全核心
   - 实现 4 种环境模式 (sandbox/paper/live-guard/live-full)
   - 前端模式切换 UI
   - 后端权限校验

4. **[ ] 🆕 Docker + gVisor 沙盒部署** - P0 安全核心
   - AWS 安装 gVisor runtime (`runsc`)
   - 修改 docker-compose 使用 gVisor
   - 配置网络白名单 (仅交易所 API)

### 🟡 Beta 发布前 (M4)

5. **[ ] 端到端测试** - 验证完整用户流程
6. **[ ] 性能优化** - 确保响应时间达标
7. **[ ] 用户引导** - 新用户上手教程
8. **[ ] 🆕 Trade Approval Policy** - P0 安全核心
   - 实现 4 种审批策略 (strict/smart/threshold/autonomous)
   - Kill Switch 紧急停止按钮
   - 自动熔断触发机制

### 🟢 Post-MVP (M5 安全增强)

9. **[ ] 🆕 评估 E2B / K8s Agent Sandbox**
   - 策略代码隔离执行
   - 代码注入防护增强
10. **[ ] OKX 交易所支持**
11. **[ ] 追踪止损功能**
12. **[ ] 参数优化回测**
13. **[ ] TradingView 集成**
14. **[ ] 合规审计日志**

---

**创建者**: Party Mode 产品审视 **修订者**: 代码库实现状态检查 + AI Agent 沙盒调研 **更新日期**:
2026-01-04 **整体完成度**: 70% (5/6 核心功能 + 0/4 安全核心待实现)

---

## 附录: AI Agent 沙盒技术选型

> 详细调研报告见: [AI Agent 沙盒执行环境调研](../analysis/ai-agent-sandbox-research.md)

### 推荐技术路线

| 阶段       | 技术方案                             | 安全级别   | 成本          |
| ---------- | ------------------------------------ | ---------- | ------------- |
| **MVP**    | Docker + gVisor                      | ⭐⭐⭐⭐   | $0 (已有 AWS) |
| **增长期** | 评估 E2B 云服务                      | ⭐⭐⭐⭐⭐ | $150/月起     |
| **成熟期** | K8s Agent Sandbox / 自建 Firecracker | ⭐⭐⭐⭐⭐ | 自托管        |

### 参考资料

- [E2B - AI Agent Cloud](https://e2b.dev/)
- [Anthropic: Claude Code Sandboxing](https://www.anthropic.com/engineering/claude-code-sandboxing)
- [K8s Agent Sandbox](https://agent-sandbox.sigs.k8s.io/)
- [OpenAI Codex Sandbox](https://github.com/openai/codex/blob/main/docs/sandbox.md)
