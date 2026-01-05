# Delta Terminal 深度产品分析报告

> **分析日期**: 2026-01-04 **分析范围**: OpenCode 学习功能、核心产品功能、交易安全机制、UI/UX 优化
> **文档版本**: 1.0

---

## 执行摘要

基于对 Delta Terminal 现状（MVP 100%、P1 89%、P2
36%）和 OpenCode 产品学习的深度分析，本报告提出以下核心发现：

### 关键发现

| 领域           | 状态      | 优先级 | 预估工作量 |
| -------------- | --------- | ------ | ---------- |
| 音效反馈系统   | ✅ 已完成 | -      | -          |
| 消息滚动优化   | ❌ 未实现 | P1     | 2-3天      |
| 交易安全机制   | 📋 需设计 | P0     | 5-7天      |
| 多因子策略构建 | 📋 有规格 | P1     | 10-15天    |
| 性能衰退预警   | 📋 有规格 | P1     | 5-7天      |

### 战略建议

1. **立即行动**: 实现 Trading Environment Modes（借鉴 OpenCode 沙盒模式）
2. **短期优先**: 完成多因子策略构建 UI（S07）
3. **中期规划**: 性能衰退预警系统 + 移动端审批

---

## 一、OpenCode 学习功能深度分析

### 1.1 功能对标矩阵

| OpenCode 功能 | 技术实现                                           | Delta Terminal 状态   | 分析与建议                                |
| ------------- | -------------------------------------------------- | --------------------- | ----------------------------------------- |
| **沙盒模式**  | `read-only / workspace-write / danger-full-access` | ❌ 未实现             | **强烈建议实现** - 交易场景更需要权限分级 |
| **审批策略**  | `untrusted / on-failure / on-request / never`      | ⚠️ 部分有（部署审批） | 扩展为交易审批策略                        |
| **音效反馈**  | Web Audio API + 外部音频                           | ✅ 已完成             | 基于 Howler.js 实现                       |
| **消息滚动**  | 惯性滚动 + 锚定                                    | ❌ 未实现             | 需优化聊天体验                            |
| **Plan 工具** | 任务分解与进度追踪                                 | ✅ 已有（Todo系统）   | 可参考优化                                |
| **AGENTS.md** | 目录级 AI 行为指导                                 | N/A                   | 非核心需求                                |

### 1.2 沙盒模式迁移方案：Trading Environment Modes

**核心概念**：将 OpenCode 的沙盒模式概念迁移到交易场景

```
OpenCode 沙盒模式          →    Delta Terminal 交易环境模式
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
read-only                 →    sandbox（沙盒模式）
                               - 只读市场数据
                               - 可创建策略但不执行
                               - 适合学习和探索

workspace-write           →    paper（模拟盘）
                               - 虚拟资金交易
                               - 真实市场数据
                               - 无实际资金风险

danger-full-access        →    live-guard（实盘保护）
                               - 实盘交易
                               - 强制审批流程
                               - 止损/止盈限制

                          →    live-full（完全实盘）
                               - 完全自主交易
                               - 需二次验证解锁
                               - 仅限高级用户
```

**实现优先级**: 🔴 P0 - 这是交易安全的核心机制

### 1.3 审批策略迁移方案：Trade Approval Policy

**核心概念**：将 OpenCode 的命令审批策略迁移到交易审批

```
OpenCode 审批策略          →    Delta Terminal 交易审批策略
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
untrusted                 →    strict（严格模式）
                               - 每笔交易都需审批
                               - 适合新用户/高风险策略

on-failure                →    smart（智能模式）
                               - 正常交易自动执行
                               - 异常交易需审批
                               - 检测：大额、高频、异常价格

on-request                →    threshold（阈值模式）
                               - 超过金额阈值需审批
                               - 超过频率阈值需审批
                               - 用户可配置阈值

never                     →    autonomous（自主模式）
                               - 完全自动执行
                               - 仅限 live-full 环境
                               - 需签署风险告知
```

**实现优先级**: 🔴 P0 - 与 Trading Environment Modes 配套

### 1.4 消息滚动优化分析

**当前问题**：

- 长对话时滚动体验差
- 新消息无自动锚定
- 缺乏惯性滚动效果

