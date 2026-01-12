# Riverbit AI 智能交易终端

> AI驱动的加密货币交易平台 - 无代码智能交易终端

## 变更记录 (Changelog)

- **2026-01-12** - 重构为 Riverbit AI 架构（BaseAgent + Skills 模式）
- **2025-12-24T01:52:02** - 初始化项目架构文档，定义核心模块与技术栈

---

## 项目愿景

Riverbit AI 是一个创新的AI驱动交易平台，旨在为交易者提供：

- **无代码交易策略创建**：通过AI对话式界面设计和部署交易策略
- **智能市场分析**：实时市场数据分析与AI驱动的交易信号
- **自动化执行**：7x24小时自动执行交易策略
- **风险管理**：内置风险控制与资金管理机制
- **多交易所支持**：统一接口连接主流加密货币交易所
- **回测与优化**：历史数据回测与策略参数优化

---

## 架构总览

Riverbit AI 采用 **BaseAgent + Skills** 统一架构，基于 DeepAgents/LangGraph 构建：

### 核心架构模式

```
┌─────────────────────────────────────────────────────────────┐
│                     Riverbit AI 后端                         │
├─────────────────────────────────────────────────────────────┤
│  ┌───────────────┐   ┌───────────────┐   ┌───────────────┐  │
│  │  BaseAgent    │──▶│   BaseSkill   │◀──│ SkillRegistry │  │
│  │  (抽象基类)   │   │   (抽象基类)  │   │  (注册管理)   │  │
│  └───────────────┘   └───────────────┘   └───────────────┘  │
│         │                   │                               │
│         ▼                   ▼                               │
│  ┌───────────────┐   ┌─────────────────────────────────┐   │
│  │  MarketAgent  │──▶│ MarketSkill │ RiskSkill │ Card  │   │
│  └───────────────┘   └─────────────────────────────────┘   │
├─────────────────────────────────────────────────────────────┤
│  FastAPI + SSE 流式响应  │  PostgreSQL + Redis              │
└─────────────────────────────────────────────────────────────┘
```

### 技术栈

| 层级 | 技术 | 版本 |
|------|------|------|
| **前端** | Next.js + React + TypeScript | 15.x / 19.x |
| **UI** | TailwindCSS + Shadcn/ui | 3.4.x |
| **状态** | Zustand + SSE Client | 4.5.x |
| **后端** | Python + FastAPI | 3.13+ |
| **Agent** | DeepAgents + LangGraph | 0.3.x / 1.0.x |
| **LLM** | LangChain + OpenRouter | 1.2.x |
| **交易** | Hyperliquid SDK + CCXT | - |
| **数据库** | PostgreSQL + Redis | 15+ / 7+ |

### 核心原则

1. **Agent 驱动**：所有 AI 功能通过 BaseAgent 实现
2. **Skills 复用**：功能模块化为可复用的 Skills
3. **SSE 流式**：实时流式响应，支持 A2UI 卡片交互
4. **类型安全**：Pydantic 模型 + TypeScript 类型
5. **可扩展**：通过 SkillRegistry 动态注册新能力

---

## 模块结构图

```mermaid
graph TD
    A["Riverbit AI (根)"] --> B["frontend"];
    A --> C["app (Python后端)"];
    A --> D["backend (Node.js服务)"];

    B --> B1["web-app"];

    C --> C1["agent_core"];
    C --> C2["agents"];
    C --> C3["skills"];
    C --> C4["api"];
    C --> C5["backtest"];
    C --> C6["db"];

    C1 --> C1a["base.py - BaseAgent"];
    C1 --> C1b["types.py - 类型定义"];
    C1 --> C1c["session.py - 会话管理"];

    C2 --> C2a["market/agent.py"];

    C3 --> C3a["market/skill.py"];
    C3 --> C3b["risk/skill.py"];
    C3 --> C3c["card/skill.py"];

    D --> D1["api-gateway"];
    D --> D2["auth-service"];

    click B1 "./frontend/web-app/CLAUDE.md" "Web应用"
    click C1 "./app/agent_core/" "Agent核心框架"
    click C3 "./app/skills/" "Skills系统"
```

---

## 模块索引

### 🎯 核心模块 (app/)

