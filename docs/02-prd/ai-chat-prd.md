# AI 对话系统 PRD

> **模块代号**: Module-A | **版本**: 1.0 | **更新日期**: 2026-01-05 **负责团队**: AI Team |
> **Phase**: 2 - PRD Generation

---

## 1. 模块概述

### 1.1 业务目标

Delta
Terminal 的 AI 对话系统是平台的核心入口，让用户通过自然语言对话创建、修改和管理交易策略。该系统实现了 "AI
Proposer, Human Approver" 的 A2UI (AI-to-UI) 交互范式。

### 1.2 核心价值

| 传统方式       | AI 对话系统  |
| -------------- | ------------ |
| 需要编程技能   | 自然语言输入 |
| 复杂的配置界面 | 对话式创建   |
| 参数调整繁琐   | 交互式控件   |
| 学习曲线陡峭   | 5 分钟上手   |

### 1.3 目标用户

**主要用户**: Bella - 25岁市场分析师

- 有交易知识但无编程经验
- 希望快速将交易想法转化为可执行策略
- 需要 AI 帮助完善策略参数

---

## 2. 需求清单

### 2.1 功能需求

| ID      | 需求描述                                  | 优先级 | 状态      | 来源                   |
| ------- | ----------------------------------------- | ------ | --------- | ---------------------- |
| FR-A001 | 自然语言策略创建 - 支持中英文输入         | P0     | ✅ 已实现 | features.md:30-50      |
| FR-A002 | AI 理解常见交易术语 (买入/卖出/止损/止盈) | P0     | ✅ 已实现 | features.md:43-49      |
| FR-A003 | 多轮对话上下文保持 (至少 10 轮)           | P0     | ✅ 已实现 | features.md:119-135    |
| FR-A004 | 自动生成结构化 JSON 策略配置              | P0     | ✅ 已实现 | features.md:68-115     |
| FR-A005 | 识别不明确表述并主动澄清                  | P0     | ✅ 已实现 | features.md:49         |
| FR-A006 | 撤销/重做功能                             | P1     | ❌ 未实现 | features.md:134        |
| FR-A007 | 对接真实 LLM API (Claude)                 | P0     | ✅ 已实现 | spirit-service         |
| FR-A008 | LLM 生成消息摘要                          | P1     | ⚠️ TODO   | context-manager.ts:262 |
| FR-A009 | 从认证获取真实用户 ID                     | P0     | ⚠️ TODO   | ai/config/route.ts:176 |
| FR-A010 | AI 状态生产环境实现                       | P1     | ⚠️ TODO   | ai/status/route.ts:7   |

### 2.2 非功能需求

| ID      | 需求描述        | 指标  | 状态      |
| ------- | --------------- | ----- | --------- |
| NFR-A01 | AI 对话响应时间 | < 3s  | ✅ 已实现 |
| NFR-A02 | 意图识别准确率  | ≥ 80% | ✅ 已实现 |
| NFR-A03 | 策略创建成功率  | ≥ 85% | ✅ 已实现 |
| NFR-A04 | 并发对话支持    | 100+  | ⚠️ 待验证 |

---

## 3. 功能详情

### 3.1 自然语言策略创建

#### 用户故事

```
作为 新手用户
我想要 用日常语言描述我的交易想法
以便 不需要学习编程或复杂的配置界面
```

#### 验收标准

- [x] 支持中文和英文输入
- [x] 能理解常见交易术语："买入"、"卖出"、"止损"、"止盈"
- [x] 能理解价格条件："当 BTC > 50000"、"跌破 40000"
- [x] 能理解时间条件："每天 9 点"、"每周一"
- [x] 能理解百分比："涨幅超过 5%"、"下跌 10%"
- [x] 识别不明确的表述并主动询问澄清

#### 示例对话

```
用户："我想在比特币跌到 4 万美元的时候买 0.1 个"

AI："好的，我理解您的策略是：
     - 交易对：BTC/USDT
     - 触发条件：价格 ≤ 40000 USDT
     - 操作：市价买入 0.1 BTC

     请确认以下细节：
     1. 使用哪个交易所？（币安/OKX/Coinbase）
     2. 是否需要设置止损？
     3. 是否需要止盈？"
```