**OpenCode 参考实现**：

- CSS `scroll-behavior: smooth`
- 惯性滚动（momentum scrolling）
- 新消息自动滚动到底部
- 用户阅读历史时不强制滚动

**建议实现方案**：

```typescript
// 推荐使用 react-virtuoso 实现
// 优势：虚拟滚动 + 自动底部跟随 + 高性能

interface ChatScrollConfig {
  // 新消息时是否自动滚动
  autoScrollOnNew: boolean
  // 用户向上滚动阈值（停止自动滚动）
  scrollUpThreshold: number
  // 惯性滚动
  smoothScroll: boolean
}
```

**实现优先级**: 🟡 P1 - 影响聊天体验但非阻塞

### 1.5 代码块增强分析

**当前状态**：✅ 基础语法高亮已实现

**待增强功能**：

1. 行号显示
2. 复制按钮（一键复制）
3. 长代码块折叠/展开
4. 语言标签显示

**实现优先级**: 🟢 P2 - 增强体验但非核心

---

## 二、核心产品功能深度分析

### 2.1 多因子策略构建（S07）

**规格状态**: 📋 有完整 User Stories

**功能分解**：

| 子功能       | 描述                 | 复杂度 | 依赖       |
| ------------ | -------------------- | ------ | ---------- |
| 因子选择器   | 从预设因子库选择     | 中     | 无         |
| 条件树构建器 | AND/OR 逻辑组合      | 高     | 因子选择器 |
| 权重配置器   | 因子权重滑块调整     | 中     | 因子选择器 |
| 实时预览     | 历史 K 线命中点标注  | 高     | 回测引擎   |
| 预设模板     | 趋势型/动量型/均衡型 | 低     | 因子选择器 |

**技术方案建议**：

```typescript
// 因子类型定义
type FactorType =
  | 'trend' // 趋势指标: MA, EMA, MACD, ADX
  | 'momentum' // 动量指标: RSI, KDJ, CCI
  | 'volatility' // 波动指标: Bollinger, ATR
  | 'volume' // 成交量: OBV, 成交量均线
  | 'price' // 价格形态: 突破前高/低
  | 'time' // 时间条件: 特定时段

// 条件节点
interface ConditionNode {
  id: string
  type: 'factor' | 'operator'
  factor?: Factor
  operator?: 'AND' | 'OR'
  children?: ConditionNode[]
  weight?: number // 0-100
}

// 可视化条件树 UI
// 建议使用 react-flow 或类似库实现拖拽式构建
```

**UI 设计要点**：

1. 左侧：因子面板（可拖拽）
2. 中间：条件树画布（可视化连线）
3. 右侧：配置面板（选中因子的参数）
4. 底部：实时预览（K 线 + 命中点）

**实现优先级**: 🟡 P1 - Post-MVP 高优先

**预估工作量**: 10-15 天

### 2.2 多交易对策略（S51）

**规格状态**: 📋 有完整 User Stories

**功能分解**：

| 子功能     | 描述                 | 复杂度 |
| ---------- | -------------------- | ------ |
| 交易对选择 | 最多选择 10 个交易对 | 低     |
| 仓位分配   | 各交易对仓位比例配置 | 中     |
| 联动规则   | 跨交易对信号联动     | 高     |
| 信号汇总   | 多交易对信号统一展示 | 中     |
| 批量操作   | 同质化交易对批量添加 | 低     |

**技术方案建议**：

```typescript
interface MultiPairStrategy {
  id: string
  name: string
  pairs: TradingPairConfig[]
  linkageRules?: LinkageRule[]
  totalAllocation: number // 总仓位
}

interface TradingPairConfig {
  symbol: string // e.g., "BTC/USDT"
  allocation: number // 仓位比例 0-100%
  enabled: boolean
  customParams?: Record<string, unknown>
}

interface LinkageRule {
  source: string // 触发交易对
  target: string // 联动交易对
  condition: 'signal_match' | 'correlation_filter' | 'delay_execute'
  delay?: number // 延迟执行毫秒
}
```

**UI 设计要点**：

1. 交易对列表表格（启用/禁用开关）
2. 仓位分配饼图/滑块组
3. 联动关系可视化（A → B 箭头图）
4. 批量添加面板（如：所有 USDT 交易对）

