# Delta Terminal

<div align="center">

![Delta Terminal](https://img.shields.io/badge/Delta-Terminal-00D1B2?style=for-the-badge&logo=bitcoin&logoColor=white)

**AI 驱动的智能交易终端 - 无代码自动交易平台**

[![License](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE)
[![Status](https://img.shields.io/badge/status-beta-green.svg?style=flat-square)]()
[![Node](https://img.shields.io/badge/node-%3E%3D18.17-brightgreen.svg?style=flat-square&logo=node.js)](https://nodejs.org)
[![Python](https://img.shields.io/badge/python-3.11+-blue.svg?style=flat-square&logo=python)](https://python.org)
[![TypeScript](https://img.shields.io/badge/typescript-5.3+-blue.svg?style=flat-square&logo=typescript)](https://typescriptlang.org)

[快速开始](#-快速开始) • [功能特性](#-功能特性) • [架构设计](#-架构设计) • [文档](#-文档) •
[贡献指南](#-贡献指南)

</div>

---

## 📖 项目简介

Delta Terminal 是一个革命性的
**AI 驱动交易平台**，通过对话式界面让任何人都能创建、测试和部署专业级别的交易策略。

### 为什么选择 Delta Terminal？

| 传统量化交易   | Delta Terminal  |
| -------------- | --------------- |
| 需要编程技能   | ✅ 自然语言对话 |
| 复杂的回测配置 | ✅ 一键回测     |
| 分散的工具链   | ✅ 一站式平台   |
| 陡峭的学习曲线 | ✅ 5 分钟上手   |

---

## ✨ 功能特性

### 🤖 A2UI 交互式 AI 系统

**"AI Proposer, Human Approver"** - AI 不再只是返回文本，而是生成可交互的 UI 控件。

- 📊 **InsightCard** - AI 洞察卡片，可调参数一目了然
- 🎚️ **交互控件** - Slider、Toggle、ButtonGroup、LogicBuilder
- 👁️ **实时预览** - 参数调整即时预估影响
- ✅ **批准流程** - 用户确认后才执行

### 📈 完整交易生命周期

| 阶段     | 功能                  | 状态      |
| -------- | --------------------- | --------- |
| **创建** | 自然语言策略生成      | ✅ 已完成 |
| **回测** | 事件驱动回测引擎      | ✅ 已完成 |
| **模拟** | 模拟盘交易 + 永续合约 | ✅ 已完成 |
| **实盘** | 多交易所连接          | 🚧 进行中 |

### 🛡️ 智能风控系统

- ⚡ **熔断机制** - 自动检测异常并暂停交易
- 🔴 **Kill Switch** - 一键紧急停止
- 📊 **实时监控** - 盈亏、回撤、胜率追踪
- ⚠️ **风险预警** - 智能告警推送

### 🎭 Spirit 人格系统

AI 具有 4 种情感状态，让交互更人性化：

- 😊 **Calm** - 平静状态，市场正常
- 🤔 **Curious** - 好奇状态，发现机会
- 😰 **Anxious** - 焦虑状态，风险提示
- 😤 **Frustrated** - 沮丧状态，策略表现不佳

---

## 🚀 快速开始

### 前置要求

```bash
node >= 18.17.0  # Node.js
pnpm >= 8.0.0    # 包管理器
python >= 3.11   # Python (AI 服务)
```

### 一键启动

```bash
# 1. 克隆项目
git clone https://github.com/your-org/delta-terminal.git
cd delta-terminal

# 2. 安装依赖
pnpm install

# 3. 配置环境变量
cp frontend/web-app/.env.example frontend/web-app/.env.local
# 编辑 .env.local，填入 OPENROUTER_API_KEY

# 4. 启动开发服务器
pnpm dev --filter=@delta/web-app
```

🎉 访问 http://localhost:3000 开始使用！

> 📖 **详细安装指南**: [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)

---

## 🏗️ 架构设计

### 技术栈

| 层级       | 技术                    | 说明                  |
| ---------- | ----------------------- | --------------------- |
| **前端**   | Next.js 15 + React 19   | App Router, Turbopack |
| **UI**     | TailwindCSS + Shadcn/ui | 深色主题设计系统      |
| **状态**   | Zustand                 | 轻量级状态管理        |
| **后端**   | Fastify 5               | 高性能 Node.js 服务   |
| **AI**     | FastAPI + LangChain     | Python AI 引擎        |
| **LLM**    | Claude (via OpenRouter) | 对话与策略生成        |
| **数据库** | Supabase (PostgreSQL)   | 托管数据库            |
| **缓存**   | Redis                   | 会话与配额管理        |
| **构建**   | Turborepo               | Monorepo 管理         |

### 项目结构

```
delta-terminal/
├── frontend/               # 前端应用
│   └── web-app/            # Next.js 15 主应用 (:3000)
│
├── backend/                # Node.js 后端服务
│   ├── auth-service/       # 认证服务 (:3001)
│   ├── strategy-service/   # 策略管理 (:3002)
│   └── ai-orchestrator/    # AI 编排 (:4010)
│
├── ai-engine/              # Python AI 服务
│   ├── nlp-processor/      # NLP 处理 (:8001)
│   └── ...
│
├── trading-engine/         # Python 交易引擎
│   ├── exchange-connector/ # 交易所连接 (:8021)
│   └── risk-manager/       # 风险管理 (:8022)
│
├── data-pipeline/          # Python 数据管道
│   └── backtest-engine/    # 回测引擎 (:8010)
│
├── shared/                 # 共享模块
│   ├── common-types/       # 类型定义
│   └── utils/              # 工具函数
│
└── docs/                   # 文档
    ├── GETTING_STARTED.md  # 快速上手
    ├── prd/                # 产品需求
    ├── architecture/       # 架构设计
    └── guides/             # 开发指南
```

### 服务架构图

```
┌─────────────────────────────────────────────────────────────┐
│                    用户浏览器 (:3000)                          │
└─────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│  Auth :3001   │     │ Strategy :3002│     │ AI Orch :4010 │
└───────────────┘     └───────────────┘     └───────┬───────┘
                                                    │
                              ┌─────────────────────┤
                              ▼                     ▼
                      ┌───────────────┐     ┌───────────────┐
                      │ NLP Proc :8001│     │Backtest :8010 │
                      └───────────────┘     └───────────────┘
                              │
                              ▼
                      ┌───────────────┐
                      │  OpenRouter   │
                      │  (Claude AI)  │
                      └───────────────┘
```

---

## 📚 文档

### 核心文档

| 文档                                            | 说明                   |
| ----------------------------------------------- | ---------------------- |
| 📖 [CLAUDE.md](CLAUDE.md)                       | 项目架构总览 (AI 友好) |
| 🚀 [快速上手](docs/GETTING_STARTED.md)          | 15 分钟启动指南        |
| 🏗️ [服务架构](docs/architecture/service-map.md) | 服务端口与依赖         |
| 📋 [MVP 清单](docs/prd/mvp-core.md)             | 功能状态与代码映射     |

### 开发指南

| 文档                                                      | 说明                  |
| --------------------------------------------------------- | --------------------- |
| 💻 [本地开发](docs/guides/local-dev-guide.md)             | 完整开发环境配置      |
| 🗺️ [代码导航](docs/guides/code-navigation.md)             | 文件索引与功能映射    |
| 🔒 [沙盒调研](docs/analysis/ai-agent-sandbox-research.md) | AI Agent 安全执行环境 |

### 模块文档

每个模块都有独立的 `CLAUDE.md` 文档：

- [frontend/CLAUDE.md](frontend/CLAUDE.md) - 前端架构
- [backend/CLAUDE.md](backend/CLAUDE.md) - 后端服务
- [ai-engine/CLAUDE.md](ai-engine/CLAUDE.md) - AI 引擎

---

## 🛠️ 开发

### 常用命令

```bash
# 开发模式
pnpm dev                              # 启动所有服务
pnpm dev --filter=@delta/web-app      # 仅启动前端

# 构建
pnpm build                            # 构建所有模块

# 测试
pnpm test                             # 运行测试
pnpm test:coverage                    # 测试覆盖率

# 代码质量
pnpm format                           # 格式化代码
pnpm lint                             # Lint 检查
pnpm type-check                       # 类型检查
```

### Python 服务

```bash
cd ai-engine/nlp-processor
poetry install                        # 安装依赖
poetry run uvicorn src.main:app --reload --port 8001
```

---

## 🗺️ 路线图

### ✅ 已完成 (MVP 75%)

- [x] AI 对话创建策略 (A2UI 系统)
- [x] 模拟盘交易 + 永续合约
- [x] 事件驱动回测引擎
- [x] 止损止盈 / 风控面板
- [x] 基础仪表盘
- [x] Spirit 人格系统
- [x] 策略健康评分
- [x] 性能预警系统

### 🚧 进行中 (Q1 2026)

- [ ] 币安交易所实盘连接
- [ ] Trading Environment Modes (沙盒隔离)
- [ ] Trade Approval Policy (交易审批)
- [ ] Kill Switch 熔断机制

### 📅 计划中 (Q2 2026)

- [ ] 多交易所支持 (OKX, Bybit)
- [ ] 策略市场
- [ ] 移动端应用
- [ ] 高级回测 (Walk-forward, 遗传算法)

---

## 🤝 贡献指南

我们欢迎所有形式的贡献！

### 贡献流程

1. **Fork** 本仓库
2. 创建特性分支 `git checkout -b feat/amazing-feature`
3. 提交更改 `git commit -m 'feat: add amazing feature'`
4. 推送分支 `git push origin feat/amazing-feature`
5. 创建 **Pull Request**

### 提交规范

遵循 [Conventional Commits](https://conventionalcommits.org)：

```
feat: 新功能
fix: Bug 修复
docs: 文档更新
style: 代码格式
refactor: 重构
test: 测试相关
chore: 构建/工具链
```

---

## 📄 许可证

本项目采用 [MIT 许可证](LICENSE)。

---

## 💬 联系我们

- 📧 **Email**: support@delta-terminal.com
- 💬 **Discord**: [delta-terminal](https://discord.gg/delta-terminal)
- 🐦 **Twitter**: [@DeltaTerminal](https://twitter.com/DeltaTerminal)

---

<div align="center">

**⚠️ 免责声明**

交易有风险，投资需谨慎。Delta Terminal 仅提供工具，不构成投资建议。

---

Made with ❤️ by Delta Terminal Team

</div>
