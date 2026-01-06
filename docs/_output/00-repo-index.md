# 仓库索引

> **生成日期**: 2026-01-05 **分析模式**: STRICT (严格模式) **主要来源**: ./docs/ (高信任度)
> **补充来源**: ./src/ (中等信任度，仅类型定义)

---

## 项目基本信息

- **项目名**: Delta Terminal
- **定位**: AI 驱动的无代码自动交易平台
- **技术栈**:
  - **前端**: Next.js 15, React 19, TypeScript, TailwindCSS, Shadcn/ui
  - **后端**: Node.js (Fastify 5), Python (FastAPI)
  - **AI**: Claude API (via OpenRouter), LangChain
  - **数据库**: Supabase (PostgreSQL), Redis, TimescaleDB
- **目录结构概览**:
  ```
  delta-terminal/
  ├── frontend/web-app/        # Next.js 15 主应用
  ├── backend/                  # Node.js 后端服务
  │   ├── auth-service/         # 认证服务 (:3001)
  │   ├── strategy-service/     # 策略管理 (:3002)
  │   ├── ai-orchestrator/      # AI 编排 (:4010)
  │   └── user-service/         # 用户服务 (:3003)
  ├── ai-engine/                # Python AI 服务
  │   ├── nlp-processor/        # NLP 处理 (:8001)
  │   ├── strategy-generator/   # 策略生成 (:8003)
  │   └── signal-analyzer/      # 信号分析 (:8002)
  ├── trading-engine/           # Python 交易引擎
  │   ├── order-executor/       # 订单执行 (:8020)
  │   ├── risk-manager/         # 风险管理 (:8022)
  │   └── exchange-connector/   # 交易所连接 (:8021)
  ├── data-pipeline/            # Python 数据管道
  │   ├── backtest-engine/      # 回测引擎 (:8010)
  │   └── market-data-collector/# 市场数据 (:8011)
  ├── shared/                   # 共享模块
  └── docs/                     # 文档
  ```

---

## 发现的文档 (按类型)

### 主要来源: docs/ (高信任度)

