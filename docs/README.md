# Delta Terminal 文档中心

> 本目录包含 Delta Terminal 项目的所有文档资源

---

## 快速导航

| 目录                                 | 说明               | 适合人群       |
| ------------------------------------ | ------------------ | -------------- |
| [guides/](./guides/)                 | 入门指南与操作手册 | 新成员、运维   |
| [architecture/](./architecture/)     | 系统架构设计       | 架构师、开发者 |
| [design/](./design/)                 | UI/UX 设计规范     | 设计师、前端   |
| [prd/](./prd/)                       | 产品需求文档       | 产品、开发     |
| [epics/](./epics/)                   | 史诗与大型功能     | 产品、项目经理 |
| [stories/](./stories/)               | 用户故事           | 开发者         |
| [implementation/](./implementation/) | 实现细节与技术方案 | 开发者         |
| [reference/](./reference/)           | 参考资料           | 所有人         |
| [qa/](./qa/)                         | 质量保证与测试     | QA、开发       |
| [reports/](./reports/)               | 项目报告           | 管理层         |

---

## 📚 指南 (guides/)

快速上手和操作指南：

| 文档                                                  | 说明             |
| ----------------------------------------------------- | ---------------- |
| [quickstart.md](./guides/quickstart.md)               | 快速开始指南     |
| [deployment.md](./guides/deployment.md)               | 部署指南         |
| [frontend-setup.md](./guides/frontend-setup.md)       | 前端环境搭建     |
| [spirit-deployment.md](./guides/spirit-deployment.md) | SPIRIT 引擎部署  |
| [paper-trading.md](./guides/paper-trading.md)         | 模拟交易使用指南 |

---

## 🏗️ 架构 (architecture/)

系统架构与技术设计：

| 文档                                                      | 说明          |
| --------------------------------------------------------- | ------------- |
| [README.md](./architecture/README.md)                     | 架构概述      |
| [overview.md](./architecture/overview.md)                 | 系统全景      |
| [tech-stack.md](./architecture/tech-stack.md)             | 技术栈说明    |
| [data-flow.md](./architecture/data-flow.md)               | 数据流设计    |
| [a2ui-system.md](./architecture/a2ui-system.md)           | A2UI 系统架构 |
| [source-tree.md](./architecture/source-tree.md)           | 源码结构      |
| [coding-standards.md](./architecture/coding-standards.md) | 编码规范      |
| [security.md](./architecture/security.md)                 | 安全架构      |

---

## 🎨 设计 (design/)

UI/UX 设计规范与交互设计：

| 文档                                                                | 说明               |
| ------------------------------------------------------------------- | ------------------ |
| [UI设计规范.md](./design/UI设计规范.md)                             | UI 设计规范        |
| [a2ui-designer-guide.md](./design/a2ui-designer-guide.md)           | A2UI 设计师指南    |
| [onboarding-flow.md](./design/onboarding-flow.md)                   | 新手引导流程       |
| [websocket-unified-design.md](./design/websocket-unified-design.md) | WebSocket 统一设计 |

---

## 📋 产品 (prd/ & 02-prd/)

产品需求文档：

| 文档                                                                  | 说明                |
| --------------------------------------------------------------------- | ------------------- |
| [overview.md](./prd/overview.md)                                      | PRD 概述            |
| [features.md](./prd/features.md)                                      | 功能需求            |
| [user-journeys.md](./prd/user-journeys.md)                            | 用户旅程            |
| [a2ui-requirements.md](./prd/a2ui-requirements.md)                    | A2UI 需求           |
| [prd-complete.md](./prd/prd-complete.md)                              | 完整 PRD            |
| [spirit-emotion-system-prd.md](./02-prd/spirit-emotion-system-prd.md) | Spirit 情感系统 PRD |

---

## 🔧 实现 (implementation/)

技术实现细节：

| 文档                                                      | 说明               |
| --------------------------------------------------------- | ------------------ |
| [errorbound.md](./implementation/errorbound.md)           | ErrorBoundary 实现 |
| [reasoning-chain.md](./implementation/reasoning-chain.md) | 推理链实现         |
| [security-fixes.md](./implementation/security-fixes.md)   | 安全修复记录       |

---

## 📖 参考 (reference/)

参考资料与项目信息：

| 文档                                                         | 说明             |
| ------------------------------------------------------------ | ---------------- |
| [project-structure.md](./reference/project-structure.md)     | 项目结构说明     |
| [reference-materials.md](./reference/reference-materials.md) | 参考资料汇总     |
| [setup-complete.md](./reference/setup-complete.md)           | 环境搭建完成清单 |

---

## 📁 其他目录

| 目录                   | 说明                    |
| ---------------------- | ----------------------- |
| [epics/](./epics/)     | 史诗文档 (大型功能规划) |
| [stories/](./stories/) | 用户故事 (开发任务)     |
| [qa/](./qa/)           | 质量保证文档            |
| [reports/](./reports/) | 项目报告                |
| [mapping/](./mapping/) | PRD 到史诗映射          |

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

**最后更新**: 2025-12-31