### 3.2 A2UI 交互式洞察系统

#### 核心组件

| 组件             | 说明                                 | 状态      |
| ---------------- | ------------------------------------ | --------- |
| InsightCard      | AI 洞察卡片，展示"你说的 → AI理解的" | ✅ 已实现 |
| ParamSlider      | 参数滑块，实时调整数值               | ✅ 已实现 |
| ParamToggle      | 参数开关，布尔值控制                 | ✅ 已实现 |
| ParamButtonGroup | 按钮组，多选一                       | ✅ 已实现 |
| LogicBuilder     | 逻辑构建器，复杂条件                 | ✅ 已实现 |
| HeatmapSlider    | 热力滑块，风险可视化                 | ✅ 已实现 |

#### 交互流程

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant NLP
    participant LLM

    User->>Frontend: 输入自然语言
    Frontend->>NLP: 发送解析请求
    NLP->>LLM: 意图识别
    LLM-->>NLP: 返回意图+参数
    NLP-->>Frontend: InsightData
    Frontend->>User: 渲染 InsightCard + 控件
    User->>Frontend: 调整参数
    Frontend->>User: 实时预览影响
    User->>Frontend: 点击批准
    Frontend->>Backend: 创建策略
```

### 3.3 多轮对话管理

#### 上下文策略

- **保持轮数**: 最近 10 轮对话
- **摘要机制**: 超过 10 轮后 LLM 生成摘要
- **无状态恢复**: 支持从任意状态恢复对话

#### 支持的操作

| 操作类型 | 示例                  | 状态 |
| -------- | --------------------- | ---- |
| 增量修改 | "把买入量改成 0.2"    | ✅   |
| 添加条件 | "再加一个止损 3 万 8" | ✅   |
| 删除条件 | "不要每天 9 点的限制" | ✅   |
| 确认策略 | "确认，开始执行"      | ✅   |
| 撤销操作 | "撤销刚才的修改"      | ❌   |

### 3.4 意图识别系统

#### 支持的意图类型

| 意图             | 说明         | 示例                   |
| ---------------- | ------------ | ---------------------- |
| CREATE_STRATEGY  | 创建新策略   | "帮我创建一个网格策略" |
| MODIFY_STRATEGY  | 修改现有策略 | "把止损改成 5%"        |
| QUERY_MARKET     | 查询市场     | "比特币现在多少钱"     |
| EXECUTE_TRADE    | 执行交易     | "买入 0.1 个 BTC"      |
| RISK_INQUIRY     | 风险咨询     | "这个策略风险大吗"     |
| BACKTEST_REQUEST | 请求回测     | "回测一下这个策略"     |
| HELP_REQUEST     | 帮助请求     | "怎么设置止损"         |
| GENERAL_CHAT     | 闲聊         | "你好"                 |

---

## 4. 技术实现

### 4.1 架构图

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ ChatPage    │  │ A2UI        │  │ InsightCard         │  │
│  │ /chat       │  │ Controls    │  │ ParamSlider/Toggle  │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    ▼                   ▼
        ┌───────────────────┐  ┌───────────────────┐
        │ AI Orchestrator   │  │ Strategy Service  │
        │ :4010             │  │ :3002             │
        │ - 对话管理        │  │ - 策略CRUD        │
        │ - LLM 调用        │  │ - Spirit SSE      │
        └───────────────────┘  └───────────────────┘
                    │
                    ▼
        ┌───────────────────┐
        │ NLP Processor     │
        │ :8001 (Python)    │
        │ - 意图识别        │
        │ - InsightData生成 │
        │ - 参数提取        │
        └───────────────────┘
                    │
                    ▼
        ┌───────────────────┐
        │ Claude (LLM)      │
        │ via OpenRouter    │
        └───────────────────┘
```

### 4.2 代码映射