| 文件路径                                        | 类型    | 内容摘要                                | 状态   | 重要性 |
| ----------------------------------------------- | ------- | --------------------------------------- | ------ | ------ |
| `docs/prd/features.md`                          | PRD     | 完整功能需求 (v1.4)，6 个 Epic，1764 行 | 🟢有效 | ⭐⭐⭐ |
| `docs/prd/prd-complete.md`                      | PRD     | 综合 PRD (v1.1.0)，2000+ 行，含技术架构 | 🟢有效 | ⭐⭐⭐ |
| `docs/prd/mvp-core.md`                          | PRD     | MVP 核心定义 (v2.0)，功能-代码映射      | 🟢有效 | ⭐⭐⭐ |
| `docs/02-prd/ai-chat-prd.md`                    | PRD     | AI 对话功能 PRD                         | 🟢有效 | ⭐⭐   |
| `docs/02-prd/backtest-engine-prd.md`            | PRD     | 回测引擎 PRD                            | 🟢有效 | ⭐⭐   |
| `docs/02-prd/paper-trading-prd.md`              | PRD     | 模拟交易 PRD                            | 🟢有效 | ⭐⭐   |
| `docs/02-prd/risk-management-prd.md`            | PRD     | 风险管理 PRD                            | 🟢有效 | ⭐⭐   |
| `docs/02-prd/spirit-emotion-system-prd.md`      | PRD     | Spirit 情感系统 PRD                     | 🟢有效 | ⭐⭐   |
| `docs/02-prd/strategy-management-prd.md`        | PRD     | 策略管理 PRD                            | 🟢有效 | ⭐⭐   |
| `docs/epics/EPIC-001-strategy-deployment.md`    | Epic    | 策略部署                                | 🟢有效 | ⭐⭐   |
| `docs/epics/EPIC-002-backtest-engine.md`        | Epic    | 回测引擎                                | 🟢有效 | ⭐⭐   |
| `docs/epics/EPIC-003-monitor-canvas.md`         | Epic    | 监控画布                                | 🟢有效 | ⭐⭐   |
| `docs/epics/EPIC-004-risk-management.md`        | Epic    | 风险管理                                | 🟢有效 | ⭐⭐   |
| `docs/epics/EPIC-005-notification-system.md`    | Epic    | 通知系统                                | 🟢有效 | ⭐     |
| `docs/epics/EPIC-006-exchange-connection.md`    | Epic    | 交易所连接                              | 🟢有效 | ⭐⭐   |
| `docs/epics/EPIC-007a-backtest-system.md`       | Epic    | 回测系统                                | 🟢有效 | ⭐⭐   |
| `docs/epics/EPIC-007b-risk-control-ui.md`       | Epic    | 风控 UI                                 | 🟢有效 | ⭐⭐   |
| `docs/epics/EPIC-008a-analysis-panels.md`       | Epic    | 分析面板                                | 🟢有效 | ⭐     |
| `docs/epics/EPIC-008b-safety-critical.md`       | Epic    | 安全关键                                | 🟢有效 | ⭐⭐   |
| `docs/epics/EPIC-009-operation-control.md`      | Epic    | 运营控制                                | 🟢有效 | ⭐     |
| `docs/epics/EPIC-010-system-features.md`        | Epic    | 系统功能                                | 🟢有效 | ⭐     |
| `docs/design/功能状态清单.md`                   | 设计    | 80 场景完整状态清单 (1307 行)           | 🟢有效 | ⭐⭐⭐ |
| `docs/design/UI设计规范.md`                     | 设计    | RiverBit 设计系统规范                   | 🟢有效 | ⭐⭐   |
| `docs/design/a2ui-designer-guide.md`            | 设计    | A2UI 设计师指南                         | 🟢有效 | ⭐⭐   |
| `docs/design/spirit-profile-schema.md`          | 设计    | Spirit 人格 Schema                      | 🟢有效 | ⭐⭐   |
| `docs/analysis/deep-product-analysis-2026Q1.md` | 分析    | 深度产品分析 (2026Q1)                   | 🟢有效 | ⭐⭐⭐ |
| `docs/architecture/service-map.md`              | 架构    | 服务架构图                              | 🟢有效 | ⭐⭐   |
| `docs/architecture/a2ui-system.md`              | 架构    | A2UI 系统架构                           | 🟢有效 | ⭐⭐   |
| `docs/stories/*.md`                             | Stories | 30+ 用户故事                            | 🟢有效 | ⭐     |

### 补充来源: src/ (中等信任度)

| 目录/文件                                 | 推测功能            | 完成度   | 备注     |
| ----------------------------------------- | ------------------- | -------- | -------- |
| `frontend/web-app/src/types/`             | 25 个类型定义文件   | 🟢已实现 | 补充发现 |
| `shared/common-types/src/`                | 共享类型定义        | 🟢已实现 | 补充发现 |
| `frontend/web-app/src/store/`             | 17 个 Zustand Store | 🟢已实现 | 补充发现 |
| `frontend/web-app/src/components/canvas/` | 12 种 Canvas        | 🟢已实现 | 补充发现 |
| `frontend/web-app/src/components/a2ui/`   | A2UI 控件系统       | 🟢已实现 | 补充发现 |

---

## 发现的代码模块

| 目录/文件                                        | 推测功能         | 完成度   | 说明                 |
| ------------------------------------------------ | ---------------- | -------- | -------------------- |
| `frontend/web-app/src/components/insight/`       | InsightCard 系统 | 🟢已实现 | 10+ InsightCard 类型 |
| `frontend/web-app/src/components/canvas/`        | Canvas 面板系统  | 🟢已实现 | 12 种 Canvas         |
| `frontend/web-app/src/components/a2ui/controls/` | A2UI 参数控件    | 🟢已实现 | 7 种控件             |
| `frontend/web-app/src/components/paper-trading/` | 模拟交易组件     | 🟢已实现 | 完整套件             |
| `frontend/web-app/src/components/spirit/`        | Spirit 人格组件  | 🟢已实现 | 包含 Orb 可视化      |
| `frontend/web-app/src/components/health/`        | 策略健康评分     | 🟢已实现 | 5 维度评分           |
| `frontend/web-app/src/components/safety/`        | 安全/风控组件    | 🟢已实现 | Kill Switch, 熔断    |
| `backend/strategy-service/`                      | 策略管理服务     | 🟢已实现 | 含 Spirit 引擎       |
| `ai-engine/nlp-processor/`                       | NLP 意图识别     | 🟢已实现 | A2UI Insight 生成    |
| `data-pipeline/backtest-engine/`                 | 回测引擎         | 🟢已实现 | 事件驱动框架         |
| `trading-engine/risk-manager/`                   | 风险管理         | 🟢已实现 | 4 种风险规则         |
| `trading-engine/exchange-connector/`             | 交易所连接       | 🟡部分   | Binance 待完善       |