**实现优先级**: 🟡 P1

**预估工作量**: 7-10 天

### 2.3 性能衰退预警系统（S76）

**规格状态**: 📋 有完整 User Stories

**衰退检测指标**：

| 指标     | 阈值                        | 检测周期 |
| -------- | --------------------------- | -------- |
| 胜率下降 | 连续 7 天低于历史均值 20%   | 每日     |
| 收益偏离 | 近 14 天收益 < 回测预期 50% | 每日     |
| 夏普转负 | 从正转负超过 3 天           | 每日     |
| 回撤超限 | 超过历史最大回撤            | 实时     |
| 信号异常 | 信号频率偏离均值 >50%       | 每日     |

**系统架构**：

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  数据采集层      │───▶│  衰退检测引擎   │───▶│  告警与诊断     │
│                 │    │                 │    │                 │
│ - 实时绩效数据   │    │ - 规则引擎      │    │ - 告警分级      │
│ - 历史基准线     │    │ - 统计检验      │    │ - 诊断报告      │
│ - 回测预期值     │    │ - 异常检测      │    │ - 优化建议      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

**诊断报告内容**：

```typescript
interface PerformanceDiagnosticReport {
  strategyId: string
  generatedAt: Date

  // 性能变化
  performanceChanges: {
    metric: string
    before: number
    after: number
    changePercent: number
    trend: 'improving' | 'stable' | 'declining'
  }[]

  // 可能原因
  possibleCauses: {
    cause: string
    confidence: number // 0-100
    evidence: string[]
  }[]

  // 优化建议
  recommendations: {
    action: string
    impact: 'high' | 'medium' | 'low'
    autoApplicable: boolean
  }[]
}
```

**实现优先级**: 🟡 P1

**预估工作量**: 5-7 天

---

## 三、交易安全机制深度分析

### 3.1 现有风控系统评估

**已实现功能** (✅)：

| 功能               | 实现状态 | 评分 |
| ------------------ | -------- | ---- |
| 风险哨兵监测 (S26) | ✅ 完成  | 8/10 |
| 风险仪表盘 (S27)   | ✅ 完成  | 7/10 |
| 保证金预警 (S28)   | ✅ 完成  | 8/10 |
| 熔断机制 (S29)     | ✅ 完成  | 9/10 |
| Kill Switch (S30)  | ✅ 完成  | 9/10 |
| 风险审批流程 (S31) | ✅ 完成  | 7/10 |
| 策略健康评分 (S74) | ✅ 完成  | 9/10 |

**评估总结**：基础风控体系完善，但缺乏 **环境分级** 和 **交易审批策略**

### 3.2 安全机制增强方案

#### 3.2.1 Trading Environment Modes（交易环境模式）

**核心价值**：防止用户在未准备好时接触实盘风险

**实现方案**：

```typescript
// 环境模式枚举
type TradingEnvironment =
  | 'sandbox' // 沙盒：只读 + 模拟策略
  | 'paper' // 模拟盘：虚拟资金
  | 'live-guard' // 实盘保护：强制审批
  | 'live-full' // 完全实盘：自主交易

// 环境配置
interface EnvironmentConfig {
  mode: TradingEnvironment
  restrictions: {
    canCreateStrategy: boolean
    canExecuteTrade: boolean
    canModifyRisk: boolean
    requiresApproval: boolean
    maxOrderSize?: number
    maxDailyLoss?: number
  }
  unlockRequirements?: {
    // 解锁下一级环境的要求
    minPaperDays?: number
    minProfitableTrades?: number
    passedQuiz?: boolean
  }
}

// 环境切换状态机
const ENVIRONMENT_TRANSITIONS: Record<TradingEnvironment, TradingEnvironment[]> = {
  sandbox: ['paper'],
  paper: ['sandbox', 'live-guard'],
  'live-guard': ['paper', 'live-full'],
  'live-full': ['live-guard'],
}
```

**UI 设计建议**：

- 顶部栏显示当前环境模式（颜色区分）
- 环境切换入口在设置页
- 升级环境需要满足条件 + 用户确认
- live-full 需要二次密码验证

**实现优先级**: 🔴 P0

**预估工作量**: 3-5 天