#### Agent 核心框架 (`app/agent_core/`)

| 文件 | 职责 | 状态 |
|------|------|------|
| `base.py` | BaseAgent 抽象基类 | ✅ |
| `types.py` | AgentConfig, SubAgentConfig 类型 | ✅ |
| `llm.py` | LLM 客户端配置 (OpenRouter) | ✅ |
| `session.py` | 会话管理 (内存/Redis) | ✅ |
| `streaming.py` | SSE 流式处理 | ✅ |
| `response_parser.py` | 响应解析器 | ✅ |
| `callbacks.py` | 回调处理 | ✅ |
| `flow_logger.py` | 流程日志 | ✅ |
| `token_tracker.py` | Token 追踪 | ✅ |

#### Skills 系统 (`app/skills/`)

| 模块 | 职责 | 工具 |
|------|------|------|
| `base.py` | BaseSkill 抽象基类 | - |
| `registry.py` | SkillRegistry 注册表 | `@register_skill` |
| `market/skill.py` | 市场数据 Skill | `get_market_analysis`, `get_orderbook` |
| `risk/skill.py` | 风险计算 Skill | `calculate_liquidation`, `suggest_tp_sl` |
| `card/skill.py` | A2UI 卡片 Skill | 卡片生成 |

#### Agents (`app/agents/`)

| Agent | 职责 | Skills |
|-------|------|--------|
| `market/agent.py` | 市场分析 Agent | MarketSkill, RiskSkill |

#### API 层 (`app/api/`)

| 模块 | 职责 |
|------|------|
| `agent/trading.py` | 交易 Agent API |
| `websocket/routes.py` | WebSocket 路由 |
| `common/routes.py` | 通用路由 |

#### 回测引擎 (`app/backtest/`)

| 模块 | 职责 |
|------|------|
| `engine/` | 事件驱动回测执行 |
| `metrics/` | 性能和风险指标 |
| `reports/` | 报告生成 |

### 🖥️ 前端模块

| 模块路径 | 职责 | 技术栈 | 状态 |
|---------|------|--------|------|
| `frontend/web-app` | 主Web应用 | Next.js 15, React 19, TailwindCSS | ✅ |
| `frontend/web-app/src/hooks/useRiverBitChat.ts` | SSE Chat Hook | TypeScript | ✅ |
| `frontend/web-app/src/lib/sse-client.ts` | SSE 客户端 | TypeScript | ✅ |
| `frontend/web-app/src/store/riverbit.ts` | Riverbit 状态 | Zustand | ✅ |

### 📦 后端服务 (Node.js)

| 模块路径 | 职责 | 状态 |
|---------|------|------|
| `backend/api-gateway` | API 网关 | ✅ |
| `backend/auth-service` | 认证服务 | ✅ |
| `backend/ai-orchestrator` | AI 编排 | ✅ |

### ⚠️ 旧模块 (待迁移)

| 模块路径 | 职责 | 状态 |
|---------|------|------|
| `ai-engine/nlp-processor` | NLP 处理 | 🔄 待迁移到 Skills |
| `ai-engine/signal-analyzer` | 信号分析 | 🔄 待迁移到 Skills |

---

## 运行与开发

### 前置要求

```bash
# Python 环境
python >= 3.13
uv >= 0.5.0  # 推荐的 Python 包管理器

# Node.js 环境
node >= 18.x
pnpm >= 8.x

# 数据库
PostgreSQL >= 15
Redis >= 7.0
```

### 后端启动 (Riverbit AI)

```bash
# 1. 安装 Python 依赖
cd /path/to/delta-terminal
uv sync

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env 填入：
# - OPENROUTER_API_KEY
# - DATABASE_URL
# - REDIS_URL
# - JWT_SECRET

# 3. 启动后端服务
make dev
# 或
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# 4. 访问 API 文档
open http://localhost:8000/docs
```

### 前端启动

```bash
# 1. 安装依赖
cd frontend/web-app
pnpm install

# 2. 配置环境变量
echo "NEXT_PUBLIC_RIVERBIT_URL=http://localhost:8000" > .env.local

# 3. 启动开发服务器
pnpm dev

# 4. 访问应用
open http://localhost:3000
```

### 开发命令

