# Delta Terminal 工程师快速上手指南

> **目标**: 15 分钟内让新工程师跑起项目并理解核心架构
>
> **适用对象**: 新加入的前端/后端/全栈工程师

---

## 目录

1. [环境准备 (5分钟)](#一环境准备-5分钟)
2. [一键启动 (3分钟)](#二一键启动-3分钟)
3. [架构速览 (5分钟)](#三架构速览-5分钟)
4. [代码导航](#四代码导航)
5. [第一个任务](#五第一个任务)
6. [常见问题](#六常见问题)
7. [进阶文档](#七进阶文档)

---

## 一、环境准备 (5分钟)

### 1.1 必需工具

| 工具        | 最低版本 | 安装命令                                                          | 验证命令            |
| ----------- | -------- | ----------------------------------------------------------------- | ------------------- |
| **Node.js** | 18.17.0  | `brew install node`                                               | `node -v`           |
| **pnpm**    | 8.0.0    | `npm install -g pnpm`                                             | `pnpm -v`           |
| **Python**  | 3.11     | `brew install python@3.11`                                        | `python3 --version` |
| **Poetry**  | 1.7      | `pip install poetry`                                              | `poetry --version`  |
| **Docker**  | 24.0     | [Docker Desktop](https://www.docker.com/products/docker-desktop/) | `docker -v`         |
| **Git**     | 2.40     | `brew install git`                                                | `git --version`     |

### 1.2 可选工具 (推荐)

| 工具             | 用途       | 安装命令                             |
| ---------------- | ---------- | ------------------------------------ |
| **Redis**        | 本地缓存   | `brew install redis`                 |
| **PostgreSQL**   | 本地数据库 | `brew install postgresql@15`         |
| **Supabase CLI** | 数据库管理 | `brew install supabase/tap/supabase` |

### 1.3 快速检查脚本

```bash
# 复制粘贴执行，检查环境是否就绪
echo "=== Delta Terminal 环境检查 ==="
echo "Node.js: $(node -v 2>/dev/null || echo '未安装')"
echo "pnpm: $(pnpm -v 2>/dev/null || echo '未安装')"
echo "Python: $(python3 --version 2>/dev/null || echo '未安装')"
echo "Poetry: $(poetry --version 2>/dev/null || echo '未安装')"
echo "Docker: $(docker -v 2>/dev/null || echo '未安装')"
echo "Git: $(git --version 2>/dev/null || echo '未安装')"
```

---

## 二、一键启动 (3分钟)

### 2.1 克隆与安装

```bash
# 1. 克隆仓库
git clone <repository-url> delta-terminal
cd delta-terminal

# 2. 安装 Node.js 依赖 (pnpm workspace)
pnpm install

# 3. 复制环境变量
cp .env.example .env
cp frontend/web-app/.env.example frontend/web-app/.env.local
```

### 2.2 配置环境变量

**最小启动配置** (编辑 `frontend/web-app/.env.local`):

```bash
# 必需: OpenRouter API Key (用于 AI 功能)
# 获取: https://openrouter.ai/keys
OPENROUTER_API_KEY=sk-or-v1-xxxxxxxx

# 可选: 本地服务地址 (使用默认值即可)
NLP_PROCESSOR_URL=http://localhost:8001
BACKTEST_ENGINE_URL=http://localhost:8010
```

### 2.3 启动服务

```bash
# 方式一: 只启动前端 (最快体验)
pnpm dev --filter=@delta/web-app

# 方式二: 启动前端 + 后端服务
pnpm dev

# 方式三: 启动特定服务
pnpm dev --filter=@delta/web-app --filter=@delta/ai-orchestrator
```

### 2.4 验证启动成功

| 服务              | 地址                         | 健康检查          |
| ----------------- | ---------------------------- | ----------------- |
| **Web 应用**      | http://localhost:3000        | 页面正常加载      |
| **Auth 服务**     | http://localhost:3001/health | `{"status":"ok"}` |
| **Strategy 服务** | http://localhost:3002/health | `{"status":"ok"}` |
| **AI 编排器**     | http://localhost:4010/health | `{"status":"ok"}` |

---

## 三、架构速览 (5分钟)

### 3.1 项目结构

```
delta-terminal/
├── frontend/           # 前端应用
│   └── web-app/        # Next.js 15 主应用 (:3000)
│
├── backend/            # Node.js 后端服务
│   ├── auth-service/   # 认证服务 (:3001) ✅ 活跃
│   ├── strategy-service/ # 策略管理 (:3002) ✅ 活跃
│   ├── ai-orchestrator/  # AI 编排 (:4010) ✅ 活跃
│   ├── user-service/   # 用户管理 (:3003) ⚠️ 闲置
│   └── api-gateway/    # API 网关 (:4000) ⚠️ 闲置
│
├── ai-engine/          # Python AI 服务
│   ├── nlp-processor/  # NLP 处理 (:8001) ✅ 活跃
│   ├── strategy-generator/ # 策略生成 (:8003)
│   └── signal-analyzer/    # 信号分析 (:8002)
│
├── trading-engine/     # Python 交易引擎
│   ├── order-executor/     # 订单执行 (:8020)
│   ├── exchange-connector/ # 交易所连接 (:8021)
│   └── risk-manager/       # 风险管理 (:8022)
│
├── data-pipeline/      # Python 数据管道
│   ├── backtest-engine/    # 回测引擎 (:8010) ✅ 活跃
│   └── market-data-collector/ # 数据采集 (:8011)
│
├── shared/             # 共享模块
│   ├── common-types/   # 通用类型定义
│   ├── utils/          # 工具函数
│   └── config/         # 配置管理
│
├── supabase/           # 数据库
│   ├── migrations/     # SQL 迁移脚本
│   └── functions/      # Edge Functions
│
├── docs/               # 文档
│   ├── prd/            # 产品需求
│   ├── architecture/   # 架构设计
│   ├── guides/         # 开发指南
│   └── analysis/       # 技术调研
│
└── infra/              # 基础设施
    ├── prometheus/     # 监控
    └── grafana/        # 可视化
```

### 3.2 数据流

```
┌─────────────────────────────────────────────────────────────┐
│                    用户浏览器                                  │
│                 localhost:3000                                │
└─────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│  Auth Service │     │Strategy Service│     │ AI Orchestrator│
│    :3001      │     │    :3002      │     │    :4010      │
└───────────────┘     └───────────────┘     └───────┬───────┘
                                                    │
                              ┌─────────────────────┤
                              ▼                     ▼
                      ┌───────────────┐     ┌───────────────┐
                      │ NLP Processor │     │Backtest Engine│
                      │    :8001      │     │    :8010      │
                      └───────────────┘     └───────────────┘
                              │
                              ▼
                      ┌───────────────┐
                      │  OpenRouter   │
                      │  (Claude AI)  │
                      └───────────────┘
```

### 3.3 技术栈速查

| 层级              | 技术                    | 说明                  |
| ----------------- | ----------------------- | --------------------- |
| **前端**          | Next.js 15 + React 19   | App Router, Turbopack |
| **UI**            | TailwindCSS + Shadcn/ui | 深色主题              |
| **状态**          | Zustand                 | 轻量状态管理          |
| **后端 (Node)**   | Fastify 5               | 高性能 API            |
| **后端 (Python)** | FastAPI                 | AI/ML 服务            |
| **AI**            | Claude (via OpenRouter) | LLM 能力              |
| **数据库**        | Supabase (PostgreSQL)   | 托管数据库            |
| **缓存**          | Redis                   | 会话/配额             |
| **构建**          | Turborepo               | Monorepo 管理         |

---

## 四、代码导航

### 4.1 "我要改 XX 功能，应该看哪些文件？"

| 功能         | 前端入口                         | 后端入口                                   | Python 入口                                     |
| ------------ | -------------------------------- | ------------------------------------------ | ----------------------------------------------- |
| **AI 对话**  | `src/app/chat/page.tsx`          | `ai-orchestrator/src/routes/chat.ts`       | `nlp-processor/src/api/endpoints/chat.py`       |
| **策略管理** | `src/app/strategies/page.tsx`    | `strategy-service/src/routes/`             | -                                               |
| **回测**     | `src/app/backtest/page.tsx`      | -                                          | `backtest-engine/src/api/endpoints/backtest.py` |
| **模拟交易** | `src/app/paper-trading/page.tsx` | `strategy-service/src/routes/perpetual.ts` | -                                               |
| **风控**     | `src/app/risk/page.tsx`          | -                                          | `risk-manager/src/`                             |
| **仪表盘**   | `src/app/dashboard/page.tsx`     | -                                          | -                                               |
| **设置**     | `src/app/settings/page.tsx`      | `user-service/src/routes/`                 | -                                               |

### 4.2 核心组件速查

| 组件类型      | 路径                       | 说明            |
| ------------- | -------------------------- | --------------- |
| **A2UI 控件** | `src/components/a2ui/`     | AI 交互式 UI    |
| **图表组件**  | `src/components/charts/`   | 数据可视化      |
| **布局组件**  | `src/components/layout/`   | Header, Sidebar |
| **策略组件**  | `src/components/strategy/` | 策略管理 UI     |
| **安全组件**  | `src/components/safety/`   | 风控 UI         |
| **基础 UI**   | `src/components/ui/`       | Shadcn 组件     |

### 4.3 状态管理 (Zustand Stores)

| Store              | 文件                    | 用途            |
| ------------------ | ----------------------- | --------------- |
| `useAuthStore`     | `src/store/auth.ts`     | 用户认证状态    |
| `useAIStore`       | `src/store/ai.ts`       | AI 对话状态     |
| `useStrategyStore` | `src/store/strategy.ts` | 策略列表        |
| `useBacktestStore` | `src/store/backtest.ts` | 回测结果        |
| `useSafetyStore`   | `src/store/safety.ts`   | 风控状态        |
| `useSpiritStore`   | `src/store/spirit.ts`   | Spirit 人格系统 |

---

## 五、第一个任务

### 5.1 推荐的 Good First Issues

| 难度   | 任务                   | 预计时间 | 涉及文件                   |
| ------ | ---------------------- | -------- | -------------------------- |
| ⭐     | 修复 UI 组件样式问题   | 30min    | `src/components/`          |
| ⭐     | 添加新的 Toast 提示    | 30min    | `src/components/ui/`       |
| ⭐⭐   | 添加新的 A2UI 控件类型 | 1-2h     | `src/components/a2ui/`     |
| ⭐⭐   | 新增策略卡片字段       | 1h       | `src/components/strategy/` |
| ⭐⭐⭐ | 新增后端 API 端点      | 2h       | `backend/*/src/routes/`    |

### 5.2 开发工作流

```bash
# 1. 创建特性分支
git checkout -b feat/your-feature-name

# 2. 启动开发服务器
pnpm dev --filter=@delta/web-app

# 3. 开发 & 热重载自动生效

# 4. 运行测试
pnpm test

# 5. 代码格式化
pnpm format

# 6. 类型检查
pnpm type-check

# 7. 提交代码 (遵循 Conventional Commits)
git add .
git commit -m "feat: add your feature description"

# 8. 推送并创建 PR
git push origin feat/your-feature-name
```

### 5.3 提交规范

```
feat: 新功能
fix: 修复 bug
docs: 文档更新
style: 代码格式 (不影响逻辑)
refactor: 重构
test: 测试相关
chore: 构建/工具链
```

---

## 六、常见问题

### Q1: 端口被占用

```bash
# 查找占用端口的进程
lsof -i :3000

# 杀掉进程
kill -9 <PID>
```

### Q2: pnpm install 失败

```bash
# 清理缓存重试
pnpm store prune
rm -rf node_modules
pnpm install
```

### Q3: Python 服务启动失败

```bash
# 进入服务目录
cd ai-engine/nlp-processor

# 确保使用正确的 Python 版本
poetry env use python3.11

# 重新安装依赖
poetry install

# 启动
poetry run uvicorn src.main:app --reload --port 8001
```

### Q4: TypeScript 类型错误

```bash
# 生成共享类型
pnpm build --filter=@delta/common-types

# 重启 IDE 的 TypeScript 服务
```

### Q5: AI 功能不工作

1. 检查 `OPENROUTER_API_KEY` 是否配置
2. 检查 `nlp-processor` 服务是否运行
3. 查看浏览器 Console 错误信息

---

## 七、进阶文档

| 文档             | 路径                                              | 说明               |
| ---------------- | ------------------------------------------------- | ------------------ |
| **架构总览**     | [CLAUDE.md](../CLAUDE.md)                         | 项目根文档         |
| **服务架构图**   | [service-map.md](./architecture/service-map.md)   | 服务端口和依赖     |
| **MVP 功能清单** | [mvp-core.md](./prd/mvp-core.md)                  | 功能状态和代码映射 |
| **本地开发指南** | [local-dev-guide.md](./guides/local-dev-guide.md) | 详细开发流程       |
| **代码导航地图** | [code-navigation.md](./guides/code-navigation.md) | 完整文件索引       |
| **前端模块**     | [frontend/CLAUDE.md](../frontend/CLAUDE.md)       | 前端架构详情       |
| **后端模块**     | [backend/CLAUDE.md](../backend/CLAUDE.md)         | 后端服务详情       |
| **AI 引擎**      | [ai-engine/CLAUDE.md](../ai-engine/CLAUDE.md)     | AI 服务详情        |

---

## 需要帮助？

- **Slack**: #delta-terminal-dev
- **GitHub Issues**: 提交问题或建议
- **文档反馈**: 更新本文档

---

**最后更新**: 2026-01-04 **维护者**: Delta Terminal 开发团队