| 层级           | 模块          | 代码路径                                               |
| -------------- | ------------- | ------------------------------------------------------ |
| **前端页面**   | 聊天页        | `frontend/web-app/src/app/chat/page.tsx`               |
| **A2UI 控件**  | 参数滑块      | `src/components/a2ui/controls/ParamSlider.tsx`         |
|                | 参数开关      | `src/components/a2ui/controls/ParamToggle.tsx`         |
|                | 按钮组        | `src/components/a2ui/controls/ParamButtonGroup.tsx`    |
|                | 逻辑构建器    | `src/components/a2ui/controls/LogicBuilder.tsx`        |
| **前端 Store** | AI Store      | `src/store/ai.ts`                                      |
|                | Insight Store | `src/store/insight.ts`                                 |
| **后端服务**   | AI 编排器     | `backend/ai-orchestrator/src/routes/chat.ts`           |
|                | 对话管理      | `backend/ai-orchestrator/src/services/conversation.ts` |
| **AI 引擎**    | NLP 处理      | `ai-engine/nlp-processor/src/api/endpoints/parse.py`   |
|                | Insight 生成  | `ai-engine/nlp-processor/src/api/endpoints/insight.py` |

### 4.3 API 接口

#### POST /api/ai/chat

```typescript
// Request
interface ChatRequest {
  message: string
  conversationId?: string
  context?: {
    currentStrategy?: Strategy
    marketData?: MarketSnapshot
  }
}

// Response
interface ChatResponse {
  reply: string
  intent: IntentType
  insightData?: InsightData
  suggestedActions?: Action[]
  conversationId: string
}
```

#### POST /api/ai/insight

```typescript
// Request
interface InsightRequest {
  userInput: string
  currentParams?: StrategyParams
}

// Response
interface InsightResponse {
  insightCards: InsightCard[]
  controls: A2UIControl[]
  evidence: Evidence[]
}
```

---

## 5. 验收标准

### 5.1 功能验收

| 场景     | 验收标准                   | 测试方法   |
| -------- | -------------------------- | ---------- |
| 策略创建 | 从对话到策略生成 < 15 分钟 | E2E 测试   |
| 意图识别 | 准确率 ≥ 80%               | 测试集验证 |
| 多轮对话 | 上下文保持 10 轮           | 对话测试   |
| 参数调整 | A2UI 控件响应 < 100ms      | 性能测试   |

### 5.2 性能验收

| 指标     | 目标            | 测试方法     |
| -------- | --------------- | ------------ |
| 首次响应 | < 1s (流式开始) | 响应时间监控 |
| 完整响应 | < 3s            | 响应时间监控 |
| 并发支持 | 100 对话/s      | 压力测试     |
| 可用性   | 99.5%           | SLA 监控     |

---

## 6. 依赖关系

### 6.1 上游依赖

| 依赖             | 说明         | 重要程度 |
| ---------------- | ------------ | -------- |
| OpenRouter API   | LLM 服务调用 | 核心     |
| Auth Service     | 用户认证     | 核心     |
| Strategy Service | 策略存储     | 高       |

### 6.2 下游影响

| 影响模块 | 说明                    |
| -------- | ----------------------- |
| 策略管理 | AI 创建的策略进入策略库 |
| 回测引擎 | AI 可触发回测请求       |
| 模拟盘   | AI 可驱动模拟交易       |

---

## 7. 待办事项

### 7.1 P0 待完成

- [ ] FR-A009: 从认证获取真实用户 ID
- [ ] 生产环境 AI 状态监控

### 7.2 P1 待完成

- [ ] FR-A006: 撤销/重做功能
- [ ] FR-A008: LLM 生成消息摘要
- [ ] 复杂条件组合（多因子）
- [ ] 定时任务（每天 9 点）

### 7.3 Post-MVP

- [ ] 语音输入支持
- [ ] 策略模板推荐
- [ ] AI 主动建议优化

---

## 8. 变更记录

| 日期       | 版本 | 变更内容                          | 作者                     |
| ---------- | ---- | --------------------------------- | ------------------------ |
| 2026-01-05 | 1.0  | 初始版本，整合自 Phase 1 需求清单 | Product Doc Orchestrator |

---

**文档生成者**: Product Doc Orchestrator **数据来源**: requirements-inventory.md, features.md,
mvp-core.md
