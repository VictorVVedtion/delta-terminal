# Delta Terminal 文档中心

> 本目录包含 Delta Terminal 项目的所有文档资源

---

## 快速导航

| 目录                             | 说明                       | 适合人群       |
| -------------------------------- | -------------------------- | -------------- |
| [\_output/](./_output/)          | 📋 综合需求文档 (自动生成) | 产品、开发     |
| [02-prd/](./02-prd/)             | 📝 模块化 PRD              | 产品、开发     |
| [architecture/](./architecture/) | 🏗️ 系统架构设计            | 架构师、开发者 |
| [design/](./design/)             | 🎨 UI/UX 设计规范          | 设计师、前端   |
| [guides/](./guides/)             | 📚 入门指南与操作手册      | 新成员、运维   |
| [prototypes/](./prototypes/)     | 🖼️ 高保真原型图            | 设计师、产品   |
| [stories/](./stories/)           | 📖 用户故事                | 开发者         |

---

## 📋 需求文档 (\_output/)

自动生成的综合需求文档：

| 文档                                                                         | 说明          |
| ---------------------------------------------------------------------------- | ------------- |
| [00-repo-index.md](./_output/00-repo-index.md)                               | 仓库索引      |
| [01-raw-requirements-pool.md](./_output/01-raw-requirements-pool.md)         | 原始需求池    |
| [02-master-prd-v2.md](./_output/02-master-prd-v2.md)                         | 主 PRD (最新) |
| [04-prioritized-requirements.md](./_output/04-prioritized-requirements.md)   | 需求优先级    |
| [05-p0-breakdown/](./_output/05-p0-breakdown/)                               | P0 需求拆解   |
| [06-completed-features.md](./_output/06-completed-features.md)               | 已完成功能    |
| [07-prd-implementation-matrix.md](./_output/07-prd-implementation-matrix.md) | PRD 实现矩阵  |

---

## 📝 模块化 PRD (02-prd/)

按功能模块拆分的 PRD：

| 文档                                                                  | 说明                |
| --------------------------------------------------------------------- | ------------------- |
| [ai-chat-prd.md](./02-prd/ai-chat-prd.md)                             | AI 对话系统 PRD     |
| [spirit-emotion-system-prd.md](./02-prd/spirit-emotion-system-prd.md) | Spirit 情感系统 PRD |
| [backtest-engine-prd.md](./02-prd/backtest-engine-prd.md)             | 回测引擎 PRD        |
| [paper-trading-prd.md](./02-prd/paper-trading-prd.md)                 | 模拟交易 PRD        |
| [risk-management-prd.md](./02-prd/risk-management-prd.md)             | 风险管理 PRD        |
| [strategy-management-prd.md](./02-prd/strategy-management-prd.md)     | 策略管理 PRD        |

---

## 🏗️ 架构 (architecture/)

系统架构与技术设计：

| 文档                                                      | 说明               |
| --------------------------------------------------------- | ------------------ |
| [README.md](./architecture/README.md)                     | 架构概述           |
| [overview.md](./architecture/overview.md)                 | 系统全景           |
| [tech-stack.md](./architecture/tech-stack.md)             | 技术栈说明         |
| [data-flow.md](./architecture/data-flow.md)               | 数据流设计         |
| [a2ui-system.md](./architecture/a2ui-system.md)           | A2UI 系统架构      |
| [source-tree.md](./architecture/source-tree.md)           | 源码结构           |
| [coding-standards.md](./architecture/coding-standards.md) | 编码规范           |
| [security.md](./architecture/security.md)                 | 安全架构           |
| [errorbound.md](./architecture/errorbound.md)             | ErrorBoundary 实现 |
| [reasoning-chain.md](./architecture/reasoning-chain.md)   | 推理链实现         |

---

## 🎨 设计 (design/)

UI/UX 设计规范与交互设计：