---

## 需要重点阅读的文件

1. **`docs/prd/features.md`** - 最完整的功能需求文档，1764 行，6 个 Epic 详细定义
2. **`docs/prd/mvp-core.md`** - MVP 核心定义，包含功能-代码映射，明确实现状态
3. **`docs/design/功能状态清单.md`** - 80 个场景的完整状态，设计团队交接文档
4. **`docs/analysis/deep-product-analysis-2026Q1.md`** - 最新深度分析，含安全机制设计
5. **`docs/prd/prd-complete.md`** - 综合 PRD，含技术架构和验收标准
6. **`docs/02-prd/*.md`** - 6 个模块独立 PRD，详细功能规格

---

## 关键发现摘要

### 实现状态统计

| 优先级        | 场景数 | 已完成 | 部分完成 | 未实现 | 覆盖率   |
| ------------- | ------ | ------ | -------- | ------ | -------- |
| **P0 (必须)** | 27     | 27     | 0        | 0      | **100%** |
| **P1 (重要)** | 28     | 21     | 7        | 0      | **89%**  |
| **P2 (一般)** | 18     | 6      | 1        | 11     | **36%**  |
| **P3 (可选)** | 7      | 2      | 0        | 5      | **29%**  |
| **总计**      | 80     | 56     | 8        | 16     | **77%**  |

### 核心 Epic 概览

| Epic   | 名称             | P0 状态   | 说明               |
| ------ | ---------------- | --------- | ------------------ |
| Epic 1 | AI 对话交易助手  | ✅ 完成   | A2UI 系统完整实现  |
| Epic 2 | 交易所连接与管理 | ⚠️ 进行中 | 币安实盘连接待完成 |
| Epic 3 | 策略创建与回测   | ✅ 完成   | 回测引擎完整       |
| Epic 4 | 风险管理系统     | ✅ 完成   | 风控体系完善       |
| Epic 5 | 仪表盘与可视化   | ✅ 完成   | 超额完成           |
| Epic 6 | 移动端与通知     | 📋 有规格 | P1 待实现          |

### 主要缺口 (STRICT 模式关注)

| 缺口                      | 优先级 | 状态         | 影响                 |
| ------------------------- | ------ | ------------ | -------------------- |
| 币安 API 实盘连接         | P0     | 30% 完成     | **MVP 唯一功能缺口** |
| Trading Environment Modes | P0     | 未实现       | 安全核心             |
| Trade Approval Policy     | P0     | 未实现       | 安全核心             |
| 多因子策略构建            | P1     | 有规格未实现 | Post-MVP             |
| 性能衰退预警              | P1     | 有规格未实现 | Post-MVP             |
| 移动端审批                | P1     | 有规格未实现 | Post-MVP             |

---

## 文档冲突标记

| 冲突类型 | 文件 A             | 文件 B                   | 说明                                  |
| -------- | ------------------ | ------------------------ | ------------------------------------- |
| 版本差异 | `features.md` v1.4 | `prd-complete.md` v1.1.0 | features.md 更新，以 features.md 为准 |
| 状态差异 | `mvp-core.md` 70%  | `功能状态清单.md` 77%    | 统计口径略有不同，以功能状态清单为准  |

---

## Phase 1 输入准备

基于以上扫描，Phase 1 需重点读取：

1. `docs/prd/features.md` - 提取所有 User Stories
2. `docs/02-prd/*.md` - 6 个模块 PRD 的详细需求
3. `docs/design/功能状态清单.md` - 80 场景的完整状态
4. `docs/analysis/deep-product-analysis-2026Q1.md` - 最新发现的需求

**预估 Raw Pool 条目数**: 150-200 条需求

---

**索引完成时间**: 2026-01-05T03:48:00 **下一步**: Phase 1 - 需求大汇总