#### 3.2.2 Trade Approval Policy（交易审批策略）

**核心价值**：根据用户风险偏好自动/手动审批交易

**实现方案**：

```typescript
type ApprovalPolicy = 'strict' | 'smart' | 'threshold' | 'autonomous'

interface ApprovalPolicyConfig {
  policy: ApprovalPolicy

  // threshold 模式配置
  thresholdConfig?: {
    maxSingleOrderValue: number // 单笔最大金额
    maxDailyOrderCount: number // 每日最大订单数
    maxDailyTotalValue: number // 每日最大总金额
  }

  // smart 模式配置
  smartConfig?: {
    detectLargeOrders: boolean // 检测大额订单
    detectHighFrequency: boolean // 检测高频交易
    detectPriceAnomaly: boolean // 检测异常价格
    detectNewPair: boolean // 检测新交易对
  }
}

// 审批请求
interface ApprovalRequest {
  id: string
  orderId: string
  requestedAt: Date
  expiresAt: Date
  reason: string
  orderDetails: {
    symbol: string
    side: 'buy' | 'sell'
    amount: number
    price?: number
    estimatedValue: number
  }
  riskAssessment: {
    level: 'low' | 'medium' | 'high' | 'critical'
    factors: string[]
  }
}
```

**审批流程**：

```
订单请求 → 策略检查 → 需要审批？
                         │
          ┌──────────────┴──────────────┐
          ▼                              ▼
       自动执行                      创建审批请求
                                         │
                                         ▼
                                    推送通知
                                    (App/SMS/邮件)
                                         │
                        ┌────────────────┼────────────────┐
                        ▼                ▼                ▼
                     批准             拒绝            超时
                        │                │                │
                        ▼                ▼                ▼
                     执行订单        取消订单       取消订单
                                                   (通知用户)
```

**实现优先级**: 🔴 P0

**预估工作量**: 3-5 天

### 3.3 安全机制总体架构

```
┌─────────────────────────────────────────────────────────────────┐
│                    Delta Terminal 安全层                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐           │
│  │ Environment │   │  Approval   │   │    Risk     │           │
│  │   Modes     │   │   Policy    │   │   Sentinel  │           │
│  │ (sandbox/   │   │ (strict/    │   │ (监控/熔断/ │           │
│  │  paper/     │   │  smart/     │   │  Kill      │           │
│  │  live-*)    │   │  threshold) │   │  Switch)   │           │
│  └──────┬──────┘   └──────┬──────┘   └──────┬──────┘           │
│         │                 │                 │                   │
│         └────────────┬────┴────────────────┘                   │
│                      ▼                                          │
│              ┌─────────────┐                                    │
│              │   Trading   │                                    │
│              │   Engine    │                                    │
│              └─────────────┘                                    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 四、UI/UX 优化深度分析

### 4.1 待设计改进点汇总

基于功能状态清单，整理出所有标记为 💡 的优化点：

#### 全局层面

| 优化点                   | 影响范围           | 优先级 |
| ------------------------ | ------------------ | ------ |
| Canvas 切换动画统一      | 12 个 Canvas       | 🟡 P1  |
| 状态指示器视觉规范       | 策略状态、风险状态 | 🟡 P1  |
| InsightCard 视觉风格指南 | 10+ InsightCard    | 🟡 P1  |
| 移动端响应式布局         | 所有页面           | 🟢 P2  |

#### 交互优化

| 优化点           | 当前问题           | 建议方案             |
| ---------------- | ------------------ | -------------------- |
| 长对话折叠/展开  | 对话过长时难以定位 | 日期分组 + 折叠      |
| 多策略监控布局   | 策略多时难以管理   | 网格/列表切换 + 筛选 |
| Toast 提示统一性 | 样式不一致         | 统一 Toast 组件      |
| 离线体验优化     | 离线时交互不友好   | 离线状态面板         |

#### 组件级优化

| 组件     | 优化点                   | 预估工作量 |
| -------- | ------------------------ | ---------- |
| K 线图表 | 主题一致性、信号标注图标 | 1-2天      |
| 订单管理 | 状态视觉层次、快速操作   | 1天        |
| 仓位展示 | 信息密度平衡、盈亏强化   | 0.5天      |
| 紧急操作 | 视觉警示设计             | 0.5天      |

### 4.2 设计系统建议

**颜色规范**：

```css
/* 状态颜色 */
--status-healthy: #22c55e; /* 绿色 - 健康 */
--status-normal: #3b82f6; /* 蓝色 - 正常 */
--status-warning: #f59e0b; /* 橙色 - 警告 */
--status-danger: #ef4444; /* 红色 - 危险 */

