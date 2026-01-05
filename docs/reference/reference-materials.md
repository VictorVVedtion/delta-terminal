# Delta Terminal 2.0 - 锁定参考材料

> 此文件定义了项目的核心参考文档，所有开发工作必须与这些材料保持一致。
>
> **最后验证**: 2026-01-04

---

## 🎨 原型图与设计资产

### 主原型文件 (项目内 - 推荐使用)

| 文件                  | 路径                                                                | 说明                                         |
| --------------------- | ------------------------------------------------------------------- | -------------------------------------------- |
| **交互原型 v3** ⭐    | `docs/reference/original-specs/delta-terminal-v3-complete.html`     | 最新版本，586 KB，基于 OpenCode 产品细节优化 |
| **完整 PRD v4**       | `docs/reference/original-specs/Delta-Terminal-2.0-PRD-v4-Full.docx` | 完整产品需求文档                             |
| **完整规格 v1**       | `docs/reference/original-specs/delta-terminal-complete-spec-v1.md`  | 299 KB，Markdown 格式规格                    |
| **RiverBit 设计系统** | `docs/reference/original-specs/riverbit-design-system.html`         | CSS 变量、组件样式定义                       |

### Desktop 备份文件

| 文件          | 路径                                                         | 说明         |
| ------------- | ------------------------------------------------------------ | ------------ |
| 原型 v2       | `/Users/victor/Desktop/A2UI/delta-terminal-v2-complete.html` | 旧版本备份   |
| 设计系统      | `/Users/victor/Desktop/A2UI/riverbit-design-system.html`     | 备份         |
| A2UI 设计简报 | `/Users/victor/Desktop/A2UI-Design-Brief.docx`               | 设计团队交接 |
| 概念图        | `/Users/victor/Desktop/A2UI/Gemini_Generated_Image_*.jpeg`   | 7 张 AI 生成 |

### 快速打开原型

```bash
# 打开最新原型 v3 (推荐)
open "docs/reference/original-specs/delta-terminal-v3-complete.html"

# 打开设计系统
open "docs/reference/original-specs/riverbit-design-system.html"

# 打开完整 PRD
open "docs/reference/original-specs/Delta-Terminal-2.0-PRD-v4-Full.docx"
```

---

## 📋 PRD 文档索引

### 外部 PRD 文档 (Desktop)

| 文件         | 路径                                                   | 说明                 |
| ------------ | ------------------------------------------------------ | -------------------- |
| **产品规格** | `/Users/victor/Desktop/delta-terminal-product-spec.md` | 产品概述与功能规格   |
| **PRD 3.0**  | `/Users/victor/Desktop/prd3.0.md`                      | 完整 PRD 文档 (64KB) |

### 项目内 PRD 文档 (docs/prd/)

| 文件                                                                            | 说明                       | 大小  |
| ------------------------------------------------------------------------------- | -------------------------- | ----- |
| [prd-complete.md](../prd/prd-complete.md)                                       | **完整 PRD 汇总** (主文档) | 70 KB |
| [overview.md](../prd/overview.md)                                               | 产品概述与愿景             | 14 KB |
| [features.md](../prd/features.md)                                               | 功能详细规格               | 49 KB |
| [requirements.md](../prd/requirements.md)                                       | 技术需求                   | 20 KB |
| [a2ui-requirements.md](../prd/a2ui-requirements.md)                             | A2UI 系统需求              | 35 KB |
| [user-journeys.md](../prd/user-journeys.md)                                     | 用户旅程与场景             | 82 KB |
| [prd-supplement-account-position.md](../prd/prd-supplement-account-position.md) | Hyperliquid 账户/仓位补充  | 25 KB |

---

## 📖 PRD 核心内容概要

### A2UI 核心理念

```
"AI Proposer, Human Approver"

- AI 不只返回文本，而是返回可渲染为交互控件的结构化配置
- 用户从"手动配置"转变为"审批决策"
- 每次对话都能落成可视化、可调参、可验证、可部署的策略资产
```

### PRD 章节索引