```bash
# === 后端 (Python) ===
make dev          # 启动开发服务器
make test         # 运行测试
make lint         # 代码检查
make format       # 代码格式化

# === 前端 (Node.js) ===
pnpm dev          # 启动前端
pnpm build        # 构建生产版本
pnpm test         # 运行测试
pnpm lint         # 代码检查
```

---

## 测试策略

### 测试层次

1. **单元测试**
   - 工具：Jest (Node.js), Pytest (Python)
   - 覆盖率目标：>80%
   - 每个模块独立测试

2. **集成测试**
   - API端到端测试
   - 数据库集成测试
   - 交易所模拟测试

3. **E2E测试**
   - 工具：Playwright, Cypress
   - 关键用户流程覆盖

4. **回测测试**
   - 历史数据验证
   - 策略性能评估

### 测试命令

```bash
# 运行所有测试
pnpm test

# 单元测试
pnpm test:unit

# 集成测试
pnpm test:integration

# E2E测试
pnpm test:e2e

# 测试覆盖率报告
pnpm test:coverage
```

---

## 编码规范

### TypeScript/JavaScript

- **代码风格**：ESLint + Prettier
- **类型安全**：严格模式 `strict: true`
- **命名规范**：
  - 文件名：kebab-case (`user-service.ts`)
  - 类名：PascalCase (`UserService`)
  - 函数/变量：camelCase (`getUserById`)
  - 常量：UPPER_SNAKE_CASE (`MAX_RETRY_COUNT`)

### Python

- **代码风格**：Black + Ruff
- **类型标注**：使用 Type Hints
- **文档**：遵循 Google Docstring 规范

### Git 提交规范

遵循 Conventional Commits：

```
feat: 新功能
fix: 修复bug
docs: 文档更新
style: 代码格式调整
refactor: 重构
test: 测试相关
chore: 构建/工具链更新
```

### 代码审查

- 所有PR必须通过CI检查
- 至少1人审查批准
- 测试覆盖率不得降低

---

## AI 使用指引

### 推荐工作流

1. **架构设计**
   - 提问："帮我设计 [模块名] 的API接口"
   - 提问："分析这个模块的依赖关系和潜在风险"

2. **代码生成**
   - 提问："生成 [功能] 的实现代码，包括类型定义和测试"
   - 提问："优化这段代码的性能和可读性"

3. **问题排查**
   - 提问："分析这个错误日志并提供修复建议"
   - 提问："为什么交易执行延迟增加？"

4. **文档维护**
   - 提问："更新模块文档，反映最新的API变更"
   - 提问："生成这个功能的用户指南"

### 上下文提供建议

与AI对话时，提供以下信息以获得更好的帮助：

- 当前正在工作的模块路径
- 相关的错误日志或堆栈追踪
- 预期行为 vs 实际行为
- 已尝试的解决方案

### 模块引用示例

```
"我正在开发 trading-engine/order-executor 模块，
需要实现币安交易所的限价单下单功能。
请参考 exchange-connector 模块的接口定义。"
```

---

## 关键文件参考

### BaseAgent 使用示例

```python
from app.agent_core import BaseAgent, AgentConfig
from app.skills.market import MarketDataSkill
from app.skills.risk import RiskSkill

class TradingAgent(BaseAgent):
    name = "trading"
    description = "交易分析 Agent"

    def __init__(self):
        self._market_skill = MarketDataSkill()
        self._risk_skill = RiskSkill()

    def get_system_prompt(self, **context) -> str:
        return load_prompt("trading", **context)

    def get_tools(self) -> list:
        return self._market_skill.get_tools() + self._risk_skill.get_tools()
```

### Skill 注册示例

```python
from app.skills.base import BaseSkill
from app.skills.registry import register_skill

@register_skill
class MySkill(BaseSkill):
    name = "my_skill"
    description = "自定义 Skill"

    def get_tools(self):
        return [self.my_tool]

    @tool
    def my_tool(self, param: str) -> dict:
        """工具描述"""
        return {"result": param}
```

---

## 相关资源

- **API 文档**：http://localhost:8000/docs (Swagger UI)
- **ReDoc**：http://localhost:8000/redoc

---

**最后更新**：2026-01-12
**维护者**：Riverbit Development Team