/* 交易颜色 */
--trade-buy: #22c55e; /* 绿色 - 买入 */
--trade-sell: #ef4444; /* 红色 - 卖出 */
--trade-profit: #22c55e; /* 绿色 - 盈利 */
--trade-loss: #ef4444; /* 红色 - 亏损 */

/* 环境模式颜色 */
--env-sandbox: #9ca3af; /* 灰色 */
--env-paper: #3b82f6; /* 蓝色 */
--env-live-guard: #f59e0b; /* 橙色 */
--env-live-full: #ef4444; /* 红色 */
```

**动画规范**：

```css
/* Canvas 切换 */
--transition-canvas: 300ms ease-out;

/* 状态变化 */
--transition-status: 200ms ease-in-out;

/* 数据更新 */
--transition-data: 150ms ease;
```

### 4.3 优先级排序

| 优先级 | 优化项          | 理由                   |
| ------ | --------------- | ---------------------- |
| 🔴 P0  | 环境模式 UI     | 安全核心，影响用户流程 |
| 🔴 P0  | 审批策略 UI     | 安全核心，影响交易流程 |
| 🟡 P1  | 消息滚动优化    | 影响核心聊天体验       |
| 🟡 P1  | Canvas 动画统一 | 视觉一致性             |
| 🟡 P1  | 多因子策略 UI   | Post-MVP 核心功能      |
| 🟢 P2  | 代码块增强      | 体验优化               |
| 🟢 P2  | 移动端响应式    | 扩展用户群             |

---

## 五、综合优先级路线图

### 5.1 短期计划（1-2 周）

**Week 1: 安全机制核心**

| 任务                           | 负责模块           | 工作量 | 依赖     |
| ------------------------------ | ------------------ | ------ | -------- |
| Trading Environment Modes 设计 | UI/UX              | 1天    | -        |
| Trading Environment Modes 实现 | Frontend           | 2天    | 设计完成 |
| Trade Approval Policy 设计     | UI/UX              | 1天    | -        |
| Trade Approval Policy 实现     | Frontend + Backend | 3天    | 设计完成 |

**Week 2: 体验优化**

| 任务            | 负责模块         | 工作量 | 依赖         |
| --------------- | ---------------- | ------ | ------------ |
| 消息滚动优化    | Frontend         | 2天    | -            |
| Canvas 动画统一 | Frontend         | 1天    | -            |
| 状态指示器规范  | UI/UX + Frontend | 1天    | -            |
| 集成测试        | QA               | 1天    | 所有实现完成 |

### 5.2 中期计划（3-4 周）

**Week 3-4: 核心功能**

| 任务                        | 工作量 | 优先级 |
| --------------------------- | ------ | ------ |
| 多因子策略构建 - 因子选择器 | 3天    | P1     |
| 多因子策略构建 - 条件树 UI  | 5天    | P1     |
| 多因子策略构建 - 实时预览   | 3天    | P1     |
| 性能衰退预警 - 检测引擎     | 3天    | P1     |
| 性能衰退预警 - 诊断报告 UI  | 2天    | P1     |

### 5.3 长期计划（5-8 周）

| 功能             | 工作量 | 优先级 |
| ---------------- | ------ | ------ |
| 多交易对策略     | 7-10天 | P1     |
| 移动端审批       | 5-7天  | P1     |
| 紧急通知多渠道   | 3-5天  | P1     |
| 代码块增强       | 2-3天  | P2     |
| 移动端响应式优化 | 5-7天  | P2     |

### 5.4 里程碑

```
2026-01-04 ──┬── 深度分析完成 ✅
             │
2026-01-11 ──┼── 安全机制 v1 发布
             │   - Trading Environment Modes
             │   - Trade Approval Policy
             │
2026-01-18 ──┼── 体验优化 v1 发布
             │   - 消息滚动优化
             │   - Canvas 动画统一
             │
