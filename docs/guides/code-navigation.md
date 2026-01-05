# Delta Terminal 代码导航地图

> 完整的代码文件索引，帮助工程师快速定位代码位置

---

## 目录

1. [前端代码结构](#一前端代码结构)
2. [后端服务结构](#二后端服务结构)
3. [Python 服务结构](#三python-服务结构)
4. [功能到代码映射](#四功能到代码映射)
5. [关键文件速查](#五关键文件速查)

---

## 一、前端代码结构

### 1.1 目录总览

```
frontend/web-app/src/
├── app/                    # Next.js App Router 页面
├── components/             # React 组件
├── hooks/                  # 自定义 Hooks
├── lib/                    # 工具库和客户端
├── store/                  # Zustand 状态管理
├── types/                  # TypeScript 类型定义
└── styles/                 # 全局样式
```

### 1.2 页面路由 (`app/`)

| 路由               | 文件                       | 说明             |
| ------------------ | -------------------------- | ---------------- |
| `/`                | `page.tsx`                 | 首页/落地页      |
| `/dashboard`       | `dashboard/page.tsx`       | 仪表盘           |
| `/chat`            | `chat/page.tsx`            | AI 对话          |
| `/strategies`      | `strategies/page.tsx`      | 策略列表         |
| `/strategies/[id]` | `strategies/[id]/page.tsx` | 策略详情         |
| `/backtest`        | `backtest/page.tsx`        | 回测页面         |
| `/paper-trading`   | `paper-trading/page.tsx`   | 模拟交易         |
| `/perpetual`       | `perpetual/page.tsx`       | 永续合约         |
| `/risk`            | `risk/page.tsx`            | 风险管理         |
| `/settings`        | `settings/page.tsx`        | 设置页面         |
| `/api/*`           | `api/*/route.ts`           | API Routes (BFF) |

### 1.3 组件目录 (`components/`)

```
components/
├── a2ui/                   # A2UI 交互式 AI 组件
│   ├── InsightCard.tsx         # 洞察卡片主组件
│   ├── InsightRenderer.tsx     # 洞察渲染器
│   ├── controls/               # 交互控件
│   │   ├── ParamSlider.tsx         # 参数滑块
│   │   ├── ParamToggle.tsx         # 参数开关
│   │   ├── ParamButtonGroup.tsx    # 按钮组
│   │   ├── LogicBuilder.tsx        # 逻辑构建器
│   │   └── HeatmapSlider.tsx       # 热力图滑块
│   └── evidence/               # 证据可视化
│       └── EvidenceViewer.tsx      # 证据查看器
│
├── backtest/               # 回测组件
│   ├── BacktestHistory.tsx
│   ├── BacktestStatsCard.tsx
│   └── BacktestProgress.tsx
│
├── charts/                 # 图表组件
│   ├── PnLChart.tsx
│   ├── CandlestickChart.tsx
│   └── MetricsChart.tsx
│
├── layout/                 # 布局组件
│   ├── Header.tsx
│   ├── Sidebar.tsx
│   ├── MainLayout.tsx
│   └── Footer.tsx
│
├── paper-trading/          # 模拟交易组件
│   ├── PaperTradingPanel.tsx
│   ├── PositionCard.tsx
│   ├── TradeHistory.tsx
│   └── PaperTradingStatusCard.tsx
│
├── risk/                   # 风控组件
│   ├── RiskControlConfigPanel.tsx
│   ├── SentinelAlerts.tsx
│   └── RiskDashboard.tsx
│
├── safety/                 # 安全组件
│   ├── CircuitBreakerPanel.tsx
│   ├── KillSwitchModal.tsx
│   └── ExtremeMarketPanel.tsx
│
├── spirit/                 # Spirit 人格组件
│   ├── SpiritAvatar.tsx
│   ├── SpiritMoodIndicator.tsx
│   ├── SpiritStateCard.tsx
│   └── SpiritIcon.tsx
│
├── strategy/               # 策略组件
│   ├── StrategyList.tsx
│   ├── StrategyCard.tsx
│   ├── StrategyEditor.tsx
│   ├── StrategyVersionHistory.tsx
│   └── StrategyHealthScore.tsx
│
└── ui/                     # 基础 UI (Shadcn)
    ├── button.tsx
    ├── card.tsx
    ├── dialog.tsx
    ├── input.tsx
    ├── select.tsx
    ├── sheet.tsx
    ├── slider.tsx
    ├── tabs.tsx
    └── toast.tsx
```

### 1.4 状态管理 (`store/`)

| Store 文件                 | 导出                            | 用途             |
| -------------------------- | ------------------------------- | ---------------- |
| `auth.ts`                  | `useAuthStore`                  | 用户认证状态     |
| `ai.ts`                    | `useAIStore`                    | AI 对话状态      |
| `insight.ts`               | `useInsightStore`               | InsightCard 数据 |
| `strategy.ts`              | `useStrategyStore`              | 策略列表         |
| `strategyVersion.ts`       | `useStrategyVersionStore`       | 策略版本历史     |
| `backtest.ts`              | `useBacktestStore`              | 回测状态         |
| `paperTrading.ts`          | `usePaperTradingStore`          | 模拟交易状态     |
| `perpetualAccount.ts`      | `usePerpetualAccountStore`      | 永续账户         |
| `perpetualPaperTrading.ts` | `usePerpetualPaperTradingStore` | 永续模拟         |
| `safety.ts`                | `useSafetyStore`                | 风控状态         |
| `spirit.ts`                | `useSpiritStore`                | Spirit 人格      |
| `sound.ts`                 | `useSoundStore`                 | 音效设置         |
| `environment.ts`           | `useEnvironmentStore`           | 交易环境模式     |

### 1.5 自定义 Hooks (`hooks/`)

| Hook 文件                | 用途             |
| ------------------------ | ---------------- |
| `useMarketData.ts`       | 市场数据订阅     |
| `useHyperliquidPrice.ts` | Hyperliquid 价格 |
| `useStrategy.ts`         | 策略 CRUD        |
| `useRiskValidation.ts`   | 风控验证         |
| `useChatSound.ts`        | 聊天音效         |
| `useAIWithSound.ts`      | AI 响应音效      |

### 1.6 工具库 (`lib/`)

| 文件                     | 用途                    |
| ------------------------ | ----------------------- |
| `api.ts`                 | API 客户端              |
| `spiritClient.ts`        | Spirit WebSocket 客户端 |
| `hyperliquid.ts`         | Hyperliquid API 客户端  |
| `utils.ts`               | 通用工具函数            |
| `sound/sound-manager.ts` | 音效管理器              |

---

## 二、后端服务结构

### 2.1 通用服务结构

```
backend/<service-name>/
├── src/
│   ├── app.ts              # Fastify 应用入口
│   ├── index.ts            # 服务启动入口
│   ├── config/             # 配置
│   │   └── index.ts
│   ├── routes/             # 路由定义
│   │   └── *.ts
│   ├── services/           # 业务逻辑
│   │   └── *.ts
│   ├── middleware/         # 中间件
│   │   └── *.ts
│   └── types/              # 类型定义
│       └── index.ts
├── prisma/                 # Prisma Schema (如有)
│   └── schema.prisma
├── tests/                  # 测试
├── package.json
├── tsconfig.json
└── .env.example
```

### 2.2 auth-service (端口 3001)

```
backend/auth-service/src/
├── routes/
│   ├── auth.ts            # /auth/* 认证路由
│   └── health.ts          # 健康检查
├── services/
│   ├── auth.service.ts    # 认证逻辑
│   ├── jwt.service.ts     # JWT 处理
│   └── oauth.service.ts   # OAuth 集成
└── middleware/
    └── auth.middleware.ts  # 认证中间件
```

### 2.3 strategy-service (端口 3002)

```
backend/strategy-service/src/
├── routes/
│   ├── strategies.ts      # 策略 CRUD
│   ├── perpetual.ts       # 永续合约
│   ├── spirit.ts          # Spirit 实时 AI
│   └── health.ts
├── services/
│   ├── strategy.service.ts
│   ├── perpetual.service.ts
│   └── spirit.service.ts
└── prisma/
    └── schema.prisma
```

### 2.4 ai-orchestrator (端口 4010)

```
backend/ai-orchestrator/src/
├── routes/
│   ├── chat.ts            # AI 对话
│   ├── conversations.ts   # 会话管理
│   ├── skills.ts          # 技能执行
│   └── health.ts
├── services/
│   ├── llm.ts             # LLM 调用 (带 Fallback)
│   ├── conversation.ts    # 多轮对话上下文
│   ├── quota.ts           # 配额管理
│   ├── auth.ts            # JWT 认证
│   └── ai/
│       ├── openrouter.ts  # OpenRouter 客户端
│       └── router.ts      # 模型路由
└── skills/
    └── index.ts           # 技能注册
```

### 2.5 user-service (端口 3003)

```
backend/user-service/src/
├── routes/
│   ├── users.ts           # 用户管理
│   ├── profile.ts         # 用户资料
│   ├── settings.ts        # 用户设置
│   └── api-keys.ts        # API 密钥管理
└── services/
    ├── user.service.ts
    └── apiKey.service.ts
```

---

## 三、Python 服务结构

### 3.1 通用服务结构

```
<python-service>/
├── src/
│   ├── main.py             # FastAPI 应用入口
│   ├── config.py           # 配置管理
│   ├── api/
│   │   ├── router.py       # 路由聚合
│   │   └── endpoints/      # API 端点
│   │       └── *.py
│   ├── services/           # 业务逻辑
│   │   └── *.py
│   ├── models/             # 数据模型
│   │   └── schemas.py
│   └── utils/              # 工具函数
├── tests/                  # 测试
├── pyproject.toml          # Poetry 配置
├── Makefile                # 开发命令
└── .env.example
```

### 3.2 nlp-processor (端口 8001)

```
ai-engine/nlp-processor/src/
├── api/endpoints/
│   ├── chat.py            # 对话端点
│   ├── parse.py           # 策略解析
│   └── insight.py         # InsightData 生成
├── services/
│   ├── llm_service.py     # LLM 调用
│   ├── intent_service.py  # 意图识别
│   ├── parser_service.py  # 策略解析
│   └── insight_service.py # A2UI 生成
├── chains/
│   └── strategy_chain.py  # LangChain 工作流
├── prompts/
│   ├── strategy_prompts.py
│   └── insight_prompts.py
└── models/
    ├── schemas.py
    └── insight_schemas.py  # A2UI 类型
```

### 3.3 backtest-engine (端口 8010)

```
data-pipeline/backtest-engine/src/
├── api/endpoints/
│   ├── backtest.py        # 回测 API
│   └── reports.py         # 报告 API
├── engine/
│   ├── event_engine.py    # 事件引擎
│   ├── backtest_engine.py # 回测核心
│   ├── data_handler.py    # 数据处理
│   ├── execution.py       # 订单执行
│   └── portfolio.py       # 组合管理
├── metrics/
│   ├── performance.py     # 收益指标
│   └── risk.py            # 风险指标
└── reports/
    └── generator.py       # 报告生成
```

### 3.4 risk-manager (端口 8022)

```
trading-engine/risk-manager/src/
├── api/endpoints/
│   └── risk.py            # 风控 API
├── services/
│   ├── risk_service.py    # 风控逻辑
│   └── alert_service.py   # 告警推送
└── rules/
    ├── position_limit.py  # 持仓限制
    ├── order_size_limit.py # 单笔限额
    └── daily_loss_limit.py # 日亏限制
```

### 3.5 exchange-connector (端口 8021)

```
trading-engine/exchange-connector/src/
├── api/endpoints/
│   ├── market.py          # 市场数据
│   └── orders.py          # 订单操作
├── connectors/
│   ├── base.py            # 基础连接器
│   ├── binance.py         # 币安
│   ├── okx.py             # OKX
│   └── bybit.py           # Bybit
└── websocket/
    └── market_stream.py   # 实时数据流
```

---

## 四、功能到代码映射

### 4.1 AI 对话创建策略

```
用户输入 → 前端 Chat 页面 → AI Orchestrator → NLP Processor → InsightData
                ↓                    ↓                ↓              ↓
    app/chat/page.tsx     routes/chat.ts    endpoints/chat.py    前端渲染
    components/a2ui/*     services/llm.ts   insight_service.py   InsightCard
    store/ai.ts           services/conv.ts  prompts/*.py
```

| 步骤                | 代码位置                                            |
| ------------------- | --------------------------------------------------- |
| 1. 用户输入         | `src/app/chat/page.tsx`                             |
| 2. 发送消息         | `src/lib/api.ts` → `POST /api/ai/chat/stream`       |
| 3. AI 编排          | `backend/ai-orchestrator/src/routes/chat.ts`        |
| 4. NLP 处理         | `ai-engine/nlp-processor/src/api/endpoints/chat.py` |
| 5. 意图识别         | `nlp-processor/src/services/intent_service.py`      |
| 6. 生成 InsightData | `nlp-processor/src/services/insight_service.py`     |
| 7. 渲染卡片         | `src/components/a2ui/InsightCard.tsx`               |
| 8. 用户调整参数     | `src/components/a2ui/controls/*.tsx`                |

### 4.2 回测流程

```
配置回测 → 提交请求 → 后端处理 → 回测引擎 → 结果展示
   ↓           ↓          ↓          ↓          ↓
配置表单   api/backtest  转发请求   执行回测   图表展示
```

| 步骤        | 代码位置                                                      |
| ----------- | ------------------------------------------------------------- |
| 1. 配置表单 | `src/app/backtest/page.tsx`                                   |
| 2. 提交请求 | `src/app/api/backtest/route.ts`                               |
| 3. 回测 API | `data-pipeline/backtest-engine/src/api/endpoints/backtest.py` |
| 4. 回测引擎 | `backtest-engine/src/engine/backtest_engine.py`               |
| 5. 指标计算 | `backtest-engine/src/metrics/*.py`                            |
| 6. 结果展示 | `src/components/backtest/BacktestStatsCard.tsx`               |

### 4.3 模拟交易

| 步骤        | 代码位置                                             |
| ----------- | ---------------------------------------------------- |
| 1. 交易页面 | `src/app/paper-trading/page.tsx`                     |
| 2. 下单面板 | `src/components/paper-trading/PaperTradingPanel.tsx` |
| 3. 状态管理 | `src/store/paperTrading.ts`                          |
| 4. 价格获取 | `src/lib/hyperliquid.ts`                             |
| 5. 持仓展示 | `src/components/paper-trading/PositionCard.tsx`      |

### 4.4 风控系统

| 步骤           | 代码位置                                        |
| -------------- | ----------------------------------------------- |
| 1. 风控页面    | `src/app/risk/page.tsx`                         |
| 2. 熔断面板    | `src/components/safety/CircuitBreakerPanel.tsx` |
| 3. Kill Switch | `src/components/safety/KillSwitchModal.tsx`     |
| 4. 状态管理    | `src/store/safety.ts`                           |
| 5. 后端规则    | `trading-engine/risk-manager/src/rules/*.py`    |

---

## 五、关键文件速查

### 5.1 配置文件

| 文件                  | 用途            |
| --------------------- | --------------- |
| `.env.example`        | 环境变量模板    |
| `package.json`        | 根项目配置      |
| `pnpm-workspace.yaml` | Workspace 配置  |
| `turbo.json`          | Turborepo 配置  |
| `tsconfig.json`       | TypeScript 配置 |
| `tailwind.config.ts`  | Tailwind 配置   |
| `next.config.ts`      | Next.js 配置    |

### 5.2 文档索引

| 文档       | 路径                                         |
| ---------- | -------------------------------------------- |
| 项目根文档 | `CLAUDE.md`                                  |
| 快速上手   | `docs/GETTING_STARTED.md`                    |
| 服务架构   | `docs/architecture/service-map.md`           |
| MVP 清单   | `docs/prd/mvp-core.md`                       |
| 本指南     | `docs/guides/code-navigation.md`             |
| 本地开发   | `docs/guides/local-dev-guide.md`             |
| 沙盒调研   | `docs/analysis/ai-agent-sandbox-research.md` |

### 5.3 类型定义

| 文件                       | 内容             |
| -------------------------- | ---------------- |
| `src/types/strategy.ts`    | 策略类型         |
| `src/types/insight.ts`     | InsightData 类型 |
| `src/types/risk.ts`        | 风控类型         |
| `src/types/safety.ts`      | 安全类型         |
| `src/types/spirit.ts`      | Spirit 类型      |
| `src/types/environment.ts` | 环境模式类型     |
| `shared/common-types/src/` | 共享类型         |

---

**最后更新**: 2026-01-04 **维护者**: Delta Terminal 开发团队