| 章节         | 内容                                          | 对应文档                                 |
| ------------ | --------------------------------------------- | ---------------------------------------- |
| **第一部分** | 产品定义：愿景、A2UI 创新、设计哲学、目标用户 | overview.md                              |
| **第二部分** | 本体模型：核心实体、关系图、状态机            | prd-complete.md                          |
| **第三部分** | 数据架构：InsightData、InsightParam、约束系统 | a2ui-requirements.md                     |
| **第四部分** | 设计规范：颜色、字体、间距、组件库            | [UI设计规范.md](../design/UI设计规范.md) |
| **第五部分** | 界面架构：布局系统、Canvas、交互模式          | features.md                              |
| **第六部分** | 核心流程：创建→回测→部署→监控→迭代            | user-journeys.md                         |
| **第七部分** | 风控体系：约束、预警、熔断、审批              | requirements.md                          |
| **第八部分** | 用户体验：分层用户、Trading Spirit            | user-journeys.md                         |
| **第九部分** | 系统能力：模式选择、状态处理                  | features.md                              |

### InsightData 数据流

```
用户自然语言
    ↓
AI 理解意图 + 生成 InsightData
    ↓
渲染为 InsightCard (Chat 中的预览卡片)
    ↓
用户点击 → 展开 Canvas (详细配置面板)
    ↓
用户调参 → 实时回测反馈
    ↓
审批 → 部署为 Agent → 实盘运行
```

---

## 🎨 设计系统速查

### RiverBit 色彩系统

| 名称          | 色值      | 用途                 |
| ------------- | --------- | -------------------- |
| Cyan (主色)   | `#0EECBC` | 主要操作、链接、高亮 |
| Green (成功)  | `#61DD3C` | 盈利、成功状态       |
| Yellow (警告) | `#E8BD30` | 警告、待处理         |
| Red (危险)    | `#DD3C41` | 亏损、错误           |
| Purple        | `#A855F7` | 特殊状态、Spirit     |

### 灰度系统 (D-Scale)

| 名称 | 色值      | 用途         |
| ---- | --------- | ------------ |
| D950 | `#070E12` | 页面背景     |
| D930 | `#0D1417` | 次级背景     |
| D900 | `#151B1E` | 卡片背景     |
| D800 | `#1F292E` | 边框、分隔线 |
| D100 | `#E2E7E9` | 主要文字     |

### 原型内容概览

- **71 个活跃场景** (4 个已整合)
- **优先级分布**: P0:30 | P1:28 | P2:15 | P3:7
- **完整交互组件**:
  - InsightCard 展示
  - Canvas 模式 (Proposal/Backtest/Monitor/Config/Explorer/Detail/Deploy)
  - 参数控件 (Slider/HeatmapSlider/ButtonGroup/Toggle/Select/LogicBuilder/RangeSlider/DatePicker)
  - 状态徽章和颜色系统
  - K 线图和图表组件

---

## 🔒 使用规范

1. **所有 UI 实现**必须参照原型图的设计规范
2. **所有功能开发**必须符合 PRD 中定义的业务逻辑
3. **InsightData 结构**必须严格遵循 `a2ui-requirements.md` 的定义
4. **约束系统**必须实现 PRD 第三部分和第七部分的规则
5. **状态机**必须遵循 PRD 第二部分的设计

---

## 📁 相关文档

### 设计文档 (docs/design/)

| 文件                                                       | 说明                |
| ---------------------------------------------------------- | ------------------- |
| [UI设计规范.md](../design/UI设计规范.md)                   | 完整 UI/UX 设计规范 |
| [a2ui-designer-guide.md](../design/a2ui-designer-guide.md) | A2UI 设计师指南     |
| [onboarding-flow.md](../design/onboarding-flow.md)         | 新手引导流程        |
| [设计团队交接汇总.md](../design/设计团队交接汇总.md)       | 设计交接清单        |
| [功能状态清单.md](../design/功能状态清单.md)               | 功能实现状态        |

### 架构文档 (docs/architecture/)

| 文件                                             | 说明          |
| ------------------------------------------------ | ------------- |
| [a2ui-system.md](../architecture/a2ui-system.md) | A2UI 系统架构 |
| [overview.md](../architecture/overview.md)       | 整体架构概述  |
| [security.md](../architecture/security.md)       | 安全架构      |

---

**最后更新**: 2026-01-04 **文档版本**: v5.0.0 **维护者**: Delta Terminal 开发团队