2026-02-01 ──┼── 多因子策略 v1 发布
             │   - 因子选择器
             │   - 条件树构建器
             │   - 实时预览
             │
2026-02-15 ──┼── 性能衰退预警 v1 发布
             │   - 检测引擎
             │   - 诊断报告
             │
2026-03-01 ──┴── 多交易对策略 v1 发布
```

---

## 六、技术实现建议

### 6.1 Trading Environment Modes 技术栈

```typescript
// Zustand Store
// frontend/web-app/src/store/environment.ts

interface EnvironmentStore {
  currentMode: TradingEnvironment
  config: EnvironmentConfig
  transitionHistory: EnvironmentTransition[]

  // Actions
  setMode: (mode: TradingEnvironment) => Promise<boolean>
  canTransitionTo: (mode: TradingEnvironment) => boolean
  getUnlockProgress: () => UnlockProgress
}

// API Endpoint
// backend/api-gateway/src/routes/environment.ts

POST /api/environment/switch
  body: { targetMode: TradingEnvironment, verification?: string }
  response: { success: boolean, newMode: TradingEnvironment }

GET /api/environment/unlock-progress
  response: { currentMode, requirements, progress }
```

### 6.2 Trade Approval Policy 技术栈

```typescript
// Zustand Store
// frontend/web-app/src/store/approval.ts

interface ApprovalStore {
  policy: ApprovalPolicy
  config: ApprovalPolicyConfig
  pendingApprovals: ApprovalRequest[]

  // Actions
  setPolicy: (policy: ApprovalPolicy) => void
  updateConfig: (config: Partial<ApprovalPolicyConfig>) => void
  approveRequest: (id: string) => Promise<void>
  rejectRequest: (id: string, reason?: string) => Promise<void>
}

// WebSocket Events
ws.on('approval:new', (request: ApprovalRequest) => {})
ws.on('approval:expired', (requestId: string) => {})

// Push Notification Integration
// 集成 Web Push API + 后端推送服务
```

### 6.3 消息滚动优化技术栈

```typescript
// 推荐使用 react-virtuoso
// frontend/web-app/src/components/chat/VirtualizedMessageList.tsx

import { Virtuoso } from 'react-virtuoso'

interface VirtualizedMessageListProps {
  messages: Message[]
  onLoadMore: () => void
}

// 关键配置
<Virtuoso
  data={messages}
  followOutput="smooth"           // 新消息自动滚动
  alignToBottom                    // 底部对齐
  atBottomThreshold={100}          // 底部检测阈值
  overscan={200}                   // 预渲染缓冲
  increaseViewportBy={{ top: 200, bottom: 200 }}
/>
```

---

## 七、风险与缓解

| 风险                     | 影响     | 缓解措施                      |
| ------------------------ | -------- | ----------------------------- |
| 安全机制过于严格影响体验 | 用户流失 | 提供清晰的升级路径和教育      |
| 多因子策略 UI 复杂度高   | 开发延期 | 分阶段发布，MVP先支持简单逻辑 |
| 审批策略延迟交易时机     | 用户不满 | 智能模式自动执行低风险交易    |
| 环境切换逻辑bug          | 资金风险 | 充分测试 + 回滚机制           |

---

## 八、结论与行动项

### 8.1 核心结论

1. **安全优先**: Trading Environment Modes 和 Trade Approval Policy 是最高优先级
2. **体验为王**: 消息滚动优化直接影响核心对话体验
3. **功能扩展**: 多因子策略是 Post-MVP 最重要的功能增强
4. **系统稳定**: 性能衰退预警保障策略长期运行质量

### 8.2 立即行动项

| 行动项                                | 负责人    | 截止日期   |
| ------------------------------------- | --------- | ---------- |
| 创建 Trading Environment Modes 设计稿 | UI/UX     | 2026-01-06 |
| 创建 Trade Approval Policy 设计稿     | UI/UX     | 2026-01-07 |
| 评审安全机制设计                      | Tech Lead | 2026-01-08 |
| 开始安全机制开发                      | Frontend  | 2026-01-09 |

---

**文档维护者**: PM John (Product Manager) **最后更新**: 2026-01-04 **版本**: 1.0