| 文档                                                                | 说明                  |
| ------------------------------------------------------------------- | --------------------- |
| [UI设计规范.md](./design/UI设计规范.md)                             | UI 设计规范           |
| [a2ui-designer-guide.md](./design/a2ui-designer-guide.md)           | A2UI 设计师指南       |
| [spirit-profile-schema.md](./design/spirit-profile-schema.md)       | Spirit Profile Schema |
| [onboarding-flow.md](./design/onboarding-flow.md)                   | 新手引导流程          |
| [websocket-unified-design.md](./design/websocket-unified-design.md) | WebSocket 统一设计    |

---

## 📚 指南 (guides/)

快速上手和操作指南：

| 文档                                                  | 说明             |
| ----------------------------------------------------- | ---------------- |
| [quickstart.md](./guides/quickstart.md)               | 快速开始指南     |
| [local-dev-guide.md](./guides/local-dev-guide.md)     | 本地开发指南     |
| [frontend-setup.md](./guides/frontend-setup.md)       | 前端环境搭建     |
| [deployment.md](./guides/deployment.md)               | 部署指南         |
| [spirit-deployment.md](./guides/spirit-deployment.md) | SPIRIT 引擎部署  |
| [paper-trading.md](./guides/paper-trading.md)         | 模拟交易使用指南 |
| [code-navigation.md](./guides/code-navigation.md)     | 代码导航指南     |

---

## 🖼️ 原型图 (prototypes/)

MVP 功能高保真原型图：

| 文件                       | 说明            |
| -------------------------- | --------------- |
| f1-ai-chat-strategy.png    | AI 对话策略界面 |
| f2-paper-trading.png       | 模拟交易界面    |
| f3-backtest-results.png    | 回测结果界面    |
| f4-risk-control.png        | 风险控制界面    |
| f5-dashboard.png           | 仪表盘界面      |
| f6-exchange-connection.png | 交易所连接界面  |
| f7-spirit-system.png       | Spirit 系统界面 |
| f9-multi-factor.png        | 多因子策略界面  |

---

## 📖 用户故事 (stories/)

活跃的用户故事和 Epic：

| 文档                                                                               | 说明               |
| ---------------------------------------------------------------------------------- | ------------------ |
| [epic-1-foundation.md](./stories/epic-1-foundation.md)                             | Epic 1: 基础设施   |
| [epic-2-exchange.md](./stories/epic-2-exchange.md)                                 | Epic 2: 交易所集成 |
| [epic-3-ai-chat.md](./stories/epic-3-ai-chat.md)                                   | Epic 3: AI 对话    |
| [epic-4-a2ui-system.md](./stories/epic-4-a2ui-system.md)                           | Epic 4: A2UI 系统  |
| [S07-multi-factor-strategy.story.md](./stories/S07-multi-factor-strategy.story.md) | 多因子策略 Story   |
| [S58-mobile-approval.story.md](./stories/S58-mobile-approval.story.md)             | 移动审批 Story     |

---

## 📁 其他目录

| 目录                                   | 说明                |
| -------------------------------------- | ------------------- |
| [00-discovery/](./00-discovery/)       | 发现阶段文档        |
| [01-requirements/](./01-requirements/) | 需求清单            |
| [analysis/](./analysis/)               | 分析文档            |
| [qa/](./qa/)                           | 质量保证文档        |
| [reference/](./reference/)             | 参考资料            |
| [strategy/](./strategy/)               | 策略文档            |
| [\_archive/](./_archive/)              | 归档文档 (历史版本) |

---

## 🗄️ 归档说明

`_archive/` 目录包含已归档的历史文档：

- `prd-legacy/` - 旧版 PRD 文档
- `epics-legacy/` - 旧版 Epic 文档
- `stories-completed/` - 已完成的用户故事
- `reports-2025/` - 2025年报告
- `misc/` - 其他归档文件

> 这些文档仅供参考，不再维护。如需查阅历史版本，请访问归档目录。

---

## 文档规范

### 命名规范

- 使用 **小写字母 + 连字符** (kebab-case)
- 示例: `spirit-deployment.md`, `paper-trading.md`

### 目录结构原则

1. **按职责分类** - 不同类型文档放入对应目录
2. **扁平优先** - 避免过深的嵌套
3. **导航友好** - 每个目录有 README.md 索引

---

**最后更新**: 2026-01-05
